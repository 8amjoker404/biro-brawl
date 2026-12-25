import { profile, tune } from "../data/pens.js";
import { airDrag, braking, flickPower, impulse } from "./physics.js";
import { owns } from "./competition.js";

// The nearest owned barrel wins when two touch targets overlap.
export function gripAt(state, scene, e) {
  const point = scene.point(e);
  let nearest = e.pointerType === "touch" ? 38 : 20;
  let grip;
  state.pieces.forEach((p, index) => {
    if (!owns(state, index)) return;
    const spec = tune(p.id, p.mod);
    const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
    const offset = Math.max(spec.front - spec.balance, Math.min(
      spec.rear - spec.balance,
      (point.x - p.x) * dx + (point.y - p.y) * dy,
    ));
    const anchor = scene.project(p.x + offset * dx, p.y + offset * dy);
    const distance = Math.hypot(anchor.x - e.clientX, anchor.y - e.clientY);
    if (distance > nearest) return;
    nearest = distance;
    grip = { index, offset, x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  return grip;
}

export function pullShot(scene, grip, e, width, height) {
  const dx = grip.x - e.clientX, dy = grip.y - e.clientY;
  const distance = Math.hypot(dx, dy);
  // Cast a short ray to avoid perspective distortion near the horizon.
  const a = scene.point({ clientX: grip.x, clientY: grip.y });
  const b = scene.point({ clientX: grip.x + dx * 0.2, clientY: grip.y + dy * 0.2 });
  return {
    index: grip.index,
    offset: grip.offset,
    angle: distance < 3 ? (grip.index % 2 ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(b.y - a.y, b.x - a.x),
    power: flickPower(distance, width, height),
  };
}

export function guideLine(state, scene, { index, offset, angle, power }) {
    const piece = state.pieces[index];
    const spec = tune(piece.id, piece.mod);
    const p = { ...spec, spec, position: piece, angle: piece.angle };
    const drag = airDrag(spec, state.venue) * state.drag / 2;
    const x = p.position.x + offset * Math.cos(p.angle),
      y = p.position.y + offset * Math.sin(p.angle);
    // Follow the impulse ray back to the barrel surface. This leaves its torque unchanged.
    const normal = Math.abs(Math.sin(angle - p.angle));
    const along = Math.cos(angle - p.angle);
    const endRoom =
      along > 0
        ? offset + p.spec.balance - p.spec.front
        : p.spec.rear - offset - p.spec.balance;
    const { sections, r } = profile(p.spec);
    const axial = offset + p.spec.balance;
    const radius = sections.reduce(
      (max, [a, b, u, v]) =>
        axial < a || axial > b
          ? max
          : Math.max(max, r * (u + ((v - u) * (axial - a)) / (b - a))),
      0,
    );
    const depth = Math.min(
      radius / Math.max(0.01, normal),
      Math.max(0, endRoom) / Math.max(0.01, Math.abs(along)),
    );
    const a = scene.project(
        x - depth * Math.cos(angle),
        y - depth * Math.sin(angle),
      ),
      b = scene.project(
        x + Math.cos(angle) * 110,
        y + Math.sin(angle) * 110,
      );
    const shot = impulse(p, angle, power, offset);
    const speed = Math.hypot(shot.x, shot.y);
    let remaining = speed,
      travel = 0;
    const trail = [];
    for (let i = 1; i <= 32 && remaining > 0.22; i++) {
      remaining = Math.max(0, remaining - drag * braking) * (1 - drag);
      travel += remaining / (2 * speed);
      if (i % 3 === 0)
        trail.push(
          scene.project(
            p.position.x + shot.x * travel,
            p.position.y + shot.y * travel,
          ),
        );
    }
    return {
      trail,
      sx: a.x,
      sy: a.y,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      power,
      shot,
    };
  }
