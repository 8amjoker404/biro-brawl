import { tune } from "../data/pens.js";
import { venues } from "../data/venues.js";
import Matter from "matter-js";
const { Engine, Body, Bodies, Composite } = Matter;
export const braking = 2.5;
const launchSpeed = 18.6870222 * 0.98 ** 2;
// Human input is kept on the familiar 10–100% scale. A smooth response curve
// makes every step useful: low forces can reposition, while the top end still
// has enough impulse for decisive collisions and ring-outs.
export function forceResponse(power) {
  const force = Math.max(0, Math.min(1, power));
  if (force === 0) return 0;
  const level = 0.1 + force * 0.9;
  return level * level * (3 - 2 * level);
}
export function flickPower(distance, width, height) {
  const travel = Math.max(72, Math.min(112, height * 0.15, width * 0.32));
  return Math.max(0, Math.min(1, (distance - 3) / (travel - 3)));
}
export function openingPose(side, index, level) {
  const shift = [0, 32, -28][index % 3] + level * 12;
  return {
    x: side ? 420 : 180,
    y: 300 + (side ? -28 - shift : 28 + shift),
    angle: side ? -((90 - 28) * Math.PI) / 180 : -((90 + 23) * Math.PI) / 180,
  };
}
export const airDrag = (spec, venue) =>
  (0.018 + spec.grip * 0.00013) * venues[venue].drag;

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
  const engine = Engine.create();
  engine.gravity.y = 0;
  const positions = lineup ?? [0, 1].map((side) => openingPose(side, index, level));
  const pens = positions.map((item, i) => {
    const spec = tune(
      item?.id ?? kit[i] ?? 0,
      item?.mod ?? (i ? rivalKit : mod),
    );
    const r = spec.width / 2;
    // A single rounded collision body avoids the tiny seams and corners that
    // made compound pen sections catch on each other during glancing contacts.
    const p = Bodies.rectangle(0, 0, spec.length, spec.width, {
      chamfer: { radius: Math.min(r * 0.35, 3) },
      frictionAir: airDrag(spec, venue),
      restitution: 0.62 - spec.grip * 0.0012,
      friction: Math.max(0.02, Math.min(0.18, spec.grip * 0.0018)),
      frictionStatic: 0.08,
    });
    p.spec = spec;
    // Matter's body position is the true COM. Its rectangle is offset from
    // that point by the pen's capward COM offset.
    p.comOffset = spec.comOffset;
    Body.setCentre(p, { x: p.comOffset, y: 0 });
    Body.setPosition(p, { x: item.x, y: item.y });
    Body.setAngle(p, item.angle);
    p.roll = item.roll || 0;
    // Mass/inertia stay tied to the selected pen and its installed parts.
    Body.setMass(p, spec.mass);
    Body.setInertia(p, Math.max(spec.inertia, spec.mass * spec.width * spec.width / 8));
    p.parts.slice(1).forEach((part) => {
      Body.setMass(part, spec.mass);
      Body.setInertia(part, Math.max(spec.inertia, spec.mass * spec.width * spec.width / 8));
    });
    return p;
  });
  Composite.add(engine.world, pens);
  // Dry friction stops slow glides and spins without an abrupt velocity cutoff.
  Matter.Events.on(engine, "beforeUpdate", ({ delta }) => {
    for (const p of pens) {
      if (p.air) continue;
      const edge = edgeInfo(p);
      p.edge = edge;
      const cross =
        p.velocity.y * Math.cos(p.angle) - p.velocity.x * Math.sin(p.angle);
      const rollable = [0, 1, 5, 6, 7].includes(p.spec.style) && !p.spec.wrap;
      const drag = (p.frictionAir * delta) / (1000 / 60);
      const rolling = rollable ? cross * (1 - p.spec.grip / 100) : 0;
      p.roll = (p.roll || 0) + (rolling * delta * 0.06) / p.spec.width;
      // Increase friction only near rest on fully supported barrels.
      // Keep normal sliding friction during close saves.
      const settling = edge.support >= 0.98
        ? Math.max(0, 1 - Math.max(p.speed / 0.55, p.angularSpeed / 0.006))
        : 0;
      const resistance =
        braking * (1 + settling) * (1 - (0.12 * Math.abs(rolling)) / Math.max(0.01, p.speed));
      if (p.speed > 0) {
        const k = Math.max(0, 1 - (drag * resistance) / p.speed);
        Body.setVelocity(p, { x: p.velocity.x * k, y: p.velocity.y * k });
      }
      if (p.angularSpeed > 0)
        Body.setAngularVelocity(
          p,
          Math.sign(p.angularVelocity) *
            Math.max(0, p.angularSpeed - drag * 0.026 * (1 + settling)),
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
    Math.pow(Math.cos(angle - p.angle), 4) * (1 - p.spec.grip / 110) * 0.24;
  const balanceControl = Math.max(
    0.92,
    Math.min(1.08, 1 + p.spec.balance / p.spec.length * 0.28),
  );
  const gripTransfer = 0.96 + (p.spec.grip / 100) * 0.08;
  const speed =
    ((1 - slip) *
      (launchSpeed * Math.sqrt(13 / p.mass) * forceResponse(power) * balanceControl * gripTransfer)) /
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

export const desk = { width: 960, depth: 540, rimRadius: 4.5 };
// The level surface ends where the rounded lip starts.
const flatWidth = desk.width / 2 - desk.rimRadius;
const flatDepth = desk.depth / 2 - desk.rimRadius;
const deskBounds = {
  left: 300 - flatWidth,
  right: 300 + flatWidth,
  top: 300 - flatDepth,
  bottom: 300 + flatDepth,
};
const polygonArea = (points) => {
  if (points.length < 3) return 0;
  return Math.abs(points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point.x * next.y - next.x * point.y;
  }, 0)) / 2;
};
function clipAt(points, axis, bound, greater) {
  if (!points.length) return [];
  const output = [];
  const inside = (point) => greater ? point[axis] >= bound : point[axis] <= bound;
  let previous = points[points.length - 1];
  for (const current of points) {
    const currentInside = inside(current),
      previousInside = inside(previous);
    if (currentInside !== previousInside) {
      const t = (bound - previous[axis]) / (current[axis] - previous[axis]);
      output.push({
        x: previous.x + (current.x - previous.x) * t,
        y: previous.y + (current.y - previous.y) * t,
      });
    }
    if (currentInside) output.push(current);
    previous = current;
  }
  return output;
}
function supportRatio(vertices, spec) {
  const fullArea = polygonArea(vertices) || spec.length * spec.width;
  let supported = vertices;
  supported = clipAt(supported, "x", deskBounds.left, true);
  supported = clipAt(supported, "x", deskBounds.right, false);
  supported = clipAt(supported, "y", deskBounds.top, true);
  supported = clipAt(supported, "y", deskBounds.bottom, false);
  return Math.max(0, Math.min(1, polygonArea(supported) / fullArea));
}
export function edgeInfo(p) {
  if (p.air) return { available: false, support: 0, danger: 1, inward: { x: 0, y: 0 } };
  const vertices = p.vertices || (() => {
    const axis = p.angle || 0,
      c = Math.cos(axis),
      s = Math.sin(axis),
      halfL = p.spec.length / 2,
      halfW = p.spec.width / 2;
    // Clipping and area both require the corners in perimeter order.
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([along, across]) => ({
      // Body.position is the COM; geometry is offset toward the cap.
      x: p.x + (along * halfL - (p.comOffset ?? p.spec.comOffset ?? p.spec.balance)) * c - across * halfW * s,
      y: p.y + (along * halfL - (p.comOffset ?? p.spec.comOffset ?? p.spec.balance)) * s + across * halfW * c,
    }));
  })();
  const support = supportRatio(vertices, p.spec);
  const center = p.position || p;
  // For a Matter body, position is already the world-space COM. For state
  // poses, x/y use that same COM convention and the offset above only locates
  // the pen's ends for edge recovery hints.
  const distances = [
    { d: center.x - deskBounds.left, x: 1, y: 0 },
    { d: deskBounds.right - center.x, x: -1, y: 0 },
    { d: center.y - deskBounds.top, x: 0, y: 1 },
    { d: deskBounds.bottom - center.y, x: 0, y: -1 },
  ].sort((a, b) => a.d - b.d);
  const edge = distances[0];
  // At a corner gravity acts around the nearest supported point on both axes.
  const dx = Math.max(deskBounds.left, Math.min(center.x, deskBounds.right)) - center.x;
  const dy = Math.max(deskBounds.top, Math.min(center.y, deskBounds.bottom)) - center.y;
  const overhang = Math.hypot(dx, dy);
  const comInside = !unsupported(p);
  const nearEdges = distances.filter((item) => item.d <= p.spec.width * 1.7);
  const inwardX = nearEdges.reduce((sum, item) => sum + item.x, 0),
    inwardY = nearEdges.reduce((sum, item) => sum + item.y, 0),
    inwardLength = Math.hypot(inwardX, inwardY) || 1;
  const danger = Math.max(0, Math.min(1, (p.spec.width * 2.8 - edge.d) / (p.spec.width * 2.8)));
  return {
    available: comInside && support < 0.99,
    support,
    supportPercent: Math.round(support * 100),
    comInside,
    com: { x: center.x, y: center.y },
    danger,
    inward: { x: inwardX / inwardLength, y: inwardY / inwardLength },
    nearestInward: overhang ? { x: dx / overhang, y: dy / overhang } : { x: edge.x, y: edge.y },
    edge: edge.d,
  };
}
// The balance point already includes the mass and location of installed parts.
// The area hanging over the desk is only a visual cue.
export function unsupported(p) {
  const { x, y } = p.position || p;
  return Math.abs(x - 300) >= flatWidth || Math.abs(y - 300) >= flatDepth;
}
export function outside({ x, y }) {
  return (
    Math.abs(x - 300) > desk.width / 2 || Math.abs(y - 300) > desk.depth / 2
  );
}

export function bankAtRim(p, restitution = 0.84) {
  let x = p.position.x,
    y = p.position.y,
    vx = p.velocity.x,
    vy = p.velocity.y,
    banked = false;
  if (x < 300 - desk.width / 2) {
    x = 300 - desk.width / 2;
    vx = Math.abs(vx) * restitution;
    banked = true;
  } else if (x > 300 + desk.width / 2) {
    x = 300 + desk.width / 2;
    vx = -Math.abs(vx) * restitution;
    banked = true;
  }
  if (y < 300 - desk.depth / 2) {
    y = 300 - desk.depth / 2;
    vy = Math.abs(vy) * restitution;
    banked = true;
  } else if (y > 300 + desk.depth / 2) {
    y = 300 + desk.depth / 2;
    vy = -Math.abs(vy) * restitution;
    banked = true;
  }
  if (!banked) return false;
  Body.setPosition(p, { x, y });
  Body.setVelocity(p, { x: vx, y: vy });
  Body.setAngularVelocity(p, p.angularVelocity * 0.88);
  return true;
}

function tipAtLip(p, gravity) {
  const { x, y } = p.fallAxis;
  const along = x * Math.cos(p.angle) + y * Math.sin(p.angle);
  const across = y * Math.cos(p.angle) - x * Math.sin(p.angle);
  const radius = p.spec.width / 2;
  const distance = Math.max(0, (p.position.x - 300) * x + (p.position.y - 300) * y
    - flatWidth * Math.abs(x) - flatDepth * Math.abs(y));
  const innerEnd = p.spec.length / 2 + Math.sign(along) * p.spec.balance;
  const reach = innerEnd * Math.abs(along) * Math.cos(p.pitch);
  if (distance >= reach + radius || reach < 0) {
    p.onLip = false;
    return;
  }

  // A small minimum lever lets a pen balanced exactly on the lip tip over.
  const lever = Math.max(0.25, distance);
  const inertia = p.inertia / p.mass + lever * lever;
  p.pitchRate -= gravity * lever * along / inertia;
  const rollSlope = Math.min(1, lever / (radius + desk.rimRadius));
  p.roll += across * gravity * rollSlope / radius;
  const pitch = p.pitch + p.pitchRate;
  if (p.air > 1) {
    const slide = gravity * Math.min(1, Math.abs(Math.sin(pitch)) + across * across * rollSlope);
    Body.setVelocity(p, {
      x: p.velocity.x + x * slide,
      y: p.velocity.y + y * slide,
    });
  }
  // Limit descent while part of the pen is still resting on the desk.
  const tiltDrop = distance * Math.abs(Math.tan(pitch)) / Math.max(Math.abs(along), 0.01);
  const rollDrop = (radius + desk.rimRadius) * (1 - Math.sqrt(1 - rollSlope ** 2));
  p.vertical = Math.min(p.vertical, Math.max(0, tiltDrop + across * across * rollDrop - p.drop));
}

export function fall(p) {
  const gravity = 0.44;
  p.impact = 0;
  if (!p.air) {
    const edge = edgeInfo(p);
    const { x, y } = edge.nearestInward;
    p.fallAxis = { x: -x, y: -y };
    p.pitchRate = 0;
    p.pitch = 0;
    p.vertical = 0;
    p.drop = 0;
    p.frictionAir = 0.002;
    p.onLip = !edge.comInside && edge.support > 0;
  }
  p.air = (p.air || 0) + 1;
  if (p.landed) return;
  p.vertical += gravity;
  if (p.bounced) {
    p.pitch *= 0.78;
  } else {
    // A reaction force at the lip tips the unsupported end down. Once the
    // barrel clears the desk, gravity no longer adds angular momentum.
    if (p.onLip) tipAtLip(p, gravity);
    p.pitch += p.pitchRate;
  }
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
