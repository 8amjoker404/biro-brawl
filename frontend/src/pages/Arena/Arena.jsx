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
  predictShot,
  playTurn,
  styles,
} from "../../game/competition";
import { venues } from "../../data/venues";
import { tune } from "../../data/pens";
import { penSound } from "../../lib/audio";
import { edgeInfo, flickPower } from "../../game/physics";
import FlickHand from "../../components/FlickHand";
import ShotCue from "../../components/ShotCue";
import RoundBar from "../../components/RoundBar";
import { firstBloodParts, toughness } from "../../game/firstBlood";
import { introDuration } from "../../scenes/duelCamera";
import { face, pens as penNames } from "../../data/catalog";
import DuelHUD from "../../components/DuelHUD";
import DuelIntro from "../../components/DuelIntro";
import ReactionControl from "../../components/ReactionControl";
import DuelDialog from "../../components/DuelDialog";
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
  sceneReady,
  d,
  initial,
  preview,
  online,
  local = false,
  submit,
  error,
  quit,
  complete,
  again,
  menu,
  sendReaction,
}) {
  const [s, set] = useState(() => initial || online.state),
    [intro, opening] = useState(true),
    [paused, pause] = useState(false);
  const [introPhase, setIntroPhase] = useState("far");
  const [topView, setTopView] = useState(false);
  const [localReaction, setLocalReaction] = useState(null);
  const [movie, animate] = useState(null),
    [last, remember] = useState(null),
    [cue, draw] = useState(null),
    [marks, label] = useState([]),
    [hitCallout, announceHit] = useState(null);
  const [releaseCue, releaseHand] = useState(null);
  const [selection, pick] = useState(0),
    [angle, aim] = useState(0),
    [offset, shift] = useState(0),
    [power, pull] = useState(1);
  const [rotating, setRotating] = useState(() => localStorage.getItem("biroFirstBloodRotate") === "on");
  const drag = useRef(null);
  const elapsed = useRef(0);
  const seat = local ? s.turn : online?.seat ?? 0,
    m = s.mode,
    firstBlood = Boolean(s.firstBlood),
    crackMode = m === 3 || firstBlood,
    active = owns(s, selection)
      ? selection
      : s.pieces.findIndex((_, i) => owns(s, i));
  const over = s.winner !== null;
  const yours = !over && (local || s.turn === seat) && !movie && !paused && !intro;
  const style = (s.turn + s.level + s.score[0]) % 4;
  const spec = s.pieces[active]
    ? tune(s.pieces[active].id, s.pieces[active].mod)
    : null;
  const edge = spec && s.pieces[active] ? edgeInfo({ ...s.pieces[active], spec }) : null;
  useEffect(() => {
    if (online?.inviteCode && firstBlood) api.current?.rotateCamera(rotating);
  }, [online?.inviteCode, firstBlood, rotating, api]);
  useEffect(() => () => api.current?.rotateCamera(false), [api]);
  useEffect(() => {
    if (!sceneReady || !api.current) return;
    api.current?.setDuelPresentation(m === 0);
    if (m === 0) api.current?.setDuelView(topView);
  }, [m, topView, api, sceneReady]);
  useEffect(() => () => api.current?.setDuelPresentation(false), [api]);
  useEffect(() => {
    if (!localReaction) return;
    const timer = setTimeout(() => setLocalReaction(null), 2600);
    return () => clearTimeout(timer);
  }, [localReaction]);
  const sound = (event, amount) => {
    if (d.sound) penSound(event, amount);
  };
  const isOnline = Boolean(online),
    onlineName0 = online?.names?.[0],
    onlineName1 = online?.names?.[1];
  const name = useCallback((i) =>
    isOnline
      ? (m === 2 ? (i % 2 ? onlineName1 : onlineName0) : i === 0 ? onlineName0 : onlineName1)
      : local
        ? i === 0 ? d.name : "Player 2"
      : i === 0
        ? d.name
        : m === 5
          ? names[i]
          : [4, 6].includes(m)
            ? rivals[Math.min(9, s.score[0])]
          : names[1], [isOnline, local, onlineName0, onlineName1, m, d.name, s.score]);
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
  const show = useEffectEvent((poses, t = 1, travelling = false) => {
    api.current.paint(undefined, poses, seat, travelling, t);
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
    if (m === 0 && intro) show(frame(s.pieces));
    let id,
      first,
      hit = false;
    function render(now) {
      first ??= now - (movie ? elapsed.current : 0);
      if (movie) {
        elapsed.current = now - first;
        const f = (now - first) * 0.06 * (movie.replay ? 0.72 : 1);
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
              points: event.points || 0,
              knockout,
            });
          }
        }
        show(mix(movie.frames, f), 1, true);
        if (f >= movie.frames.length + 7) {
          ending(movie);
          return;
        }
      } else if (intro) {
        const duration = m === 0 ? introDuration : 1600;
        const t = matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : Math.min(1, (now - first) / duration);
        const phase = t === 1 ? "play" : t < 0.34 ? "far" : t < 0.78 ? "near" : "both";
        setIntroPhase((old) => old === phase ? old : phase);
        if (m === 0) {
          api.current.introduce(t);
        } else show(frame(s.pieces), t);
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
  }, [s, movie, intro, paused, api, d.sound, name, m]);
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
  function aimCue(shot) {
    const cue = tip(shot.index, shot.angle, shot.power, shot.offset);
    if (m !== 0) return cue;
    const prediction = predictShot(s, shot);
    const spec = tune(s.pieces[shot.index].id, s.pieces[shot.index].mod);
    return {
      ...cue,
      shot: { spin: prediction.spin },
      trail: d.guide
        ? prediction.frames
            .filter((_, i) => i % 3 === 0)
            .map((poses) => {
              const pose = poses[shot.index];
              return api.current.project(
                pose[0] + 300 + spec.balance * Math.cos(pose[2]),
                pose[1] + 300 + spec.balance * Math.sin(pose[2]),
              );
            })
        : [],
    };
  }
  const line = useEffectEvent((shot) => draw(aimCue(shot)));
  const fire = useEffectEvent((shot) => {
    sound("flick", 0.3 + 0.7 * shot.power);
    begin(playTurn(s, shot));
  });
  useEffect(() => {
    if (online || local || intro || movie || over || paused || s.turn === 0) return;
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
  }, [online, local, s, style, intro, movie, over, paused]);
  async function flick(shot) {
    if (!yours) return;
    sound("flick", 0.3 + 0.7 * shot.power);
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
      const grabRange = m === 0 && e.pointerType === "touch" ? 38 : m === 0 ? 20 : 28;
      if (distance < Math.min(grabRange, nearest)) {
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
      if (m === 0) {
        const p = s.pieces[drag.current.index],
          at = drag.current.at,
          anchor = api.current.project(
            p.x + at * Math.cos(p.angle),
            p.y + at * Math.sin(p.angle),
          ),
          threshold = e.pointerType === "touch" ? 38 : 20;
        if (Math.hypot(anchor.x - e.clientX, anchor.y - e.clientY) > threshold) {
          drag.current = null;
          return;
        }
        drag.current.x = p.x + at * Math.cos(p.angle);
        drag.current.y = p.y + at * Math.sin(p.angle);
        api.current.hold();
        draw(aimCue({ index: drag.current.index, angle: p.angle, power: 0, offset: at }));
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      sound("grip");
    }
  }
  function move(e, release) {
    const g = drag.current;
    if (!g || e.pointerId !== g.id) return;
    const point = api.current.point(e),
      dx = g.sx - e.clientX,
      dy = g.sy - e.clientY,
      distance = Math.hypot(dx, dy),
      amount = flickPower(distance, innerWidth, innerHeight),
      theta = m === 0 && distance >= 3
        ? (() => {
            const a = api.current.point({ clientX: g.sx, clientY: g.sy });
            const b = api.current.point({ clientX: g.sx + dx * 0.2, clientY: g.sy + dy * 0.2 });
            return Math.atan2(b.y - a.y, b.x - a.x);
          })()
        : Math.atan2(g.y - point.y, g.x - point.x);
    if (!release) {
      const nextCue = aimCue({ index: g.index, angle: theta, power: amount, offset: g.at });
      draw({ ...nextCue, x: e.clientX, y: e.clientY });
      return;
    }
    if (m === 0 && amount >= 0.1)
      releaseHand(aimCue({ index: g.index, angle: theta, power: amount, offset: g.at }));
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
  const title = preview ? "Practice flick" : firstBlood ? "First Blood" : online?.kind || modes[m][0],
    stats = s.stats[seat];
  const duelPrompt =
    error ||
    (movie
      ? ""
      : online?.shot?.timeout && online.shot.serial === s.serial
        ? name(online.shot.player) + " ran out of time · turn passed"
        : cue
          ? cue.power < 0.1
            ? "Release to cancel"
            : "Return to the pen to cancel"
          : yours
            ? local
              ? name(s.turn) + "’s flick · Pull back and release"
              : "Your flick · Pull back and release"
            : name(s.turn) + " is lining up…");
  const target = m === 7 ? ["Tip", "Centre", "Tail"][s.score[0]] : null;
  return (
    <section
      className={`arena${m === 0 ? ` match${intro ? " introducing" : ""}` : ""}`}
      data-first-blood={String(firstBlood)}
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
            </div>
          );
        })}
      {hitCallout && !intro && (
        <div key={hitCallout.id} className={`${m === 0 ? "matchHitCallout" : "hitCallout"}${hitCallout.knockout ? " knockout" : ""}`}>
          <b>{hitCallout.title}</b>
          <span>{hitCallout.detail}</span>
          {hitCallout.points > 0 && <strong>+{hitCallout.points} STYLE</strong>}
        </div>
      )}
      {crackMode && !intro && (
        <div className="firstBloodHealth" aria-label={`${firstBlood ? "First Blood" : "Ink Break"} pen health`}>
          {[seat, 1 - seat].map((index, side) => {
            const p = s.pieces[index];
            const limits = toughness(p?.id ?? 0, p?.mod);
            return (
              <div className="firstBloodHealthSide" key={index}>
                <span>{side === 0 ? "YOU" : "RIVAL"}</span>
                <div className="firstBloodHealthParts">
                  {firstBloodParts.map((part, i) => (
                    <i
                      key={part.id}
                      className={`${(p?.damage?.[i] || 0) > 0 ? "damaged " : ""}${p?.crackedPart === part.id ? "cracked" : ""}`}
                      title={`${part.label}: ${Math.max(0, limits[i] - (p?.damage?.[i] || 0))}/${limits[i]} hits remaining`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {crackMode && s.pieces.some((p) => p.crackedPart) && (
        <span className="leak"><i>INK LEAK · {s.pieces.find((p) => p.crackedPart)?.crackedPart}</i></span>
      )}
      {online?.reactions?.map((reaction, index) => reaction && (
        <span
          className={`firstBloodReactionPop ${index === seat ? "left" : "right"}`}
          key={`${index}-${reaction.at}`}
          aria-label={`${name(index)} reacted`}
        >{reaction.emoji}</span>
      ))}
      {cue && !movie && (
        <>
          {m === 0 ? (
            <ShotCue cue={cue} guide={Boolean(d.guide)} power={cue.power} aim={cue.x == null ? null : cue} />
          ) : (
            <>
              <FlickHand cue={cue} guide={false} />
              <div className="arrow" style={{ left: cue.sx, top: cue.sy, width: cue.power * 104, transform: "rotate(" + cue.angle + "rad)" }} />
            </>
          )}
        </>
      )}
      {releaseCue && m === 0 && (
        <div className="followThrough" onAnimationEnd={() => releaseHand(null)}>
          <FlickHand cue={releaseCue} guide={false} />
        </div>
      )}
      {localReaction && (
        localReaction.text ? (
          <div className="playerBubble"><b>{name(seat)}</b><span>{localReaction.text}</span></div>
        ) : <div className="emoji">{localReaction.emoji}</div>
      )}
      {m === 0 ? (!intro && (
        <DuelHUD
          player={{
            name: name(seat),
            pen: tune(s.pieces[seat]?.id ?? 0, s.pieces[seat]?.mod).name,
            art: <img src={d.photo || face(d.avatar)} alt="" />,
          }}
          rival={{
            name: name(1 - seat),
            pen: tune(s.pieces[1 - seat]?.id ?? 0, s.pieces[1 - seat]?.mod).name,
            art: <img src={face(1)} alt="" />,
          }}
          turn={s.turn === seat ? 0 : 1}
          score={[s.score[seat], s.score[1 - seat]]}
          rounds={goal(m)}
        />
      )) : <div className="arenaHUD">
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
        {online?.inviteCode && firstBlood && (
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
      </div>}
      {!over && !intro && (m === 0 ? (
        <strong>
          {duelPrompt}
          {online && !error && ` · ${online.seconds}s`}
        </strong>
      ) : (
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
                      ? local
                        ? name(s.turn) + "’s flick"
                        : online ? "Your flick · " + online.seconds + "s" : "Your flick"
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
                    : crackMode
                      ? "Target one of four sections · crack it at its toughness"
                    : m === 2 || m === 5
                      ? (s.moves < 9 ? 9 - s.moves : 4 - ((s.moves - 9) % 4)) +
                        " flicks until outermost pen is out"
                      : m === 8
                        ? Math.max(0, 18 - s.moves) + " flicks to the move limit · 90s per turn, timeout passes your turn"
                        : Math.max(0, 18 - s.moves) + " flicks to centre tiebreak"}
          </small>
        </div>
      ))}
      {yours && edge?.available && edge.danger > 0.08 && (
        <small className="arenaEdgeHint">
          EDGE MOVE · {edge.supportPercent}% supported · Drag toward desk centre, release
        </small>
      )}
      {m === 0 && !intro && !over && (
        <div className="controls">
          <ReactionControl onReact={(value) => {
            setLocalReaction(value);
            if (online) sendReaction?.(value.emoji || "👏");
          }} />
          <button aria-label="Pause" onClick={() => pause(true)}><Pause size={18} /></button>
          <button onClick={() => setTopView((value) => !value)}>
            <Camera size={18} /> {topView ? "Top view" : "Desk view"}
          </button>
        </div>
      )}
      {yours && !cue && m !== 0 && (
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
      {online?.inviteCode && firstBlood && !over && !intro && (
        <div className="firstBloodReaction" aria-label="Send a reaction">
          {["🔥", "😮", "😂", "👏"].map((emoji) => (
            <button key={emoji} className="reactionButton" aria-label={`React ${emoji}`} onClick={() => sendReaction?.(emoji)}>{emoji}</button>
          ))}
        </div>
      )}
      {intro && !over && (
        m === 0 ? (
          <DuelIntro
            phase={introPhase}
            farName={name(1 - seat)}
            farPen={penNames[s.pieces[1 - seat]?.id]}
            nearName={name(seat)}
            nearPen={penNames[s.pieces[seat]?.id]}
            venue={venues[s.venue].name}
            modeLabel="Classic Duel"
            modeDetail="First to two rounds · Knock the rival off the desk"
            onSkip={() => { api.current.introduce(1); opening(false); }}
          />
        ) : (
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
        )
      )}
      {(paused || (over && !movie)) && (
        <DuelDialog
          variant={m === 0 ? (over ? "afterMatch" : "paused") : `arenaOverlay ${over ? "afterMatch" : "paused"}`}
          contentClass={m === 0 ? "" : "setup"}
          ariaLabel={over ? "Match results" : "Match paused"}
          title={over ? local ? name(s.winner) + " wins" : s.winner === seat ? "Victory" : "Defeat" : "Paused"}
        >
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
                <p className="arenaResultScore">Series score · {s.score[seat]}–{s.score[1 - seat]}</p>
                <p className="arenaStyleScore">Style points · {stats.stylePoints || 0}</p>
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
                {m === 0 && (
                  <div className="duelPauseSummary">
                    <p>
                      Round {s.score[seat] + s.score[1 - seat] + 1} · First to {goal(m)} wins
                    </p>
                    <p>
                      Series score · {s.score[seat]}–{s.score[1 - seat]}
                    </p>
                    <p>
                      {name(seat)} · {tune(s.pieces[seat]?.id ?? 0, s.pieces[seat]?.mod).name}
                      {" vs "}
                      {name(1 - seat)} · {tune(s.pieces[1 - seat]?.id ?? 0, s.pieces[1 - seat]?.mod).name}
                    </p>
                    <p>
                      Turn · {name(s.turn)}
                      {online ? ` · ${online.seconds}s` : ""}
                    </p>
                  </div>
                )}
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
        </DuelDialog>
      )}
    </section>
  );
}
