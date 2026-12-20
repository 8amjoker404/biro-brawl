import { menuCamera } from "./menuCamera";
import { colors } from "../data/catalog";
import { useEffect, useRef, useImperativeHandle } from "react";
import * as T from "three";

function texture() {
  const c = document.createElement("canvas");
  c.width = c.height = 1536;
  const g = c.getContext("2d");
  g.fillStyle = "#a45631";
  g.fillRect(0, 0, 1536, 1536);
  for (let i = 0; i < 15500; i++) {
    const x = Math.random() * 1750 - 350,
      y = Math.random() * 1536;
    g.fillStyle = Math.random() < 0.54 ? "#48190718" : "#ffbd7319";
    g.fillRect(x, y, Math.random() * 690, Math.random() * 3);
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = "#34120a99";
    g.fillRect(0, i * 256, 1536, 3);
    g.fillStyle = "#ffd59f66";
    g.fillRect(0, i * 256 + 3, 1536, 2);
  }
  for (let i = 0; i < 430; i++) {
    g.save();
    g.translate(Math.random() * 1536, Math.random() * 1536);
    g.rotate(Math.random() * Math.PI);
    g.fillStyle = "#ffe7c340";
    g.fillRect(0, 0, Math.random() * 136, 1.4);
    g.restore();
  }
  g.fillStyle = "#411d1499";
  g.font = "italic bold 41px serif";
  g.fillText("A + R", 1180, 1170);
  g.fillText("Ⅲ Ⅲ Ⅱ", 100, 190);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function build(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(39, 1, 1, 5000);
  world.background = new T.Color("#ebcb9e");
  world.fog = new T.FogExp2("#efcc94", 0.000096);
  const wood = new T.MeshStandardMaterial({ map: texture(), roughness: 0.54 });
  function mesh(parent, geo, c, x, y, z) {
    const o = new T.Mesh(
      geo,
      c.isMaterial ? c : new T.MeshStandardMaterial({ color: c }),
    );
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const box = (w, h, d, c, x, y, z, parent = world) =>
    mesh(parent, new T.BoxGeometry(w, h, d), c, x, y, z);
  const iron = "#203737";
  function table(x, z) {
    box(600, 24, 600, wood, x, -12, z);
    for (const a of [-265, 265])
      for (const b of [-265, 265]) box(20, 370, 20, iron, x + a, -209, z + b);
    for (const a of [-186, 186]) box(16, 430, 18, iron, x + a, -120, z - 383);
    box(425, 115, 20, wood, x, 53, z - 383);
    box(410, 18, 228, wood, x, -130, z - 400);
  }
  table(0, 0);
  for (let j = 0; j < 3; j++)
    for (let i = -1; i <= 1; i++) if (i || j) table(i * 850, -j * 940);
  box(3300, 10, 3900, "#948778", 0, -400, -880);
  box(3300, 1000, 30, "#b3b18f", 0, 100, -2500);
  box(1630, 640, 30, wood, 0, 165, -2475);
  box(1590, 600, 35, "#164239", 0, 165, -2470);
  for (let i = 0; i < 6; i++) box(22, 1390, 24, iron, 1290, 200, 500 - i * 590);
  for (let i = 0; i < 3; i++) box(24, 18, 3600, iron, 1290, 200 * i, -900);
  box(40, 530, 3600, "#477063", 1290, -265, -900);
  world.add(new T.HemisphereLight(0xfff4e5, 0xffd2b0, 1.42));
  const sun = new T.DirectionalLight(0xffebca, 3.1);
  sun.position.set(650, 580, -245);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -570,
    right: 570,
    top: 540,
    bottom: -540,
    far: 2000,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.36;
  world.add(sun);
  // Window shadows should never obstruct a rotating camera.
  const slats = new T.Group();
  world.add(slats);
  for (let i = -2; i <= 2; i++)
    box(18, 850, 24, iron, 530, 450, i * 270, slats);
  box(20, 23, 1500, iron, 530, 438, 0, slats);
  slats.children.forEach((o) => {
    o.material.colorWrite = false;
    o.material.depthWrite = false;
  });
  function biro(color, trim) {
    const group = new T.Group();
    world.add(group);
    const body = new T.MeshStandardMaterial({ color, roughness: 0.22 });
    const metal = new T.MeshStandardMaterial({
      color: trim,
      roughness: 0.26,
      metalness: 0.38,
    });
    function part(x, len, r, c, r2 = r) {
      const m = mesh(group, new T.CylinderGeometry(r, r2, len, 32), c, x, 0, 0);
      m.rotation.z = -Math.PI / 2;
    }
    // Capped ballpoint with a visible ink refill and a snap-on pocket clip.
    part(-47, 62, 7.2, body);
    part(-77, 4, 7.15, body, 6.3);
    part(-17, 3, 7.45, body);
    part(-20, 1, 7.4, metal);
    box(48, 2.1, 4, body, -47, 9, 0, group);
    box(5, 4, 4, body, -69, 7, 0, group);
    box(4, 2, 4, body, -25, 7, 0, group);
    box(37, 0.55, 1, metal, -49, 10.1, 0, group);
    part(29, 90, 2.5, body);
    const clear = new T.MeshPhongMaterial({
      color: "#e7f4ff",
      transparent: true,
      opacity: 0.35,
      shininess: 90,
      specular: 0xffffff,
    });
    part(28, 89, 5.7, clear);
    part(74, 9, 5.75, body);
    part(69, 1.5, 5.85, metal);
    part(-11, 8, 5.75, body);
    box(75, 0.32, 1.1, "#dce6ee", 30, 5.55, 0, group);
    for (const x of [48, 51, 54]) part(x, 1.6, 5.8, body);
    const shadow = mesh(
      group,
      new T.PlaneGeometry(158, 13),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.16,
        color: 0x210c04,
      }),
      -2,
      -7.8,
      1,
    );
    shadow.castShadow = false;
    shadow.rotation.x = -Math.PI / 2;
    group.userData.finish = (paint) => {
      body.color.set(paint);
      clear.color.set(
        paint === colors[5] || paint === colors[6] ? paint : "#e7f4ff",
      );
      clear.opacity =
        paint === colors[5] ? 1 : paint === colors[6] ? 0.86 : 0.35;
      clear.transparent = clear.opacity < 1;
    };
    group.userData.finish(color);
    return group;
  }
  const pens = [biro("#17191f", "#ffc56a"), biro("#aa171b", "#efebdd")];
  const lineup = colors
    .slice(4)
    .map((c, i) => biro(c, ["#191724", "#6f7fab", "#e8f6ff"][i]));
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), -8);
  let last,
    view,
    focus = 0,
    frame = 0,
    previousMode,
    moving = false,
    lockedYaw = 0;
  const follow = menuCamera();
  let lastMenuFrame = 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function animate(now) {
    if (view.mode !== "home" || document.hidden || reduced.matches) return;
    if (now - lastMenuFrame < 1000 / 30) {
      frame = requestAnimationFrame(animate);
      return;
    }
    paint();
  }
  function resume() {
    if (view?.mode === "home") {
      lastMenuFrame = 0;
      paint();
    }
  }
  document.addEventListener("visibilitychange", resume);
  reduced.addEventListener("change", resume);
  const target = new T.Vector3();
  function project(x, y) {
    const v = new T.Vector3(x - 300, 8, y - 300).project(cam);
    const r = canvas.getBoundingClientRect();
    return {
      x: r.left + ((v.x + 1) * r.width) / 2,
      y: r.top + ((1 - v.y) * r.height) / 2,
    };
  }
  function paint(
    config = view,
    items = last,
    player = focus,
    travelling = moving,
  ) {
    focus = player;
    cancelAnimationFrame(frame);
    view = config;
    last = items;
    const { mode, color, enemy } = config;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      a = w / h;
    if (!w || !h) return;
    if (
      cam.aspect !== a ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    if (cam.view?.enabled && mode !== "home") cam.clearViewOffset();
    cam.aspect = a;
    cam.updateProjectionMatrix();
    const kit = mode === "starter";
    lineup.forEach((o) => (o.visible = kit));
    pens.forEach((o) => (o.visible = !kit));
    if (kit) {
      const distance = 520 / Math.max(1, a);
      cam.position.set(0, distance * 0.82, distance * 0.57);
      cam.lookAt(0, 0, 0);
      const width = distance * 0.708 * a;
      lineup.forEach((pen, i) => {
        const selected = colors[4 + i] === color;
        const scale =
          Math.min(distance * 0.002, width * 0.0041) * (selected ? 1.07 : 1);
        pen.scale.setScalar(scale);
        pen.position.set(
          (i - 1) * width * 0.32,
          scale * 8 + (selected ? 5 : 0),
          -distance * 0.075,
        );
        pen.rotation.y = Math.PI / 2 + (i - 1) * (a < 0.85 ? 0.19 : 0.48);
      });
      previousMode = mode;
      renderer.render(world, cam);
      return;
    }
    const game = mode === "desk" || mode === "top";
    const mobile = a < 0.95;
    const menu = mode === "home";
    let replay;
    if (menu) {
      const now = performance.now();
      const dt =
        lastMenuFrame && previousMode === mode
          ? (now - lastMenuFrame) / 1000
          : 0;
      lastMenuFrame = now;
      replay = follow(cam, w, h, dt);
      if (!document.hidden && !reduced.matches)
        frame = requestAnimationFrame(animate);
    } else if (game) {
      if (!items) return;
      const [x, z] = items[focus],
        [u, v] = items[1 - focus];
      const gap = Math.hypot(u - x, v - z);
      const overhead = mode === "top";
      const d = overhead
        ? Math.max(1040, 955 / a)
        : Math.max(405 / a, 450, gap * 1.34 + 250);
      const tilt = overhead ? 0.0001 : 0.79;
      if (!travelling) lockedYaw = Math.atan2(x - u, z - v);
      moving = travelling;
      const yaw = overhead ? 0 : lockedYaw;
      const aim = overhead
        ? new T.Vector3()
        : new T.Vector3((x + u) * 0.5, 8, (z + v) * 0.5);
      const desired = new T.Vector3(
        d * Math.sin(tilt) * Math.sin(yaw),
        d * Math.cos(tilt),
        d * Math.sin(tilt) * Math.cos(yaw),
      ).add(aim);
      if (mode !== previousMode || overhead) {
        target.copy(aim);
        cam.position.copy(desired);
      } else {
        target.lerp(aim, 0.17);
        // Orbit instead of cutting through the table as the pens pass each other.
        const delta = cam.position.clone().sub(target),
          angle = Math.atan2(delta.x, delta.z);
        const diff = Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle));
        const theta = angle + 0.14 * diff;
        const range = T.MathUtils.lerp(delta.length(), d, 0.18);
        cam.position
          .set(
            range * Math.sin(tilt) * Math.sin(theta),
            range * Math.cos(tilt),
            range * Math.sin(tilt) * Math.cos(theta),
          )
          .add(target);
        if (
          cam.position.distanceTo(desired) > 1 ||
          target.distanceTo(aim) > 0.4
        )
          frame = requestAnimationFrame(() => paint());
      }
      cam.lookAt(target);
    } else {
      cam.position.set(0, mobile ? 235 : 164, mobile ? 415 : 327);
      cam.lookAt(0, 0, mobile ? 35 : 30);
      if (typeof mode === "number") {
        cam.position.set(10 + mode * 46, 47 + mode * 14, 195 - mode * 28);
        cam.lookAt(35, 0, 15 - mode * 30);
      }
    }
    const poses = menu
      ? replay
      : game
        ? items
        : mobile
          ? [
              [0, -39, 0.39],
              [0, -138, -0.29],
            ]
          : [
              [110, 81, -0.6],
              [97, -53, 0.36],
            ];
    if (!poses) return;
    pens.forEach((p, i) => {
      const [x, z, r, drop = 0] = poses[i];
      p.position.set(x, 8 - drop, z);
      p.rotation.set(0, -r, Math.min(1.45, drop * 0.012));
      p.scale.setScalar(game || menu ? 1 : mobile ? 1.04 : 1.28);
      if (!game && !menu) p.position.y = p.scale.x * 8;
      p.userData.finish(
        menu
          ? i
            ? color === colors[4]
              ? colors[0]
              : colors[4]
            : color
          : game
            ? i
              ? enemy
              : color
            : i
              ? "#b52721"
              : "#161a20",
      );
    });
    previousMode = mode;
    renderer.render(world, cam);
  }
  return {
    paint,
    project,
    hold: () => cancelAnimationFrame(frame),
    resize: () => paint(),
    point(e) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        {
          x: (2 * (e.clientX - r.left)) / r.width - 1,
          y: 1 - (2 * (e.clientY - r.top)) / r.height,
        },
        cam,
      );
      const v = ray.ray.intersectPlane(plane, new T.Vector3());
      return v ? { x: v.x + 300, y: v.z + 300 } : { x: 300, y: 300 };
    },
    dispose() {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", resume);
      reduced.removeEventListener("change", resume);
      world.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      wood.map.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
export default function Room({ api, mode, color, enemy }) {
  const canvas = useRef(),
    room = useRef();
  useImperativeHandle(
    api,
    () => ({
      paint: (...args) => room.current.paint(...args),
      hold: () => room.current.hold(),
      project: (...args) => room.current.project(...args),
      point: (e) => room.current.point(e),
    }),
    [],
  );
  useEffect(() => {
    const scene = build(canvas.current);
    room.current = scene;
    const observer = new ResizeObserver(scene.resize);
    observer.observe(canvas.current);
    return () => {
      observer.disconnect();
      scene.dispose();
      room.current = null;
    };
  }, [api]);
  useEffect(
    () => room.current.paint({ mode, color, enemy }),
    [api, mode, color, enemy],
  );
  return <canvas className="room" ref={canvas} />;
}
