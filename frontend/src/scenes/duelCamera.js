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
