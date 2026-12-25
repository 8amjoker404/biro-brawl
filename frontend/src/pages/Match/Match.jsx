import { profile } from "../../data/pens";
import RivalArt from "../../components/RivalArt";
import RoundBar from "../../components/RoundBar";
import { equipment } from "../../story/elite";
import { fixedClock } from "../../game/clock";
import { introDuration } from "../../scenes/duelCamera";
import FlickHand from "../../components/FlickHand";
import { pens } from "../../data/catalog";
import { roster } from "../../data/roster";
import { venues } from "../../data/venues";
import { choose, start } from "../../game/competition.js";
import { useRef, useState, useEffect, useEffectEvent } from "react";
import Matter from "matter-js";

import { braking, round, impulse, shoot, fall, edgeInfo, unsupported } from "../../game/physics";
const { Engine, Body } = Matter;
export default function Match({
  name,
  opponent,
  local,
  mod,
  venue,
  playerPen,
  enemyPen,
  rank,
  level,
  api,
  photo,
  rival,
  guide,
  top,
  paused,
  sound,
  finish,
  matchMode = "Ladder",
  playerReaction,
  checkpoint = null,
  onCheckpoint,
}) {
  const observed = useRef(null);
  const [state, set] = useState(() => {
    const restored = round(
      0,
      0,
      level,
      [playerPen, enemyPen],
      venue,
      mod,
      undefined,
      equipment[rank],
    );
    if (checkpoint?.pens?.length === restored.pens.length) {
      checkpoint.pens.forEach((saved, index) => {
        const pen = restored.pens[index];
        Body.setPosition(pen, { x: saved.x, y: saved.y });
        Body.setAngle(pen, saved.angle);
        Body.setVelocity(pen, saved.velocity);
        Body.setAngularVelocity(pen, saved.angularVelocity);
        pen.air = saved.air || 0;
        pen.drop = saved.drop || 0;
        pen.pitch = saved.pitch || 0;
        pen.pitchRate = saved.pitchRate || 0;
        pen.vertical = saved.vertical || 0;
        pen.roll = saved.roll || 0;
        pen.bounced = Boolean(saved.bounced);
        pen.landed = Boolean(saved.landed);
        pen.frictionAir = saved.frictionAir ?? pen.frictionAir;
        if (pen.air) pen.collisionFilter.mask = 0;
      });
      restored.turn = checkpoint.turn ?? 0;
      restored.moving = Boolean(checkpoint.moving);
      restored.wait = checkpoint.wait || 0;
      restored.plan = checkpoint.plan || null;
      restored.still = checkpoint.still || 0;
      restored.fell = checkpoint.fell || null;
      restored.knockoutAnnounced = Boolean(checkpoint.knockoutAnnounced);
    }
    return restored;
  });
  const [scores, score] = useState(() => checkpoint?.scores || [0, 0]);
  const [turn, next] = useState(() => checkpoint?.turn ?? 0);
  const [message, say] = useState(() => checkpoint?.message || "");
  const [releaseCue, releaseHand] = useState(null);
  const [hitCallout, announceHit] = useState(null);
  const [rivalLine, sayRival] = useState(null);
  const [aim, draw] = useState(null);
  const turnQuip = useRef(false);
  const lastHitQuip = useRef(0);

  const pointer = useRef(null);
  const [rolling, move] = useState(() => Boolean(checkpoint?.moving));
  const [preview, show] = useState(null);
  const [phase, setPhase] = useState(
    checkpoint ? "play" : rank === undefined ? "far" : "play",
  );
  const ready = phase === "play";
  const persistCheckpoint = useEffectEvent((snapshot) => onCheckpoint?.(snapshot));
  useEffect(() => {
    if (!ready || !onCheckpoint) return;
    const save = () => persistCheckpoint({
      scores,
      turn: state.turn,
      message,
      moving: state.moving,
      wait: state.wait || 0,
      plan: state.plan || null,
      still: state.still || 0,
      fell: state.fell || null,
      knockoutAnnounced: Boolean(state.knockoutAnnounced),
      pens: state.pens.map((pen) => ({
        x: pen.position.x,
        y: pen.position.y,
        angle: pen.angle,
        velocity: { x: pen.velocity.x, y: pen.velocity.y },
        angularVelocity: pen.angularVelocity,
        air: pen.air || 0,
        drop: pen.drop || 0,
        pitch: pen.pitch || 0,
        pitchRate: pen.pitchRate || 0,
        vertical: pen.vertical || 0,
        roll: pen.roll || 0,
        bounced: Boolean(pen.bounced),
        landed: Boolean(pen.landed),
        frictionAir: pen.frictionAir,
      })),
    });
    save();
    const timer = setInterval(save, 350);
    return () => clearInterval(timer);
  }, [ready, state, scores, message, onCheckpoint]);
  function rivalQuip(kind) {
    if (local) return;
    const rival = roster[rank ?? 0];
    const chapter = rival?.chapter;
    const voice = rival?.traits || "";
    let text;
    if (kind === "aiTurn") {
      text = /quiet|observant|patient/i.test(voice)
        ? "Let it settle. Then I’ll take my shot."
        : /clever|mischievous|inventive/i.test(voice)
          ? "There’s an opening. I think I see it."
          : /fearless|intimidating|aggressive/i.test(voice)
            ? "All right. Here comes the flick."
            : "Let me line this one up.";
    } else if (kind.endsWith("Hit")) {
      const now = performance.now();
      if (now - lastHitQuip.current < 3200) return;
      lastHitQuip.current = now;
    }
    if (!text && matchMode === "Ladder" && chapter) {
      text = kind === "playerHit"
        ? chapter.returning
        : kind === "aiHit"
          ? chapter.retry
          : kind === "playerWin"
            ? chapter.loss
            : kind === "aiWin"
              ? chapter.win
              : chapter.first;
    } else if (!text && kind === "playerHit") {
      text = /quiet|observant|patient/i.test(voice)
        ? "I saw the angle. I didn't expect that spin."
        : /clever|mischievous|inventive/i.test(voice)
          ? "Nice. Now I know what that wobble means."
          : /fearless|intimidating|aggressive/i.test(voice)
            ? "Good hit. I can take another."
            : "Okay, that was clean. Your move.";
    } else if (!text && kind === "aiHit") {
      text = /quiet|observant|patient/i.test(voice)
        ? "You gave that shot away."
        : /clever|mischievous|inventive/i.test(voice)
          ? "And around it goes. Did you see that?"
          : /fearless|intimidating|aggressive/i.test(voice)
            ? "That's the sound of a direct hit."
            : "Solid contact. Let's see where it stops.";
    } else if (!text && kind === "playerWin") text = chapter?.loss || "All right. You earned that round.";
    else if (!text && kind === "aiWin") text = chapter?.win || "One round to me. Ready?";
    else if (!text) text = chapter?.retry || "Still close. Try that again.";
    if (matchMode === "Practice") {
      text = {
        playerHit: "Good practice. That angle worked.",
        aiHit: "Watch the follow-through on that one.",
        aiTurn: "Take your time. I'm ready.",
        playerWin: "Nice work. Want another round?",
        aiWin: "That was close. Let's run it back.",
      }[kind] || "Good practice. Keep working on the angle.";
    }
    sayRival({ text, id: performance.now() });
  }
  const speak = useEffectEvent(rivalQuip);
  useEffect(() => {
    if (!playerReaction || local) return;
    const rival = roster[rank ?? 0];
    const reply = /quiet|observant|patient/i.test(rival?.traits || "")
      ? "Noted. I won't rush it."
      : /clever|mischievous|inventive/i.test(rival?.traits || "")
        ? "Talk is cheap. Show me the next flick."
        : /fearless|intimidating|aggressive/i.test(rival?.traits || "")
          ? "Keep talking. I'm lining up."
          : "Ha. Your turn.";
    const timer = setTimeout(
      () => sayRival({ text: reply, id: performance.now() }),
      480,
    );
    return () => clearTimeout(timer);
  }, [playerReaction, rank, local]);
  useEffect(() => {
    if (turn !== 1) {
      turnQuip.current = false;
      return;
    }
    if (!ready || paused || rolling || message || local || turnQuip.current) return;
    turnQuip.current = true;
    if (Math.random() > 0.38) return;
    const timer = setTimeout(() => speak("aiTurn"), 520);
    return () => clearTimeout(timer);
  }, [ready, paused, rolling, message, local, turn]);
  useEffect(() => {
    if (!rivalLine) return;
    const timer = setTimeout(() => {
      sayRival((current) => current?.id === rivalLine.id ? null : current);
    }, hitCallout ? 3600 : 2600);
    return () => clearTimeout(timer);
  }, [rivalLine, hitCallout]);
  useEffect(() => {
    if (!hitCallout) return;
    const timer = setTimeout(() => {
      announceHit((current) => current?.id === hitCallout.id ? null : current);
    }, 1450);
    return () => clearTimeout(timer);
  }, [hitCallout]);
  useEffect(() => {
    if (ready || paused) return;
    const scene = api.current;
    let frame, start;
    function tick(now) {
      start ??= now;
      const t = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : Math.min(1, (now - start) / introDuration);
      scene.introduce(t);
      setPhase(
        t === 1 ? "play" : t < 0.34 ? "far" : t < 0.78 ? "near" : "both",
      );
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      scene.introduce(1);
    };
  }, [ready, paused, api]);
  function guideLine(p, offset, angle, power) {
    const x = p.position.x + offset * Math.cos(p.angle),
      y = p.position.y + offset * Math.sin(p.angle);
    // Follow the impulse ray back to the barrel surface. This leaves its torque unchanged.
    const normal = Math.abs(Math.sin(angle - p.angle));
    const along = Math.cos(angle - p.angle);
    const endRoom =
      along > 0
        ? offset + p.spec.balance - p.spec.front
        : p.spec.rear - offset - p.spec.balance;
    const { sections, r } = profile(p.spec);
    const axial = offset + p.spec.balance;
    const radius = sections.reduce(
      (max, [a, b, u, v]) =>
        axial < a || axial > b
          ? max
          : Math.max(max, r * (u + ((v - u) * (axial - a)) / (b - a))),
      0,
    );
    const depth = Math.min(
      radius / Math.max(0.01, normal),
      Math.max(0, endRoom) / Math.max(0.01, Math.abs(along)),
    );
    const a = api.current.project(
        x - depth * Math.cos(angle),
        y - depth * Math.sin(angle),
      ),
      b = api.current.project(
        x + Math.cos(angle) * 110,
        y + Math.sin(angle) * 110,
      );
    const shot = impulse(p, angle, power, offset);
    const speed = Math.hypot(shot.x, shot.y);
    let remaining = speed,
      travel = 0;
    const trail = [];
    for (let i = 1; i <= 32 && remaining > 0.22; i++) {
      const drag = p.frictionAir / 2;
      remaining = Math.max(0, remaining - drag * braking) * (1 - drag);
      travel += remaining / (2 * speed);
      if (i % 3 === 0)
        trail.push(
          api.current.project(
            p.position.x + shot.x * travel,
            p.position.y + shot.y * travel,
          ),
        );
    }
    return {
      trail,
      sx: a.x,
      sy: a.y,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      power,
      shot,
    };
  }
  const botAim = useEffectEvent((offset, angle, power) =>
    guideLine(state.pens[1], offset, angle, power),
  );
  const clearGrip = useEffectEvent(() => {
    pointer.current = null;
    draw(null);
  });
  useEffect(() => {
    const id = requestAnimationFrame(clearGrip);
    return () => cancelAnimationFrame(id);
  }, [paused, top]);

  function cancel() {
    pointer.current = null;
    draw(null);
  }
  const done = useEffectEvent((fallen) => {
    const pts = [...scores];
    const winner = fallen[0] ? 1 : 0;
    if (fallen.every(Boolean)) say("Double knockout · Replay");
    else {
      pts[winner]++;
      score(pts);
      say((winner ? opponent : name) + " wins the round");
      sound?.("win");
      if (pts[winner] === 2) finish(pts);
    }
  });
  useEffect(() => {
    const s = state;
    function poses() {
      return s.pens.map((p) => [
        p.position.x - 300 - p.spec.balance * Math.cos(p.angle),
        p.position.y - 300 - p.spec.balance * Math.sin(p.angle),
        p.angle,
        p.drop || 0,
        p.pitch || 0,
        p.air || 0,
        p.roll || 0,
      ]);
    }
    let previous = poses();
    function render(alpha = 1) {
      api.current.paint(
        undefined,
        poses().map((pose, i) =>
          pose.map((v, j) =>
            j === 5 ? v : previous[i][j] + (v - previous[i][j]) * alpha,
          ),
        ),
        local ? s.turn : 0,
        s.moving,
      );
    }
    render();
    if (paused || !ready) return;
    if (message) {
      const id = setTimeout(() => {
        const first = (scores[0] + scores[1]) % 2;
        set(
          round(
            first,
            scores[0] + scores[1],
            level,
            [playerPen, enemyPen],
            venue,
            mod,
            undefined,
            equipment[rank],
          ),
        );
        next(first);
        say("");
        move(false);
        show(null);
      }, 1200);
      return () => clearTimeout(id);
    }
    const impact = ({ pairs }) => {
      sound?.(
        "clash",
        Math.hypot(
          s.pens[0].velocity.x - s.pens[1].velocity.x,
          s.pens[0].velocity.y - s.pens[1].velocity.y,
        ) / 7,
      );
      const striker = s.pens[s.turn];
      for (const pair of pairs) {
        const target = pair.bodyA.parent === striker
          ? pair.bodyB.parent
          : pair.bodyB.parent === striker
            ? pair.bodyA.parent
            : null;
        if (!target || target === striker) continue;
        const speed = Math.hypot(
          striker.velocity.x - target.velocity.x,
          striker.velocity.y - target.velocity.y,
        );
        const pt = pair.collision.supports[0];
        if (!pt || speed < 0.25) continue;
        const along =
          (pt.x - target.position.x) * Math.cos(target.angle) +
          (pt.y - target.position.y) * Math.sin(target.angle) +
          target.spec.balance;
        const zone =
          along < -target.spec.length / 6
            ? "TAIL"
            : along > target.spec.length / 6
              ? "TIP"
              : "BODY";
        const across = Math.abs(
          (pt.x - target.position.x) * -Math.sin(target.angle) +
            (pt.y - target.position.y) * Math.cos(target.angle),
        ) / target.spec.width;
        const nameOf = (i) => (i === 0 ? name : opponent);
        announceHit({
          id: performance.now(),
          title: speed > 5.6 ? "SMASH!" : across > 0.72 ? "GLANCING HIT" : "DIRECT HIT",
          detail: `${zone} · ${local ? (s.turn ? "Player 2" : "Player 1") : nameOf(s.turn)} hit ${local ? (s.turn ? "Player 1" : "Player 2") : nameOf(1 - s.turn)}`,
          knockout: false,
        });
        speak(s.turn === 1 ? "aiHit" : "playerHit");
        break;
      }
    };
    Matter.Events.on(s.engine, "collisionStart", impact);
    let frame,
      finished = false;
    const advance = fixedClock(performance.now());
    function tick(now) {
      let changed = s.moving;
      const alpha = advance(now, () => {
        previous = poses();
        simulate();
        changed ||= s.moving;
        return !finished;
      });
      if (changed) render(!s.moving || finished ? 1 : alpha);
      if (!finished) frame = requestAnimationFrame(tick);
    }
    function simulate() {
      if (!s.moving) {
        if (!local && s.turn === 1) {
          s.wait = (s.wait || 0) + 1;
          if (s.wait > 28) {
            if (!s.plan) {
              const model = start({
                level: Math.min(3, level + (rank >= 6 ? 1 : 0)),
                venue,
              });
              model.turn = 1;
              model.storyRank = rank;
              model.lastFlick = observed.current;
              model.pieces = s.pens.map((p, i) => ({
                ...model.pieces[i],
                ...p.position,
                angle: p.angle,
                id: p.spec.id,
                mod: i ? equipment[rank] || {} : mod || {},
              }));
              const edge = edgeInfo(s.pens[1]);
              let shot;
              if (edge.available && edge.danger > 0.42) {
                // The AI uses the same flick/impulse mechanics as the player.
                // Aim inward and choose an offset that rolls the supported
                // barrel back onto the desk; no body position is altered.
                const inwardAngle = Math.atan2(edge.inward.y, edge.inward.x);
                const leverSign = Math.sign(
                  Math.cos(s.pens[1].angle) * edge.inward.y -
                    Math.sin(s.pens[1].angle) * edge.inward.x,
                );
                const offset = Math.max(
                  s.pens[1].spec.front - s.pens[1].spec.balance,
                  Math.min(
                    s.pens[1].spec.rear - s.pens[1].spec.balance,
                    -leverSign * s.pens[1].spec.length * 0.34,
                  ),
                );
                shot = { offset, angle: inwardAngle, power: 0.48 + edge.danger * 0.42 };
              } else shot = choose(model, 1, (rank ?? level) % 4);
              s.plan = [shot.offset, shot.angle, shot.power];
            }
            const hint = botAim(
              s.plan[0],
              s.plan[1],
              s.plan[2] * Math.min(1, (s.wait - 28) / 34),
            );
            show(hint);
            if (s.wait > 81) {
              releaseHand(hint);
              shoot(s, hint.shot);
              s.plan = null;
              show(null);
              move(true);
              sound?.("flick", 0.3 + 0.7 * hint.power);
            }
          }
        }
        return;
      }
      for (let j = 0; j < 2; j++) Engine.update(s.engine, 1000 / 120);
      const out = s.pens.map((p) => !!p.air || unsupported(p));
      s.pens.forEach((p, i) => {
        if (!out[i]) return;
        p.collisionFilter.mask = 0;
        fall(p);
        if (p.impact > 1.7) sound?.("floor", p.impact / 18);
      });
      s.still = s.pens.every(
        (p) =>
          p.speed < 0.045 && p.angularSpeed < 0.0006 && (!p.air || p.landed),
      )
        ? (s.still || 0) + 1
        : 0;
      if (out.some(Boolean)) {
        s.fell ??= out;
        s.fell = s.fell.map((v, i) => v || out[i]);
        if (!s.knockoutAnnounced && s.fell.some(Boolean)) {
          s.knockoutAnnounced = true;
          announceHit({
            id: performance.now(),
            title: "KNOCKOUT!",
            detail: s.fell[0]
              ? `${opponent} wins the ring-out`
              : `${name} wins the ring-out`,
            knockout: true,
          });
          speak(s.fell[0] ? "aiWin" : "playerWin");
        }
        if (s.still >= 5) {
          finished = true;
          done(s.fell);
        }
      } else if (s.still >= 5) {
        s.still = 0;
        s.pens.forEach((p) => {
          Body.setVelocity(p, { x: 0, y: 0 });
          Body.setAngularVelocity(p, 0);
        });
        s.turn = 1 - s.turn;
        s.moving = false;
        s.wait = 0;
        next(s.turn);
        move(false);
      }
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      Matter.Events.off(s.engine, "collisionStart", impact);
    };
  }, [
    state,
    paused,
    message,
    scores,
    rank,
    level,
    local,
    sound,
    api,
    top,
    ready,
    venue,
    mod,
    playerPen,
    enemyPen,
    name,
    opponent,
  ]);
  function grab(e) {
    if (
      !ready ||
      message ||
      paused ||
      state.moving ||
      (!local && turn) ||
      pointer.current ||
      e.button !== 0
    )
      return;
    const p = state.pens[turn],
      { x, y } = api.current.point(e);
    const dx = x - p.position.x,
      dy = y - p.position.y;
    const offset = Math.max(
      p.spec.front - p.spec.balance,
      Math.min(
        p.spec.rear - p.spec.balance,
        dx * Math.cos(p.angle) + dy * Math.sin(p.angle),
      ),
    );
    const anchor = guideLine(p, offset, turn ? Math.PI / 2 : -Math.PI / 2, 0);
    const center = api.current.project(
      p.position.x + offset * Math.cos(p.angle),
      p.position.y + offset * Math.sin(p.angle),
    );
    if (
      Math.hypot(center.x - e.clientX, center.y - e.clientY) >
      (e.pointerType === "touch" ? 38 : 20)
    )
      return;
    api.current.hold();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId, offset };
    sound?.("grip");
    draw(anchor);
  }
  function drag(e, release) {
    const grip = pointer.current;
    if (grip?.id !== e.pointerId) return;
    if (paused || state.moving) {
      cancel();
      return;
    }
    const dx = grip.x - e.clientX,
      dy = grip.y - e.clientY;
    const distance = Math.hypot(dx, dy);
    const travel = Math.max(72, Math.min(112, innerHeight * 0.15, innerWidth * 0.32));
    const power = Math.max(
      0,
      Math.min(
        1,
        (distance - 3) / (travel - 3),
      ),
    );
    // Cast a short ray in the flick direction to avoid perspective distortion near the horizon.
    const a = api.current.point({ clientX: grip.x, clientY: grip.y });
    const b = api.current.point({
      clientX: grip.x + dx * 0.2,
      clientY: grip.y + dy * 0.2,
    });
    const line = guideLine(
      state.pens[turn],
      grip.offset,
      distance < 3
        ? turn
          ? Math.PI / 2
          : -Math.PI / 2
        : Math.atan2(b.y - a.y, b.x - a.x),
      power,
    );
    if (!release) return draw({ ...line, x: e.clientX, y: e.clientY });
    cancel();
    if (power < 0.1) return;
    observed.current = { power, offset: grip.offset };
    releaseHand(line);
    shoot(state, line.shot);
    move(true);
    sound?.("flick", 0.3 + 0.7 * power);
  }
  const cue = aim || preview;
  const power = cue?.power || 0;
  const spin = Math.abs(cue?.shot.spin || 0);
  const edge = ready ? edgeInfo(state.pens[turn]) : null;
  return (
    <section className={ready ? "match" : "match introducing"}>
      {!ready && (
        <div className="duelIntro">
          <div key={phase} className="duelCaption">
            <span>
              {phase === "far"
                ? opponent
                : phase === "near"
                  ? name
                  : venues[venue].name}
            </span>
            <h2>
              {phase === "far"
                ? pens[enemyPen]
                : phase === "near"
                  ? pens[playerPen]
                  : "Round 1"}
            </h2>
          </div>
          <button onClick={() => setPhase("play")}>Skip intro ›</button>
        </div>
      )}
      <div className="score">
        <span className={!turn ? "hot" : ""}>
          <img src={photo} />
          <div>
            {name}
            <small>{pens[playerPen]}</small>
          </div>
          <RoundBar wins={scores[0]} rounds={2} side="player" />
        </span>
        <span className={turn ? "hot" : ""}>
          <RoundBar wins={scores[1]} rounds={2} side="opponent" />
          <div>
            {opponent}
            <small>{pens[enemyPen]}</small>
          </div>
          {rank != null ? (
            <RivalArt i={rank} />
          ) : (
            <img src={"/faces/" + rival + ".webp"} />
          )}
        </span>
      </div>
      {hitCallout && ready && (
        <div key={hitCallout.id} className={`matchHitCallout${hitCallout.knockout ? " knockout" : ""}`}>
          <b>{hitCallout.title}</b>
          <span>{hitCallout.detail}</span>
        </div>
      )}
      {rivalLine && ready && !paused && !hitCallout && (
        <div key={rivalLine.id} className="rivalBubble">
          <b>{opponent}</b>
          <span>{rivalLine.text}</span>
        </div>
      )}
      <div
        className="desk"
        onPointerDown={grab}
        onPointerMove={(e) => drag(e, false)}
        onPointerUp={(e) => drag(e, true)}
        onPointerCancel={cancel}
      >
        {releaseCue && (
          <div
            className="followThrough"
            onAnimationEnd={() => releaseHand(null)}
          >
            <FlickHand cue={releaseCue} guide={false} />
          </div>
        )}
        {cue && (
          <>
            <FlickHand cue={cue} guide={guide} />
            <div className="grip" style={{ left: cue.sx, top: cue.sy }} />
            {power >= 0.1 && (
              <>
                <div
                  className="arrow"
                  style={{
                    left: cue.sx,
                    top: cue.sy,
                    width: power * (guide ? 128 : 64),
                    transform: "rotate(" + cue.angle + "rad)",
                  }}
                />
                <div
                  className="tether"
                  style={{
                    left: cue.sx,
                    top: cue.sy,
                    width: aim
                      ? Math.hypot(aim.x - aim.sx, aim.y - aim.sy)
                      : power * 110,
                    transform: "rotate(" + (cue.angle + Math.PI) + "rad)",
                  }}
                />
                <div className="meter">
                  <b>{Math.round(power * 100)}%</b>{" "}
                  {spin > 0.055
                    ? "Big spin"
                    : spin > 0.018
                      ? "Light spin"
                      : "Straight"}
                  <div style={{ width: power * 100 + "%" }} />
                </div>
              </>
            )}
          </>
        )}
      </div>
      <strong>
        {message ||
          (!ready
            ? venues[venue].name + " · " + venues[venue].surface
            : rolling
              ? ""
              : aim
                ? power < 0.1
                  ? "Release to cancel"
                  : "Return to the pen to cancel"
                : turn && !local
                  ? opponent + " is lining up…"
                  : (local ? (turn ? opponent : name) : "Your flick") +
                    " · Pull back and release")}
      </strong>
      {edge?.available && edge.danger > 0.08 && !state.moving && (
        <small className="edgeHint">
          EDGE MOVE · Drag the pen back, aim toward desk centre, then release
        </small>
      )}
    </section>
  );
}
