const express = require("express");
const { createHash, randomBytes } = require("node:crypto");

const digest = (value) => createHash("sha256").update(value).digest("hex");

function createAuthRouter({ pool, googleClientId, adminEmail = "8amlight@gmail.com" }) {
  const authRouter = express.Router();

  async function createUserSession(userId) {
    const token = randomBytes(32).toString("base64url");
    await pool.execute(
      "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))",
      [digest(token), userId],
    );
    return token;
  }

  // POST /api/auth/google
  authRouter.post("/google", async (req, res) => {
    if (!googleClientId)
      return res.status(503).json({ error: "Google sign-in is not configured" });
    if (!req.body?.credential)
      return res.status(400).json({ error: "Missing Google credential" });

    try {
      const response = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(req.body.credential)}`,
      );
      if (!response.ok)
        return res.status(401).json({ error: "Google sign-in failed" });
      const claims = await response.json();
      if (
        claims.aud !== googleClientId ||
        claims.email_verified !== "true" ||
        !claims.sub ||
        !claims.email
      )
        return res.status(401).json({ error: "Google account could not be verified" });

      const email = claims.email.toLowerCase();
      const [existing] = await pool.execute(
        "SELECT id, google_sub FROM users WHERE google_sub=? OR email=? LIMIT 1",
        [claims.sub, email],
      );
      let userId;
      if (existing.length) {
        if (existing[0].google_sub && existing[0].google_sub !== claims.sub)
          return res.status(409).json({ error: "This email is linked to another Google account" });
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
      return res.json({
        token,
        user: rows[0],
        isAdmin,
        admin: isAdmin ? { email: rows[0].email } : null,
      });
    } catch (error) {
      console.error("Google auth failed", error);
      return res.status(500).json({ error: "Sign-in is temporarily unavailable" });
    }
  });

  return authRouter;
}

module.exports = { createAuthRouter };
