import * as T from "three";
import { exhibition } from "../game/exhibition";
export function menuCamera() {
  const simulate = exhibition();
  const center = new T.Vector3(),
    desired = new T.Vector3();
  let previous = -1,
    clock = 0;
  return (cam, w, h, dt) => {
    const { poses, series, time } = simulate(dt);
    clock += dt;
    const [[x, z], [u, v]] = poses;
    const portrait = w / h < 0.95;
    const yaw =
      [-0.44, 0.69, -0.9, 0.25][series % 4] + Math.sin(clock * 0.37) * 0.29;
    const elevation =
      0.59 + 0.16 * Math.sin(clock * 0.52) + 0.18 * Math.min(1, time / 3);
    const range = Math.max(
      portrait ? (355 * h) / w : 370,
      Math.hypot(x - u, z - v) * 1.24 + 169,
    );
    const ease = series === previous ? 1 - Math.exp(-dt * 4) : 1;
    center.lerp(desired.set((x + u) / 2, 8, (z + v) / 2), ease);
    desired
      .set(
        Math.sin(yaw) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(yaw) * Math.cos(elevation),
      )
      .multiplyScalar(range)
      .add(center);
    cam.position.lerp(desired, ease);
    cam.lookAt(center);
    cam.setViewOffset(
      w,
      h,
      portrait ? 0 : -w * 0.205,
      portrait ? h * 0.24 : 0,
      w,
      h,
    );
    previous = series;
    return poses;
  };
}
