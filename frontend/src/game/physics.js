import { tune } from "../data/pens.js";
import { venues } from "../data/venues.js";
import Matter from "matter-js";
const { Engine, Body, Bodies, Composite } = Matter;
export function round(first, index, level, kit = [], venue = 0, mod = {}) {
  const shift = [0, 32, -28][index] + level * 12;
  const engine = Engine.create();
  engine.gravity.y = 0;
  const pens = [420, 180].map((y, i) => {
    const spec = tune(kit[i] ?? 0, i ? {} : mod);
    const p = Bodies.rectangle(
      300 + (i ? shift : -shift),
      y,
      spec.length,
      spec.width,
      {
        angle: i ? 0.12 + index * 0.12 : -0.33 + index * 0.24,
        frictionAir: (0.024 + spec.grip * 0.0002) * venues[venue].drag,
        restitution: 0.61,
        friction: spec.grip * 0.0056,
        chamfer: { radius: spec.width * 0.4 },
      },
    );
    p.spec = spec;
    Body.setCentre(
      p,
      {
        x: spec.balance * Math.cos(p.angle),
        y: spec.balance * Math.sin(p.angle),
      },
      true,
    );
    Body.setMass(p, spec.mass);
    Body.setInertia(p, spec.inertia);
    return p;
  });
  Composite.add(engine.world, pens);
  // Dry friction stops slow glides and spins without an abrupt velocity cutoff.
  Matter.Events.on(engine, "beforeUpdate", ({ delta }) => {
    for (const p of pens) {
      if (p.air) continue;
      const drag = (p.frictionAir * delta) / (1000 / 60);
      if (p.speed > 0) {
        const k = Math.max(0, 1 - (drag * 0.48) / p.speed);
        Body.setVelocity(p, { x: p.velocity.x * k, y: p.velocity.y * k });
      }
      if (p.angularSpeed > 0)
        Body.setAngularVelocity(
          p,
          Math.sign(p.angularVelocity) *
            Math.max(0, p.angularSpeed - drag * 0.012),
        );
    }
  });
  return { engine, pens, turn: first };
}
// Split a finite flick energy between translation and rotation about the center.
export function impulse(p, angle, power, offset) {
  const lever = offset * Math.sin(angle - p.angle);
  const radiusSquared = p.inertia / p.mass;
  // Shallow strikes slip along the barrel, particularly on smooth finishes.
  const slip =
    Math.pow(Math.cos(angle - p.angle), 4) * (1 - p.spec.grip / 110) * 0.44;
  const speed =
    ((1 - slip) * (12.8 * Math.sqrt(13 / p.mass) * Math.pow(power, 1.23))) /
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

export const desk = { width: 960, depth: 540 };
export function outside({ x, y }) {
  return (
    Math.abs(x - 300) > desk.width / 2 || Math.abs(y - 300) > desk.depth / 2
  );
}
export function fall(p) {
  p.air = (p.air || 0) + 1;
  const t = p.air;
  if (t === 1) {
    const side = Math.abs(p.position.x - 300) > desk.width / 2;
    const sign = Math.sign((side ? p.position.x : p.position.y) - 300);
    p.tip = -sign * (side ? Math.cos(p.angle) : Math.sin(p.angle));
    p.frictionAir = 0.002;
    const axis = side ? "x" : "y";
    Body.setVelocity(p, {
      ...p.velocity,
      [axis]: sign * Math.max(2.6, sign * p.velocity[axis]),
    });
  }
  // Accelerate from the edge, rebound twice, then settle on the floor.
  const rise =
    t < 43
      ? 394 + p.spec.width / 2 - 0.216 * t * t
      : t < 62
        ? 0.46 * (t - 43) * (62 - t)
        : t < 73
          ? 0.35 * (t - 62) * (73 - t)
          : 0;
  p.drop = 394 + p.spec.width / 2 - Math.max(0, rise);
  p.pitch =
    rise > 0
      ? p.tip * (t < 43 ? Math.sin((t / 43) * Math.PI) * 1.45 : -rise * 0.008)
      : 0;
  if (t === 43) p.frictionAir = 0.085;
  if (t === 43 || t === 62)
    Body.setVelocity(p, { x: p.velocity.x * 0.36, y: p.velocity.y * 0.36 });
}
