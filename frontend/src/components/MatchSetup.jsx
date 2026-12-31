import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Pencil,
} from "lucide-react";
import { levels, modes } from "../game/competition";
import { models, tune } from "../data/pens";
import { venues } from "../data/venues";
import PenStats from "./PenStats";
import { Pen } from "./Pen";
import "../styles/matchSetup.css";

export default function MatchSetup({
  d,
  mode,
  level,
  opponent,
  step,
  steps,
  next,
  back,
  kit,
  equip,
  arena,
  setArena,
  setSetupView,
  daily,
  onStart,
}) {
  const squad = mode === 2,
    mystery = !steps.includes("pen");
  const picking = steps[step] === "pen",
    review = steps[step] === "review";
  const pool = squad ? [...new Set([...d.owned, 0, 1, 2])] : d.owned;
  const [cursor, setCursor] = useState(kit[0] ?? pool[0]);
  const [direction, slide] = useState(1);
  const [rotation, rotate] = useState(0);
  const drag = useRef(null);
  const id = picking ? cursor : kit[0];
  const pen = tune(
    id,
    mode === 1 ? { ...d.mods[id], weight: -1, wrap: true } : d.mods[id],
  );
  const venue = venues[arena];
  const index = picking ? pool.indexOf(id) : arena;
  const count = picking ? pool.length : venues.length;
  const title = review
    ? "Review match"
    : picking
      ? squad
        ? "Choose your squad"
        : "Choose your pen"
      : "Choose an arena";
  const names = kit.map((n) => models[n].name).join(" · ");
  const heading = useRef(null);

  useEffect(() => {
    heading.current.focus();
    drag.current = null;
  }, [step]);
  useEffect(() => {
    if (mystery) return;
    setSetupView({
      mode: picking ? "penPreview" : "venue",
      selected: id,
      player: id,
      opponent: opponent.preview,
      direction,
      venue: arena,
      rot: rotation,
      mods:
        mode === 1
          ? { ...d.mods, [id]: { ...d.mods[id], weight: -1, wrap: true } }
          : d.mods,
    });
  }, [setSetupView, picking, mystery, mode, id, arena, rotation, d.mods, direction, opponent.preview]);
  useEffect(() => () => setSetupView(null), [setSetupView]);

  function select(i, delta = i - index) {
    if (i === index) return;
    slide(Math.sign(delta));
    if (!picking) return setArena(i);
    setCursor(pool[i]);
    if (!squad) equip([pool[i]]);
  }
  function move(delta) {
    select((index + delta + count) % count, delta);
  }
  const included = kit.includes(id);
  return (
    <section
      className={"matchSetup" + (review ? " reviewing" : "")}
      style={{ "--slide": direction, "--surface": venue.base, "--spin": rotation + "rad" }}
      onKeyDown={(e) => {
        if (review) return;
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
    >
      <div className="setupTop">
        <button data-back aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          <span>
            {daily && "Daily · "}
            {modes[mode][0]}
          </span>
          <h2 ref={heading} tabIndex={-1}>
            {title}
          </h2>
        </div>
        <span>
          Step {step + 1} / {steps.length}
        </span>
      </div>
      {picking && <PenStats d={d} pen={pen} market />}
      {!review && (
        <>
          <div
            className="setupStage"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, rotation };
            }}
            onPointerMove={(e) => {
              if (picking && drag.current)
                rotate(
                  drag.current.rotation + (count === 1 ? e.clientX - drag.current.x : e.clientY - drag.current.y) * 0.028,
                );
            }}
            onPointerUp={(e) => {
              if (!drag.current) return;
              const dx = e.clientX - drag.current.x;
              if (count > 1 && Math.abs(dx) > Math.max(36, Math.abs(e.clientY - drag.current.y))) move(-Math.sign(dx));
              drag.current = null;
            }}
            onPointerCancel={() => (drag.current = null)}
          >
            {picking && (
              <div className="setupFallback">
                <Pen color={pen.color} />
              </div>
            )}
          </div>
          {count > 1 &&
            [-1, 1].map((n) => (
              <button
                key={n}
                className={"setupArrow " + (n < 0 ? "prev" : "next")}
                aria-label={
                  (n < 0 ? "Previous " : "Next ") + (picking ? "pen" : "arena")
                }
                onClick={() => move(n)}
              >
                {n < 0 ? <ChevronLeft /> : <ChevronRight />}
              </button>
            ))}
        </>
      )}
      <div className="setupBottom">
        {review ? (
          <>
            <h3>{modes[mode][0]}</h3>
            {steps.includes("difficulty") && <span>{levels[level]} difficulty</span>}
            {opponent.rival && <span>{opponent.label}{!mystery && " · " + (opponent.options.rivalKit ?? [opponent.preview]).map(i => models[i].name).join(" · ")}</span>}
            {mystery ? (
              <p>Your pen and arena will be revealed at kickoff.</p>
            ) : (
              <div className="setupChoices">
                <button onClick={() => next(steps.indexOf("pen"))} aria-label="Change pen">
                  <span>{squad ? "Squad" : "Pen"}</span>
                  {names}
                  <Pencil size={16} />
                </button>
                <button onClick={() => next(steps.indexOf("arena"))} aria-label="Change arena">
                  <span>Arena</span>
                  {venue.name}
                  <Pencil size={16} />
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="setupHint">
              {count > 1 && (
                <span>
                  {index + 1} / {count}
                </span>
              )}
            </div>
            <div
              aria-live="polite"
              key={id + "-" + arena + "-" + step}
              className="setupName"
            >
              <h3>{picking ? pen.name : venue.name}</h3>
              {picking ? (
                <span>
                  {!d.owned.includes(id) && "Loaner · "}
                  {pen.material} · {Number(pen.mass.toFixed(1))} g · {Number(pen.grip.toFixed(1))}{" "}
                  grip
                </span>
              ) : (
                <span>
                  {venue.surface} · {venue.drag}× friction
                </span>
              )}
            </div>
            {count > 1 && count <= 10 && (
              <div className="setupDots">
                {Array.from({ length: count }, (_, i) => (
                  <button
                    key={i}
                    onClick={() => select(i)}
                    aria-label={picking ? models[pool[i]].name : venues[i].name}
                    aria-pressed={index === i}
                    style={{
                      "--dot": picking
                        ? d.mods[pool[i]]?.color || models[pool[i]].color
                        : venues[i].accent,
                    }}
                  />
                ))}
              </div>
            )}
            {picking && squad && (
              <div className="setupSquad">
                <span>{names || "Select three pens"}</span>
                <button
                  disabled={!included && kit.length === 3}
                  onClick={() =>
                    equip(included ? kit.filter((n) => n !== id) : [...kit, id])
                  }
                >
                  {included ? "Remove" : "Add"} · {kit.length}/3
                </button>
              </div>
            )}
          </>
        )}
        <button
          className="cta"
          disabled={picking && squad && kit.length !== 3}
          onClick={review ? onStart : () => next(step + 1)}
        >
          {review ? (
            <>
              <Play size={19} fill="currentColor" />
              Start match
            </>
          ) : (
            <>
              {picking ? "Choose arena" : "Review match"}
              <ArrowRight size={21} />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
