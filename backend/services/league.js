import { randomUUID } from "node:crypto";

// Session tokens are private. Public lists and shared highlights never expose them.
export function leagueStore(db,community=false) {
  async function save(tx,m) {
    const [a, b] = m.players;
    for (const p of m.players)
      await tx.run("REPLACE INTO competitors(token,name) VALUES(?,?)",
        p.token,
        p.name,
      );
    await tx.run("INSERT INTO duels VALUES(?,?,?,?,?,?,?,?,?,NULL)",
      m.id,
      a.token,
      b.token,
      Date.now(),
      m.kind,
      Number(Boolean(m.inviteCode)),
      m.state.winner,
      JSON.stringify([a.name, b.name]),
      JSON.stringify({
        avatars: m.players.map(p => p.avatar ?? null),
        initial: m.initial,
        highlight: m.highlight,
        moves: m.moves,
        reason: m.reason,
        final: m.state,
      }),
    );
  }
  function board(token, friends) {
    if(community && friends && token.startsWith("account:")){
      const id=Number(token.slice(8));
      return db.all(`SELECT COALESCE(p.nickname,'You') AS name,
        COALESCE(s.trophies,0) AS trophies, COALESCE(s.wins,0) AS wins, COALESCE(s.losses,0) AS losses,
        u.id=? AS me FROM users u
        LEFT JOIN player_profiles p ON p.user_id=u.id
        LEFT JOIN standings s ON s.token=CONCAT('account:',u.id)
        WHERE u.id=? OR EXISTS(SELECT 1 FROM friendships f WHERE f.accepted=1 AND
          ((f.low_id=? AND f.high_id=u.id) OR (f.high_id=? AND f.low_id=u.id)))
        ORDER BY trophies DESC,wins DESC,name LIMIT 100`,id,id,id,id);
    }
    return db.all(
        `SELECT COALESCE(b.name,c.name) AS name, s.trophies, s.wins, s.losses, c.token=? AS me
      FROM competitors c JOIN standings s USING(token) LEFT JOIN biro_players b USING(token)
      WHERE ?=0 OR c.token=? OR c.token IN (
        SELECT b FROM duels WHERE a=? AND friends=1 UNION SELECT a FROM duels WHERE b=? AND friends=1
      ) ORDER BY s.trophies DESC,s.wins DESC,name,c.token LIMIT 100`,
      token, Number(friends), token, token, token);
  }
  async function history(token) {
    return (await db.all(
        `SELECT id, at, kind, names, winner, b=? AS seat FROM duels
      WHERE a=? OR b=? ORDER BY at DESC LIMIT 40`,
      token, token, token))
      .map((row) => ({ ...row, names: JSON.parse(row.names) }));
  }
  async function recording(token, input) {
    const shared = input.action === "highlight";
    const row = shared
      ? await db.get("SELECT * FROM duels WHERE share=?",input.share)
      : await db.get("SELECT * FROM duels WHERE id=? AND (a=? OR b=?)",input.id, token, token);
    if (!row) throw Error("Replay unavailable");
    const { initial, moves, final, reason, highlight, avatars } = JSON.parse(
      row.recording,
    );
    if (input.action === "share") {
      if (!highlight) throw Error("No flick to share");
      const key = row.share || randomUUID();
      if (!row.share)
        await db.run("UPDATE duels SET share=? WHERE id=?",key, row.id);
      return { share: key };
    }
    if (shared) {
      if (!highlight) throw Error("Replay unavailable");
      return {
        id: row.id,
        avatars,
        names: JSON.parse(row.names),
        kind: row.kind,
        initial: highlight.initial,
        moves: [highlight.shot],
        final,
        reason,
        highlight: true,
      };
    }
    return {
      id: row.id,
      avatars,
      names: JSON.parse(row.names),
      kind: row.kind,
      initial,
      moves,
      final,
      reason,
      highlight: shared,
    };
  }
  return { save, board, history, recording };
}
