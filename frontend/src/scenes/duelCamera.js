import { Vector3, MathUtils } from "three";

export const introDuration = 3400;
const ease = (t, start, end) => MathUtils.smoothstep(t, start, end);

// Track from the far barrel to the near barrel, then rise above the pair.
export function duelCamera(cam, items, t, desired, aim) {
  const [near, far] = items;
  const cross = ease(t, 0.18, 0.5),
    rise = ease(t, 0.66, 1);
  const center = new Vector3(far[0], 9, far[1])
    .lerp(new Vector3(near[0], 9, near[1]), cross)
    .lerp(aim, rise);
  const yaw = 0.54 - 1.18 * t;
  const distance =
    Math.max(198, 336 / cam.aspect) * (1 + 0.14 * Math.sin(Math.PI * cross));
  const eye = new Vector3(
    Math.sin(yaw) * distance * 0.83,
    distance * (0.56 + 0.18 * Math.sin(Math.PI * cross)),
    Math.cos(yaw) * distance * 0.83,
  ).add(center);
  cam.position.lerpVectors(eye, desired, rise);
  cam.lookAt(center);
}

// Keep the same desk orbit for every lineup. Widen the framing when more
// barrels must fit, and swap the table dimensions on each quarter turn.
export function tableFraming(items, { near, far, seat, rotation, mode }, aspect, lockedYaw) {
  const mobile = aspect < 0.95;
  if (mode === "top") {
    const yaw = (mobile ? Math.PI / 2 : 0) + MathUtils.degToRad(rotation);
    const portrait = Math.abs(Math.sin(yaw)) > 0.5;
    return {
      yaw,
      aim: new Vector3(),
      tilt: 0.0001,
      distance: portrait ? Math.max(1580, 870 / aspect) : Math.max(970, 1500 / aspect),
    };
  }
  const [x, z] = items[near], [u, v] = items[far];
  const live = items.filter((p) => !p[9]);
  const spread = live.length > 2;
  const yaw = lockedYaw ?? (spread
    ? (seat === 1 ? Math.PI : 0) + (mobile ? Math.PI / 2 : 0)
    : Math.atan2(x - u, z - v));
  const tilt = spread ? 0.52 : mobile ? 0.93 : 0.79;
  const aim = new Vector3((x + u) / 2, 8, (z + v) / 2);
  let distance = Math.max(358 / aspect, 450, Math.hypot(u - x, v - z) * 1.34 + 250);
  if (spread) {
    const xs = live.map((p) => p[0]), zs = live.map((p) => p[1]);
    aim.set((Math.min(...xs) + Math.max(...xs)) / 2, 8, (Math.min(...zs) + Math.max(...zs)) / 2);
    distance = 450;
    const tan = Math.tan(MathUtils.degToRad(39 / 2));
    for (const [px, pz, angle] of live) {
      for (const end of [-103, 103]) {
        const dx = px + end * Math.cos(angle) - aim.x;
        const dz = pz + end * Math.sin(angle) - aim.z;
        const depth = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        distance = Math.max(distance, depth * Math.sin(tilt) + Math.max(
          Math.abs(across) / (tan * aspect * 0.92),
          Math.abs(depth) * Math.cos(tilt) / (tan * 0.64),
        ));
      }
    }
  }
  return { yaw, aim, tilt, distance };
}
