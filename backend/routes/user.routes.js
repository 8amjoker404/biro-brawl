import express from "express";
import { createHash, randomInt } from "node:crypto";
import { models } from "../../frontend/src/data/pens.js";

const DAY = 86400000;
const schedule = [
  { coins: 25 },
  { skin: "lagoon" },
  { coins: 50 },
  { tape: "copper" },
  { skin: "sakura" },
  { coins: 100 },
  { mystery: true },
];
const digest = (value) => createHash("sha256").update(value).digest("hex");
const progressionDefaults = {
  wins: 0,
  trophies: 0,
  cash: 0,
  owned: [0],
  skins: [],
  rank: 0,
  rep: 0,
  level: 1,
  started: false,
  eliteWins: [],
  encounters: [],
  bellStarted: false,
};
const progressionKeys = Object.keys(progressionDefaults);

function withProgression(current, incoming) {
  const save = { ...incoming };
  for (const key of progressionKeys)
    save[key] = current?.[key] ?? progressionDefaults[key];
  return save;
}

function createUserRouter(pool, clock = Date.now, adminEmail = "8amlight@gmail.com") {
  const userRouter = express.Router();

  async function authenticate(req, res, next) {
    const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: "Sign in required" });
    try {
      const [rows] = await pool.execute(
        `SELECT u.id, u.email, u.display_name, u.avatar_url, u.google_sub, u.created_at
         FROM sessions s JOIN users u ON u.id=s.user_id
         WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()`,
        [digest(token)],
      );
      if (!rows[0]) return res.status(401).json({ error: "Sign in required" });
      req.user = rows[0];
      req.token = token;
      return next();
    } catch (error) {
      console.error("User authentication failed", error);
      return res.status(500).json({ error: "User data is temporarily unavailable" });
    }
  }

  async function attendance(userId, claim, expectedDay) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        "SELECT day, slot, reward FROM user_attendance WHERE user_id=? ORDER BY day FOR UPDATE",
        [userId],
      );
      const grants = rows.map((row) => ({
        ...row,
        reward: typeof row.reward === "string" ? JSON.parse(row.reward) : row.reward,
      }));
      const now = clock();
      const day = Math.floor(now / DAY);
      const last = grants.at(-1);
      const due = !last || last.day < day;
      const slot = !due ? last.slot : last?.day === day - 1 ? (last.slot % 7) + 1 : 1;
      const granted = Boolean(claim && due && expectedDay === day);
      if (granted) {
        let reward = schedule[slot - 1];
        if (reward.mystery) {
          const poolIds = models.map((pen) => pen.id).filter((id) => id >= 7);
          const fresh = poolIds.filter((id) => !grants.some((g) => g.reward.pen === id));
          const choices = fresh.length ? fresh : poolIds;
          reward = { pen: choices[randomInt(choices.length)] };
        } else if (
          (reward.skin || reward.tape) &&
          grants.some((g) => g.reward.skin === reward.skin && g.reward.tape === reward.tape)
        ) {
          reward = { coins: 75 };
        }
        await connection.execute(
          "INSERT INTO user_attendance (user_id, day, slot, reward) VALUES (?, ?, ?, ?)",
          [userId, day, slot, JSON.stringify(reward)],
        );
        grants.push({ day, slot, reward });
      }
      const calendar = schedule.map((item, i) => {
        const receipt = grants.find((g) => g.day === day - slot + 1 + i);
        if (receipt) return receipt.reward;
        if (
          (item.skin || item.tape) &&
          grants.some((g) => g.reward.skin === item.skin && g.reward.tape === item.tape)
        )
          return { coins: 75 };
        return item;
      });
      await connection.commit();
      return {
        day,
        slot,
        calendar,
        grants,
        granted,
        claimed: !due || granted,
        refreshIn: (day + 1) * DAY - now,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // GET /api/users/me
  userRouter.get("/me", authenticate, async (req, res) => {
    try {
      const [saveRows] = await pool.execute(
        "SELECT save_data FROM user_saves WHERE user_id=?",
        [req.user.id],
      );
      let save = saveRows[0]?.save_data || null;
      if (typeof save === "string") save = JSON.parse(save);
      return res.json({
        user: req.user,
        isAdmin: Boolean(adminEmail && req.user.email.toLowerCase() === adminEmail.toLowerCase()),
        save,
        attendance: await attendance(req.user.id, false),
      });
    } catch (error) {
      console.error("Loading user profile failed", error);
      return res.status(500).json({ error: "User data is temporarily unavailable" });
    }
  });

  // PUT /api/users/me/save
  userRouter.put("/me/save", authenticate, async (req, res) => {
    const incoming = req.body?.save;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming))
      return res.status(400).json({ error: "Invalid save data" });
    try {
      const [rows] = await pool.execute(
        "SELECT save_data FROM user_saves WHERE user_id=?",
        [req.user.id],
      );
      let current = rows[0]?.save_data || null;
      if (typeof current === "string") current = JSON.parse(current);
      const save = withProgression(current, incoming);
      await pool.execute(
        `INSERT INTO user_saves (user_id, save_data) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE save_data=VALUES(save_data), updated_at=UTC_TIMESTAMP()`,
        [req.user.id, JSON.stringify(save)],
      );
      return res.json({ saved: true, updatedAt: new Date().toISOString() });
    } catch (error) {
      console.error("Saving user data failed", error);
      return res.status(500).json({ error: "Could not save user data" });
    }
  });

  // POST /api/users/me/reset
  userRouter.post("/me/reset", authenticate, async (req, res) => {
    const incoming = req.body?.save;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming))
      return res.status(400).json({ error: "Invalid reset data" });
    try {
      const save = withProgression(null, incoming);
      await pool.execute(
        `INSERT INTO user_saves (user_id, save_data) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE save_data=VALUES(save_data), updated_at=UTC_TIMESTAMP()`,
        [req.user.id, JSON.stringify(save)],
      );
      return res.json({ reset: true });
    } catch (error) {
      console.error("Resetting user data failed", error);
      return res.status(500).json({ error: "Could not reset user data" });
    }
  });

  // POST /api/users/logout
  userRouter.post("/logout", authenticate, async (req, res) => {
    try {
      await pool.execute(
        "DELETE FROM sessions WHERE token_hash=? AND user_id=?",
        [digest(req.token), req.user.id],
      );
      return res.json({ signedOut: true });
    } catch (error) {
      console.error("Signing out failed", error);
      return res.status(500).json({ error: "Could not sign out" });
    }
  });

  // POST /api/users/attendance
  userRouter.post("/attendance", authenticate, async (req, res) => {
    try {
      return res.json(await attendance(req.user.id, req.body?.claim === true, req.body?.day));
    } catch (error) {
      console.error("Updating attendance failed", error);
      return res.status(500).json({ error: "Attendance is temporarily unavailable" });
    }
  });

  return userRouter;
}

export { createUserRouter };
