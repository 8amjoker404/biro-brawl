// Presentation runs on the recorded 60 Hz timeline, independent of the solver.
export function playbackRate(movie, tick, reduced) {
  if (movie.replay) return 0.72;
  if (reduced || movie.state.winner == null) return 1;
  const out = movie.events.findLast((event) => event.type === "out");
  if (!out) return 1;
  const distance = Math.abs(tick - out.tick);
  return 1 - 0.48 * Math.max(0, Math.min(1, (16 - distance) / 8));
}

export function shotFocus(movie, tick) {
  const event = movie.events.findLast(
    (e) =>
      e.tick <= tick &&
      (e.type === "out" || (e.type === "hit" && e.speed > 5.6)),
  );
  const age = tick - (event?.tick ?? 0);
  const knockout = event?.type === "out";
  const duration = knockout ? 38 : 24;
  if (!event || age >= duration) return;
  return {
    index: event.index ?? event.target,
    weight: (knockout ? 0.42 : 0.2) * Math.sin((Math.PI * age) / duration),
  };
}
