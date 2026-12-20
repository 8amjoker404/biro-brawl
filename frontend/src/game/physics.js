import Matter from "matter-js";
const { Engine, Body, Bodies, Composite } = Matter;
export function round(first, index, level, kit = []) {
  const shift = [0, 32, -28][index] + level * 12;
  const engine = Engine.create();
  engine.gravity.y = 0;
  const pens = [420, 180].map((y, i) =>
    Bodies.rectangle(300 + (i ? shift : -shift), y, 158, 14, {
      angle: i ? 0.12 + index * 0.12 : -0.33 + index * 0.24,
      frictionAir: kit[i] === 6 ? 0.031 : 0.034,
      restitution: 0.61,
      friction: 0.28,
      chamfer: { radius: 6 },
    }),
  );
  pens.forEach((p, i) => {
    if (kit[i] === 5) Body.setInertia(p, p.inertia * 1.45);
  });
  Composite.add(engine.world, pens);
  return { engine, pens, turn: first };
}
// Split a finite flick energy between translation and rotation about the center.
export function impulse(p, angle, power, offset) {
  const lever = offset * Math.sin(angle - p.angle);
  const radiusSquared = p.inertia / p.mass;
  const speed =
    (12.8 * Math.pow(power, 1.23)) /
    Math.sqrt(1 + (lever * lever) / radiusSquared);
  return {
    x: Math.cos(angle) * speed,
    y: Math.sin(angle) * speed,
    spin: (speed * lever) / radiusSquared,
  };
}
export function shoot(s, shot) {
  const p = s.pens[s.turn];
  Body.setVelocity(p, { x: shot.x, y: shot.y });
  Body.setAngularVelocity(p, shot.spin);
  s.moving = true;
}
