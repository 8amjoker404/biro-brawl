import { planShot } from "../game/rivals";
import { useRef, useState, useEffect, useEffectEvent } from "react";
import Matter from "matter-js";

import { round, impulse, shoot } from "../game/physics";
const { Engine, Body } = Matter;
export default function Match({
  name,
  opponent,
  local,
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
}) {
  const [state, set] = useState(() =>
    round(0, 0, level, [playerPen, enemyPen]),
  );
  const [scores, score] = useState([0, 0]);
  const [turn, next] = useState(0);
  const [message, say] = useState("");
  const [aim, draw] = useState(null);

  const pointer = useRef(null);
  const [rolling, move] = useState(false);
  const [preview, show] = useState(null);
  const [ready, readyUp] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => readyUp(true), 1100);
    return () => clearTimeout(id);
  }, []);
  function guideLine(p, offset, angle, power) {
    const x = p.position.x + offset * Math.cos(p.angle),
      y = p.position.y + offset * Math.sin(p.angle);
    const a = api.current.project(x, y),
      b = api.current.project(
        x + Math.cos(angle) * 110,
        y + Math.sin(angle) * 110,
      );
    const shot = impulse(p, angle, power, offset);
    return {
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
      sound?.(760);
      if (pts[winner] === 2) finish(pts);
    }
  });
  useEffect(() => {
    const s = state;
    function render() {
      api.current.paint(
        undefined,
        s.pens.map((p) => [
          p.position.x - 300,
          p.position.y - 300,
          p.angle,
          p.drop || 0,
        ]),
        local ? s.turn : 0,
        s.moving,
      );
    }
    render();
    if (paused || !ready) return;
    if (message) {
      const id = setTimeout(() => {
        const first = (scores[0] + scores[1]) % 2;
        set(round(first, scores[0] + scores[1], level, [playerPen, enemyPen]));
        next(first);
        say("");
        move(false);
        show(null);
      }, 1200);
      return () => clearTimeout(id);
    }
    const impact = () => sound?.(155);
    Matter.Events.on(s.engine, "collisionStart", impact);
    const timer = setInterval(() => {
      if (!s.moving) {
        if (!local && s.turn === 1) {
          s.wait = (s.wait || 0) + 1;
          if (s.wait > 28) {
            const [a, b] = s.pens.map((p) => p.position);
            s.plan ??= planShot(a, b, level, rank);
            const hint = botAim(
              s.plan[0],
              s.plan[1],
              s.plan[2] * Math.min(1, (s.wait - 28) / 34),
            );
            show(hint);
            if (s.wait > 81) {
              shoot(s, hint.shot);
              s.plan = null;
              show(null);
              move(true);
              sound?.(260);
            }
          }
        }
        return;
      }
      for (let j = 0; j < 2; j++) Engine.update(s.engine, 1000 / 120);
      const out = s.pens.map(
        ({ position: { x, y } }) => x < 0 || y < 0 || x > 600 || y > 600,
      );
      s.pens.forEach((p, i) => {
        if (out[i]) p.collisionFilter.mask = 0;
        if (out[i])
          p.drop = Math.min(
            390,
            (p.drop || 0) + (p.accel = (p.accel || 0) + 0.85),
          );
      });
      render();
      if (out.some(Boolean)) {
        s.fell ??= out;
        s.fell = s.fell.map((v, i) => v || out[i]);
        if (
          s.pens.every((p, i) => (s.fell[i] ? p.drop > 220 : p.speed < 0.22))
        ) {
          clearInterval(timer);
          done(s.fell);
        }
      } else if (
        s.pens.every((p) => p.speed < 0.22 && p.angularSpeed < 0.003)
      ) {
        s.pens.forEach((p) => {
          Body.setVelocity(p, { x: 0, y: 0 });
          Body.setAngularVelocity(p, 0);
        });
        s.turn = 1 - s.turn;
        s.moving = false;
        s.wait = 0;
        next(s.turn);
        move(false);
        render();
      }
    }, 1000 / 60);
    return () => {
      clearInterval(timer);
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
    playerPen,
    enemyPen,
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
      -76,
      Math.min(76, dx * Math.cos(p.angle) + dy * Math.sin(p.angle)),
    );
    const anchor = guideLine(p, offset, 0, 0);
    if (
      Math.hypot(anchor.sx - e.clientX, anchor.sy - e.clientY) >
      (e.pointerType === "touch" ? 23 : 14)
    )
      return;
    api.current.hold();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId, offset };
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
    const power = Math.max(
      0,
      Math.min(
        1,
        (distance - 10) / Math.min(175, innerHeight * 0.19, innerWidth * 0.36),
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
      Math.atan2(b.y - a.y, b.x - a.x),
      power,
    );
    if (!release) return draw({ ...line, x: e.clientX, y: e.clientY });
    cancel();
    if (power < 0.1) return;
    shoot(state, line.shot);
    move(true);
    sound?.(260);
  }
  const cue = aim || preview;
  const power = cue?.power || 0;
  const spin = Math.abs(cue?.shot.spin || 0);
  return (
    <section className="match">
      <div className="score">
        <span className={!turn ? "hot" : ""}>
          <img src={photo} />
          {name}
        </span>
        <b>{scores.join(" : ")}</b>
        <span className={turn ? "hot" : ""}>
          {opponent}
          <img src={"/faces/" + rival + ".webp"} />
        </span>
      </div>
      <div
        className="desk"
        onPointerDown={grab}
        onPointerMove={(e) => drag(e, false)}
        onPointerUp={(e) => drag(e, true)}
        onPointerCancel={cancel}
      >
        {cue && (
          <>
            <svg
              aria-hidden="true"
              className="flickHand"
              viewBox="0 0 116 98"
              style={{
                left: cue.sx,
                top: cue.sy,
                transform: "rotate(" + (cue.angle + Math.PI / 2) + "rad)",
              }}
            >
              <path
                d="M89 96L105 69Q110 55 96 41L70 16Q61 8 53 15L37 30 27 24 24 10Q21 1 13 4Q6 7 10 20L14 38 26 49 21 56Q18 69 32 73L52 84 61 96"
                fill="#76cefa44"
                stroke="#d5f5ff"
                strokeWidth="2"
              />
              <path
                d="M26 49L51 38 64 43 53 54 33 58M37 30L51 38M68 26L54 35M76 33L65 42M86 42L70 55"
                stroke="#d5f5ff"
                strokeWidth="2"
                fill="none"
              />
            </svg>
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
            ? "Round 1 · First to two"
            : rolling
              ? "In motion"
              : aim
                ? power < 0.1
                  ? "Release to cancel"
                  : "Return to the pen to cancel"
                : turn && !local
                  ? opponent + " is lining up…"
                  : (local ? (turn ? opponent : name) : "Your flick") +
                    " · Pull back and release")}
      </strong>
    </section>
  );
}
