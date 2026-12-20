import * as T from "three";
import { tune } from "../data/pens";
export function penModel(parent) {
  const group = new T.Group();
  parent.add(group);
  let previous = "";
  group.userData.build = (id, mod = {}) => {
    const p = tune(id, mod),
      key = [id, p.color, p.wrap, p.weight].join("/");
    if (previous === key) return;
    previous = key;
    group.children.forEach((o) => {
      o.geometry.dispose();
      o.material.dispose();
    });
    group.clear();
    const r = p.width / 2,
      L = p.length / 2,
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
    const click = [1, 3, 6].includes(s);
    const split = -L + [0.77, 0.54, 0.66, 0.65, 0.81, 0.62, 0.56, 0.73][s] * L;
    const end = L - (click ? 10 : 5);
    if (click) {
      part(-L, -L + 6, r * 0.24, metal, r * 0.42);
      part(-L + 6, -L + 17, r * 0.42, metal, r * 0.91);
      part(-L + 17, split, r * 0.94, s === 3 ? rubber : paint, r, sides);
      part(end, L - 1, r * 0.59, metal);
      part(L - 2, L, r * 0.61, paint);
    } else {
      part(-L, -L + 3, r * 0.85, paint, r, sides);
      part(-L + 3, split, r, paint, r, sides);
      part(end, L, r * 0.86, paint, r * 0.79, sides);
    }
    const barrel =
      s === 0 || s === 5
        ? new T.MeshPhongMaterial({
            color: s === 0 ? "#d5eaff" : p.color,
            transparent: true,
            opacity: s === 0 ? 0.34 : 0.72,
            shininess: 100,
          })
        : paint;
    if (barrel !== paint) part(split, end, r * 0.35, paint);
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
        new T.BoxGeometry(size, 1.6, r * 0.65),
        clip,
        start + ((click ? -1 : 1) * size) / 2,
        r + 1.4,
      );
      put(new T.BoxGeometry(4, 5, r * 0.65), clip, start, r - 0.6);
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
    if (p.weight) {
      const x = p.weight * (L - 12);
      part(x - 3, x + 3, r * 1.07, metal);
    }
    group.userData.radius = r;
  };
  return group;
}
