import { randomInt } from "node:crypto";
import { models } from "../../frontend/src/data/pens.js";
const DAY = 86400000;
// Guest attendance is tied to the guest game token in SQLite. Google users use
// the persistent MySQL implementation in routes/user.routes.js.
const schedule = [
  { coins: 25 },
  { skin: "lagoon" },
  { coins: 50 },
  { tape: "copper" },
  { skin: "sakura" },
  { coins: 100 },
  { mystery: true },
];
export default function attendance(db, clock) {
  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS attendance(
 token TEXT NOT NULL REFERENCES ratings(token), day INTEGER NOT NULL,
 slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 7), reward TEXT NOT NULL,
 PRIMARY KEY(token,day))`);
  const history = db.prepare(
    "SELECT day,slot,reward FROM attendance WHERE token=? ORDER BY day",
  );
  const insert = db.prepare("INSERT INTO attendance VALUES(?,?,?,?)");
  return (token, claim, expectedDay) => {
    db.exec(claim ? "BEGIN IMMEDIATE" : "BEGIN");
    try {
      const now = clock(),
        day = Math.floor(now / DAY);
      const grants = history
        .all(token)
        .map((row) => ({ ...row, reward: JSON.parse(row.reward) }));
      const result = calendarFor(now, grants, claim, expectedDay);
      if (result.granted) insert.run(token,day,result.slot,JSON.stringify(grants.at(-1).reward));
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  };
};

export function calendarFor(now,grants,claim,expectedDay) {
      const day=Math.floor(now/DAY);
      const last = grants.at(-1);
      const due = !last || last.day < day;
      const slot = !due
        ? last.slot
        : last?.day === day - 1
          ? (last.slot % 7) + 1
          : 1;
      const granted = claim && due && expectedDay === day;
      if (granted) {
        let reward = schedule[slot - 1];
        if (reward.mystery) {
          const pool = models.map((p) => p.id).filter((id) => id >= 7);
          const fresh = pool.filter(
            (id) => !grants.some((g) => g.reward.pen === id),
          );
          const choices = fresh.length ? fresh : pool;
          reward = { pen: choices[randomInt(choices.length)] };
        } else if (
          (reward.skin || reward.tape) &&
          grants.some(
            (g) =>
              g.reward.skin === reward.skin && g.reward.tape === reward.tape,
          )
        )
          reward = { coins: 75 };

        grants.push({ day, slot, reward });
      }
      const calendar = schedule.map((item, i) => {
        const receipt = grants.find((g) => g.day === day - slot + 1 + i);
        if (receipt) return receipt.reward;
        if (
          (item.skin || item.tape) &&
          grants.some(
            (g) => g.reward.skin === item.skin && g.reward.tape === item.tape,
          )
        )
          return { coins: 75 };
        return item;
      });
      return {
        day,
        slot,
        calendar,
        grants,
        granted,
        claimed: !due || granted,
        refreshIn: (day + 1) * DAY - now,
      };
}

export function guestAttendance(db,clock,token,claim,expectedDay) {
  return db.transaction(async tx => {
    const rows = await tx.all("SELECT day,slot,reward FROM attendance WHERE token=? ORDER BY day", token);
    const grants = rows.map(row=>({...row,reward:JSON.parse(row.reward)}));
    const result = calendarFor(clock(),grants,claim,expectedDay);
    if (result.granted) await tx.run("INSERT INTO attendance VALUES(?,?,?,?)",token,result.day,result.slot,JSON.stringify(grants.at(-1).reward));
    return result;
  });
}
