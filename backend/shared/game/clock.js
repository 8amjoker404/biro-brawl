// Real time in milliseconds, each simulation tick runs two 120 Hz solver steps.
// Clamp long background-tab gaps so returning to a match cannot skip a turn.
export function fixedClock(start) {
  let previous = start,
    accumulator = 0;
  const period = 1000 / 60;
  return (now, simulate, rate = 1) => {
    accumulator += Math.min(150, Math.max(0, now - previous)) * rate;
    previous = now;
    while (accumulator + 1e-8 >= period) {
      accumulator = Math.max(0, accumulator - period);
      if (simulate() === false) return 1;
    }
    return accumulator / period;
  };
}
