import * as T from "three";

// Skin, hair, highlights, team colour, iris
const palette = [
  ["#bc7048", "#172345", "#4462a5", "#f68429", "#fcc03a"],
  ["#ffcb9e", "#461f52", "#a93d75", "#9c68ed", "#ff8e38"],
  ["#914629", "#221934", "#68445c", "#2bcfab", "#36e0cf"],
  ["#efa16f", "#1b1831", "#595585", "#f64734", "#ffb229"],
  ["#ffcf9b", "#ece9ff", "#90afe8", "#378ddf", "#468bff"],
  ["#995038", "#35223b", "#9d495c", "#ff75a9", "#ffa938"],
  ["#be7953", "#142637", "#30828a", "#37bce4", "#44ead6"],
  ["#ffbc85", "#a42a29", "#ff7937", "#15c999", "#5fcd89"],
  ["#cb7954", "#30165b", "#7d52d3", "#ffba26", "#df83f6"],
  ["#83402a", "#191432", "#424f92", "#646aff", "#71cfff"],
  ["#ffb477", "#182242", "#38598c", "#ff632c", "#f68424"],
];
function faceMap(i, skin, iris, mood) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  g.scale(4, 4);
  g.fillStyle = skin;
  g.fillRect(0, 0, 256, 256);
  const ink = "#160f23";
  const path = (d, color) => {
    g.fillStyle = color;
    g.fill(new Path2D(d));
  };
  function dot(x, y, r, h, color) {
    g.beginPath();
    g.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  }
  for (const side of [-1, 1]) {
    g.save();
    g.translate(128, 0);
    g.scale(side, 1);
    const blush = g.createRadialGradient(64, 169, 1, 64, 169, 30);
    blush.addColorStop(0, "#ff53454d");
    blush.addColorStop(1, "#ff624400");
    dot(64, 169, 31, 19, blush);
    g.translate(0, [1, 5, 7, 8].includes(i) ? -2 : 0);
    if (mood === "Laugh") {
      path("M16 146Q49 104 82 144Q49 121 16 146", ink);
      path("M17 114Q40 86 80 103Q43 96 17 119", ink);
    } else {
      path("M18 140Q44 117 80 126L72 151Q45 167 24 153Z", "#fffafa");
      g.save();
      g.clip(new Path2D("M18 140Q44 117 80 126L72 151Q45 167 24 153Z"));
      dot(45, 138, 19, 23, ink);
      dot(45, 139, 16, 20, iris);
      dot(45, 131, 16, 16, "#301738bd");
      dot(45, 136, 9, 15, ink);
      dot(53, 131, 6, 5, "white");
      dot(37, 150, 3, 2, "white");
      dot(42, 154, 5, 1.8, "#fff4ac");
      g.restore();
      path(
        "M15 143Q34 113 78 121L87 116 80 129 75 145 73 129Q43 122 15 143M29 155Q52 162 71 151Q57 165 29 155",
        ink,
      );
      path(
        i % 3 === 1
          ? "M14 112Q52 84 80 102Q53 97 18 118Z"
          : "M10 118L64 94 79 96 18 124Z",
        ink,
      );
      if (mood === "Bored" || mood === "Fierce" || mood === "Smirk") {
        path("M5 90H90V120L10 136Z", skin);
        if (mood === "Bored") {
          path("M10 115H90V139H10Z", skin);
          path("M15 135H86L76 142H18ZM19 113H78L75 117H21Z", ink);
        } else if (mood === "Fierce") {
          path("M9 128L84 97 78 108 11 139ZM13 144L81 115 74 128Z", ink);
        } else
          path(
            side === 1
              ? "M16 115Q53 87 83 102Q50 96 17 121Z"
              : "M13 120L71 100 81 105 14 126Z",
            ink,
          );
      }
    }
    for (let k = 0; k < 3; k++)
      path("M" + (55 + 8 * k) + " 165l-5 8 3 -1 5 -8Z", "#b64c4577");
    g.restore();
  }
  path("M128 160l-5 13 8 1-4 -4Z", "#863e3999");
  if (mood === "Laugh") {
    path("M95 184Q125 191 160 182Q132 241 95 184", ink);
    path("M103 187Q127 192 152 186L147 194H110Z", "white");
    path("M115 204Q128 195 141 204Q129 214 115 204", "#f56570");
  } else if (mood === "Bored")
    path("M109 194Q124 187 145 194L144 197Q126 193 109 197", ink);
  else if (mood === "Fierce") {
    path("M98 197Q122 169 156 192L151 201Q130 193 102 202Z", ink);
    path("M106 196Q124 177 152 194L149 197Q129 190 106 198", "white");
  } else if (!mood && i % 3 === 1)
    path("M105 191Q126 198 151 185Q139 219 105 191", ink);
  else path("M103 191Q126 198 155 182Q132 202 103 191", ink);
  if (i === 10 || i === 3) {
    g.save();
    g.translate(67, 176);
    g.rotate(0.32);
    g.fillStyle = "#ffe8c6";
    g.fillRect(-18, -6, 36, 12);
    g.fillStyle = "#dca476";
    g.fillRect(-6, -6, 12, 12);
    g.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function createCharacter(canvas, index, portrait = false) {
  const [skin, hair, shine, team, iris] = palette[index];
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: portrait,
  });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 30);
  cam.position.z = 9;
  const root = new T.Group(),
    head = new T.Group();
  scene.add(root);
  root.add(head);
  const ink = "#151327";
  const light = new T.DirectionalLight("#fff7ec", 2.15);
  light.position.set(-4, 6, 5);
  scene.add(light, new T.HemisphereLight("#fffafa", "#ffbfda", 1.65));
  function add(geo, color, x, y, z, parent = head) {
    const obj = new T.Mesh(
      geo,
      color.isMaterial ? color : new T.MeshToonMaterial({ color }),
    );
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function oval(c, x, y, z, a, b, d, parent) {
    const mesh = add(new T.SphereGeometry(1, 32, 22), c, x, y, z, parent);
    mesh.scale.set(a, b, d);
    return mesh;
  }
  function stripe(points, r, c, parent) {
    return add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))),
        16,
        r,
        8,
      ),
      c,
      0,
      0,
      0,
      parent,
    );
  }
  const face = new T.SphereGeometry(1, 72, 54);
  const { position: p, uv } = face.attributes;
  for (let j = 0; j < p.count; j++) {
    const y = p.getY(j),
      x = p.getX(j) * (1 - 0.32 * Math.max(0, -y) ** 1.3);
    p.setXYZ(j, x, y * 1.08, p.getZ(j) * 0.86);
    uv.setXY(j, (x + 1) / 2, (1 + y) / 2);
  }
  face.computeVertexNormals();
  const maps = new Map();
  function texture(mood) {
    if (!maps.has(mood)) maps.set(mood, faceMap(index, skin, iris, mood));
    return maps.get(mood);
  }
  const faceMaterial = new T.MeshToonMaterial({ map: texture() });
  add(face, faceMaterial, 0, 0, 0);
  const jacket = new T.MeshToonMaterial({ color: team });
  oval(hair, 0, 0.27, -0.28, 1.12, 1.16, 0.98);
  const long = [1, 5, 7, 8].includes(index);
  for (const sign of [-1, 1]) {
    oval(skin, sign * 0.95, -0.21, 0, 0.18, 0.245, 0.14);
    oval(team, sign * 1.02, -0.43, 0.11, 0.073, 0.088, 0.073);
    if (long) oval(hair, sign * 0.8, -0.38, -0.44, 0.49, 1.15, 0.51);
    if ([1, 8].includes(index))
      oval(hair, sign * 0.95, 0.95, -0.4, 0.49, 0.48, 0.49);
    if ([2, 9].includes(index))
      for (let k = 0; k < 6; k++)
        oval(
          hair,
          sign * Math.sin(k * 0.33) * 0.98,
          0.43 + Math.cos(k * 0.33) * 0.82,
          0.04,
          0.38,
          0.39,
          0.45,
        );
  }
  // Tapered curved locks shaped along three-dimensional splines.
  function lock(a, b, c, r, color) {
    const curve = new T.QuadraticBezierCurve3(
      ...[a, b, c].map((v) => new T.Vector3(...v)),
    );
    const geo = new T.TubeGeometry(curve, 14, 1, 10);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const t = Math.floor(k / 11) / 14,
        v = curve.getPointAt(t);
      const w = r * Math.pow(1 - t, 0.7);
      pos.setXYZ(
        k,
        v.x + w * (pos.getX(k) - v.x),
        v.y + w * (pos.getY(k) - v.y),
        v.z + 0.61 * w * (pos.getZ(k) - v.z),
      );
    }
    geo.computeVertexNormals();
    add(geo, color, 0, 0, 0);
  }
  const sweep = index % 2 ? 1 : -1;
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.235,
      edge = Math.abs(x);
    const height = 0.17 + Math.sin(j * 3 + index) * 0.16 - edge ** 5 * 0.63;
    lock(
      [x * 0.56, 1.09 - edge * 0.3, 0.4],
      [x, 0.81, 0.97 - edge * 0.27],
      [x * 1.14 + sweep * 0.17, height, 0.94 - edge ** 2 * 0.72],
      0.33,
      hair,
    );
    if (j % 2 === 0)
      lock(
        [x * 0.72, 0.95, 0.72 - edge * 0.2],
        [x, 0.76, 1.01 - edge * 0.32],
        [x * 1.03 + sweep * 0.12, height + 0.19, 0.98 - edge ** 2 * 0.67],
        0.067,
        shine,
      );
  }
  if (!long)
    for (let k = 0; k < 9; k++) {
      const a = (k - 4) * 0.38,
        x = Math.sin(a),
        y = Math.cos(a);
      lock(
        [x * 0.65, 0.3 + y * 0.6, 0],
        [x, 0.32 + y, 0.2],
        [x * 1.37 + sweep * 0.28, 0.13 + y * (1.46 + (k % 2) * 0.2), 0.31],
        0.32,
        hair,
      );
    }
  if ([6, 9].includes(index)) {
    for (const s of [-1, 1])
      add(new T.TorusGeometry(0.31, 0.029, 8, 40), ink, s * 0.39, -0.13, 0.91);
    stripe(
      [
        [-0.1, -0.1, 0.9],
        [0, -0.05, 0.92],
        [0.1, -0.1, 0.9],
      ],
      0.028,
      ink,
    );
  }
  oval(skin, 0, -1.07, -0.1, 0.36, 0.52, 0.34, root);
  oval(ink, 0, -2, -0.18, 1.54, 0.84, 0.74, root);
  for (const s of [-1, 1]) {
    oval(jacket, s * 1.21, -2, -0.16, 0.53, 0.63, 0.64, root);
    oval(jacket, s * 0.48, -1.4, -0.03, 0.74, 0.29, 0.68, root).rotation.z =
      s * 0.41;
    stripe(
      [
        [s * 0.96, -1.22, 0.3],
        [s * 0.62, -1.46, 0.56],
        [s * 0.12, -1.68, 0.61],
      ],
      0.052,
      "#ffefda",
      root,
    );
    stripe(
      [
        [s * 0.41, -1.53, 0.61],
        [s * 0.38, -1.7, 0.66],
        [s * 0.34, -2.08, 0.68],
      ],
      0.035,
      "#ffeccc",
      root,
    );
  }
  let currentYaw = index % 2 ? 0.3 : -0.26;
  const draw = (yaw = currentYaw) => {
    currentYaw = yaw;
    root.rotation.y = yaw * 0.48;
    head.rotation.y = yaw * 0.52;
    head.rotation.z = index % 2 ? 0.055 : -0.055;
    renderer.render(scene, cam);
  };
  function resize() {
    const w = canvas.clientWidth || canvas.width,
      h = canvas.clientHeight || canvas.height;
    const scale = portrait ? 1 : Math.min(devicePixelRatio, 1.6);
    renderer.setSize(w * scale, h * scale, false);
    const half = Math.max(1.84, (1.54 * h) / w);
    Object.assign(cam, {
      left: (-half * w) / h,
      right: (half * w) / h,
      top: half - 0.19,
      bottom: -half - 0.19,
    });
    cam.updateProjectionMatrix();
    draw();
  }
  resize();
  return {
    draw,
    resize,
    style(mood, uniform) {
      faceMaterial.map = texture(mood);
      jacket.color.set(uniform || team);
      draw();
    },
    snapshot(mood, background) {
      const original = faceMaterial.map;
      faceMaterial.map = texture(mood);
      const yaw = currentYaw;
      draw(index % 2 ? 0.26 : -0.26);
      const output = document.createElement("canvas");
      output.width = output.height = 240;
      const ctx = output.getContext("2d");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, 240, 240);
      ctx.drawImage(canvas, 0, 0, 240, 240);
      faceMaterial.map = original;
      draw(yaw);
      return output.toDataURL("image/webp", 0.92);
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      maps.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
