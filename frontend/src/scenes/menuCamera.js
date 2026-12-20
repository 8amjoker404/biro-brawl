import * as T from "three";
export function menuCamera() {
  let clock = 0,
    progress = 0,
    workTime = 0;
  const positions = [
    [34, 56, -0.38],
    [-48, -56, 0.31],
    [172, -82, 1.15],
    [-211, 37, 0.72],
  ];
  return (cam, w, h, dt, open, reduced, customize) => {
    const portrait = w / h < 0.95;
    if (!reduced && !open) clock += dt * 0.127;
    const goal = open ? 1 : 0;
    progress = reduced
      ? goal
      : Math.min(
          1,
          Math.max(0, progress + ((open ? 1 : -1) * Math.min(0.22, dt)) / 1.16),
        );
    const t = progress * progress * (3 - 2 * progress);
    const theta = clock - 0.65;
    const range = portrait
      ? Math.max(545, (281 * h) / w)
      : 392 + 49 * Math.sin(clock * 1.45);
    const eye = new T.Vector3(
      Math.sin(theta) * range,
      range * (0.49 + 0.11 * Math.sin(clock * 1.7)),
      Math.cos(theta) * range,
    );
    const focus = new T.Vector3(0, 6, 0);
    const zoom = portrait
      ? Math.max(805, (526 * h) / w)
      : Math.max(700, (950 * h) / w);
    eye.lerp(new T.Vector3(0, zoom - 103, 565), t);
    eye.y += Math.sin(Math.PI * t) * 112;
    focus.lerp(new T.Vector3(0, -84, 405), t);
    workTime = reduced
      ? Number(customize)
      : T.MathUtils.clamp(
          workTime + ((customize ? 1 : -1) * Math.min(dt, 0.22)) / 0.84,
          0,
          1,
        );
    const work = T.MathUtils.smoothstep(workTime, 0, 1);
    const close = Math.max(285, ((portrait ? 313 : 485) * h) / w);
    const detail = new T.Vector3(0, 12, 94);
    const endEye = new T.Vector3(0.15, 0.78, 0.608)
      .normalize()
      .multiplyScalar(close)
      .add(detail);
    eye.lerp(endEye, work);
    eye.y += 90 * Math.sin(Math.PI * work);
    focus.lerp(detail, work);
    cam.position.copy(eye);
    cam.lookAt(focus);
    cam.setViewOffset(
      w,
      h,
      portrait ? 0 : -w * (0.2 - 0.03 * t),
      portrait ? h * (0.237 - 0.025 * t) : 0,
      w,
      h,
    );
    return {
      positions,
      progress: t,
      work,
      transitioning: workTime !== Number(customize),
    };
  };
}
