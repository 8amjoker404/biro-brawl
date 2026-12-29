import { randomUUID } from "node:crypto";
import { models } from "../frontend/src/data/pens.js";

// Keep a bias toward each player's signature strategy while learning from results.
export function biroPlayers(db, players) {
  const rows = db.prepare(`SELECT b.*, s.trophies, s.wins, s.losses,
    COALESCE((SELECT SUM(games) FROM biro_training t WHERE t.token=b.token),0) AS games
    FROM biro_players b JOIN standings s USING(token) ORDER BY b.name`);
  function list() {
    return rows.all().map(row => {
      const match = players.get(row.token)?.match;
      return { ...row, busy: Boolean(match && !match.final) };
    });
  }
  function save({ token, name, pen, avatar, style, enabled }) {
    name = typeof name === "string" ? name.trim().replace(/\s+/gu, " ") : "";
    if (!name || name.length > 16 || !Number.isInteger(pen) || !models[pen] ||
        !Number.isInteger(avatar) || avatar < 0 || avatar > 10 ||
        ![0,1,2].includes(style) || typeof enabled !== "boolean")
      throw Error("Check the name, pen, portrait and style.");
    const all = list();
    if (token != null && !all.some(row => row.token === token))
      throw Error("Unknown Biro player.");
    if (all.some(row => row.token !== token && row.name.toLowerCase() === name.toLowerCase()))
      throw Error("That player name is taken.");
    const key = token ?? "bot:" + randomUUID();
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare("INSERT OR IGNORE INTO ratings VALUES(?,1000)").run(key);
      db.prepare("INSERT OR IGNORE INTO standings(token) VALUES(?)").run(key);
      db.prepare(`INSERT INTO biro_players VALUES(?,?,?,?,?,?)
        ON CONFLICT(token) DO UPDATE SET name=excluded.name, pen=excluded.pen,
        avatar=excluded.avatar, style=excluded.style, enabled=excluded.enabled`)
        .run(key, name, pen, avatar, style, Number(enabled));
      db.prepare("UPDATE competitors SET name=? WHERE token=?").run(name,key);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return list();
  }
  function select(trophies) {
    const candidates = list().filter(row => row.enabled && !row.busy);
    // Prefer nearby trophy totals, rotating equally matched players.
    const distance = row => Math.abs(row.trophies - trophies);
    return candidates.sort((a,b) => distance(a)-distance(b) || a.games-b.games)[0];
  }
  function plan(bot) {
    const results = db.prepare("SELECT * FROM biro_training WHERE token=?").all(bot.token);
    const games = results.reduce((sum,r) => sum+r.games, 0);
    const strategies = [0,1,2].map(strategy => {
      const record = results.find(r => r.strategy === strategy);
      const trials = record?.games || 0;
      const rate = ((record?.wins || 0) + 1) / (trials + 2);
      const explore = Math.sqrt(Math.log(games+1)/(trials+1)) * 0.32;
      return { strategy, score: rate + explore + (strategy === bot.style ? 0.22 : 0) };
    });
    return { strategy: strategies.sort((a,b) => b.score-a.score)[0].strategy,
      level: games >= 30 ? 3 : games >= 8 ? 2 : 1 };
  }
  function train(bot, won) {
    db.prepare(`INSERT INTO biro_training VALUES(?,?,1,?)
      ON CONFLICT(token,strategy) DO UPDATE SET games=games+1,wins=wins+excluded.wins`)
      .run(bot.token,bot.strategy,Number(won));
  }
  return { list, save, select, plan, train };
}
