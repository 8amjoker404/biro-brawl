import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { edgeOcclusion, woodUV } from "./surfaces";
import * as T from "three";
import { linerY } from "./contact";
import { penModel } from "./penModel";
export function drawer(world, box, wood) {
  const tray = new T.Group();
  world.add(tray);
  const walnut = wood.material(),
    brass = new T.MeshStandardMaterial({
      color: "#d9ad68",
      metalness: 0.76,
      roughness: 0.28,
    });
  function bevel(w, h, d, mat, x, y, z, r = 2) {
    const geo = new RoundedBoxGeometry(w, h, d, 3, r);
    if (mat === walnut) woodUV(geo, w, h, d);
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    tray.add(mesh);
    return mesh;
  }
  bevel(396, 12, 324, walnut, 0, -111, 0);
  bevel(
    370,
    2,
    306,
    new T.MeshStandardMaterial({
      color: "#976c45",
      roughness: 0.94,
      aoMap: edgeOcclusion(0.92),
    }),
    0,
    linerY - 1,
    0,
    0.65,
  );
  for (const side of [-1, 1]) bevel(13, 87, 322, walnut, 191 * side, -68, 0);
  bevel(396, 90, 13, walnut, 0, -69, -157);
  bevel(410, 96, 19, walnut, 0, -72, 164, 4);
  bevel(389, 74, 5, walnut, 0, -72, 175, 2);
  bevel(124, 9, 10, brass, 0, -71, 197, 4);
  for (const x of [-54, 54]) {
    bevel(22, 30, 4, brass, x, -71, 179);
    bevel(10, 11, 20, brass, x, -71, 189, 3);
    for (const y of [-81, -61]) {
      bevel(4, 4, 2, brass, x, y, 182, 1);
      bevel(
        2.7,
        0.65,
        0.6,
        new T.MeshStandardMaterial({ color: "#392408" }),
        x,
        y,
        183,
        0.2,
      );
    }
  }
  const decorStart = tray.children.length;
  for (let i = 0; i < 6; i++)
    box(
      128,
      2,
      69,
      i === 5 ? "#ffdb90" : "#efdfbb",
      -91 + i * 0.75,
      -103 + i * 2,
      -111,
      tray,
    );
  for (let i = 0; i < 3; i++)
    box(53 - i * 8, 1, 1.8, "#6f5832", -107, -91, -119 + i * 6, tray);
  const ball = new T.Mesh(
    new T.SphereGeometry(31, 32, 18),
    new T.MeshStandardMaterial({ color: "#c42528", roughness: 0.32 }),
  );
  ball.position.set(128, -74, -109);
  ball.castShadow = true;
  tray.add(ball);
  ball.add(
    new T.Mesh(
      new T.TorusGeometry(31, 1.1, 6, 36),
      new T.MeshStandardMaterial({ color: "#f9dfcc" }),
    ),
  );
  ball.rotation.set(0.44, 0.15, -0.41);
  const decor = tray.children.slice(decorStart);
  const slots = Array.from({ length: 8 }, () => penModel(tray));
  let angle = 0,
    lastTime = 0,
    previousRot = 0,
    manualUntil = 0;
  return (
    progress,
    id,
    ids,
    mods,
    rot,
    reduced,
    reserved = false,
    work = 0,
  ) => {
    const now = performance.now();
    if (rot !== previousRot) manualUntil = now + 2400;
    previousRot = rot;
    if (progress > 0 && !reserved && !reduced && now > manualUntil && lastTime)
      angle += Math.min(120, now - lastTime) * 0.00084;
    lastTime = progress > 0 ? now : 0;
    tray.position.z = 101 + progress * 323;
    const index = ids.indexOf(id);
    const grid = !reserved && ids.length > 1;
    decor.forEach((obj) => (obj.visible = !grid));
    const start = reserved
      ? Math.max(0, Math.min(index - 1, ids.length - 3))
      : Math.floor(Math.max(0, index) / 8) * 8;
    const count = Math.min(8, ids.length - start);
    const cols = Math.ceil(count / 2);
    slots.forEach((slot, i) => {
      const n = reserved && i >= 3 ? undefined : ids[start + i];
      slot.visible = n !== undefined && progress > 0 && !(reserved && n === id);
      if (!slot.visible) return;
      slot.userData.build(n, mods[n]);
      const active = n === id;
      const t = active ? work : 0;
      const row = i < cols ? 0 : 1;
      const width = row ? count - cols : cols;
      const x = grid
        ? ((i % cols) - (width - 1) / 2) * Math.min(90, 315 / cols)
        : 0;
      const z = grid ? (row ? 68 : -68) : reserved ? -31 + i * 65 : 34;
      const scale = grid ? (active ? 0.72 : 0.62) : active ? 1.32 : 1;
      slot.userData.place(
        x * (1 - t),
        T.MathUtils.lerp(z, 94 - tray.position.z, t),
        T.MathUtils.lerp(grid ? 1.28 : 0, -0.3, t),
        active ? rot + angle : 0,
        T.MathUtils.lerp(scale, 1, t),
        linerY * (1 - t),
        122 * Math.sin(t * Math.PI),
        0,
        0,
        tray.position.z * (1 - t),
      );
    });
    return progress > 0 && !reserved && !reduced;
  };
}
