import { director } from "../story/director";
import { woodLibrary } from "./surfaces";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { rewardCamera } from "./rewardCamera";
import { duelCamera } from "./duelCamera";
import { penModel } from "./penModel";
import { drawer } from "./drawer";
import { environment } from "./environment";
import { venues } from "../data/venues";
import { menuCamera } from "./menuCamera";
import { colors } from "../data/catalog";
import { firstBloodNails } from "../game/firstBlood.js";

import { useEffect, useRef, useImperativeHandle } from "react";
import * as T from "three";

function build(canvas, onReady) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(39, 1, 1, 5000);
  let ready = false;
  function draw() {
    renderer.render(world, cam);
    if (!ready) {
      ready = true;
      onReady?.();
    }
  }
  const studio = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const reflections = generator.fromScene(studio, 0.045, 0.1, 100, {
    size: 64,
  });
  world.environment = reflections.texture;
  world.environmentIntensity = 0.32;
  generator.dispose();
  studio.dispose();
  let location,
    environmentModel,
    follow,
    rewardTime = 0,
    entry = 1;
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
  const cage = new T.Group();
  world.add(cage);
  cage.visible = false;
  const cageColor = "#29445a";
  for (const x of [-460, 460])
    for (const z of [-250, 250])
      box(12, 140, 12, cageColor, x, 78, z, cage);
  for (const y of [22, 140]) {
    box(920, 10, 10, cageColor, 0, y, -250, cage);
    box(920, 10, 10, cageColor, 0, y, 250, cage);
    box(10, 10, 500, cageColor, -460, y, 0, cage);
    box(10, 10, 500, cageColor, 460, y, 0, cage);
  }
  for (const { x, y: z } of firstBloodNails) {
    const nail = mesh(
      cage,
      new T.CylinderGeometry(7, 9, 11, 10),
      new T.MeshStandardMaterial({ color: "#b4c9d6", metalness: 0.72, roughness: 0.3 }),
      x,
      9,
      z,
    );
    nail.rotation.x = Math.PI / 2;
  }
  const iron = "#203737";
  const ambient = new T.HemisphereLight(0xfff4e5, 0xffd2b0, 1.42);
  world.add(ambient);
  const sun = new T.DirectionalLight(0xffebca, 3.1);
  sun.position.set(1950, 1740, -735);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -570,
    right: 570,
    top: 540,
    bottom: -540,
    far: 5800,
  });
  const shadowSize = matchMedia("(pointer:coarse)").matches ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.radius = 5.5;
  sun.shadow.bias = -0.000055;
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
  const pens = Array.from({ length: 6 }, () => penModel(world));
  const cinema = director(renderer, world, cam, pens, sun);
  const lineup = [4, 5, 6].map((i) => {
    const pen = penModel(world);
    pen.userData.build(i);
    return pen;
  });
  const wood = woodLibrary(() => {
    if (ready) draw();
  });
  const tray = drawer(world, box, wood);
  let marketAngle = 0,
    marketTime = 0,
    resumeSpin = 0,
    lastRotation = 0;
  let drawerProgress = 0;
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), -8);
  let last,
    view,
    focus = 0,
    frame = 0,
    previousMode,
    moving = false,
    lockedYaw = 0;

  let eliteShot;
  let lastCameraFrame = 0,
    switchView;
  let contestRotation = false,
    contestRotationStarted = 0,
    contestTop = false;
  let duelPresentation = false;
  let duelOverhead = false;
  let lastMenuFrame = 0,
    marketCameraTransition = null,
    marketSelection = null,
    marketSelectionStarted = 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function animate(now) {
    if (
      !["home", "drawer", "workshop", "victory", "market"].includes(
        view.mode,
      ) ||
      document.hidden ||
      reduced.matches
    )
      return;
    if (now - lastMenuFrame < 1000 / 30) {
      frame = requestAnimationFrame(animate);
      return;
    }
    paint();
  }
  function resume() {
    if (
      ["home", "drawer", "workshop", "victory", "market"].includes(view?.mode)
    ) {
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
    active = focus,
    travelling = moving,
    introProgress = 1,
  ) {
    if (duelPresentation && config?.mode === "contest") {
      config = { ...config, mode: duelOverhead ? "top" : "desk" };
    }
    focus = active;
    cancelAnimationFrame(frame);
    view = config;
    last = items;
    const {
      mode,
      color,
      venue,
      player,
      opponent,
      mods,
      collection,
      selected,
      rot,
    } = config;
    cage.visible = mode === "contest" && Boolean(config.firstBlood);
    const market = mode === "market";
    if (market && selected !== marketSelection) {
      marketSelection = selected;
      marketSelectionStarted = performance.now();
    }
    if (location !== venue) {
      location = venue;
      environmentModel?.dispose();
      environmentModel = environment(world, venue, wood);
      follow = menuCamera(venue);
      sun.color.set(venues[venue].light);
      ambient.color.set(venues[venue].sky);
      ambient.groundColor.set(venue === 5 ? 0x343595 : 0xffd2b0);
      sun.intensity = [2.24, 1.6, 2, 2.1, 2.4, 1.6][venue];
      ambient.intensity = venue === 1 ? 1.35 : 1.81;
      slats.visible = [0, 3, 4].includes(venue);
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      a = w / h;
    if (!w || !h) return;
    const mobile = a < 0.95;
    if (
      cam.aspect !== a ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    if (
      cam.view?.enabled &&
      mode !== "home" &&
      mode !== "drawer" &&
      mode !== "workshop" &&
      mode !== "victory"
    )
      cam.clearViewOffset();
    const preview = mode === "venue";
    if (preview !== (previousMode === "venue")) {
      const range = preview ? 2020 : 570;
      Object.assign(sun.shadow.camera, {
        left: -range,
        right: range,
        top: range,
        bottom: -range,
      });
      sun.shadow.camera.updateProjectionMatrix();
    }
    cam.fov = preview
      ? a < 0.94
        ? 68
        : 51
      : market
        ? a < 0.95
          ? 55
          : 48
        : 39;
    cam.near = 1;
    cam.aspect = a;
    cam.updateProjectionMatrix();
    const kit = mode === "starter";
    lineup.forEach((o) => (o.visible = kit));
    const menu =
      mode === "home" ||
      mode === "drawer" ||
      mode === "workshop" ||
      mode === "victory";
    pens.forEach(
      (o, i) =>
        (o.visible = market
          ? i === 0
          : !kit && (mode === "victory" ? i === 0 : i < 2 || (menu && i < 4))),
    );
    if (mode === "film") {
      tray(0, selected, collection, mods, 0);
      previousMode = mode;
      return;
    }
    if (previousMode === "film") cinema.release();
    if (mode === "elite") {
      tray(0, selected, collection, mods, 0);
      const now = performance.now(),
        portrait = a <= 1;
      if (previousMode !== mode || eliteShot.selected !== selected) {
        eliteShot = {
          selected,
          start: now,
          from: previousMode === mode ? eliteShot.angle : 0,
        };
      }
      const t = reduced.matches
        ? 1
        : Math.min(1, (now - eliteShot.start) / 680);
      const fade = (1 + Math.cos(Math.PI * t)) / 2;
      const angle = (eliteShot.angle =
        eliteShot.from * fade +
        0.16 * Math.sin(selected * 2 + 0.6) * (1 - fade));
      const distance =
        (portrait ? 505 / a : Math.max(345, 775 / a)) * (1 + 0.11 * fade);
      cam.position.set(
        distance * Math.sin(angle),
        distance * (portrait ? 0.79 : 0.58),
        distance * Math.cos(angle) * (portrait ? 0.61 : 0.815),
      );
      cam.lookAt(0, 0, 0);
      cam.setViewOffset(
        w,
        h,
        portrait ? 0 : -w * 0.18,
        portrait ? h * 0.175 : -h * 0.055,
        w,
        h,
      );
      pens[0].userData.build(player, mods[player]);
      pens[0].userData.place(-64, 46, -0.6);
      pens[1].userData.build(opponent, config.rivalKit);
      pens[1].userData.place(72 + 250 * fade, -42, 0.6 + fade * 0.3);
      previousMode = mode;
      draw();
      if (t < 1) frame = requestAnimationFrame(() => paint());
      return;
    }
    if (mode === "contest") {
      tray(0, selected, collection, mods, 0);
      if (!items?.[0]?.[8]) return;
      const many = items.length > 2;
      if (!many) {
        const [x, z] = items[focus],
          [u, v] = items[1 - focus],
          gap = Math.hypot(u - x, v - z),
          d = Math.max(358 / a, 450, gap * 1.34 + 250),
          tilt = mobile ? 0.93 : 0.79;
        if (!travelling) lockedYaw = Math.atan2(x - u, z - v);
        moving = travelling;
        const aim = contestTop
            ? new T.Vector3()
            : new T.Vector3((x + u) * 0.5, 8, (z + v) * 0.5),
          topDistance = mobile ? Math.max(1580, 870 / a) : Math.max(970, 1500 / a),
          desired = contestTop
            ? new T.Vector3(0, topDistance, 0)
            : new T.Vector3(
                d * Math.sin(tilt) * Math.sin(lockedYaw),
                d * Math.cos(tilt),
                d * Math.sin(tilt) * Math.cos(lockedYaw),
              ).add(aim);
        target.copy(aim);
        if (entry < 1 && !reduced.matches) {
          duelCamera(cam, [items[focus], items[1 - focus]], entry, desired, aim);
        } else if (previousMode !== mode || contestTop || reduced.matches) {
          cam.position.copy(desired);
          cam.lookAt(aim);
        } else {
          const now = performance.now(),
            dt = Math.min(0.05, (now - lastCameraFrame) / 1000);
          lastCameraFrame = now;
          const k = 1 - Math.exp(-10 * dt);
          target.lerp(aim, k);
          const delta = cam.position.clone().sub(target),
            angle = Math.atan2(delta.x, delta.z),
            diff = Math.atan2(Math.sin(lockedYaw - angle), Math.cos(lockedYaw - angle)),
            theta = angle + T.MathUtils.clamp(diff * (1 - Math.exp(-6 * dt)), -4 * dt, 4 * dt),
            range = T.MathUtils.lerp(delta.length(), d, k);
          cam.position.set(
            range * Math.sin(tilt) * Math.sin(theta),
            range * Math.cos(tilt),
            range * Math.sin(tilt) * Math.cos(theta),
          ).add(target);
          cam.lookAt(target);
          if (cam.position.distanceTo(desired) > 1 || target.distanceTo(aim) > 0.4)
            frame = requestAnimationFrame(() => paint());
        }
        pens.forEach((p, i) => {
          const pose = items[i];
          p.visible = !!pose && !pose[9];
          if (!p.visible) return;
          const [px, pz, r, drop, pitch, , roll, id, mod, , damage, crackedPart] = pose;
          p.userData.build(id, { ...mod, damage, crackedPart });
          p.userData.place(px, pz, -r, roll, 1, 0, 0, pitch, drop);
        });
        previousMode = mode;
        draw();
        return;
      }
      const portrait = a < 0.85;
      const height = many
        ? Math.max(1280, portrait ? 840 / a : 1520 / a)
        : Math.max(1040, 710 / a);
      const blend = T.MathUtils.smoothstep(introProgress, 0, 1);
      const angle = (portrait && many ? Math.PI / 2 : 0) + 0.55 * (1 - blend) +
        (contestRotation ? (performance.now() - contestRotationStarted) * 0.000055 : 0);
      const tilt = 0.26 + 0.57 * (1 - blend);
      const range = height * (0.45 + 0.55 * blend);
      cam.position.set(
        Math.sin(angle) * Math.sin(tilt) * range,
        range * Math.cos(tilt),
        Math.cos(angle) * Math.sin(tilt) * range,
      );
      cam.lookAt(0, 0, 0);
      pens.forEach((p, i) => {
        const pose = items[i];
        p.visible = !!pose && !pose[9];
        if (!p.visible) return;
        const [x, z, r, drop, pitch, , roll, id, mod, , damage, crackedPart] = pose;
        p.userData.build(id, { ...mod, damage, crackedPart });
        p.userData.place(x, z, -r, roll, 1, 0, 0, pitch, drop);
      });
      previousMode = mode;
      draw();
      if (contestRotation && !document.hidden)
        frame = requestAnimationFrame(() => paint());
      return;
    }
    if (mode === "reward") {
      if (previousMode !== "reward") rewardTime = 0;
      pens.forEach((pen, i) => (pen.visible = i === 1));
      const prize = pens[1];
      prize.userData.build(opponent);
      const index = collection.indexOf(opponent);
      const start = Math.max(0, Math.min(index - 1, collection.length - 3));
      const progress = rewardCamera(
        cam,
        prize,
        index - start,
        reduced.matches ? 1 : rewardTime,
      );
      tray(progress, opponent, collection, mods, 0, true, true);
      previousMode = mode;
      draw();
      return;
    }
    if (!menu && !market) tray(0, selected, collection, mods, 0);

    if (kit) {
      const distance = 520 / Math.max(1, a);
      cam.position.set(0, distance * 0.82, distance * 0.57);
      cam.lookAt(0, 0, 0);
      const width = distance * 0.708 * a;
      lineup.forEach((pen, i) => {
        const selected = colors[4 + i] === color;
        const scale =
          Math.min(distance * 0.002, width * 0.0041) * (selected ? 1.07 : 1);
        pen.userData.place(
          (i - 1) * width * 0.32,
          -distance * 0.075,
          Math.PI / 2 + (i - 1) * (a < 0.85 ? 0.19 : 0.48),
          0,
          scale,
        );
      });
      previousMode = mode;
      draw();
      return;
    }
    const game = mode === "desk" || mode === "top";

    let replay;
    if (preview) {
      cam.position.set(
        a < 0.94 ? 65 : 172,
        venue === 3 ? 384 : 306,
        a < 0.94 ? 782 : 638,
      );
      cam.lookAt(0, venue === 3 ? 88 : 20, -430);
    } else if (market) {
      const focusX = a < 0.95 ? 0 : -105;
      const distance =
        a < 0.95 ? Math.max(550, 318 / a) : Math.max(390, 490 / a);
      const focusY = a < 0.95 ? -78 : -18;
      const marketEye = new T.Vector3(
        focusX,
        focusY + distance * 0.64,
        distance * 0.72,
      );
      const marketFocus = new T.Vector3(focusX, focusY, 0);
      if (mode !== previousMode && !reduced.matches) {
        const direction = cam.getWorldDirection(new T.Vector3());
        marketCameraTransition = {
          started: performance.now(),
          fromEye: cam.position.clone(),
          fromFocus: cam.position.clone().addScaledVector(direction, distance),
        };
      }
      if (marketCameraTransition) {
        const blend = T.MathUtils.smoothstep(
          performance.now() - marketCameraTransition.started,
          0,
          480,
        );
        cam.position.lerpVectors(
          marketCameraTransition.fromEye,
          marketEye,
          blend,
        );
        cam.lookAt(
          marketCameraTransition.fromFocus.clone().lerp(marketFocus, blend),
        );
        if (blend === 1) marketCameraTransition = null;
      } else {
        cam.position.copy(marketEye);
        cam.lookAt(marketFocus);
      }
      if (!document.hidden && !reduced.matches)
        frame = requestAnimationFrame(animate);
    } else if (menu) {
      const now = performance.now();
      const dt =
        lastMenuFrame &&
        ["home", "drawer", "workshop", "victory"].includes(previousMode)
          ? (now - lastMenuFrame) / 1000
          : 0;
      lastMenuFrame = now;
      const shot = follow(
        cam,
        w,
        h,
        dt,
        mode === "drawer" || mode === "workshop",
        reduced.matches,
        mode === "workshop",
      );
      replay = mode === "victory" ? [[0, 0, -0.45]] : shot.positions;
      drawerProgress = shot.progress;
      if (drawerProgress > 0.68) pens.forEach((p) => (p.visible = false));
      const rotating = tray(
        drawerProgress,
        selected,
        collection,
        mods,
        rot,
        reduced.matches,
        false,
        shot.work,
      );
      if (
        !document.hidden &&
        !reduced.matches &&
        (mode === "home" ||
          drawerProgress < 1 ||
          rotating ||
          shot.transitioning)
      )
        frame = requestAnimationFrame(animate);
    } else if (game) {
      if (!items) return;
      const [x, z] = items[focus],
        [u, v] = items[1 - focus];
      const gap = Math.hypot(u - x, v - z);
      const overhead = mode === "top";
      const d = overhead
        ? mobile
          ? Math.max(1580, 870 / a)
          : Math.max(970, 1500 / a)
        : Math.max(358 / a, 450, gap * 1.34 + 250);
      if (mode !== previousMode) {
        switchView =
          ["desk", "top"].includes(previousMode) &&
          !travelling &&
          !reduced.matches
            ? {
                eye: cam.position.clone(),
                target: target.clone(),
                start: performance.now(),
              }
            : null;
      }
      if (overhead && !switchView && entry === 1 && !items.some((p) => p[5])) {
        cam.near = Math.max(1, d - 170);
        cam.updateProjectionMatrix();
      }
      const tilt = overhead ? 0.0001 : mobile ? 0.93 : 0.79;
      if (!travelling) lockedYaw = Math.atan2(x - u, z - v);
      moving = travelling;
      const yaw = overhead ? (mobile ? Math.PI / 2 : 0) : lockedYaw;
      const aim = overhead
        ? new T.Vector3()
        : new T.Vector3((x + u) * 0.5, 8, (z + v) * 0.5);
      const desired = new T.Vector3(
        d * Math.sin(tilt) * Math.sin(yaw),
        d * Math.cos(tilt),
        d * Math.sin(tilt) * Math.cos(yaw),
      ).add(aim);
      if (mode !== previousMode || overhead || entry < 1 || reduced.matches) {
        lastCameraFrame = performance.now();
        target.copy(aim);
        cam.position.copy(desired);
      } else {
        const now = performance.now(),
          dt = Math.min(0.05, (now - lastCameraFrame) / 1000);
        lastCameraFrame = now;
        const k = 1 - Math.exp(-10 * dt);
        target.lerp(aim, k);
        // Orbit instead of cutting through the table as the pens pass each other.
        const delta = cam.position.clone().sub(target),
          angle = Math.atan2(delta.x, delta.z);
        const diff = Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle));
        const theta =
          angle +
          T.MathUtils.clamp(diff * (1 - Math.exp(-6 * dt)), -4 * dt, 4 * dt);
        const range = T.MathUtils.lerp(delta.length(), d, k);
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
      if (switchView) {
        const blend = T.MathUtils.smoothstep(
          performance.now() - switchView.start,
          0,
          340,
        );
        cam.position.lerpVectors(switchView.eye, desired, blend);
        target.lerpVectors(switchView.target, aim, blend);
        if (blend === 1) switchView = null;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => paint());
      }
      cam.lookAt(target);
      if (entry < 1 && !reduced.matches)
        duelCamera(cam, items, entry, desired, aim);
    } else {
      cam.position.set(0, mobile ? 235 : 164, mobile ? 415 : 327);
      cam.lookAt(0, 0, mobile ? 35 : 30);
    }
    const poses = preview
      ? [
          [0, -150, 0.18],
          [0, 32, -0.21],
        ]
      : menu
        ? replay
        : market
          ? [[0, 0, 0]]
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
    if (market) {
      const now = performance.now();
      if (previousMode !== "market") {
        marketAngle = -0.28;
        marketTime = now;
        lastRotation = rot;
        resumeSpin = 0;
      }
      if (lastRotation !== rot) resumeSpin = now + 1800;
      if (!reduced.matches && now > resumeSpin)
        marketAngle += Math.min(120, now - marketTime) * 0.00068;
      lastRotation = rot;
      marketTime = now;
    }
    pens.forEach((p, i) => {
      if (!p.visible) return;
      const [x, z, r, drop = 0, pitch = 0] = poses[i];
      const id = market ? selected : [player, opponent, 6, 3][i];
      p.userData.build(
        id,
        market || i === 0 ? mods[id] : game ? config.rivalKit : undefined,
      );
      const marketScale = T.MathUtils.lerp(
        0.78,
        0.95,
        T.MathUtils.smoothstep(
          performance.now() - marketSelectionStarted,
          0,
          210,
        ),
      );
      const scale = mode === "victory" ? 1.45 : market ? marketScale : 1;
      p.userData.place(
        x,
        z,
        market ? marketAngle + rot : -r,
        poses[i][6] || 0,
        scale,
        0,
        0,
        pitch,
        drop,
      );
    });
    if (game && !reduced.matches) {
      const falling = items.find((item) => item[5] > 0);
      if (falling) {
        const [x, z, , drop, , age] = falling;
        const t = Math.min(1, age / 30),
          fade = t * t * (3 - 2 * t);
        const direction =
          Math.abs(x) > 480
            ? new T.Vector3(Math.sign(x), 0, 0)
            : new T.Vector3(0, 0, Math.sign(z));
        const aim = new T.Vector3(x, 9 - drop, z);
        const eye = aim.clone().addScaledVector(direction, mobile ? 540 : 300);
        eye.x += direction.z * 154;
        eye.z -= direction.x * 154;
        eye.y += 147;
        cam.position.lerp(eye, fade);
        cam.lookAt(target.clone().lerp(aim, fade));
        cancelAnimationFrame(frame);
      }
    }
    previousMode = mode;
    draw();
  }
  return {
    paint,
    project,
    film(movie, time) {
      if (view?.mode === "film")
        cinema.render(movie, time, view.mods, reduced.matches);
    },
    reward(t) {
      rewardTime = t;
      if (view.mode === "reward") paint();
    },
    introduce(t) {
      const restore = entry < 1 && t === 1;
      entry = t;
      if (restore) previousMode = undefined;
      if (last && ["top", "desk", "contest"].includes(view.mode)) paint();
    },
    hold: () => {
      switchView = null;
      cancelAnimationFrame(frame);
    },
    rotateCamera(enabled) {
      contestRotation = Boolean(enabled);
      contestRotationStarted = performance.now();
      paint();
    },
    setContestTop(enabled) {
      contestTop = Boolean(enabled);
      paint();
    },
    setDuelPresentation(enabled) {
      duelPresentation = Boolean(enabled);
      if (!view) return;
      const nextMode = duelPresentation
        ? (duelOverhead ? "top" : "desk")
        : (view.mode === "desk" || view.mode === "top" ? "contest" : view.mode);
      if (view.mode !== nextMode) {
        view = { ...view, mode: nextMode };
        paint();
      }
    },
    setDuelView(overhead) {
      if (!duelPresentation || !view) return;
      duelOverhead = Boolean(overhead);
      const nextMode = duelOverhead ? "top" : "desk";
      if (view.mode !== nextMode) {
        view = { ...view, mode: nextMode };
        paint();
      }
    },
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
      environmentModel?.dispose();
      cinema.dispose();
      wood.dispose();
      world.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.normalMap?.dispose();
        o.material?.roughnessMap?.dispose();
        o.material?.aoMap?.dispose();
        o.material?.dispose();
      });

      reflections.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
export default function Room({
  api,
  mode,
  color,
  player,
  opponent,
  rivalKit,
  mods,
  collection,
  selected,
  rot,
  venue = 0,
  firstBlood = false,
  onReady,
}) {
  const canvas = useRef(),
    room = useRef(),
    onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  useImperativeHandle(
    api,
    () => ({
      paint: (...args) => room.current.paint(...args),
      film: (movie, time) => room.current?.film(movie, time),
      reward: (t) => room.current?.reward(t),
      introduce: (t) => room.current?.introduce(t),
      hold: () => room.current.hold(),
      rotateCamera: (enabled) => room.current?.rotateCamera(enabled),
      setContestTop: (enabled) => room.current?.setContestTop(enabled),
      setDuelPresentation: (enabled) => room.current?.setDuelPresentation(enabled),
      setDuelView: (overhead) => room.current?.setDuelView(overhead),
      project: (...args) => room.current.project(...args),
      point: (e) => room.current.point(e),
    }),
    [],
  );
  useEffect(() => {
    let scene;
    try {
      scene = build(canvas.current, () => onReadyRef.current?.());
    } catch (error) {
      console.warn("3D room unavailable; using the lightweight desk fallback", error);
      const context = canvas.current.getContext("2d");
      const fallback = {
        paint(_view, poses = []) {
          const c = canvas.current;
          if (!c || !context) return;
          const w = c.clientWidth,
            h = c.clientHeight,
            dpr = Math.min(devicePixelRatio || 1, 1.5);
          c.width = w * dpr;
          c.height = h * dpr;
          context.setTransform(dpr, 0, 0, dpr, 0, 0);
          context.fillStyle = "#101522";
          context.fillRect(0, 0, w, h);
          const g = context.createLinearGradient(0, h * 0.25, 0, h);
          g.addColorStop(0, "#74422d");
          g.addColorStop(1, "#21130f");
          context.fillStyle = g;
          context.fillRect(0, h * 0.3, w, h * 0.7);
          context.fillStyle = "#d39a62";
          context.font = "700 14px sans-serif";
          context.textAlign = "center";
          context.fillText("BIRO BRAWL · DESK VIEW", w / 2, h * 0.35);
          poses.forEach((pose, i) => {
            const [x, y, angle, drop = 0] = pose;
            const px = w / 2 + x * w / 960,
              py = h * 0.58 + y * h / 540 - drop * h / 540;
            context.save();
            context.translate(px, py);
            context.rotate(angle || 0);
            context.fillStyle = i % 2 ? "#e7b85f" : "#62cde7";
            context.strokeStyle = "#20150f";
            context.lineWidth = 3;
            context.beginPath();
            context.roundRect(-w * 0.065, -7, w * 0.13, 14, 7);
            context.fill();
            context.stroke();
            context.restore();
          });
        },
        project(x, y) {
          const r = canvas.current.getBoundingClientRect();
          return { x: r.left + r.width / 2 + (x - 300) * r.width / 960, y: r.top + r.height * 0.58 + (y - 300) * r.height / 540 };
        },
        point(e) {
          const r = canvas.current.getBoundingClientRect();
          return { x: 300 + (e.clientX - r.left - r.width / 2) * 960 / r.width, y: 300 + (e.clientY - r.top - r.height * 0.58) * 540 / r.height };
        },
        film() {}, reward() {}, introduce() {}, hold() {}, resize() { this.paint(); }, dispose() {},
      };
      scene = fallback;
      scene.paint();
      onReadyRef.current?.();
    }
    room.current = scene;
    const observer = new ResizeObserver(() => scene.resize());
    observer.observe(canvas.current);
    return () => {
      observer.disconnect();
      scene.dispose();
      room.current = null;
    };
  }, [api]);
  useEffect(
    () =>
      room.current.paint({
        mode,
        color,
        player,
        opponent,
        rivalKit,
        mods,
        collection,
        selected,
        rot,
        venue,
        firstBlood,
      }),
    [
      api,
      mode,
      color,
      player,
      opponent,
      rivalKit,
      mods,
      collection,
      selected,
      rot,
      venue,
      firstBlood,
    ],
  );
  return <canvas className="room" ref={canvas} />;
}
