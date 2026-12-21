import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { artwork, timber } from "./surfaces";
import * as T from "three";
import { penModel } from "./penModel";
export function drawer(world, box) {
  const tray = new T.Group();
  world.add(tray);
  const grain = artwork(1536, 384, (g) => {
    g.fillStyle = "#81452c";
    g.fillRect(0, 0, 1536, 384);
    for (let i = 0; i < 1250; i++) {
      g.strokeStyle = i % 2 ? "#240f0920" : "#ffc18a22";
      const y = i * 0.31;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(
        390,
        y + 12 * Math.sin(y * 0.18),
        812,
        y - 8 * Math.sin(y * 0.18),
        1536,
        y,
      );
      g.stroke();
    }
  });
  const walnut = timber(grain, 0.38),
    brass = new T.MeshStandardMaterial({
      color: "#d9ad68",
      metalness: 0.76,
      roughness: 0.28,
    });
  function bevel(w, h, d, mat, x, y, z, r = 2) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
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
    new T.MeshStandardMaterial({ color: "#976c45", roughness: 0.94 }),
    0,
    -104,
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
  const slots = Array.from({ length: 3 }, () => penModel(tray));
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
    const start = Math.max(0, Math.min(index - 1, ids.length - 3));
    slots.forEach((slot, i) => {
      const n = reserved
        ? ids[i + start]
        : i === 1
          ? id
          : ids.length < 2 || (i === 0 && ids.length === 2)
            ? undefined
            : ids[(index + i - 1 + ids.length) % ids.length];
      slot.visible = n !== undefined && progress > 0 && !(reserved && n === id);
      if (!slot.visible) return;
      slot.userData.build(n, mods[n]);
      const active = n === id;
      slot.position.set(0, active ? -86 : -96, -31 + i * 65);
      if (active) {
        slot.position.lerp(new T.Vector3(0, 10, 94 - tray.position.z), work);
        slot.position.y += 122 * Math.sin(work * Math.PI);
      }
      slot.scale.setScalar(active ? 1 + 0.32 * (1 - work) : 1);
      slot.rotation.set(
        active ? rot + angle : 0,
        active ? -0.045 - 0.26 * work : 0,
        0,
        "YXZ",
      );
    });
    return progress > 0 && !reserved && !reduced;
  };
}
