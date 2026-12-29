import { roster } from "../data/roster.js";
import { tune } from "../data/pens.js";
export function planShot(
  a,
  b,
  level,
  rank,
  random = Math.random,
  k = 0,
  history = {},
) {
  const r = roster[rank],
    { ai } = r;
  const own = tune(b.id ?? r.pen, b.mod ?? r.kit),
    target = tune(a.id ?? 0, a.mod);
  const dx = a.x - b.x,
    dy = a.y - b.y,
    distance = Math.hypot(dx, dy);
  const close = distance < 145,
    sign = k % 2 ? -1 : 1;
  let offset = ai.offset,
    lead = 0,
    power = ai.power;
  switch (rank) {
    case 0:
      offset += 35 * (random() - 0.5);
      break;
    case 1:
      lead = k % 3 ? sign * target.length * 0.18 : 0;
      break;
    case 2:
      offset = k % 2 ? 0 : ai.offset;
      break;
    case 3:
      offset = sign * (k % 3 ? ai.offset : 32);
      lead = -offset * 0.62;
      break;
    case 4:
      power = k % 3 === 1 ? 0.68 : ai.power;
      lead = ((-Math.sign(a.x - 300) * k) % 4) * 12;
      break;
    case 5:
      offset = 0;
      power = 1;
      break;
    case 6:
      offset = close ? 0 : sign * ai.offset;
      power = close ? 1 : 0.78;
      break;
    case 7:
      offset = [0, -38, 42, 12][k % 4];
      lead = -offset;
      break;
    case 8:
      offset = -(history?.offset ?? ai.offset) * 0.65 * sign;
      power = history?.power > 0.8 ? 0.95 : 1;
      lead = sign * (history?.offset || 14) * 0.5;
      break;
    case 9:
      offset = [0, 18, -24, 44, -48][k % 5];
      lead = sign * [0, 25, 46][k % 3];
      power = k % 4 === 3 ? 0.74 : 1;
      break;
  }
  // Origin is the centre of mass. Account for the opponent's actual barrel axis.
  const axis = a.angle || 0;
  const angle = Math.atan2(
    dy + (lead - target.balance) * Math.sin(axis),
    dx + (lead - target.balance) * Math.cos(axis),
  );
  const bound = own.length / 2 - 4;
  return [
    Math.max(-bound - own.balance, Math.min(bound - own.balance, offset)),
    angle + (random() - 0.5) * ai.error * [1.5, 1, 0.55, 0.28][level],
    Math.min(1, power + (distance > 180 ? 0.1 : 0)),
  ];
}
