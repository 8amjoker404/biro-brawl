import * as T from "three";
export function artwork(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.save();
  draw(ctx);
  ctx.restore();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export function desktop(id, venue, grain) {
  const width = grain?.width || 1536;
  return artwork(width, (width * 9) / 16, (g) => {
    g.scale(width / 1536, ((width / 1536) * 9) / 16);
    let seed = 111 + id;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    g.fillStyle = venue.base;
    g.fillRect(0, 0, 1536, 1536);
    const wood = [0, 1, 3].includes(id);
    if (wood) {
      if (grain) {
        g.drawImage(
          grain,
          0,
          width * (1 - woodOffset(id) - 9 / 16),
          width,
          (width * 9) / 16,
          0,
          0,
          1536,
          1536,
        );
        g.fillStyle = ["#bc794967", "#220f0b65", "", "#ffe1ac70"][id];
        g.fillRect(0, 0, 1536, 1536);
      }
      for (let j = 0; j < 52; j++) {
        const x = rand() * 1536,
          y = rand() * 1536;
        g.fillStyle = "#fee5c361";
        g.fillRect(x, y + 2, 2 + rand() * 6, 2);
        g.fillStyle = "#38160978";
        g.fillRect(x, y, 2 + rand() * 6, 2);
      }
      for (let edge = 0; edge < 4; edge++) {
        g.save();
        g.translate(768, 768);
        g.rotate((edge * Math.PI) / 2);
        g.translate(-768, -768);
        const wear = g.createLinearGradient(0, 0, 0, 19);
        wear.addColorStop(0, "#ffe3a39a");
        wear.addColorStop(0.32, "#ffcb813c");
        wear.addColorStop(1, "transparent");
        g.fillStyle = wear;
        g.fillRect(0, 0, 1536, 19);
        for (let j = 0; j < 130; j++)
          g.fillRect(rand() * 1536, 0, rand() * 18, rand() * 6);
        g.restore();
      }
    } else if (id === 4) {
      const chips = [
        "#324644",
        "#f6f6eb",
        "#849c90",
        "#e6b088",
        "#6a847b",
        "#85979a",
      ];
      for (let i = 0; i < 14500; i++) {
        const x = rand() * 1536,
          y = rand() * 1536,
          r = rand() ** 3 * 9 + 1;
        g.fillStyle = chips[i % 6] + "ad";
        g.beginPath();
        for (let j = 0; j < 5; j++)
          g.lineTo(
            x + Math.cos(j * 1.26) * r,
            y + Math.sin(j * 1.26) * r * (0.3 + rand()),
          );
        g.fill();
      }
    } else {
      for (let i = 0; i < 130000; i++) {
        g.fillStyle = i % 2 ? "#ffffff1e" : "#0000001a";
        g.fillRect(rand() * 1536, rand() * 1536, 2, id === 5 ? 6 : 2);
      }
    }
    if (id !== 5)
      for (let i = 0; i < (id === 0 ? 36 : 12); i++) {
        g.save();
        g.translate(rand() * 1536, rand() * 1536);
        g.rotate(rand() * Math.PI);
        g.fillStyle = "#ffe7c342";
        g.fillRect(0, 0, rand() * 75, 1.4);
        g.restore();
      }
    if (wood) {
      for (let i = 0; i < 12; i++) {
        const x = rand() * 1536, y = rand() * 1536;
        g.fillStyle = i % 3 ? "#17205854" : "#61203455";
        for (let j = 0; j < 9; j++) {
          const r = j ? rand() * 2 : 3 + rand() * 6;
          g.beginPath();
          g.ellipse(x + rand()*24, y + rand()*35, r, r*1.6, -0.2, 0, Math.PI*2);
          g.fill();
        }
        g.save();
        g.translate(x,y);
        g.rotate(rand()*Math.PI);
        const length = 38 + rand()*108;
        g.fillStyle = "#29130642";
        g.fillRect(0,0,length,1.8);
        g.fillStyle = "#ffefbf55";
        g.fillRect(0,1.8,length,1.2);
        g.restore();
      }
    }
    g.font = "italic bold 42px serif";
    g.fillStyle = "#421b1499";
    if (!id) {
      function mark(text, x, y, angle, carve = false) {
        g.save();
        g.translate(x, y);
        g.rotate(angle);
        g.scale(0.66, 1);
        g.font = 'italic 47px "Bradley Hand", cursive';
        g.lineWidth = 2;
        if (carve) {
          g.strokeStyle = "#ffe0a36b";
          g.strokeText(text, 1, 3);
          g.strokeStyle = "#301206a1";
          g.strokeText(text, 0, 0);
        } else {
          g.fillStyle = "#192761a6";
          g.fillText(text, 0, 0);
        }
        g.restore();
      }
      mark("Potato was here", 334, 459, -0.19);
      mark("Light", 927, 1030, 0.12);
      mark("A + G", 1125, 498, -0.17, true);
      g.strokeStyle = "#52200ca6";
      g.lineWidth = 3;
      g.stroke(
        new Path2D(
          "M1164 571 C991 417 1134 354 1161 411 C1213 309 1312 419 1164 571Z",
        ),
      );
      g.strokeStyle = "#20296e88";
      g.lineWidth = 2;
      g.stroke(
        new Path2D(
          "M367 474 Q480 442 555 446 M624 1110 l84 -69 -35 95 -10 -39 -39 13 M663 1097 L708 1041",
        ),
      );
      for (let k = 0; k < 10; k++) {
        g.fillStyle = "#17145039";
        g.beginPath();
        g.arc(211 + rand() * 21, 888 + rand() * 24, rand() * 9, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (id === 1 || id === 3) {
      g.strokeStyle = "#ffdc8d96";
      g.lineWidth = 4;
      for (const m of [32, 44]) g.strokeRect(m, m, 1536 - 2 * m, 1536 - 2 * m);
    }
    if (id === 2) {
      g.fillStyle = "#253643";
      g.fillRect(50, 50, 280, 82);
      g.fillStyle = "white";
      g.font = "bold 40px monospace";
      g.fillText("SEAT 024", 87, 104);
    }
    if (id === 5) {
      g.strokeStyle = "#69efffbb";
      g.lineWidth = 6;
      g.strokeRect(24, 24, 1488, 1488);
      g.beginPath();
      g.arc(768, 768, 228, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([30, 24]);
      g.beginPath();
      g.moveTo(24, 768);
      g.lineTo(1512, 768);
      g.stroke();
      g.fillStyle = "#74efff99";
      g.font = "italic 96px Anton, sans-serif";
      g.textAlign = "center";
      g.fillText("BIRO", 768, 749);
      g.fillText("BRAWL", 768, 875);
      for (const y of [46, 1465]) {
        g.fillStyle = y === 46 ? "#ff5375" : "#37e9ff";
        g.fillRect(442, y, 652, 25);
      }
    }
    const shade = g.createRadialGradient(768, 768, 345, 768, 768, 1100);
    shade.addColorStop(0, "transparent");
    shade.addColorStop(1, "#180b093b");
    g.fillStyle = shade;
    g.fillRect(0, 0, 1536, 1536);
  });
}

const woodOffset = (id) => [0.13, 0.36, 0, 0.02][id];
// Keep the same texel density on the worktop, bevels and drawer faces.
export function woodUV(geometry, w, h, d, top = false) {
  const uv = geometry.attributes.uv;
  const dims = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor((i * 6) / uv.count);
    if (top && face === 2) continue;
    const [width, height] = dims[face];
    uv.setXY(
      i,
      0.5 + ((uv.getX(i) - 0.5) * width) / 960,
      (top ? 0.04 : 0.29) + ((0.5 - uv.getY(i)) * -height) / (top ? 540 : 960),
    );
  }
  return geometry;
}

export function woodLibrary(redraw) {
  const mobile = matchMedia("(pointer:coarse)").matches || innerWidth < 700;
  const width = mobile ? 1024 : 2048;
  let disposed = false;
  const jobs = [];
  function load(name, size, base) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    const img = new Image();
    img.src = (mobile ? "/materials/mobile/" : "/materials/") + name + ".jpg";
    jobs.push(
      img
        .decode()
        .then(() => ctx.drawImage(img, 0, 0, size, size))
        .catch(() => console.warn("Missing wood map", name)),
    );
    return canvas;
  }
  const grain = load("grain", width, "#965337"),
    normal = load("fibre", width / 2, "#8080ff"),
    rough = load("varnish", width / 2, "#888888");
  const active = new Set();
  let ready = false;
  Promise.all(jobs).then(() => {
    if (disposed) return;
    ready = true;
    for (const update of active) update();
    redraw();
  });
  function material(id) {
    const drawer = id === undefined;
    const map = drawer
      ? new T.CanvasTexture(grain)
      : desktop(id, { base: "#995639" }, grain);
    map.colorSpace = T.SRGBColorSpace;
    const normalMap = new T.CanvasTexture(normal),
      roughnessMap = new T.CanvasTexture(rough);
    for (const tex of [map, normalMap, roughnessMap]) {
      tex.anisotropy = mobile ? 2 : 4;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      if (!drawer && tex !== map) {
        tex.repeat.y = 9 / 16;
        tex.offset.y = woodOffset(id);
      }
    }
    const finish = new T.MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap,
      normalScale: new T.Vector2(0.44, 0.44),
      roughness: drawer ? 1 : id === 1 ? 0.68 : id === 3 ? 0.86 : 0.83,
      color: drawer ? 0xb18e80 : 0xffffff,
      envMapIntensity: 1.15,
    });
    if (!drawer) {
      finish.aoMap = edgeOcclusion(0.24);
    }
    const update = () => {
      if (!drawer) {
        const painted = desktop(id, { base: "#995639" }, grain);
        map.image = painted.image;
        painted.dispose();
      }
      for (const tex of [map, normalMap, roughnessMap]) tex.needsUpdate = true;
    };
    if (!ready) active.add(update);
    finish.addEventListener("dispose", () => active.delete(update));
    return finish;
  }
  return {
    material,
    dispose() {
      disposed = true;
      active.clear();
    },
  };
}

export function edgeOcclusion(strength) {
  const map = artwork(256, 192, (g) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 256, 192);
    g.lineWidth = 8;
    g.strokeStyle = g.shadowColor = "rgba(0,0,0," + strength + ")";
    g.shadowBlur = 13;
    g.strokeRect(-4, -4, 264, 200);
  });
  map.colorSpace = T.NoColorSpace;
  return map;
}
