const { createHash } = require("node:crypto");

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function requireAdminSession(req, pool, adminEmail = "8amlight@gmail.com") {
  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const [admins] = await pool.execute(
    `SELECT a.id, a.email FROM sessions s JOIN admins a ON a.id=s.admin_id
     WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()`,
    [digest(token)],
  );
  if (admins[0]) return admins[0];
  if (!adminEmail) return null;
  const [googleAdmins] = await pool.execute(
    `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id=s.user_id
     WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND LOWER(u.email)=LOWER(?)`,
    [digest(token), adminEmail],
  );
  return googleAdmins[0] || null;
}

module.exports = { requireAdminSession };
