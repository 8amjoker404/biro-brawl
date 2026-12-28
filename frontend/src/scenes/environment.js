import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { venues } from "../data/venues";
import { deskY, floorY } from "./contact";
import { desk } from "../game/physics";
import { artwork, desktop, woodUV } from "./surfaces";

// Batch the architectural details so shelves, seats and fixtures share draw calls.
export function environment(world, id, wood) {
  const v = venues[id],
    root = new T.Group(),
    blocks = [],
    lit = [];
  world.add(root);
  const arena = id === 5,
    library = id === 1,
    exam = id === 2,
    lecture = id === 3,
    cafe = id === 4;
  const dark = "#182429",
    timber = library ? "#412319" : "#85462c",
    metal = "#526168";
  const block = (w, h, d, c, x, y, z, glow = false) =>
    (glow ? lit : blocks).push({ w, h, d, c, x, y, z });
  function mesh(geometry, material, x, y, z) {
    const o = new T.Mesh(geometry, material);
    o.position.set(x, y, z);
    root.add(o);
    return o;
  }
  function sign(w, h, x, y, z, text, bg, fg, angle = 0) {
    const map = artwork(1024, 256, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 1024, 256);
      g.fillStyle = fg;
      g.font = "bold 102px sans-serif";
      g.textAlign = "center";
      g.fillText(text, 512, 167, 926);
    });
    const o = mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      z,
    );
    o.rotation.y = angle;
  }
  function batch(parts, glow) {
    if (!parts.length) return;
    const group = new T.InstancedMesh(
      new T.BoxGeometry(),
      glow
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial({ roughness: 0.65 }),
      parts.length,
    );
    const mat = new T.Matrix4(),
      color = new T.Color();
    parts.forEach(({ x, y, z, w, h, d, c }, i) => {
      mat.makeScale(w, h, d);
      mat.setPosition(x, y, z);
      group.setMatrixAt(i, mat);
      group.setColorAt(i, color.set(c));
    });
    group.castShadow = group.receiveShadow = !glow;
    root.add(group);
  }
  world.background = new T.Color(
    arena ? "#060818" : library ? "#574231" : "#fff4da",
  );
  world.fog = new T.FogExp2(
    arena ? "#101232" : library ? "#795333" : "#efdcc7",
    0.00013,
  );
  const wooden = [0, 1, 3].includes(id);
  const surface = wooden
    ? wood.material(id)
    : new T.MeshStandardMaterial({ map: desktop(id, v), roughness: v.rough });
  const thickness = 26;
  const slab = new RoundedBoxGeometry(
    desk.width,
    thickness,
    desk.depth,
    4,
    desk.rimRadius,
  );
  if (wooden) woodUV(slab, desk.width, thickness, desk.depth, true);
  const top = mesh(slab, surface, 0, deskY - thickness / 2, 0);
  top.castShadow = top.receiveShadow = true;
  const lip = mesh(
    new RoundedBoxGeometry(952, 5, 532, 2, 2),
    new T.MeshStandardMaterial({
      color: arena ? "#111834" : "#55301e",
      roughness: 0.58,
    }),
    0,
    deskY - thickness - 2.5,
    0,
  );
  lip.castShadow = lip.receiveShadow = true;
  for (const x of [-345, 345]) {
    block(265, 90, 15, arena ? "#192638" : "#764025", x, -74, 256);
    block(86, 9, 8, "#b69252", x, -70, 271);
  }
  const floor = arena
    ? "#0d1121"
    : library
      ? "#4a2923"
      : lecture
        ? "#384151"
        : cafe
          ? "#adc7be"
          : "#aea595";
  block(4600, 20, 4800, floor, 0, floorY - 10, -350);
  for (let i = -6; i <= 6; i++) {
    block(4500, 1, 3, "#000000", 0, -393, i * 355);
    if (!library) block(3, 1, 4500, "#343137", i * 355, -393, 0);
  }
  const wall = arena
    ? "#090b1e"
    : library
      ? "#55372a"
      : lecture
        ? "#394255"
        : cafe
          ? "#e2dbc2"
          : exam
            ? "#bec9ce"
            : "#ddd1ae";
  for (const z of [-2520, 1870]) block(4550, 1820, 40, wall, 0, 485, z);
  for (const x of [-2190, 2190]) block(40, 1740, 4580, wall, x, 460, -330);

  if (!arena && !library) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const z = 1440 - j * 500;
        block(20, 830, 453, "#d8f2ff", side * 2160, 492, z, true);
        block(32, 840, 16, metal, side * 2140, 492, z);
        block(48, 24, 485, metal, side * 2140, 461, z);
      }
      block(85, 48, 4350, metal, side * 2140, 52, -334);
    }
  }
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 1; j++) {
      if (!i && !j) continue;
      block(490, 22, 130, metal, i * 800, 1170, j * 910);
      block(
        473,
        12,
        113,
        arena ? "#28daff" : "#fff9df",
        i * 800,
        1150,
        j * 910,
        true,
      );
    }
  function legs(x, z, width, depth) {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        block(
          24,
          370,
          24,
          arena ? "#293256" : dark,
          x + a * (width / 2 - 29),
          -209,
          z + b * (depth / 2 - 29),
        );
  }
  legs(0, 0, 960, 540);
  function chair(x, z, y = 0, c = timber) {
    for (const a of [-164, 164]) block(18, 448, 18, dark, x + a, y - 126, z);
    block(375, 123, 24, c, x, y + 36, z);
    block(375, 24, 216, c, x, y - 136, z + 83);
  }
  function book(x, y, z, w, c) {
    block(w, 20, 115, c, x, y + 10, z);
    block(w - 8, 12, 111, "#fbeaaf", x, y + 10, z + 4);
  }
  if (!id || exam) {
    for (let j = 0; j < 3; j++)
      for (let i = -2; i <= 2; i++) {
        const x = i * (exam ? 1040 : 974),
          z = -j * (exam ? 990 : 790);
        if (i || j) {
          block(600, 24, 495, v.base, x, -12, z);
          legs(x, z, 600, 495);
          if (exam) {
            block(190, 2, 230, "#ffffff", x, 2, z);
            block(130, 7, 9, "#122d59", x + 56, 7, z + 83);
          } else if ((i + j) % 2) book(x, 0, z, 142, "#cf4031");
        }
        chair(x, z - 365, 0, exam ? "#40576a" : timber);
      }
    block(1780, 630, 40, timber, 0, 294, -2470);
    block(1730, 590, 43, exam ? "#f2efe1" : "#174038", 0, 294, -2464);
    sign(
      1270,
      305,
      0,
      320,
      -2438,
      exam ? "EXAM IN PROGRESS" : "A² + B² = C²",
      exam ? "#f2efe1" : "#174038",
      exam ? "#913e36" : "#e0e9ce",
    );
    if (exam) {
      const clock = artwork(512, 512, (g) => {
        g.fillStyle = "white";
        g.fillRect(0, 0, 512, 512);
        g.translate(256, 256);
        g.fillStyle = "#152230";
        for (let i = 0; i < 12; i++) {
          g.fillRect(-5, -230, 10, 32);
          g.rotate(Math.PI / 6);
        }
        g.rotate(-1);
        g.fillRect(-9, -125, 18, 138);
        g.rotate(2);
        g.fillRect(-6, -181, 12, 188);
      });
      mesh(
        new T.CircleGeometry(142, 48),
        new T.MeshBasicMaterial({ map: clock }),
        0,
        820,
        -2450,
      );
      block(1900, 33, 350, "#465669", 0, 193, -1260);
      sign(
        860,
        137,
        0,
        145,
        -1112,
        "SILENCE   •   09:00 – 12:00",
        "#253642",
        "#eeeeec",
      );
    }
  } else if (library) {
    const bindings = [
      "#975039",
      "#3d5946",
      "#862833",
      "#375770",
      "#bf964b",
      "#715440",
      "#9a6936",
    ];
    for (const x of [-1420, -710, 0, 710, 1420]) {
      block(707, 1350, 40, "#211519", x, 265, -1040);
      for (const side of [-340, 340])
        block(35, 1350, 225, timber, x + side, 263, -947);
      for (let row = 0; row < 6; row++) {
        const y = -370 + row * 215;
        block(690, 20, 236, timber, x, y, -938);
        for (let b = 0; b < 17; b++) {
          const h = 118 + ((b * 71 + row * 93 + x + 2000) % 68),
            bx = x - 303 + b * 38;
          block(
            34,
            h,
            145,
            bindings[(row * 5 + b * 17 + x + 1421) % 7],
            bx,
            y + h / 2 + 10,
            -920,
          );
          block(29, 6, 3, "#dcb672", bx, y + 41, -846);
          if (b % 3 !== 0) block(24, 17, 3, "#ecdcb5", bx, y + h - 21, -846);
        }
      }
      sign(
        285,
        70,
        x,
        883,
        -818,
        "STACK   " + (3 + x / 710),
        "#2a1b14",
        "#efc978",
      );
    }
    for (const s of [-1, 1]) {
      block(500, 35, 1300, "#6c3823", s * 890, -16, -122);
      for (let k = 0; k < 5; k++) book(s * 790, k * 20, -236, 202, bindings[k]);
      block(180, 18, 140, "#a57934", s * 528, 10, -490);
      block(18, 270, 18, "#d8b867", s * 528, 145, -490);
      block(305, 99, 158, "#09533a", s * 528, 262, -474);
      block(277, 10, 140, "#ffe8a3", s * 528, 211, -474, true);
      const lamp = new T.PointLight(0xffbe60, 165000, 950);
      lamp.position.set(s * 470, 180, -411);
      root.add(lamp);
    }
  } else if (lecture) {
    for (let tier = 0; tier < 5; tier++) {
      const z = -575 - tier * 375,
        y = tier * 139;
      block(4100, 110 + y, 388, "#313c4e", 0, -338 + y / 2, z);
      for (const x of [-1260, 0, 1260]) {
        block(1080, 36, 160, "#c08250", x, y - 12, z + 117);
        block(1070, 266, 38, "#834522", x, y - 155, z + 136);
        for (const a of [-347, 0, 347])
          chair(x + a, z - 80, y + 114, "#823038");
      }
    }
    for (const x of [-655, 655]) {
      for (let j = 0; j < 5; j++) {
        block(130, 18, 360, metal, x, j * 139 - 123, -575 - j * 375);
        block(127, 12, 8, "#ffbd71", x, j * 139 - 120, -394 - j * 375, true);
      }
    }
    sign(
      1800,
      320,
      0,
      1050,
      -2470,
      "UNIVERSITY   /   HALL  03",
      "#16223e",
      "#e4e8ff",
    );
  } else if (cafe) {
    for (const x of [-1550, -892, 892, 1550]) {
      for (const z of [-1230, -250]) {
        block(495, 30, 687, "#e6e1c7", x, -15, z);
        legs(x, z, 495, 687);
        for (const side of [-1, 1])
          block(491, 50, 162, "#199385", x, -133, z + side * 403);
        block(260, 16, 166, "#cf5b38", x, 7, z);
        mesh(
          new T.CylinderGeometry(30, 23, 99, 24),
          new T.MeshStandardMaterial({ color: "#f6cf6d" }),
          x,
          66,
          z,
        );
      }
    }
    block(4060, 530, 340, "#19776d", 0, -125, -1800);
    block(4090, 31, 387, "#f2ede1", 0, 148, -1800);
    for (let i = -2; i <= 2; i++) {
      const x = i * 790;
      sign(
        715,
        265,
        x,
        640,
        -1930,
        ["COLD DRINKS", "PIZZA", "LUNCH CLUB", "NOODLES", "JUICE BAR"][i + 2],
        i % 2 ? "#235e56" : "#a63727",
        "#fff6d8",
      );
      block(755, 132, 198, "#6d827f", x, 229, -1790);
      for (let j = -2; j <= 2; j++)
        block(101, 14, 158, "#f1bd6a", x + j * 136, 307, -1790);
      block(10, 716, 10, "#303235", x, 961, -991);
      mesh(
        new T.CylinderGeometry(42, 110, 97, 24),
        new T.MeshStandardMaterial({ color: "#ea562e" }),
        x,
        601,
        -991,
      );
      block(151, 20, 99, "#fff9ca", x, 548, -991, true);
    }
  } else {
    for (const side of [-1, 1]) {
      const tint = side === 1 ? "#fa2864" : "#16d9ff";
      block(960, 14, 8, tint, 0, -23, side * 270, true);
      block(8, 14, 540, tint, side * 480, -23, 0, true);
      for (let j = 0; j < 5; j++) {
        const y = j * 162,
          z = side * (784 + j * 292);
        block(4200, 205, 300, "#192348", 0, y - 230, z);
        block(4150, 18, 15, tint, 0, y - 135, z - side * 150, true);
        for (let b = -14; b <= 14; b++) {
          block(
            122,
            112,
            69,
            b % 3 ? "#303467" : "#763053",
            b * 143,
            y - 64,
            z,
          );
          block(
            72,
            11,
            9,
            b % 2 ? tint : "#ebeeff",
            b * 143,
            y - 30,
            z - side * 38,
            true,
          );
        }
      }
      const rim = new T.PointLight(tint, 360000, 1100);
      rim.position.set(side * 490, 194, 0);
      root.add(rim);
      for (const x of [-1900, 1900])
        for (let j = 0; j < 6; j++)
          block(20, 1270, 21, tint, x, 371, j * 497 - 1350, true);
    }
    sign(2160, 495, 0, 807, -1980, "BIRO   /   FINALS", "#101331", "#5ceaff");
    for (const x of [-387, 387]) block(12, 1050, 12, metal, x, 814, -983);
    sign(870, 162, 0, 270, -979, "CHAMPIONSHIP", "#122046", "#f7fbff");
  }
  batch(blocks, false);
  batch(lit, true);
  const { background, fog } = world;
  return {
    hide() { world.remove(root); },
    show() {
      world.add(root);
      world.background = background;
      world.fog = fog;
    },
    dispose() {
      world.remove(root);
      root.traverse((o) => {
        o.dispose?.();
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.aoMap?.dispose();
        o.material?.normalMap?.dispose();
        o.material?.roughnessMap?.dispose();
        o.material?.dispose();
      });
    },
  };
}
