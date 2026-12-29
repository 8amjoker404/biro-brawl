import { autoGraphics } from "../game/graphics";
import { director } from "../story/director";
import { woodLibrary } from "./surfaces";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { rewardCamera } from "./rewardCamera";
import { duelCamera, tableFraming } from "./duelCamera";
import { penModel } from "./penModel";
import { drawer } from "./drawer";
import { environment } from "./environment";
import { venues } from "../data/venues";
import { menuCamera } from "./menuCamera";
import { models } from "../data/pens";
import { colors } from "../data/catalog";
import { desk } from "../game/physics";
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
  const graphics = autoGraphics();
  let materialsReady = false, ready = false;
  function draw() {
    renderer.render(world, cam);
    if (materialsReady && !ready) {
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
  world.environmentIntensity = 0.52;
  generator.dispose();
  studio.dispose();
  const arenas = new Map();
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
    left: -600,
    right: 600,
    top: 560,
    bottom: -560,
    far: 5800,
  });
  const coarse = matchMedia("(pointer:coarse)").matches;
  const shadowSize = coarse ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.radius = coarse ? 1.6 : 2.2;
  sun.shadow.intensity = 0.84;
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.12;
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
    materialsReady = true;
    if (view) draw();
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
    frame = 0,
    previousMode,
    moving = false,
    lockedYaw = 0;

  let eliteShot;
  let lastCameraFrame = 0,
    switchView;
  let lastMenuFrame = 0,
    marketCameraTransition = null,
    displayKey = null,
    slideStart = 0,
    slideDirection = 1,
    venueMotion;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function animate(now) {
    if (
      !["home", "drawer", "workshop", "victory", "market", "penPreview"].includes(
        view.mode,
      ) ||
      document.hidden ||
      reduced.matches
    )
      return;
    if (now - slideStart > 260 && now - lastMenuFrame < 1000 / 30) {
      frame = requestAnimationFrame(animate);
      return;
    }
    paint();
  }
  function resume() {
    if (
      ["home", "drawer", "workshop", "victory", "market", "penPreview"].includes(view?.mode)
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
    travelling = moving,
  ) {
    cancelAnimationFrame(frame);
    view = config;
    const game = config.mode === "desk" || config.mode === "top";
    last = game ? items : null;
    moving = game && travelling;
    if (!game) {
      switchView = null;
      entry = 1;
    }
    if (config.mode !== "top") cam.up.set(0, 1, 0);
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
    cage.visible = game && Boolean(config.firstBlood);
    const market = mode === "market";
    const display = market || mode === "penPreview";
    if (display) {
      const key = selected + ":" + (mods[selected]?.color || "");
      if (key !== displayKey || previousMode !== mode) {
        slideDirection = config.direction || 1;
        slideStart = previousMode === mode && !reduced.matches ? performance.now() : 0;
        displayKey = key;
      }
    }
    if (mode !== "venue") venueMotion?.cancel();
    let slideVenue = false;
    if (location !== venue) {
      slideVenue = mode === "venue" && previousMode === mode && !reduced.matches;
      location = venue;
      environmentModel?.hide();
      environmentModel = arenas.get(venue);
      if (environmentModel) {
        arenas.delete(venue);
        environmentModel.show();
      } else environmentModel = environment(world, venue, wood);
      arenas.set(venue,environmentModel);
      // Keep one previous room for quick backtracking without holding the whole campus.
      if (arenas.size > 2) {
        const oldest = arenas.keys().next().value;
        arenas.get(oldest).dispose();
        arenas.delete(oldest);
      }
      follow = menuCamera(venue);
      sun.color.set(venues[venue].light);
      ambient.color.set(venues[venue].sky);
      ambient.groundColor.set(venue === 5 ? 0x343595 : 0xffd2b0);
      const { key, fill, reflections } = venues[venue];
      sun.intensity = key;
      ambient.intensity = fill;
      world.environmentIntensity = reflections;
      slats.visible = [0, 3, 4].includes(venue);
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      a = w / h;
    if (!w || !h) return;
    const mobile = a < 0.95;
    const slide = slideStart && !reduced.matches
      ? slideDirection * Math.pow(Math.max(0, 1 - (performance.now()-slideStart)/245), 3)
      : 0;
    if (game && config.quality === "Auto" && !document.hidden && (moving || entry < 1)) {
      graphics.sample(performance.now());
    } else graphics.reset();
    const { low, density } = graphics.settings(config.quality, mobile || coarse, devicePixelRatio);
    if (renderer.getPixelRatio() !== density) renderer.setPixelRatio(density);
    renderer.shadowMap.enabled = !low;
    if (venue === 0) {
      const daylight = low || reduced.matches ? 0 : Math.sin(performance.now() / 8500);
      sun.position.x = 1950 + daylight * 155;
      sun.intensity = venues[venue].key + daylight * 0.065;
    } else sun.position.x = 1950;
    pens.forEach((p) => p.userData.setLight?.(sun.position.x, sun.position.z));
    lineup.forEach((p) => p.userData.setLight?.(sun.position.x, sun.position.z));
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
      const rx = preview ? 2020 : 600;
      const ry = preview ? 2020 : 560;
      Object.assign(sun.shadow.camera, {
        left: -rx,
        right: rx,
        top: ry,
        bottom: -ry,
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

    if (mode === "penPreview") {
      lastMenuFrame = performance.now();
      const time = reduced.matches ? 0 : lastMenuFrame / 1000;
      const distance = Math.max(188, models[selected].length / (0.708 * a * 0.72));
      cam.position.set(0, 7 + distance * 0.8, distance * 0.6);
      cam.lookAt(0, 7, 0);
      cam.setViewOffset(w, h, 0, h * 0.11, w, h);
      pens[1].visible = false;
      const pen = pens[0].userData;
      pen.build(selected, mods[selected]);
      const angle = Math.min(0.73, 0.32 / a) + 0.13 * Math.sin(time * 0.82);
      pen.place(slide * models[selected].length * .72, 0, angle, rot + time * 1.4);
      previousMode = mode;
      draw();
      if (!document.hidden && !reduced.matches) frame = requestAnimationFrame(animate);
      return;
    }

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
      const overhead = mode === "top";
      const { aim, yaw, tilt, distance: d } = tableFraming(
        items, config, a, travelling ? lockedYaw : undefined,
      );
      if (travelling && !overhead && !reduced.matches && config.focus) {
        const { index, weight } = config.focus;
        const [x, z, , drop] = items[index];
        aim.lerp(new T.Vector3(x, 8 - Math.min(drop, 110), z), weight);
      }
      if (!overhead && !travelling) lockedYaw = yaw;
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
      if (overhead && !switchView && entry === 1 && !items.some((p) => !p[9] && p[5])) {
        cam.near = Math.max(1, d - 170);
        cam.updateProjectionMatrix();
      }
      cam.up.set(
        overhead ? -Math.sin(yaw) : 0,
        overhead ? 0 : 1,
        overhead ? -Math.cos(yaw) : 0,
      );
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
        const response = dt * (config.sensitivity || 1);
        const k = 1 - Math.exp(-10 * response);
        target.lerp(aim, k);
        // Orbit instead of cutting through the table as the pens pass each other.
        const delta = cam.position.clone().sub(target),
          angle = Math.atan2(delta.x, delta.z);
        const diff = Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle));
        const theta =
          angle +
          T.MathUtils.clamp(diff * (1 - Math.exp(-6 * response)), -4 * response, 4 * response);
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
        duelCamera(cam, [items[config.near], items[config.far]], entry, desired, aim);
    } else {
      cam.position.set(0, mobile ? 235 : 164, mobile ? 415 : 327);
      cam.lookAt(0, 0, mobile ? 35 : 30);
    }
    const poses = preview
      ? [
          [0, -150, 0],
          [0, 32, Math.PI],
        ]
      : menu
        ? replay
        : market
          ? [[0, 0, 0]]
          : game
            ? items
            : mobile
              ? [
                  [0, -39, 0],
                  [0, -138, Math.PI],
                ]
              : [
                  [110, 81, 0],
                  [97, -53, Math.PI],
                ];
    if (!poses) return;
    if (market) {
      const now = performance.now();
      lastMenuFrame = now;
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
      if (game) p.visible = Boolean(poses[i] && !poses[i][9]);
      if (!p.visible) return;
      const [x, z, r, drop = 0, pitch = 0, , roll, penId, mod, , damage, crackedPart] = poses[i];
      const id = game ? penId : market ? selected : [player, opponent, 6, 3][i];
      p.userData.build(id, game
        ? { ...mod, damage, crackedPart }
        : market || i === 0 ? mods[id] : undefined,
      );
      const scale = mode === "victory" ? 1.45 : market ? (mobile ? 1.23 : 1.04) : 1;
      p.userData.place(
        market ? x + slide * 180 : x,
        z,
        market ? marketAngle + rot : -r,
        roll || 0,
        scale,
        0,
        0,
        pitch,
        drop,
      );
    });
    if (game && mode !== "top" && !reduced.matches) {
      const falling = items.find((item) => !item[9] && item[5] > 0);
      if (falling) {
        const [x, z, , drop, , age] = falling;
        const t = Math.min(1, age / 30),
          fade = t * t * (3 - 2 * t);
        const direction =
          Math.abs(x) / desk.width > Math.abs(z) / desk.depth
            ? new T.Vector3(Math.sign(x), 0, 0)
            : new T.Vector3(0, 0, Math.sign(z));
        const aim = new T.Vector3(x, 9 - drop, z);
        const eye = aim.clone().addScaledVector(direction, mobile ? 540 : 300);
        eye.x += direction.z * 154;
        eye.z -= direction.x * 154;
        eye.y += 147;
        cam.up.set(0, 1, 0);
        cam.position.lerp(eye, fade);
        cam.lookAt(target.clone().lerp(aim, fade));
        cancelAnimationFrame(frame);
      }
    }
    // A wide portrait shot can put the camera above the ceiling lights.
    if (game && cam.position.y > 1000) {
      cam.near = Math.max(cam.near, cam.position.y - 1000);
      cam.updateProjectionMatrix();
    }
    previousMode = mode;
    draw();
    if (slideVenue) {
      venueMotion?.cancel();
      venueMotion = canvas.animate([
        {transform: `translateX(${(config.direction || 1)*9}%) scale(1.18)`, opacity:.65},
        {transform:"none", opacity:1},
      ], {duration:280,easing:"cubic-bezier(.18,.74,.23,1)"});
    }
    if (game) config.onProject?.(project);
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
      if (last) paint();
    },
    hold: () => {
      switchView = null;
      cancelAnimationFrame(frame);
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
      venueMotion?.cancel();
      for (const arena of arenas.values()) arena.dispose();
      arenas.clear();
      cinema.dispose();
      wood.dispose();
      world.traverse((o) => {
        o.userData?.profile?.dispose?.();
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
  venue = 0, quality, sensitivity, direction,
  onReady,
}) {
  const canvas = useRef(),
    room = useRef(),
    background = useRef(),
    inMatch = useRef(false),
    onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  useImperativeHandle(
    api,
    () => ({
      paintMatch(poses, view, moving = false) {
        inMatch.current = true;
        room.current.paint({ ...background.current, ...view }, poses, moving);
      },
      endMatch() {
        inMatch.current = false;
        if (room.current && background.current) room.current.paint(background.current);
      },
      film: (movie, time) => room.current?.film(movie, time),
      reward: (t) => room.current?.reward(t),
      introduce: (t) => room.current?.introduce(t),
      hold: () => room.current.hold(),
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
      canvas.current.dataset.lightweight = "true";
      const context = canvas.current.getContext("2d");
      let config = {}, items = [], scale = 1, yaw = 0;
      const fallback = {
        paint(view = config, poses = items) {
          config = view;
          items = ["desk", "top"].includes(view.mode) ? poses : [];
          const c = canvas.current;
          if (!c || !context) return;
          const w = c.clientWidth, h = c.clientHeight;
          const dpr = Math.min(devicePixelRatio || 1, view.quality === "Low" ? 0.85 : 1.5);
          if (c.width !== Math.floor(w * dpr)) c.width = w * dpr;
          if (c.height !== Math.floor(h * dpr)) c.height = h * dpr;
          context.setTransform(dpr, 0, 0, dpr, 0, 0);
          context.fillStyle = "#101522";
          context.fillRect(0, 0, w, h);
          yaw = (w < h ? Math.PI / 2 : 0) +
            (view.mode === "top" ? T.MathUtils.degToRad(view.rotation) : view.seat === 1 ? Math.PI : 0);
          const vertical = Math.abs(Math.sin(yaw)) > 0.5;
          scale = Math.min(w * 0.94 / (vertical ? 540 : 960), h * 0.73 / (vertical ? 960 : 540));
          context.translate(w / 2, h / 2);
          context.scale(scale, scale);
          context.rotate(yaw);
          const g = context.createLinearGradient(0, -270, 0, 270);
          g.addColorStop(0, "#74422d");
          g.addColorStop(1, "#382019");
          context.fillStyle = g;
          context.fillRect(-480, -270, 960, 540);
          items.forEach(([x, y, angle, drop, , , , id, mod, out]) => {
            if (out) return;
            const { length, width, color } = models[id];
            context.save();
            context.translate(x, y + drop);
            context.rotate(angle);
            context.fillStyle = mod?.color || color;
            context.strokeStyle = "#20150f";
            context.lineWidth = 2;
            context.beginPath();
            context.roundRect(-length / 2, -width / 2, length, width, width / 2);
            context.fill();
            context.stroke();
            context.restore();
          });
          view.onProject?.(this.project);
        },
        project(x, y) {
          const r = canvas.current.getBoundingClientRect();
          const dx = (x - 300) * scale, dy = (y - 300) * scale;
          return {
            x: r.left + r.width / 2 + dx * Math.cos(yaw) - dy * Math.sin(yaw),
            y: r.top + r.height / 2 + dx * Math.sin(yaw) + dy * Math.cos(yaw),
          };
        },
        point(e) {
          const r = canvas.current.getBoundingClientRect();
          const dx = (e.clientX - r.left - r.width / 2) / scale;
          const dy = (e.clientY - r.top - r.height / 2) / scale;
          return {
            x: 300 + dx * Math.cos(yaw) + dy * Math.sin(yaw),
            y: 300 - dx * Math.sin(yaw) + dy * Math.cos(yaw),
          };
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
    () => {
      background.current = {
        quality, sensitivity, mode, direction,
        color,
        player,
        opponent,
        rivalKit,
        mods,
        collection,
        selected,
        rot,
        venue,
      };
      if (!inMatch.current) room.current.paint(background.current);
    },
    [
      api, quality, sensitivity, direction,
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
    ],
  );
  return <canvas className="room" ref={canvas} />;
}
