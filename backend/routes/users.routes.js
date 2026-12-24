const { createHash, randomInt } = require("node:crypto");
const { models } = require("../../frontend/src/data/pens.js");

const DAY = 86400000;
const schedule = [
  { coins: 25 }, { skin: "lagoon" }, { coins: 50 }, { tape: "copper" },
  { skin: "sakura" }, { coins: 100 }, { mystery: true },
];
const digest = (value) => createHash("sha256").update(value).digest("hex");

function createUsers(pool, clock = Date.now, adminEmail = "8amlight@gmail.com") {
  async function authorize(req) {
    const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return null;
    const [rows] = await pool.execute(
      `SELECT u.id, u.email, u.display_name, u.avatar_url, u.google_sub, u.created_at
       FROM sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()`,
      [digest(token)],
    );
    return rows[0] || null;
  }

  async function attendance(userId, claim, expectedDay) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        "SELECT day, slot, reward FROM user_attendance WHERE user_id=? ORDER BY day FOR UPDATE",
        [userId],
      );
      const grants = rows.map((row) => ({ ...row, reward: typeof row.reward === "string" ? JSON.parse(row.reward) : row.reward }));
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
        } else if ((reward.skin || reward.tape) && grants.some((g) => g.reward.skin === reward.skin && g.reward.tape === reward.tape)) {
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
        if ((item.skin || item.tape) && grants.some((g) => g.reward.skin === item.skin && g.reward.tape === item.tape)) return { coins: 75 };
        return item;
      });
      await connection.commit();
      return { day, slot, calendar, grants, granted, claimed: !due || granted, refreshIn: (day + 1) * DAY - now };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  return async function usersRoute(req, res, url) {
    const json = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(body));
    };
    try {
      const user = await authorize(req);
      if (!user) return json(401, { error: "Sign in required" });
      if (req.method === "GET" && url.pathname === "/api/users/me") {
        const [saveRows] = await pool.execute("SELECT save_data FROM user_saves WHERE user_id=?", [user.id]);
        let save = saveRows[0]?.save_data || null;
        if (typeof save === "string") save = JSON.parse(save);
        const status = await attendance(user.id, false);
        return json(200, {
          user: { id: user.id, email: user.email, display_name: user.display_name, avatar_url: user.avatar_url, google_sub: user.google_sub, created_at: user.created_at },
          isAdmin: Boolean(adminEmail && user.email.toLowerCase() === adminEmail.toLowerCase()),
          save,
          attendance: status,
        });
      }
      if (req.method === "PUT" && url.pathname === "/api/users/me/save") {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 131072) return json(413, { error: "Save data too large" });
        }
        let input;
        try { input = JSON.parse(body); } catch { return json(400, { error: "Invalid JSON" }); }
        if (!input.save || typeof input.save !== "object" || Array.isArray(input.save)) return json(400, { error: "Invalid save data" });
        await pool.execute(
          `INSERT INTO user_saves (user_id, save_data) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE save_data=VALUES(save_data), updated_at=UTC_TIMESTAMP()`,
          [user.id, JSON.stringify(input.save)],
        );
        return json(200, { saved: true, updatedAt: new Date().toISOString() });
      }
      if (req.method === "POST" && url.pathname === "/api/users/me/reset") {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 131072) return json(413, { error: "Save data too large" });
        }
        let input;
        try { input = JSON.parse(body); } catch { return json(400, { error: "Invalid JSON" }); }
        if (!input.save || typeof input.save !== "object" || Array.isArray(input.save)) return json(400, { error: "Invalid reset data" });
        await pool.execute(
          `INSERT INTO user_saves (user_id, save_data) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE save_data=VALUES(save_data), updated_at=UTC_TIMESTAMP()`,
          [user.id, JSON.stringify(input.save)],
        );
        return json(200, { reset: true });
      }
      if (req.method === "POST" && url.pathname === "/api/users/logout") {
        const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
        if (token) await pool.execute("DELETE FROM sessions WHERE token_hash=? AND user_id=?", [digest(token), user.id]);
        return json(200, { signedOut: true });
      }
      if (req.method === "POST" && url.pathname === "/api/users/attendance") {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 2048) return json(413, { error: "Request too large" });
        }
        let input;
        try { input = JSON.parse(body || "{}"); } catch { return json(400, { error: "Invalid JSON" }); }
        return json(200, await attendance(user.id, input.claim === true, input.day));
      }
      return json(404, { error: "User route not found" });
    } catch (error) {
      console.error("User route failed", error);
      return json(500, { error: "User data is temporarily unavailable" });
    }
  };
}

module.exports = { createUsers };
