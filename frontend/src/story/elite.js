import { roster } from "../data/roster.js";
export const equipment = roster.map((r) => r.kit);
export function migrate(d) {
  if (d.eliteVersion >= 1) return d;
  // Grandfather cleared chapters once. Never reissue a sold collectible on reload.
  const unlocked = roster.slice(0, d.rank).map((r) => r.pen);
  return {
    ...d,
    eliteVersion: 1,
    owned: [...new Set([...d.owned, ...unlocked])],
    eliteWins: unlocked,
  };
}
export function settleStory(d, i, scores) {
  const r = roster[i],
    won = scores[0] === 2,
    first = won && d.rank === i && !d.eliteWins.includes(r.pen);
  const prior = d.encounters?.[i] || {};
  const encounter = {
    wins: (prior.wins ?? Number(d.rank > i)) + Number(won),
    losses: (prior.losses || 0) + Number(!won),
    last: won ? "win" : "loss",
    score: scores,
  };
  const changes = {
    streak: won ? (d.streak || 0) + 1 : 0,
    encounters: { ...d.encounters, [i]: encounter },
  };
  if (first)
    Object.assign(changes, {
      rank: i + 1,
      wins: d.wins + 1,
      cash: d.cash + r.coins,
      rep: d.rep + r.rep,
      owned: [...new Set([...d.owned, r.pen])],
      eliteWins: [...d.eliteWins, r.pen],
    });
  return { changes, first };
}
export function standing(d, i) {
  const need =
    i < d.rank || (!i && d.bellStarted)
      ? 0
      : Math.max(0, roster[i].required - d.rep);
  const state =
    i < d.rank
      ? "Defeated"
      : i === d.rank && !need
        ? "Available"
        : i === d.rank || i === d.rank + 1
          ? "Upcoming"
          : "Locked";
  return { need, state, ready: i <= d.rank && !need };
}
