import { MathUtils, Vector3 } from "three";

// The same pen mesh travels from the desk into its slot in the open drawer.
export function rewardCamera(cam, pen, slot, t) {
  const open = MathUtils.smoothstep(t, 0.19, 0.78);
  const flight = MathUtils.smoothstep(t, 0.34, 0.91);
  const spin = MathUtils.smoothstep(t, 0, 0.9);
  const lift = Math.sin(Math.PI * flight);
  const landing = new Vector3(0, -96, 424 - 31 + 65 * slot);
  const pos = new Vector3(0, pen.userData.radius, 60).lerp(landing, flight);
  pos.y += 158 * lift;
  pen.position.copy(pos);
  pen.rotation.set(Math.PI * 2 * spin, -0.54 * (1 - spin), 0.24 * lift, "YZX");
  pen.scale.setScalar(1 + 0.25 * lift + 0.04 * flight);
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
