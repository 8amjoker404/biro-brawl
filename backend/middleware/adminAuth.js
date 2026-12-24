const { createHash } = require("node:crypto");

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function requireAdminSession(req, pool) {
  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const [admins] = await pool.execute(
    `SELECT a.id, a.email FROM sessions s JOIN admins a ON a.id=s.admin_id
     WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()`,
    [digest(token)],
  );
  return admins[0] || null;
}

module.exports = { requireAdminSession };
