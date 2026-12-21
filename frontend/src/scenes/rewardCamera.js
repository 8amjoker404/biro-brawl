import { linerY } from "./contact.js";
import { MathUtils, Vector3 } from "three";

// The same pen mesh travels from the desk into its slot in the open drawer.
export function rewardCamera(cam, pen, slot, t) {
  const open = MathUtils.smoothstep(t, 0.19, 0.78);
  const flight = MathUtils.smoothstep(t, 0.34, 0.91);
  const spin = MathUtils.smoothstep(t, 0, 0.9);
  const lift = Math.sin(Math.PI * flight);
  pen.userData.place(
    0,
    MathUtils.lerp(60, 424 - 31 + 65 * slot, flight),
    -0.54 * (1 - spin),
    Math.PI * 2 * spin,
    1 + 0.25 * lift + 0.04 * flight,
    linerY * flight,
    158 * lift,
    0.24 * lift,
  );
  const pos = pen.position;
  const focus = pos.clone().lerp(new Vector3(0, -88, 422), open * 0.7);
  const azimuth = 0.58 * (1 - open) - 0.34 * Math.sin(Math.PI * t);
  const tilt = 0.97 - 0.63 * open;
  const range = MathUtils.lerp(
    Math.max(225, 345 / cam.aspect),
    Math.max(615, 463 / cam.aspect),
    open,
  );
  cam.position
    .set(
      Math.sin(tilt) * Math.sin(azimuth),
      Math.cos(tilt),
      Math.sin(tilt) * Math.cos(azimuth),
    )
    .multiplyScalar(range)
    .add(focus);
  cam.lookAt(focus);
  return open;
}
