const mysql = require("mysql2/promise");
const { createHash, randomBytes, timingSafeEqual, scryptSync } = require("node:crypto");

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
    if (["/api/account/me", "/api/account/save"].includes(url.pathname)) {
      try {
        const bearer = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
        if (!bearer) return json(401, { error: "Sign in required" });
        const [users] = await pool.execute(
          `SELECT u.id, u.email, u.display_name, u.avatar_url
           FROM sessions s JOIN users u ON u.id=s.user_id
           WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()`,
          [digest(bearer).toString("hex")],
        );
        if (!users.length) return json(401, { error: "Session expired. Sign in again." });
        const user = users[0];
        if (url.pathname === "/api/account/me" && req.method === "GET") {
          const [rows] = await pool.execute("SELECT save_data FROM user_saves WHERE user_id=?", [user.id]);
          let save = rows[0]?.save_data || null;
          if (typeof save === "string") save = JSON.parse(save);
          return json(200, { user, save });
        }
        if (url.pathname === "/api/account/save" && req.method === "PUT") {
          let body = "";
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 131072) return json(413, { error: "Save data too large" });
          }
          let input;
          try { input = JSON.parse(body); } catch { return json(400, { error: "Invalid JSON" }); }
          if (!input.save || typeof input.save !== "object" || Array.isArray(input.save))
            return json(400, { error: "Invalid save data" });
          await pool.execute(
            `INSERT INTO user_saves (user_id, save_data) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE save_data=VALUES(save_data), updated_at=UTC_TIMESTAMP()`,
            [user.id, JSON.stringify(input.save)],
          );
          return json(200, { saved: true, updatedAt: new Date().toISOString() });
        }
        return json(405, { error: "Method not allowed" });
      } catch (error) {
        console.error("Account sync failed", error);
        return json(500, { error: "Account data is temporarily unavailable" });
      }
    }
    if (req.method !== "POST") return json(405, { error: "Method not allowed" });
    if (req.method !== "POST") return json(405, { error: "Method not allowed" });
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 8192) return json(413, { error: "Request too large" });
    }
    let input;
    try { input = JSON.parse(body); } catch { return json(400, { error: "Invalid JSON" }); }

    if (url.pathname === "/api/auth/register") {
      const email = String(input.email || "").trim().toLowerCase();
      const password = String(input.password || "");
      const displayName = String(input.displayName || email.split("@")[0] || "Player").trim().slice(0, 80);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return json(400, { error: "Enter a valid email address" });
      if (password.length < 8)
        return json(400, { error: "Password must be at least 8 characters" });
      const salt = randomBytes(16).toString("hex");
      const passwordHash = `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
      try {
        const [result] = await pool.execute(
          "INSERT INTO users (google_sub, email, display_name, password_hash) VALUES (NULL, ?, ?, ?)",
          [email, displayName || "Player", passwordHash],
        );
        const token = await createUserSession(result.insertId);
        return json(201, {
          token,
          user: { id: result.insertId, email, display_name: displayName || "Player" },
        });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY")
          return json(409, { error: "An account with this email already exists. Try signing in." });
        console.error("Email registration failed", error);
        return json(500, { error: "Registration is temporarily unavailable" });
      }
    }

    if (url.pathname === "/api/auth/login") {
      const email = String(input.email || "").trim().toLowerCase();
      const password = String(input.password || "");
      const [rows] = await pool.execute(
        "SELECT id, email, display_name, password_hash FROM users WHERE email=? LIMIT 1",
        [email],
      );
      if (!rows.length || !passwordMatches(password, rows[0].password_hash))
        return json(401, { error: "Email or password is incorrect" });
      const token = await createUserSession(rows[0].id);
      return json(200, {
        token,
        user: { id: rows[0].id, email: rows[0].email, display_name: rows[0].display_name },
      });
    }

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
          "SELECT id, email, display_name FROM users WHERE id=?",
          [userId],
        );
        const token = await createUserSession(userId);
        return json(200, { token, user: rows[0] });
      } catch (error) {
        console.error("Google auth failed", error);
        return json(500, { error: "Sign-in is temporarily unavailable" });
      }
    }

    if (url.pathname === "/lia") {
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

async function createPool(env = process.env) {
  const pool = mysql.createPool({
    host: env.MYSQL_HOST || "127.0.0.1",
    port: Number(env.MYSQL_PORT || 3306),
    user: env.MYSQL_USER || "root",
    password: env.MYSQL_PASSWORD || "",
    database: env.MYSQL_DATABASE || "biro_brawl",
    waitForConnections: true,
    connectionLimit: 10,
    charset: "utf8mb4",
  });
  await pool.execute(`CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    google_sub VARCHAR(255) NULL UNIQUE,
    email VARCHAR(320) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    avatar_url TEXT NULL,
    password_hash VARCHAR(180) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX users_email_idx (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.execute("ALTER TABLE users MODIFY google_sub VARCHAR(255) NULL");
  await pool.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(180) NULL");
  const [emailIndexes] = await pool.execute(
    `SELECT COUNT(*) AS count FROM information_schema.statistics
     WHERE table_schema=DATABASE() AND table_name='users'
       AND column_name='email' AND non_unique=0`,
  );
  if (Number(emailIndexes[0].count) === 0)
    await pool.execute("CREATE UNIQUE INDEX users_email_unique ON users(email)");
  await pool.execute(`CREATE TABLE IF NOT EXISTS admins (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash VARCHAR(180) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.execute(`CREATE TABLE IF NOT EXISTS sessions (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    admin_id BIGINT UNSIGNED NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT sessions_admin_fk FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE,
    INDEX sessions_expiry_idx (expires_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.execute(`CREATE TABLE IF NOT EXISTS user_saves (
    user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    save_data JSON NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT user_saves_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  return pool;
}

module.exports = { createAuth, createPool };
