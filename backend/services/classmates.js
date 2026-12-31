import { check, transaction } from "./shop.js";

export async function publicIdentity(pool, id) {
  const [rows] = await pool.execute(
    "SELECT username,nickname AS name,avatar FROM player_profiles WHERE user_id=?",
    [id],
  );
  return rows[0] || null;
}

export async function editIdentity(pool, id, { name, username, avatar }) {
  name = String(name || "").trim();
  username = String(username || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  check(
    /^[a-z][a-z0-9_]{2,19}$/.test(username),
    "Use 3–20 letters, numbers or underscores. Start with a letter.",
  );
  check(
    name && name.length <= 16 && !/[@\x00-\x1f]/.test(name),
    "Enter a display name of up to 16 characters.",
  );
  check(
    Number.isInteger(avatar) && avatar >= 0 && avatar < 10,
    "Choose a character.",
  );
  return transaction(pool, async (tx) => {
    await tx.get("SELECT id FROM users WHERE id=? FOR UPDATE", id);
    const existing = await tx.get(
      "SELECT user_id FROM player_profiles WHERE user_id=?",
      id,
    );
    if (existing)
      await tx.run(
        "UPDATE player_profiles SET username=?,nickname=?,avatar=? WHERE user_id=?",
        username,
        name,
        avatar,
        id,
      );
    else
      await tx.run(
        "INSERT INTO player_profiles(username,nickname,avatar,user_id) VALUES(?,?,?,?)",
        username,
        name,
        avatar,
        id,
      );
    await tx.run(
      "UPDATE competitors SET name=? WHERE token=?",
      name,
      "account:" + id,
    );
    return { name, username, avatar };
  });
}

export async function classmates(pool, id, q) {
  const prefix = String(q || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  check(
    !prefix || /^[a-z0-9_]{2,20}$/.test(prefix),
    "Search with at least two username characters.",
  );
  const [rows] = await pool.execute(
    `SELECT p.user_id AS id,p.nickname AS name,p.username,p.avatar,
    CASE WHEN f.accepted=1 THEN 'friend' WHEN f.sender_id=? THEN 'sent'
         WHEN f.sender_id IS NOT NULL THEN 'received' ELSE 'none' END AS relation,
    COALESCE(s.trophies,0) AS trophies,COALESCE(s.wins,0) AS wins,COALESCE(s.losses,0) AS losses
    FROM player_profiles p
    LEFT JOIN friendships f ON f.low_id=LEAST(?,p.user_id) AND f.high_id=GREATEST(?,p.user_id)
    LEFT JOIN standings s ON s.token=CONCAT('account:',p.user_id)
    WHERE p.user_id<>? AND ${prefix ? "LEFT(p.username,CHAR_LENGTH(?))=?" : "f.sender_id IS NOT NULL"}
    ORDER BY relation='received' DESC, p.username ${prefix ? "LIMIT 30" : ""}`,
    [id, id, id, id, ...(prefix ? [prefix, prefix] : [])],
  );
  return { rows };
}

export async function changeFriend(pool, id, other, action) {
  check(
    Number.isSafeInteger(other) && other > 0 && other !== Number(id),
    "Choose another player.",
  );
  const pair = [Math.min(id, other), Math.max(id, other)];
  return transaction(pool, async (tx) => {
    const profiles = await tx.all(
      "SELECT user_id FROM player_profiles WHERE user_id IN (?,?) ORDER BY user_id FOR UPDATE",
      ...pair,
    );
    check(
      profiles.length === 2,
      "Set your username in Edit profile before adding friends.",
    );
    const old = await tx.get(
      "SELECT * FROM friendships WHERE low_id=? AND high_id=? FOR UPDATE",
      ...pair,
    );
    if (action === "request") {
      check(!old, "Already connected or pending", 409);
      await tx.run(
        "INSERT INTO friendships(low_id,high_id,sender_id) VALUES(?,?,?)",
        ...pair,
        id,
      );
    } else if (action === "accept") {
      check(
        old && !old.accepted && Number(old.sender_id) === other,
        "No incoming request",
        409,
      );
      await tx.run(
        "UPDATE friendships SET accepted=1 WHERE low_id=? AND high_id=?",
        ...pair,
      );
    } else {
      check(
        action === "remove" && old,
        "Request or friendship unavailable",
        409,
      );
      await tx.run(
        "DELETE FROM friendships WHERE low_id=? AND high_id=?",
        ...pair,
      );
    }
    return { ok: true };
  });
}
