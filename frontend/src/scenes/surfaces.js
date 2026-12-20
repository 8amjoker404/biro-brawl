import * as T from "three";
export function artwork(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export function desktop(id, venue) {
  return artwork(3072, 1728, (g) => {
    g.scale(2, 1.125);
    let seed = 111 + id;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    g.fillStyle = venue.base;
    g.fillRect(0, 0, 1536, 1536);
    const wood = [0, 1, 3].includes(id);
    if (wood) {
      for (let i = 0; i < 5600; i++) {
        const y = i * 0.28;
        g.beginPath();
        for (let x = 0; x <= 1540; x += 12) {
          const knot = Math.exp(
            -((x - 973) ** 2 / 22000 + (y - 510) ** 2 / 4100),
          );
          g.lineTo(
            x,
            y +
              2 * Math.sin(x * 0.011 + y * 0.06) +
              6 * Math.sin(0.003 * x + 0.02 * y) +
              knot * (y - 510) * 0.8,
          );
        }
        g.strokeStyle = rand() < 0.5 ? "#37140619" : "#ffd99817";
        g.lineWidth = 0.15 + rand() * 0.94;
        g.stroke();
      }
      for (let i = 0; i < 340; i++) {
        const x = rand() * 1536,
          y = rand() * 1536;
        g.fillStyle = "#32120026";
        g.fillRect(x, y, rand() * 26, 0.85);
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
      for (let n = 0; n < 5600; n++) {
        const x = rand() * 2000 - 550,
          y = rand() * 1536;
        g.strokeStyle = rand() < 0.52 ? "#36120521" : "#ffe2ac1c";
        g.lineWidth = rand() * 3;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(
          x + 175,
          y + 8 * Math.sin(y / 50),
          x + 300,
          y + rand() * 4,
          x + rand() * 780,
          y + 2,
        );
        g.stroke();
      }
      for (let y = 0; y < 1536; y += id === 0 ? 256 : 512) {
        g.fillStyle = "#20080870";
        g.fillRect(0, y, 1536, 3);
        g.fillStyle = "#ffe4b240";
        g.fillRect(0, y + 3, 1536, 2);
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

export function timber(map, roughness) {
  const relief = artwork(1536, 864, (g) => {
    g.filter = "grayscale(1) contrast(1.45)";
    g.drawImage(map.image, 0, 0, 1536, 864);
  });
  relief.colorSpace = T.NoColorSpace;
  const occlusion = artwork(512, 256, (g) => {
    g.fillStyle = "white";
    g.fillRect(0, 0, 512, 256);
    g.lineWidth = 5;
    g.shadowBlur = 13;
    g.shadowColor = "#000";
    g.strokeRect(-3, -3, 518, 262);
  });
  occlusion.colorSpace = T.NoColorSpace;
  return new T.MeshStandardMaterial({
    map,
    roughness: Math.min(1, roughness * 1.7),
    bumpMap: relief,
    bumpScale: 0.42,
    roughnessMap: relief,
    aoMap: occlusion,
    aoMapIntensity: 0.63,
  });
}
