export const accuracy = (stats) =>
  stats?.shots ? Math.round((100 * (stats.connected || 0)) / stats.shots) : 0;
export const mastery = (stats) => {
  const xp =
    (stats?.wins || 0) * 25 +
    (stats?.hits || 0) * 2 +
    (stats?.matches || 0) * 5;
  return { level: 1 + Math.floor(xp / 100), progress: xp % 100 };
};

export function penResults(d, state, seat, matchId) {
  if (state.winner == null || (matchId && d.countedMatches?.includes(matchId)))
    return {};
  const penStats = { ...d.penStats };
  const won = state.winner === seat;
  const stats = state.stats[seat];
  const entries = Object.entries(stats.pens || {});
  if (!entries.length) entries.push([state.pieces[seat].id, stats]);
  for (const [id, match] of entries) {
    const old = penStats[id] || {};
    const streak = won ? (old.streak || 0) + 1 : 0;
    const next = {
      matches: (old.matches || 0) + 1,
      wins: (old.wins || 0) + Number(won),
      streak,
      bestStreak: Math.max(streak, old.bestStreak || 0),
      strongest: Math.max(old.strongest || 0, match.strongest || 0),
    };
    for (const key of ["shots", "connected", "hits", "outs"])
      next[key] = (old[key] || 0) + (match[key] || 0);
    penStats[id] = next;
  }
  return matchId
    ? {
        penStats,
        countedMatches: [matchId, ...(d.countedMatches || [])].slice(0, 50),
      }
    : { penStats };
}
