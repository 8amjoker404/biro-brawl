import { drawBody, drawFittings } from "./stationery.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { tune, profile } from "../data/pens.js";
import { supports, contactShadow, deskY, floorY } from "./contact.js";

// Build a crisp, DOM-free procedural pattern texture for opaque school-pen barrels.
function barrelPattern(hex, variant) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const base = new T.Color(hex);
  const light = base.clone().lerp(new T.Color("#ffffff"), 0.28);
  const dark = base.clone().lerp(new T.Color("#0e1018"), 0.42);
  const c = new T.Color();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let t;
      if (variant === 0) {
        const stripe = (x + y * 2) % 16;
        t = stripe < 4 ? 1 : stripe < 6 ? -0.6 : 0;
      } else if (variant === 1) {
        const rib = x % 8;
        t = rib < 2 ? 0.9 : rib === 4 ? -0.55 : 0;
      } else if (variant === 2) {
        const v = Math.abs((x % 16) - 8);
        const band = (y + v * 1.5) % 16;
        t = band < 3.5 ? 1 : band > 13 ? -0.65 : 0;
      } else {
        const gx = x % 12;
        const gy = y % 12;
        t = (gx < 3 && gy < 3) || (gx >= 6 && gx < 9 && gy >= 6 && gy < 9)
          ? 0.95
          : (gx === 5 || gy === 5)
            ? -0.45
            : 0;
      }
      c.copy(base).lerp(t > 0 ? light : dark, Math.abs(t));
      const o = (y * size + x) * 4;
      data[o] = Math.round(Math.min(1, c.r) * 255);
      data[o + 1] = Math.round(Math.min(1, c.g) * 255);
      data[o + 2] = Math.round(Math.min(1, c.b) * 255);
      data[o + 3] = 255;
    }
  }
  const map = new T.DataTexture(data, size, size, T.RGBAFormat);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2, 3);
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function penModel(parent) {
  const root = new T.Group(),
    group = new T.Group(),
    shadow = contactShadow();
  root.add(group, shadow);
  parent.add(root);
  let previous = "";
  const ownedMaps = [];
  root.userData.setLight = (lx, lz) => {
    const len = Math.hypot(lx, lz) || 1;
    shadow.material.uniforms.lightDir.value.set(lx / len, lz / len);
  };
  root.userData.build = (id, mod = {}) => {
    const key = JSON.stringify([id, mod]);
    if (previous === key) return;
    previous = key;
    const p = tune(id, mod);
    const mats = new Set();
    group.children.forEach((o) => {
      o.geometry.dispose();
      mats.add(o.material);
    });
    mats.forEach((m) => m.dispose());
    ownedMaps.forEach((m) => m.dispose());
    ownedMaps.length = 0;
    group.clear();
    const { r, L, click, split, end } = profile(p),
      s = p.style;
    const frosted = s === 0 || s === 5;
    const patterned = !click && !frosted && (s === 2 || s === 4 || s === 7);
    const trim = [
      "#d8e7ff",
      "#f2e8ce",
      "#181a22",
      "#eef0dc",
      "#9aa9c4",
      "#e2fdff",
      "#ffd080",
      "#f0cc88",
    ][s];
    const coat = (color, roughness, metalness = 0) =>
      new T.MeshStandardMaterial({ color, roughness, metalness });
    const gloss = (color, roughness = 0.14, opts = {}) =>
      new T.MeshPhysicalMaterial({
        color,
        roughness,
        metalness: opts.metalness ?? 0.02,
        clearcoat: opts.clearcoat ?? 1,
        clearcoatRoughness: opts.clearcoatRoughness ?? 0.07,
        reflectivity: 0.92,
        envMapIntensity: opts.envMapIntensity ?? 1.75,
        ...opts,
      });
    const patternMap = patterned ? barrelPattern(p.color, id % 4) : null;
    if (patternMap) ownedMaps.push(patternMap);
    const paint = gloss(
      patterned ? "#ffffff" : p.color,
      [0.14, 0.18, 0.13, 0.62, 0.16, 0.17, 0.2, 0.09][s],
      {
        metalness: s === 6 ? 0.62 : s === 7 ? 0.18 : 0.02,
        clearcoat: s === 3 ? 0.28 : 1,
        clearcoatRoughness: s === 3 ? 0.45 : [0.06, 0.08, 0.06, 0.35, 0.08, 0.08, 0.12, 0.05][s],
        envMapIntensity: s === 3 ? 0.9 : 1.75,
        ...(patternMap ? { map: patternMap } : {}),
      },
    );
    // Solid glossy cap & clip: black for opaque patterned felt/gel pens, colored for frosted biros.
    const solidCap = patterned ? gloss("#14161d", 0.12, { clearcoatRoughness: 0.05, envMapIntensity: 1.85 }) : gloss(p.color, 0.13, { clearcoatRoughness: 0.06, envMapIntensity: 1.8 });
    const solidPlug = gloss(p.color, 0.14, { clearcoatRoughness: 0.07, envMapIntensity: 1.7 });
    const darkCollar = gloss(patterned ? "#1c1f28" : "#222633", 0.22, { clearcoat: 0.72, clearcoatRoughness: 0.16, envMapIntensity: 1.25 });
    const metal = coat(trim, 0.19, 0.72),
      rubber = coat("#1f212a", 0.84);
    metal.envMapIntensity = 1.65;
    const sides = [36, 36, 12, 28, 6, 36, 16, 48][s];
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
        part(-L, -L + 6, r * 0.24, metal, r * 0.44);
        part(-L + 6, -L + 17, r * 0.44, metal, r * 0.92);
        part(-L + 17, split, r * 0.95, s === 3 ? rubber : paint, r * 1.02, sides);
        // Narrow collar ring where the grip meets the barrel.
        part(split, split + 2.2, r * 1.03, metal, r * 1.03, sides);
        part(split + 2.2, split + 9, r * 0.91, darkCollar, r * 0.93, sides);
        for (let k = 0; k < 2; k++) {
          const rx = split + 4 + k * 2.6;
          part(rx, rx + 0.9, r * 0.95, metal, r * 0.95, sides);
        }
        part(split + 9, end - 3, r * 0.96, paint, r * 0.88, sides);
        // Distinct tapered end plug and clicker button.
        part(end - 3, end, r * 0.91, metal, r * 0.85, sides);
        part(end, L - 5, r * 0.72, solidPlug, r * 0.62);
        part(L - 5, L, r * 0.6, metal, r * 0.5);
      } else {
        // Distinct rounded cap (slightly thicker than the barrel).
        const capR = r * 1.06;
        for (let i = 0; i < 6; i++) {
          const edge = (t) => capR * (0.58 + 0.42 * Math.sqrt(1 - (1 - t) ** 2));
          part(
            -L + i * 0.7,
            -L + (i + 1) * 0.7,
            edge(i / 6),
            solidCap,
            edge((i + 1) / 6),
            sides,
          );
        }
        part(-L + 4.2, split - 2.4, capR, solidCap, capR, sides);
        // Molded chamfered cap lip ring catching specular rim light.
        part(split - 2.4, split, capR * 1.01, patterned ? metal : solidCap, capR * 0.97, sides);

        // Narrow collar / grip section where the cap meets the barrel.
        const collarEnd = split + 11;
        part(split, split + 2.4, r * 0.89, darkCollar, r * 0.91, sides);
        part(split + 2.4, collarEnd, r * 0.87, frosted ? solidCap : darkCollar, r * 0.91, sides);
        for (let k = 0; k < 3; k++) {
          const rx = split + 3.6 + k * 2.4;
          part(rx, rx + 0.8, r * 0.92, rubber, r * 0.92, sides);
        }

        // Main barrel: frosted semi-translucent biro OR glossy opaque patterned gel/felt pen.
        const barrelMat = frosted
          ? gloss(s === 0 ? "#e2efff" : p.color, s === 0 ? 0.16 : 0.22, {
              transparent: true,
              opacity: s === 0 ? 0.46 : 0.62,
              clearcoat: 1,
              clearcoatRoughness: s === 0 ? 0.08 : 0.11,
              depthWrite: false,
              envMapIntensity: 1.85,
            })
          : paint;

        if (frosted) {
          // Dark inner ink refill tube, metallic ferrule & breather plug visible inside.
          const inkColor = new T.Color(p.color).lerp(new T.Color("#0b0f22"), 0.72);
          const ink = coat(inkColor, 0.24, 0.18);
          part(split + 1, end - 3, r * 0.34, ink);
          part(split, split + 6, r * 0.44, metal);
          part(end - 12, end - 3, r * 0.39, coat("#181b24", 0.38));
        }

        part(collarEnd, end - 3, r * 0.95, barrelMat, r * 0.89, sides);
        // Distinct tapered end plug.
        part(end - 3, end - 0.8, r * 0.91, frosted ? solidPlug : patterned ? darkCollar : metal, r * 0.86, sides);
        part(end - 0.8, L - 2, r * 0.86, solidPlug, r * 0.66, sides);
        part(L - 2, L, r * 0.66, solidPlug, r * 0.42, sides);
      }

      // Raised pocket clip running cleanly down the cap side with molded bridge & tip nub.
      const start = click ? end - 3 : -L + 7;
      const size = click ? 40 : Math.max(24, split + L - 10);
      const clipR = click ? r : r * 1.06;
      const clipMat = click
        ? metal
        : patterned
          ? solidCap
          : frosted
            ? solidCap
            : metal;
      const dir = click ? -1 : 1;
      put(
        new RoundedBoxGeometry(size, 1.8, r * 0.56, 3, 0.72),
        clipMat,
        start + (dir * size) / 2,
        clipR + 1.55,
      );
      put(
        new RoundedBoxGeometry(4.6, 5.2, r * 0.58, 2, 0.85),
        clipMat,
        start,
        clipR - 0.5,
      );
      // Small rounded clip tip nub angled toward the cap.
      put(
        new RoundedBoxGeometry(4.2, 2.5, r * 0.58, 2, 0.95),
        clipMat,
        start + dir * (size - 2),
        clipR + 0.85,
      );

      if (s === 3 || click || p.wrap) {
        const a = -L + (click ? 18 : 8),
          b = split - 4;
        for (let k = 0; k < 2 + (id % 4) + 3; k++) {
          const x = a + ((b - a) * k) / (2 + (id % 4) + 3);
          part(x, x + 1.4, r * 1.03, p.wrap ? rubber : s === 3 ? solidPlug : metal);
        }
      }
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
    let lastShadowKey = "";
    let lastShadowNear = true;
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
      surfaceZ,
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

      let shadowSurface = surface;
      let fade;
      if (flying) {
        if (landed || y - floorY < 32) {
          shadowSurface = floorY;
          fade = landed ? 1 : Math.max(0, 1 - Math.max(0, y - floorY - height * scale) / 32);
        } else if (y - deskY > -18 && y - deskY < 28) {
          shadowSurface = deskY;
          fade = Math.max(0, 1 - Math.max(0, Math.abs(y - (deskY + scale * height))) / 28);
        } else {
          fade = 0;
        }
      } else {
        fade = Math.max(0, 1 - Math.max(0, Math.abs(lift) - 6) / 22);
      }

      shadow.visible = fade > 0.01;
      if (shadow.visible) {
        const localSurfaceY = (shadowSurface - y) / scale;
        const shadowY = localSurfaceY + 0.12 / scale;
        shadow.position.y = shadowY;
        const key = `${roll.toFixed(4)}:${angle.toFixed(4)}:${localSurfaceY.toFixed(2)}`;
        if (key !== lastShadowKey) {
          lastShadowKey = key;
          lastShadowNear = support.updateShadow(shadow, roll, angle, localSurfaceY);
        }
        if (!lastShadowNear) {
          shadow.visible = false;
          return;
        }
        shadow.material.uniforms.strength.value = 0.58 * fade;
        if (shadowSurface === floorY) {
          shadow.material.uniforms.bounds.value.set(2200, 2300);
          shadow.material.uniforms.boundsCenter.value.set(0, -350);
        } else if (shadowSurface < 0) {
          shadow.material.uniforms.bounds.value.set(183, 151);
          shadow.material.uniforms.boundsCenter.value.set(0, surfaceZ ?? 424);
        } else {
          shadow.material.uniforms.bounds.value.set(475, 265);
          shadow.material.uniforms.boundsCenter.value.set(0, 0);
        }
      }
    };
  };
  return root;
}
