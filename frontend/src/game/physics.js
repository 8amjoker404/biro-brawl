import { profile, tune } from "../data/pens.js";
import { venues } from "../data/venues.js";
import Matter from "matter-js";
const { Engine, Body, Bodies, Composite } = Matter;
export const braking = 1.65;
// Human input is kept on the familiar 10–100% scale. A smooth response curve
// makes every step useful: low forces can reposition, while the top end still
// has enough impulse for decisive collisions and ring-outs.
export function forceResponse(power) {
  const force = Math.max(0, Math.min(1, power));
  if (force === 0) return 0;
  const level = 0.1 + force * 0.9;
  return level * level * (3 - 2 * level);
}
export function round(
  first,
  index,
  level,
  kit = [],
  venue = 0,
  mod = {},
  lineup,
  rivalKit = {},
) {
  const shift = [0, 32, -28][index] + level * 12;
  const engine = Engine.create();
  engine.gravity.y = 0;
  const pens = (lineup?.map((p) => p.y) ?? [420, 180]).map((y, i) => {
    const item = lineup?.[i];
    const spec = tune(
      item?.id ?? kit[i] ?? 0,
      item?.mod ?? (i ? rivalKit : mod),
    );
    const { r, sections } = profile(spec);
    const parts = sections.map(([a, b, u, v]) => {
      const points = [
        { x: a, y: -u * r },
        { x: b, y: -v * r },
        { x: b, y: v * r },
        { x: a, y: u * r },
      ];
      const center = Matter.Vertices.centre(points);
      return Bodies.fromVertices(center.x, 0, points);
    });
    const p = Body.create({
      parts,
      frictionAir: (0.021 + spec.grip * 0.00016) * venues[venue].drag,
      restitution: 0.72 - spec.grip * 0.003,
      friction: spec.grip * 0.004,
    });
    p.spec = spec;
    Body.setCentre(p, { x: spec.balance, y: 0 });
    Body.setPosition(p, { x: item?.x ?? 300 + (i ? shift : -shift), y });
    Body.setAngle(
      p,
      item?.angle ?? (i ? 0.12 + index * 0.12 : -0.33 + index * 0.24),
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
      const cross =
        p.velocity.y * Math.cos(p.angle) - p.velocity.x * Math.sin(p.angle);
      const rollable = [0, 1, 5, 6, 7].includes(p.spec.style) && !p.spec.wrap;
      const drag = (p.frictionAir * delta) / (1000 / 60);
      const rolling = rollable ? cross * (1 - p.spec.grip / 100) : 0;
      p.roll = (p.roll || 0) + (rolling * delta * 0.06) / p.spec.width;
      const resistance =
        braking * (1 - (0.12 * Math.abs(rolling)) / Math.max(0.01, p.speed));
      if (p.speed > 0) {
        const k = Math.max(0, 1 - (drag * resistance) / p.speed);
        Body.setVelocity(p, { x: p.velocity.x * k, y: p.velocity.y * k });
      }
      if (p.angularSpeed > 0)
        Body.setAngularVelocity(
          p,
          Math.sign(p.angularVelocity) *
            Math.max(0, p.angularSpeed - drag * 0.026),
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
  const balanceControl = Math.max(
    0.9,
    Math.min(1.1, 1 + Math.abs(p.spec.balance) / p.spec.length * 0.35),
  );
  const gripTransfer = 0.94 + (p.spec.grip / 100) * 0.12;
  const speed =
    ((1 - slip) *
      (15.2 * Math.sqrt(13 / p.mass) * forceResponse(power) * balanceControl * gripTransfer)) /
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
  p.impact = 0;
  if (p.air === 1) {
    const side = Math.abs(p.position.x - 300) > desk.width / 2,
      axis = side ? "x" : "y";
    const sign = Math.sign(p.position[axis] - 300);
    const along = sign * (side ? Math.cos(p.angle) : Math.sin(p.angle));
    p.pitchRate = -along * (0.045 + 0.002 * p.speed);
    p.pitch = 0;
    p.vertical = 0;
    p.drop = 0;
    p.frictionAir = 0.002;
    Body.setVelocity(p, {
      ...p.velocity,
      [axis]:
        sign * Math.max(1.3 + Math.abs(along) * 2, sign * p.velocity[axis]),
    });
  }
  if (p.landed) return;
  if (p.bounced) {
    p.pitch *= 0.78;
  } else p.pitch += p.pitchRate;
  p.vertical += 0.44;
  p.drop += p.vertical;
  const floor = 394 + p.spec.width / 2;
  const reach = (Math.abs(Math.sin(p.pitch)) * p.spec.length) / 2;
  if (p.drop + reach >= floor) {
    p.drop = floor - reach;
    p.impact = Math.abs(p.vertical);
    p.vertical = -p.impact * (0.31 - p.spec.grip * 0.001);
    p.bounced = true;
    Body.setVelocity(p, { x: p.velocity.x * 0.33, y: p.velocity.y * 0.33 });
    Body.setAngularVelocity(p, p.angularVelocity * 0.35);
    p.frictionAir = 0.14;
    if (p.impact < 1.7 && reach < 2) {
      p.landed = true;
      p.drop = floor;
      p.pitch = 0;
    }
  }
}
