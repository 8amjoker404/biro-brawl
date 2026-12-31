import express from "express";
import { createHash, randomBytes, timingSafeEqual, scryptSync } from "node:crypto";
import { requireAdminSession } from "../middleware/adminAuth.js";
import { rateLimit } from "../middleware/rateLimit.js";

const digest = (value) => createHash("sha256").update(value).digest("hex");

function passwordMatches(password, stored) {
  const [scheme, salt, expected] = String(stored || "").split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = scryptSync(password, salt, 64).toString("hex");
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function createAdminRouter({ pool, bots, health, trophies = () => 0, adminEmail = "8amlight@gmail.com" }) {
  const adminRouter = express.Router();

  // POST /api/admin/auth/login
  adminRouter.post("/auth/login", rateLimit({ limit: 5, windowMs: 15 * 60 * 1000 }), async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!adminEmail)
      return res.status(503).json({ error: "Admin login is not configured" });
    try {
      const [rows] = await pool.execute(
        "SELECT id, email, password_hash FROM admins WHERE email=?",
        [adminEmail.toLowerCase()],
      );
      if (
        email !== adminEmail.toLowerCase() ||
        !passwordMatches(String(req.body?.password || ""), rows[0]?.password_hash)
      )
        return res.status(401).json({ error: "Invalid email or password" });

      const token = randomBytes(32).toString("base64url");
      await pool.execute(
        "INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR))",
        [digest(token), rows[0].id],
      );
      return res.json({ token, admin: { email: rows[0].email } });
    } catch (error) {
      console.error("Admin login failed", error);
      return res.status(500).json({ error: "Admin sign-in is temporarily unavailable" });
    }
  });

  adminRouter.post("/biro-players", async (req,res) => {
    const admin = await requireAdminSession(req, pool, adminEmail);
    if (!admin) return res.status(401).json({ error: "Admin sign-in required" });
    try {
      return res.json({ bots: await bots.save(req.body || {}) });
    } catch (error) {
      if (error.code) return res.status(500).json({ error: "Could not save Biro player" });
      return res.status(400).json({ error: error.message });
    }
  });

  adminRouter.delete("/biro-players/:token", async (req,res) => {
    if (!await requireAdminSession(req,pool,adminEmail))
      return res.status(401).json({error:"Admin sign-in required"});
    try {
      return res.json({ bots:await bots.remove(req.params.token) });
    } catch (error) {
      return res.status(error.code ? 500 : 409).json({error:error.code ? "Could not delete player" : error.message});
    }
  });

  adminRouter.get("/health", async (req,res) => {
    res.set("Cache-Control","no-store");
    try {
      if (!await requireAdminSession(req,pool,adminEmail))
        return res.status(401).json({error:"Admin sign-in required"});
      const report=await health.read();
      return res.json({...report,history:await health.history()});
    } catch {
      return res.status(503).json({error:"Check MySQL connectivity and run npm run db:check in backend."});
    }
  });

  // GET /api/admin/dashboard
  adminRouter.get("/dashboard", async (req, res) => {
    try {
      const admin = await requireAdminSession(req, pool, adminEmail);
      if (!admin)
        return res.status(401).json({ error: "Admin sign-in required or session expired" });
      const [[users]] = await pool.execute("SELECT COUNT(*) AS total FROM users");
      const [[saves]] = await pool.execute("SELECT COUNT(*) AS total FROM user_saves");
      const [[attendance]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM user_attendance WHERE day=FLOOR(UNIX_TIMESTAMP(UTC_TIMESTAMP())/86400)",
      );
      const [[sessions]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM sessions WHERE user_id IS NOT NULL AND expires_at>UTC_TIMESTAMP()",
      );
      const [recentUsers] = await pool.execute(
        `SELECT u.id, u.email, u.display_name, u.created_at,
           EXISTS(SELECT 1 FROM user_saves s WHERE s.user_id=u.id) AS has_save
         FROM users u ORDER BY u.created_at DESC LIMIT 8`,
      );
      return res.json({
        admin: { email: admin.email },
        stats: {
          users: Number(users.total),
          savedAccounts: Number(saves.total),
          attendanceToday: Number(attendance.total),
          activeSessions: Number(sessions.total),
        },
        bots: await bots?.list() ?? [],
        recentUsers: await Promise.all(recentUsers.map(async user => ({ ...user, trophies: await trophies(user.id) }))),
      });
    } catch (error) {
      console.error("Admin dashboard failed", error);
      return res.status(500).json({ error: "Dashboard data is temporarily unavailable" });
    }
  });

  // GET /api/admin/users?q=...
  adminRouter.get("/users", async (req, res) => {
    try {
      const admin = await requireAdminSession(req, pool, adminEmail);
      if (!admin)
        return res.status(401).json({ error: "Admin sign-in required or session expired" });
      const query = String(req.query.q || "").trim().slice(0, 100);
      const pattern = `%${query}%`;
      const [users] = await pool.execute(
        `SELECT u.id, u.email, COALESCE(p.nickname,u.display_name) AS display_name, u.avatar_url, u.created_at,
           p.username, COALESCE(w.balance,JSON_UNQUOTE(JSON_EXTRACT(s.save_data,'$.cash')),0) AS balance,
           EXISTS(SELECT 1 FROM user_saves s WHERE s.user_id=u.id) AS has_save,
           (SELECT MAX(a.day) FROM user_attendance a WHERE a.user_id=u.id) AS last_attendance
         FROM users u LEFT JOIN player_profiles p ON p.user_id=u.id
         LEFT JOIN player_wallets w ON w.user_id=u.id
         LEFT JOIN user_saves s ON s.user_id=u.id
         WHERE ?='' OR u.email LIKE ? OR u.display_name LIKE ? OR p.username LIKE ? OR p.nickname LIKE ?
         ORDER BY u.created_at DESC LIMIT 50`,
        [query, pattern, pattern, "%"+query.replace(/^@/,"")+"%",pattern],
      );
      return res.json({ users: await Promise.all(users.map(async user => ({ ...user, trophies: await trophies(user.id) }))) });
    } catch (error) {
      console.error("Admin user search failed", error);
      return res.status(500).json({ error: "Player directory is temporarily unavailable" });
    }
  });

  return adminRouter;
}

export { createAdminRouter };
