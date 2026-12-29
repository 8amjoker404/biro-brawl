// Only feed consecutive animated frames. Aiming, pausing and hidden tabs are idle.
export function autoGraphics() {
  let tier = 0, previous, elapsed = 0, samples = 0, fastWindows = 0;
  function reset() {
    previous = undefined;
    elapsed = samples = fastWindows = 0;
  }
  function sample(now) {
    const delta = now - previous;
    previous = now;
    if (!(delta > 0) || delta > 300) {
      elapsed = samples = fastWindows = 0;
      return;
    }
    elapsed += delta;
    samples++;
    if (elapsed < 650) return;
    const average = elapsed / samples;
    elapsed = samples = 0;
    // Drop detail quickly, recover only after sustained headroom.
    if (average > 25 && tier < 2) {
      tier++;
      fastWindows = 0;
    } else if (average < 18 && tier > 0) {
      if (++fastWindows >= 4) {
        tier--;
        fastWindows = 0;
      }
    } else fastWindows = 0;
  }
  function settings(quality, compact, pixelRatio) {
    const level = quality === "Low" ? 2 : quality === "High" ? 0 : tier;
    const cap = level === 2 ? 0.85 : level === 1 ? (compact ? 0.95 : 1.05)
      : compact && quality !== "High" ? 1.15 : 1.6;
    return { density: Math.min(pixelRatio, cap), low: level === 2 };
  }
  return { sample, reset, settings };
}
