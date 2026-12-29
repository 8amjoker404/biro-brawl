import { randomUUID } from "node:crypto";
import { models } from "../../frontend/src/data/pens.js";

// Keep a bias toward each player's signature strategy while learning from results.
export function biroPlayers(db, players) {
  const query = `SELECT b.*, s.trophies, s.wins, s.losses,
    COALESCE((SELECT SUM(games) FROM biro_training t WHERE t.token=b.token),0) AS games
    FROM biro_players b JOIN standings s USING(token) ORDER BY b.name`;
  async function list() {
    return (await db.all(query)).map(row => {
      const match = players.get(row.token)?.match;
      return { ...row, games: Number(row.games), busy: Boolean(match && !match.final) };
    });
  }
  async function save({ token, name, pen, avatar, style, enabled }) {
    name = typeof name === "string" ? name.trim().replace(/\s+/gu, " ") : "";
    if (!name || name.length > 16 || !Number.isInteger(pen) || !models[pen] ||
        !Number.isInteger(avatar) || avatar < 0 || avatar > 10 ||
        ![0,1,2].includes(style) || typeof enabled !== "boolean")
      throw Error("Check the name, pen, portrait and style.");
    const all = await list();
    if (token != null && !all.some(row => row.token === token))
      throw Error("Unknown Biro player.");
    if (all.some(row => row.token !== token && row.name.toLowerCase() === name.toLowerCase()))
      throw Error("That player name is taken.");
    const key = token ?? "bot:" + randomUUID();
    await db.transaction(async tx => {
      await tx.run(`${tx.insert} INTO ratings VALUES(?,1000)`,key);
      await tx.run(`${tx.insert} INTO standings(token) VALUES(?)`,key);
      if (token) await tx.run("UPDATE biro_players SET name=?,pen=?,avatar=?,style=?,enabled=? WHERE token=?",
        name,pen,avatar,style,Number(enabled),key);
      else await tx.run("INSERT INTO biro_players(token,name,pen,avatar,style,enabled) VALUES(?,?,?,?,?,?)",
        key,name,pen,avatar,style,Number(enabled));
      await tx.run("UPDATE competitors SET name=? WHERE token=?",name,key);
    });
    return list();
  }
  async function remove(token) {
    const row = (await list()).find(player => player.token === token);
    if (!row) throw Error("Unknown Biro player.");
    if (row.busy) throw Error("Finish the active match before deleting this player.");
    await db.transaction(async tx => {
      for (const table of ["biro_training","biro_players","competitors","standings","ratings"])
        await tx.run("DELETE FROM "+table+" WHERE token=?",token);
    });
    players.delete(token);
    return list();
  }
  async function select(trophies) {
    const candidates = (await list()).filter(row => row.enabled && !row.busy);
    // Prefer nearby trophy totals, rotating equally matched players.
    const distance = row => Math.abs(row.trophies - trophies);
    return candidates.sort((a,b) => distance(a)-distance(b) || a.games-b.games)[0];
  }
  async function plan(bot) {
    const results = await db.all("SELECT * FROM biro_training WHERE token=?",bot.token);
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
  async function train(tx,bot,won) {
    await tx.run(`${tx.insert} INTO biro_training(token,strategy) VALUES(?,?)`,bot.token,bot.strategy);
    await tx.run("UPDATE biro_training SET games=games+1,wins=wins+? WHERE token=? AND strategy=?",
      Number(won),bot.token,bot.strategy);
  }
  return { list, save, remove, select, plan, train };
}
