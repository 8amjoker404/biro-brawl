const mysql = require("mysql2/promise");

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
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX users_email_idx (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.execute("ALTER TABLE users MODIFY google_sub VARCHAR(255) NULL");
  const [passwordColumns] = await pool.execute(
    `SELECT COUNT(*) AS count FROM information_schema.columns
     WHERE table_schema=DATABASE() AND table_name='users' AND column_name='password_hash'`,
  );
  if (Number(passwordColumns[0].count) > 0)
    await pool.execute("ALTER TABLE users DROP COLUMN password_hash");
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
  await pool.execute(`CREATE TABLE IF NOT EXISTS user_attendance (
    user_id BIGINT UNSIGNED NOT NULL,
    day BIGINT NOT NULL,
    slot TINYINT UNSIGNED NOT NULL CHECK (slot BETWEEN 1 AND 7),
    reward JSON NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, day),
    CONSTRAINT user_attendance_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX user_attendance_day_idx (day)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  return pool;
}

module.exports = { createPool };
