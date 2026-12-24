const { createHash, randomBytes, timingSafeEqual, scryptSync } = require("node:crypto");
const { requireAdminSession } = require("../middleware/adminAuth");

function digest(value) {
  return createHash("sha256").update(value).digest();
}

function passwordMatches(password, stored) {
  const [scheme, salt, expected] = String(stored || "").split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = scryptSync(password, salt, 64).toString("hex");
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function createAuth({ pool, googleClientId, adminEmail = "8amlight@gmail.com" }) {
  async function createUserSession(userId) {
    const token = randomBytes(32).toString("base64url");
    await pool.execute(
      "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))",
      [digest(token).toString("hex"), userId],
    );
    return token;
  }
  async function route(req, res, url) {
    const json = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === "/api/admin/dashboard" && req.method === "GET") {
      try {
        const admin = await requireAdminSession(req, pool, adminEmail);
        if (!admin) return json(401, { error: "Admin sign-in required or session expired" });
        const [[users]] = await pool.execute("SELECT COUNT(*) AS total FROM users");
        const [[saves]] = await pool.execute("SELECT COUNT(*) AS total FROM user_saves");
        const [recentUsers] = await pool.execute(
          "SELECT id, email, display_name, created_at FROM users ORDER BY created_at DESC LIMIT 8",
        );
        return json(200, {
          admin: { email: admin.email },
          stats: { users: Number(users.total), savedAccounts: Number(saves.total) },
          recentUsers,
        });
      } catch (error) {
        console.error("Admin dashboard failed", error);
        return json(500, { error: "Dashboard data is temporarily unavailable" });
      }
    }
    if (req.method !== "POST") return json(405, { error: "Method not allowed" });
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 8192) return json(413, { error: "Request too large" });
    }
    let input;
    try { input = JSON.parse(body); } catch { return json(400, { error: "Invalid JSON" }); }

    if (url.pathname === "/api/auth/google") {
      if (!googleClientId) return json(503, { error: "Google sign-in is not configured" });
      if (!input.credential) return json(400, { error: "Missing Google credential" });
      try {
        const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.credential)}`);
        if (!response.ok) return json(401, { error: "Google sign-in failed" });
        const claims = await response.json();
        if (claims.aud !== googleClientId || claims.email_verified !== "true" || !claims.sub || !claims.email)
          return json(401, { error: "Google account could not be verified" });
        const email = claims.email.toLowerCase();
        const [existing] = await pool.execute(
          "SELECT id, google_sub FROM users WHERE google_sub=? OR email=? LIMIT 1",
          [claims.sub, email],
        );
        let userId;
        if (existing.length) {
          if (existing[0].google_sub && existing[0].google_sub !== claims.sub)
            return json(409, { error: "This email is linked to another Google account" });
          userId = existing[0].id;
          await pool.execute(
            "UPDATE users SET google_sub=?, email=?, display_name=?, avatar_url=? WHERE id=?",
            [claims.sub, email, claims.name || claims.email, claims.picture || null, userId],
          );
        } else {
          const [result] = await pool.execute(
            "INSERT INTO users (google_sub, email, display_name, avatar_url) VALUES (?, ?, ?, ?)",
            [claims.sub, email, claims.name || claims.email, claims.picture || null],
          );
          userId = result.insertId;
        }
        const [rows] = await pool.execute(
          "SELECT id, email, display_name, avatar_url FROM users WHERE id=?",
          [userId],
        );
        const token = await createUserSession(userId);
        const isAdmin = email === adminEmail.toLowerCase();
        return json(200, {
          token,
          user: rows[0],
          isAdmin,
          admin: isAdmin ? { email: rows[0].email } : null,
        });
      } catch (error) {
        console.error("Google auth failed", error);
        return json(500, { error: "Sign-in is temporarily unavailable" });
      }
    }

    if (url.pathname === "/api/admin/auth/login") {
      const email = String(input.email || "").trim().toLowerCase();
      if (!adminEmail) return json(503, { error: "Admin login is not configured" });
      const [rows] = await pool.execute("SELECT id, email, password_hash FROM admins WHERE email=?", [adminEmail.toLowerCase()]);
      if (email !== adminEmail.toLowerCase() || !passwordMatches(String(input.password || ""), rows[0]?.password_hash))
        return json(401, { error: "Invalid email or password" });
      const token = randomBytes(32).toString("base64url");
      await pool.execute("INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR))", [digest(token).toString("hex"), rows[0].id]);
      return json(200, { token, admin: { email: rows[0].email } });
    }
    return json(404, { error: "Not found" });
  }
  return route;
}

module.exports = { createAuth };
