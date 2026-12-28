import { drawBody, drawFittings } from "./stationery.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { tune, profile } from "../data/pens.js";
import { supports, contactShadow, deskY, floorY } from "./contact.js";
export function penModel(parent) {
  const root = new T.Group(),
    group = new T.Group(),
    shadow = contactShadow();
  root.add(group, shadow);
  parent.add(root);
  let previous = "";
  root.userData.build = (id, mod = {}) => {
    const key = JSON.stringify([id, mod]);
    if (previous === key) return;
    previous = key;
    const p = tune(id, mod);
    group.children.forEach((o) => {
      o.geometry.dispose();
      o.material.dispose();
    });
    group.clear();
    const { r, L, click, split, end } = profile(p),
      s = p.style;
    const trim = [
      "#c7d9f7",
      "#e9dfc4",
      "#191523",
      "#eae7cc",
      "#8a9abb",
      "#defcff",
      "#ffc673",
      "#ecc680",
    ][s];
    const coat = (color, roughness, metalness = 0) =>
      new T.MeshStandardMaterial({ color, roughness, metalness });
    const paint = coat(
      p.color,
      [0.23, 0.45, 0.38, 0.88, 0.47, 0.34, 0.25, 0.13][s],
      s === 6 ? 0.62 : s === 7 ? 0.24 : 0.04,
    );
    const metal = coat(trim, 0.24, 0.46),
      rubber = coat("#22242e", 0.83);
    const sides = [36, 32, 6, 24, 3, 36, 12, 48][s];
    function put(geo, mat, x, y = 0, z = 0) {
      const obj = new T.Mesh(geo, mat);
      obj.position.set(x, y, z);
      obj.castShadow = obj.receiveShadow = true;
      group.add(obj);
      return obj;
    }
    function part(a, b, r1, mat, r2 = r1, n = 32) {
      const obj = put(
        new T.CylinderGeometry(r2, r1, b - a, n),
        mat,
        (a + b) / 2,
      );
      obj.rotation.z = -Math.PI / 2;
      return obj;
    }
    if (p.type) drawBody(p, profile(p), part, put, coat, paint);
    else {
      if (click) {
        part(-L, -L + 6, r * 0.24, metal, r * 0.42);
        part(-L + 6, -L + 17, r * 0.42, metal, r * 0.91);
        part(-L + 17, split, r * 0.94, s === 3 ? rubber : paint, r, sides);
        part(end, L - 1, r * 0.59, metal);
        part(L - 2, L, r * 0.61, paint);
      } else {
        for (let i = 0; i < 5; i++) {
          const edge = (t) => r * (0.72 + 0.28 * Math.sqrt(1 - (1 - t) ** 2));
          part(
            -L + i * 0.6,
            -L + (i + 1) * 0.6,
            edge(i / 5),
            paint,
            edge((i + 1) / 5),
            sides,
          );
        }
        part(-L + 3, split, r, paint, r, sides);
        part(end, L, r * 0.86, paint, r * 0.79, sides);
      }
      const barrel =
        s === 0 || s === 5
          ? new T.MeshPhysicalMaterial({
              color: s === 0 ? "#d5eaff" : p.color,
              transparent: true,
              opacity: s === 0 ? 0.34 : 0.72,
              roughness: s === 0 ? 0.13 : 0.34,
              clearcoat: 1,
              clearcoatRoughness: 0.11,
              depthWrite: false,
              envMapIntensity: 1.4,
            })
          : paint;
      if (barrel !== paint) {
        part(split, end, r * 0.35, paint);
        part(end - 8, end, r * 0.4, metal);
        part(split, split + 4, r * 0.49, rubber);
      }
      part(
        split,
        end,
        r * (s === 7 ? 0.97 : 0.85),
        barrel,
        r * (s === 7 ? 0.64 : 0.84),
        sides,
      );
      part(split - 2, split, r * 1.015, metal, r * 1.015, sides);
      part(end - 2, end, r * 0.89, metal);
      const start = click ? end - 3 : -L + 7;
      const size = click ? 40 : split + L - 11;
      if (s !== 4) {
        const clip = s === 0 || s === 5 ? paint : metal;
        put(
          new RoundedBoxGeometry(size, 1.6, r * 0.65, 3, 0.72),
          clip,
          start + ((click ? -1 : 1) * size) / 2,
          r + 1.4,
        );
        put(
          new RoundedBoxGeometry(4, 5, r * 0.65, 2, 0.85),
          clip,
          start,
          r - 0.6,
        );
      }
      const count = 2 + (id % 5);
      if (s === 3 || click || p.wrap) {
        const a = -L + (click ? 18 : 8),
          b = split - 4;
        for (let k = 0; k < count + 4; k++) {
          const x = a + ((b - a) * k) / (count + 4);
          part(x, x + 1.6, r * 1.04, p.wrap ? rubber : s === 3 ? paint : metal);
        }
      } else
        for (let k = 0; k < count; k++)
          part(
            end - 8 - 3 * k,
            end - 7 - 3 * k,
            r * 0.88,
            s === 4 ? metal : paint,
            r * 0.88,
            sides,
          );
    }
    drawFittings(p, part, put, coat);
    mod.damage?.forEach((damage, i) => {
      if (!damage) return;
      const x = mod.damage.length === 4
        ? [-0.42, -0.14, 0.14, 0.42][i] * L
        : (i - 1) * L * 0.64;
      const partIds = mod.damage.length === 4 ? ["tail", "grip", "barrel", "tip"] : ["tail", "body", "tip"];
      const cracked = mod.crackedPart && partIds[i] === mod.crackedPart;
      const ink = coat("#111444", cracked ? 0.34 : 0.16);
      for (let k = 0; k < 4; k++) {
        const mark = part(x + k - 2, x + k - 1, r * 1.08, ink);
        mark.rotation.x = k * 0.32;
      }
      const blob = put(
        new T.SphereGeometry(1, 14, 9),
        ink,
        x,
        -r * 0.77,
        r * 0.5,
      );
      blob.scale.set(damage * (cracked ? 18 : 10), cracked ? 2.4 : 1.6, damage * (cracked ? 14 : 7));
    });
    const support = supports(group, p.balance);
    shadow.scale.set(p.length * 1.14, p.width * 3.2, 1);
    root.userData.place = (
      x,
      z,
      yaw,
      roll = 0,
      scale = 1,
      surface = deskY,
      lift = 0,
      pitch = 0,
      drop = 0,
    ) => {
      const { tilt, height } = support(roll);
      const flying = drop > 0;
      const landed = drop >= -floorY + r - 0.001;
      const angle = flying && !landed ? pitch : tilt + pitch;
      root.rotation.set(0, yaw, 0);
      root.scale.setScalar(scale);
      group.rotation.set(roll, 0, angle, "YZX");
      const y = flying
        ? Math.max(
            floorY + height + L * Math.abs(Math.sin(pitch)),
            height - drop,
          )
        : surface + scale * height + lift;
      root.position.set(x, y, z);
      shadow.visible = !flying && Math.abs(lift) < 18;
      if (shadow.visible) {
        shadow.position.y = (surface - y + 0.12) / scale;
        shadow.material.uniforms.strength.value =
          0.6 * (1 - Math.abs(lift) / 18);
        shadow.material.uniforms.bounds.value.set(
          surface < 0 ? 183 : 475,
          surface < 0 ? 1000 : 265,
        );
      }
    };
  };
  return root;
}
