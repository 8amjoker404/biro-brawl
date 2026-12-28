import { randomUUID } from "node:crypto";

// Session tokens are private. Public lists and shared highlights never expose them.
export function leagueStore(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS competitors(token TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS duels(
      id TEXT PRIMARY KEY, a TEXT, b TEXT, at INTEGER, kind TEXT, friends INTEGER,
      winner INTEGER, names TEXT, recording TEXT, share TEXT UNIQUE
    );
    CREATE INDEX IF NOT EXISTS player_a ON duels(a,at);
    CREATE INDEX IF NOT EXISTS player_b ON duels(b,at);
  `);
  function save(m) {
    const [a, b] = m.players;
    for (const p of m.players)
      db.prepare("INSERT OR REPLACE INTO competitors VALUES(?,?)").run(
        p.token,
        p.name,
      );
    db.prepare("INSERT INTO duels VALUES(?,?,?,?,?,?,?,?,?,NULL)").run(
      m.id,
      a.token,
      b.token,
      Date.now(),
      m.kind,
      Number(Boolean(m.inviteCode)),
      m.state.winner,
      JSON.stringify([a.name, b.name]),
      JSON.stringify({
        initial: m.initial,
        highlight: m.highlight,
        moves: m.moves,
        reason: m.reason,
        final: m.state,
      }),
    );
  }
  function board(token, friends) {
    return db
      .prepare(
        `SELECT name, rating, c.token=? AS me
      FROM competitors c JOIN ratings r ON r.token=c.token
      WHERE ?=0 OR c.token=? OR c.token IN (
        SELECT b FROM duels WHERE a=? AND friends=1 UNION SELECT a FROM duels WHERE b=? AND friends=1
      ) ORDER BY rating DESC,name LIMIT 100`,
      )
      .all(token, Number(friends), token, token, token);
  }
  function history(token) {
    return db
      .prepare(
        `SELECT id, at, kind, names, winner, b=? AS seat FROM duels
      WHERE a=? OR b=? ORDER BY at DESC LIMIT 40`,
      )
      .all(token, token, token)
      .map((row) => ({ ...row, names: JSON.parse(row.names) }));
  }
  function recording(token, input) {
    const shared = input.action === "highlight";
    const row = shared
      ? db.prepare("SELECT * FROM duels WHERE share=?").get(input.share)
      : db
          .prepare("SELECT * FROM duels WHERE id=? AND (a=? OR b=?)")
          .get(input.id, token, token);
    if (!row) throw Error("Replay unavailable");
    const { initial, moves, final, reason, highlight } = JSON.parse(
      row.recording,
    );
    if (input.action === "share") {
      if (!highlight) throw Error("No flick to share");
      const key = row.share || randomUUID();
      if (!row.share)
        db.prepare("UPDATE duels SET share=? WHERE id=?").run(key, row.id);
      return { share: key };
    }
    if (shared) {
      if (!highlight) throw Error("Replay unavailable");
      return {
        id: row.id,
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
