const mysql = require("mysql2/promise");
const { createHash, randomBytes, timingSafeEqual, scryptSync } = require("node:crypto");

function digest(value) {
  return createHash("sha256").update(value).digest();
}

function equal(a, b) {
  const left = digest(a), right = digest(b);
  return timingSafeEqual(left, right);
}
function passwordMatches(password, stored) {
  const [scheme, salt, expected] = String(stored || "").split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = scryptSync(password, salt, 64).toString("hex");
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function createAuth({ pool, googleClientId, adminEmail = "8amlight@gmail.com" }) {
  async function route(req, res, url) {
    const json = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(body));
    };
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
        const [result] = await pool.execute(
          `INSERT INTO users (google_sub, email, display_name, avatar_url)
           VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE email=VALUES(email), display_name=VALUES(display_name), avatar_url=VALUES(avatar_url)`,
          [claims.sub, claims.email.toLowerCase(), claims.name || claims.email, claims.picture || null],
        );
        const [rows] = await pool.execute("SELECT id, email, display_name FROM users WHERE google_sub=?", [claims.sub]);
        const token = randomBytes(32).toString("base64url");
        await pool.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))", [digest(token).toString("hex"), rows[0].id]);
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
    google_sub VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(320) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    avatar_url TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX users_email_idx (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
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
  return pool;
}

module.exports = { createAuth, createPool };
