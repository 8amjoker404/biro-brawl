// Style, challenge line, preferred contact offset, power, and aim bias.
export const tactics = [
  ["Quick flick", "Catch me before the bell.", 12, 0.88, 0],
  ["Center strike", "One clean hit is enough.", 0, 0.97, 0],
  ["Wide spin", "Watch the cap, not the tip.", 54, 0.95, 0.12],
  ["Left hook", "I only need one corner.", -44, 0.98, -0.1],
  ["Soft touch", "Come a little closer.", 9, 0.78, 0.02],
  ["Power drive", "Better hold on to that pen.", -8, 1, 0],
  ["Backspin", "The second hit is the one to fear.", -56, 0.93, 0.09],
  ["Side swipe", "Leave me an inch. I dare you.", 42, 0.99, -0.13],
  ["Precision", "I know where you’ll land.", 2, 0.98, 0],
  ["Counterattack", "Your move. Make it count.", 24, 1, 0.04],
];
export function planShot(a, b, level, rank, random = Math.random) {
  const dx = a.x - b.x,
    dy = a.y - b.y;
  const tactic = tactics[rank];
  const [, , offset, power, bias] = tactic || ["", "", 0, 1, 0];
  const accuracy = tactic ? 1 - rank * 0.055 : 1;
  const distance = Math.hypot(dx, dy);
  const strength = tactic
    ? Math.min(1, power + (distance > 245 ? 0.1 : 0)) * [0.89, 0.96, 1][level]
    : [0.78, 0.9, 1][level];
  return [
    offset + (random() - 0.5) * [95, 58, 30][level] * (tactic ? 0.38 : 1),
    Math.atan2(dy, dx) +
      bias +
      (random() - 0.5) * [0.79, 0.42, 0.18][level] * accuracy,
    strength,
  ];
}
