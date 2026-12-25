import { rivals } from "../../data/catalog";
import { useState, useEffect, useRef, useEffectEvent, useCallback } from "react";
import { Camera, Pause, RotateCcw } from "lucide-react";
import {
  choose,
  frame,
  goal,
  levels,
  modes,
  owns,
  playTurn,
  styles,
} from "../../game/competition";
import { venues } from "../../data/venues";
import { tune } from "../../data/pens";
import { penSound } from "../../lib/audio";
import { edgeInfo } from "../../game/physics";
import FlickHand from "../../components/FlickHand";
import RoundBar from "../../components/RoundBar";
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const names = ["You", "Theo", "Nia", "Max", "Milo", "Kai"];
function mix(frames, t) {
  const f = Math.min(t, frames.length - 1),
    j = Math.floor(f);
  return frames[j].map((p, i) =>
    p.map((x, k) =>
      k < 7
        ? x + (frames[Math.min(j + 1, frames.length - 1)][i][k] - x) * (f - j)
        : x,
    ),
  );
}
export default function Arena({
  api,
  d,
  initial,
  preview,
  online,
  submit,
  error,
  quit,
  complete,
  again,
  menu,
}) {
  const [s, set] = useState(() => initial || online.state),
    [intro, opening] = useState(true),
    [paused, pause] = useState(false);
  const [movie, animate] = useState(null),
    [last, remember] = useState(null),
    [cue, draw] = useState(null),
    [marks, label] = useState([]),
    [hitCallout, announceHit] = useState(null);
  const [selection, pick] = useState(0),
    [angle, aim] = useState(0),
    [offset, shift] = useState(0),
    [power, pull] = useState(1);
  const [rotating, setRotating] = useState(() => localStorage.getItem("biroFirstBloodRotate") === "on");
  const drag = useRef(null);
  const elapsed = useRef(0);
  const seat = online?.seat ?? 0,
    m = s.mode,
    active = owns(s, selection)
      ? selection
      : s.pieces.findIndex((_, i) => owns(s, i));
  const over = s.winner !== null;
  const yours = !over && s.turn === seat && !movie && !paused && !intro;
  const style = (s.turn + s.level + s.score[0]) % 4;
  const spec = s.pieces[active]
    ? tune(s.pieces[active].id, s.pieces[active].mod)
    : null;
  const edge = spec && s.pieces[active] ? edgeInfo({ ...s.pieces[active], spec }) : null;
  useEffect(() => {
    if (online?.inviteCode && m === 8) api.current?.rotateCamera(rotating);
  }, [online?.inviteCode, m, rotating, api]);
  useEffect(() => () => api.current?.rotateCamera(false), [api]);
  const sound = (event) => {
    if (d.sound) penSound(event);
  };
  const name = useCallback((i) =>
    online
      ? online.names[m === 2 ? i % 2 : i]
      : i === 0
        ? d.name
        : m === 5
          ? names[i]
          : [4, 6].includes(m)
            ? rivals[Math.min(9, s.score[0])]
            : names[1], [online, m, d.name, s.score]);
  function begin(out, replay = false) {
    drag.current = null;
    draw(null);
    aim(0);
    shift(0);
    if (!replay) remember(out);
    announceHit(null);
    elapsed.current = 0;
    animate({ ...out, replay });
  }
  const show = useEffectEvent((poses, t = 1) => {
    api.current.paint(undefined, poses, 0, false, t);
  });
  const ending = useEffectEvent((out) => {
    if (preview && s.turn === 0) {
      menu();
      return;
    }
    animate(null);
    if (!out.replay) {
      set(out.state);
      if (out.state.winner !== null && !online) complete(out.state);
    }
  });
  useEffect(() => {
    if (paused) return;
    let id,
      first,
      hit = false;
    function render(now) {
      first ??= now - (movie ? elapsed.current : 0);
      if (movie) {
        elapsed.current = now - first;
        const f =
          matchMedia("(prefers-reduced-motion: reduce)").matches &&
          !movie.replay
            ? movie.frames.length + 8
            : (now - first) * 0.1 * (movie.replay ? 0.72 : 1);
        if (!hit && movie.contactAt >= 0 && f >= movie.contactAt) {
          hit = true;
          if (d.sound) penSound("clash");
          const event = movie.hitEvents?.[0];
          if (event) {
            const target = movie.state.pieces[event.target];
            const knockout = target?.out;
            const title = knockout
              ? "KNOCKOUT!"
              : event.speed > 5.6
                ? "SMASH!"
                : event.style === "glancing"
                  ? "GLANCING HIT"
                  : "DIRECT HIT";
            announceHit({
              id: movie.state.serial,
              title,
              detail: `${event.zone.toUpperCase()} · ${name(event.attacker)} hit ${name(event.target)}`,
              knockout,
            });
          }
        }
        show(mix(movie.frames, f));
        if (f >= movie.frames.length + 7) {
          ending(movie);
          return;
        }
      } else if (intro) {
        const t = matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : Math.min(1, (now - first) / 1600);
        show(frame(s.pieces), t);
        if (t === 1) {
          opening(false);
          return;
        }
      } else {
        show(frame(s.pieces));
        label(s.pieces.map((p) => api.current.project(p.x, p.y)));
        return;
      }
      id = requestAnimationFrame(render);
    }
    id = requestAnimationFrame(render);
    const resize = () => {
      if (!movie && !intro) {
        show(frame(s.pieces));
        label(s.pieces.map((p) => api.current.project(p.x, p.y)));
      }
    };
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(id);
    };
  }, [s, movie, intro, paused, api, d.sound, name]);
  const sync = useEffectEvent(() => {
    const next = online.state;
    if (next.serial === s.serial + 1 && online.shot && !online.shot.timeout) {
      const result = playTurn(s, online.shot);
      begin({ ...result, state: next });
    } else set(next);
  });
  useEffect(() => {
    if (
      !online ||
      movie ||
      over ||
      intro ||
      (online.state.serial === s.serial && online.state.winner === null)
    )
      return;
    const id = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(id);
  }, [online, movie, over, s, intro]);
  function tip(index, theta, amount, where) {
    const p = s.pieces[index],
      x = p.x + Math.cos(p.angle) * where,
      y = p.y + Math.sin(p.angle) * where;
    const a = api.current.project(x, y),
      b = api.current.project(
        x + Math.cos(theta) * 30,
        y + Math.sin(theta) * 30,
      );
    return {
      sx: a.x,
      sy: a.y,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      power: amount,
      shot: { spin: 0 },
      trail: [],
    };
  }
  const line = useEffectEvent((shot) =>
    draw(tip(shot.index, shot.angle, shot.power, shot.offset)),
  );
  const fire = useEffectEvent((shot) => {
    sound("flick");
    begin(playTurn(s, shot));
  });
  useEffect(() => {
    if (online || intro || movie || over || paused || s.turn === 0) return;
    let timer;
    const id = setTimeout(() => {
      const compact =
        matchMedia("(pointer: coarse)").matches || innerWidth < 700;
      const shot = choose(s, s.turn, style, Math.random, {
        limit: compact ? [2, 3, 4, 5][s.level] : undefined,
        counterChecks: !compact,
      });
      line(shot);
      timer = setTimeout(() => fire(shot), 260);
    }, 240);
    return () => {
      clearTimeout(id);
      clearTimeout(timer);
    };
  }, [online, s, style, intro, movie, over, paused]);
  async function flick(shot) {
    if (!yours) return;
    sound("flick");
    draw(null);
    drag.current = null;
    if (online) {
      await submit(shot);
      return;
    }
    begin(playTurn(s, shot));
  }
  function grab(e) {
    if (!yours || drag.current || e.button !== 0) return;
    const { x, y } = api.current.point(e);
    let nearest = Infinity;
    s.pieces.forEach((p, i) => {
      if (!owns(s, i)) return;
      const spec = tune(p.id, p.mod),
        dx = Math.cos(p.angle),
        dy = Math.sin(p.angle);
      const at = clamp(
        (x - p.x) * dx + (y - p.y) * dy,
        spec.front - spec.balance,
        spec.rear - spec.balance,
      );
      const a = api.current.project(p.x + at * dx, p.y + at * dy);
      const distance = Math.hypot(a.x - e.clientX, a.y - e.clientY);
      if (distance < Math.min(28, nearest)) {
        nearest = distance;
        pick(i);
        drag.current = {
          id: e.pointerId,
          index: i,
          at,
          x,
          y,
          sx: e.clientX,
          sy: e.clientY,
        };
      }
    });
    if (drag.current) {
      e.currentTarget.setPointerCapture(e.pointerId);
      sound("grip");
    }
  }
  function move(e, release) {
    const g = drag.current;
    if (!g || e.pointerId !== g.id) return;
    const point = api.current.point(e),
      theta = Math.atan2(g.y - point.y, g.x - point.x),
      travel = Math.max(72, Math.min(112, innerHeight * 0.15, innerWidth * 0.32)),
      amount = clamp(
        (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) - 3) / (travel - 3),
        0,
        1,
      );
    if (!release) {
      draw(tip(g.index, theta, amount, g.at));
      return;
    }
    drag.current = null;
    draw(null);
    if (amount >= 0.1)
      flick({ index: g.index, angle: theta, power: amount, offset: g.at });
  }
  function direct() {
    const a = s.pieces[active];
    const b = s.pieces
      .filter((p, i) => !p.out && !owns(s, i))
      .sort(
        (p, q) =>
          Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y),
      )[0];
    return {
      index: active,
      angle: Math.atan2(b.y - a.y, b.x - a.x) + (angle * Math.PI) / 180,
      power,
      offset: offset * spec.length * 0.0045 - spec.balance,
    };
  }
  const title = preview ? "Practice flick" : online?.kind || modes[m][0],
    stats = s.stats[seat];
  const target = m === 7 ? ["Tip", "Centre", "Tail"][s.score[0]] : null;
  return (
    <section
      className="arena"
      data-edge-available={String(Boolean(yours && edge?.available))}
      data-edge-support={edge?.support ?? ""}
      data-edge-danger={edge?.danger ?? ""}
    >
      <div
        className="desk"
        onPointerDown={grab}
        onPointerMove={(e) => move(e, false)}
        onPointerUp={(e) => move(e, true)}
        onPointerCancel={() => {
          drag.current = null;
          draw(null);
        }}
      />
      {!movie &&
        !intro &&
        !over &&
        marks.map(({ x, y }, i) => {
          const p = s.pieces[i];
          if (!p || p.out) return null;
          const mine = m === 2 ? i % 2 === seat : i === seat;
          return (
            <div
              key={i}
              className={"marker " + (mine ? "mine" : "")}
              style={{ left: x, top: y }}
            >
              <small>
                {mine ? "You" : m === 2 ? "Rival" : name(i)}
                {i === active ? " ▼" : ""}
              </small>
              {(m === 8 || m === 3) && (
                <span className="damageZones" aria-label="Pen damage: tip, body, tail">
                  {p.damage.map((n, j) => (
                    <i className={n ? "damaged" : ""} key={j} title={`${["Tail", "Body", "Tip"][j]} damage ${n}/2`}>
                      {["TAIL", "BODY", "TIP"][j]} <b>{n}/2</b>
                    </i>
                  ))}
                </span>
              )}
            </div>
          );
        })}
      {hitCallout && !intro && (
        <div key={hitCallout.id} className={`hitCallout${hitCallout.knockout ? " knockout" : ""}`}>
          <b>{hitCallout.title}</b>
          <span>{hitCallout.detail}</span>
        </div>
      )}
      {cue && !movie && (
        <>
          <FlickHand cue={cue} guide={false} />
          <div
            className="arrow"
            style={{
              left: cue.sx,
              top: cue.sy,
              width: cue.power * 104,
              transform: "rotate(" + cue.angle + "rad)",
            }}
          />
        </>
      )}
      <div className="arenaHUD">
        <div>
          {title}
          <small>
            {venues[s.venue].name} ·{" "}
            {online ? "TURN " + online.seconds + "s" : levels[s.level]}
            {m === 9 ? " · " + s.drag + "× drag" : ""}
          </small>
        </div>
        {m === 5 || m === 2 ? (
          <b>{s.pieces.filter((p) => !p.out).length} left</b>
        ) : (
          <div className="arenaRoundSides" aria-label={`Round victories: ${s.score[seat]} to ${s.score[1 - seat]}`}>
            <RoundBar wins={s.score[seat]} rounds={goal(m)} side="player" />
            <small>ROUNDS</small>
            <RoundBar wins={s.score[1 - seat]} rounds={goal(m)} side="opponent" />
          </div>
        )}
        <button
          data-back
          aria-label="Pause"
          onClick={() => {
            drag.current = null;
            draw(null);
            pause(!paused);
          }}
        >
          <Pause size={17} />
        </button>
        {online?.inviteCode && m === 8 && (
          <button
            className="arenaViewToggle"
            aria-pressed={rotating}
            aria-label={rotating ? "Stop rotating view" : "Rotate view"}
            title={rotating ? "Stop rotating view" : "Rotate view"}
            onClick={() => {
              const next = !rotating;
              setRotating(next);
              localStorage.setItem("biroFirstBloodRotate", next ? "on" : "off");
            }}
          >
            <Camera size={16} /> {rotating ? "ROTATE ON" : "ROTATE VIEW"}
          </button>
        )}
      </div>
      {!over && !intro && (
        <div className="turnText" data-clock-low={String(Boolean(online && online.seconds <= 10))}>
          {error ||
            (movie?.replay
              ? "Instant replay"
              : movie
                ? ""
                : online?.shot?.timeout && online.shot.serial === s.serial
                  ? name(online.shot.player) + " ran out of time · turn passed"
                : cue
                  ? Math.round(cue.power * 100) + "%"
                  : yours
                    ? online ? "Your flick · " + online.seconds + "s" : "Your flick"
                    : name(s.turn) +
                      " · " +
                      (online ? "Aiming · " + online.seconds + "s" : styles[style]))}
          <small>
            {m === 7
              ? target + " hit · " + (6 - s.serial) + " attempts"
              : m === 6
                ? "Defences " + s.score[0] + "/5 · " + (6 - s.moves) + " moves"
                : m === 4
                  ? "Rival " + (1 + s.score[0]) + "/10"
                  : m === 3
                    ? "Break one section twice"
                    : m === 2 || m === 5
                      ? (s.moves < 9 ? 9 - s.moves : 4 - ((s.moves - 9) % 4)) +
                        " flicks until outermost pen is out"
                      : m === 8
                        ? Math.max(0, 18 - s.moves) + " flicks to the move limit · 90s per turn, timeout passes your turn"
                        : Math.max(0, 18 - s.moves) + " flicks to centre tiebreak"}
          </small>
        </div>
      )}
      {yours && edge?.available && edge.danger > 0.08 && (
        <small className="arenaEdgeHint">EDGE MOVE · Drag back, aim toward desk centre, release</small>
      )}
      {yours && !cue && (
        <div className="actionBar">
          {m === 2 &&
            s.pieces.map(
              (p, i) =>
                owns(s, i) && (
                  <button
                    aria-pressed={i === active}
                    key={i}
                    onClick={() => pick(i)}
                  >
                    {tune(p.id).name}
                  </button>
                ),
            )}
          <details>
            <summary>Precision aim</summary>
            <label>
              Angle {angle}°
              <input
                type="range"
                min="-180"
                max="180"
                value={angle}
                onChange={(e) => aim(+e.target.value)}
              />
            </label>
            <label>
              Tip / tail
              <input
                type="range"
                min="-100"
                max="100"
                value={offset}
                onChange={(e) => shift(+e.target.value)}
              />
            </label>
            <label>
              Power {Math.round(power * 100)}%
              <input
                type="range"
                min=".1"
                max="1"
                step=".05"
                value={power}
                onChange={(e) => pull(+e.target.value)}
              />
            </label>
            <button className="cta" onClick={() => flick(direct())}>
              Flick
            </button>
          </details>
          <small>Drag your pen back and release</small>
        </div>
      )}
      {intro && !over && (
        <div className="duelIntro">
          <div className="duelCaption">
            <span>
              {m === 7
                ? "Precision drill"
                : m === 5
                  ? "Six contenders"
                  : name(seat) + " vs " + name(1 - seat)}
            </span>
            <h2>{title}</h2>
            <small>
              {m === 7
                ? "Three precision hits"
                : m === 5
                  ? "Last pen standing"
                  : "Target · " + goal(m)}
            </small>
          </div>
          <button onClick={() => opening(false)}>Skip intro ›</button>
        </div>
      )}
      {(paused || (over && !movie)) && (
        <div className="arenaOverlay">
          <div className="setup">
            <h2>
              {over ? (s.winner === seat ? "Victory" : "Defeat") : "Paused"}
            </h2>
            {over ? (
              <>
                <p>
                  {title} · {online?.reason || name(s.winner) + " wins"}
                  {online ? " · Rating " + online.rating : ""}
                </p>
                <p>
                  {stats.shots} flicks · {stats.hits} direct hits · {stats.outs}{" "}
                  eliminations
                </p>
                <small>
                  Peak spin {((stats.spin * 60) / Math.PI / 2).toFixed(2)} rev/s
                </small>
                {last && (
                  <button
                    onClick={() => {
                      pause(false);
                      begin(last, true);
                    }}
                  >
                    <RotateCcw />
                    Replay final shot
                  </button>
                )}
                {!online && (
                  <>
                    <button className="cta" onClick={again}>
                      Rematch
                    </button>
                    <button data-back onClick={menu}>
                      Choose mode
                    </button>
                  </>
                )}
                <button data-back={!!online || undefined} onClick={quit}>
                  Main menu
                </button>
              </>
            ) : (
              <>
                <p>
                  {online
                    ? "The online turn clock keeps running."
                    : modes[m][1]}
                </p>
                <button data-back className="cta" onClick={() => pause(false)}>
                  Resume
                </button>
                <button onClick={quit}>Quit match</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
