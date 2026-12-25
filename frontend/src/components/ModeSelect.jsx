import { useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Play,
} from "lucide-react";
import { levels, modes } from "../game/competition";
import { models } from "../data/pens";
import { venues } from "../data/venues";
import { today } from "../game/competition";
import { face } from "../data/catalog";
import MarketPenRail from "./MarketPenRail";
const difficultyCards = [
  { role: "Backbencher", face: 0, read: "A gentle warm-up · 3 reads" },
  { role: "Monitor", face: 1, read: "Steady and measured · 6 reads" },
  { role: "Prefect", face: 2, read: "Sharper counterplay · 12 reads" },
  { role: "Topper", face: 3, read: "Fast, aggressive play · 22 reads" },
  { role: "Adaptive rival", face: 4, read: "Adjusts to your hit rate" },
];
export default function ModeSelect({ d, launch, home, initial }) {
  const [mode, pick] = useState(initial),
    [step, next] = useState(0),
    [level, setLevel] = useState(1),
    [kit, equip] = useState([d.pen]),
    [daily, setDaily] = useState(false);
  const drag = useRef(null);
  const [day] = useState(() => Math.floor(Date.now() / 86400000));
  const squad = mode === 2;
  const pool = squad ? [...new Set([...d.owned, 0, 1, 2])] : d.owned;
  const steps = [
    "Choose a mode",
    "How tough?",
    squad ? "Choose your squad" : "Choose your pen",
    "Choose an arena",
  ];
  const selectedPen = pool.includes(kit[0]) ? kit[0] : pool[0];
  const activePen = selectedPen ?? d.pen ?? 0;
  const selectedPenIndex = Math.max(0, pool.indexOf(selectedPen));
  const railCount = Math.min(5, pool.length);
  const railPens = Array.from({ length: railCount }, (_, slot) => {
    const index = (selectedPenIndex + slot - Math.floor(railCount / 2) + pool.length) % pool.length;
    return pool[index];
  });
  const selectedRailIndex = Math.max(0, railPens.indexOf(activePen));
  const railItems = railPens.map((id) => ({
    key: `pen-${id}`,
    id,
    label: models[id].name,
    price: String(pool.indexOf(id) + 1).padStart(2, "0"),
    mods: d.mods[id] || {},
  }));
  function move(i) {
    pick((i + 10) % 10);
    setDaily(false);
    equip([d.pen]);
  }
  function back() {
    if (step === 2 && mode === 7) next(0);
    else if (step) next(step - 1);
    else home();
  }
  function stepPen(delta) {
    if (!pool.length) return;
    equip([pool[(selectedPenIndex + delta + pool.length) % pool.length]]);
  }
  function begin(v) {
    launch({
      level,
      mode,
      kit,
      venue: v,
      mods: d.mods,
      ...(daily ? { seed: day, daily: today() } : {}),
    });
  }
  function continueDifficulty() {
    if (mode === 9) {
      launch({
        mode,
        level,
        ...(daily ? { seed: day, daily: today() } : {}),
      });
    } else next(2);
  }
  const records = d.records || {};
  return (
    <section
      className="hub"
      onKeyDown={(e) => {
        if (!step && e.key === "ArrowRight") move(mode + 1);
        if (!step && e.key === "ArrowLeft") move(mode - 1);
      }}
    >
      <div className="hubBar">
        <button data-back aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          <b>VS Computer</b>
          <small>{steps[step]}</small>
        </div>
        {!step && (
          <button
            className="daily"
            onClick={() => {
              move(day % 10);
              setDaily(true);
            }}
          >
            <CalendarDays size={18} />
            {d.daily === today() ? "Daily cleared" : "Daily challenge"}
          </button>
        )}
      </div>
      {!step ? (
        <div className="picker">
          <div
            className="belt"
            onPointerDown={(e) => {
              drag.current = e.clientX;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              const delta = e.clientX - drag.current;
              if (Math.abs(delta) > 32) move(mode - Math.sign(delta));
              else {
                const pos =
                  (e.clientX - innerWidth / 2) /
                  e.currentTarget.querySelector(".featured").offsetWidth;
                if (Math.abs(pos) > 0.52) move(mode + Math.sign(pos));
                else next(mode === 7 ? 2 : 1);
              }
            }}
          >
            {[-2, -1, 0, 1, 2].map((offset) => {
              const i = (mode + offset + 10) % 10;
              return (
                <div
                  key={i}
                  style={{ "--slot": offset }}
                  className={"modeArt " + (!offset ? "featured" : "")}
                >
                  <img draggable={false} src={"/art/" + (i + 2) + ".webp"} />
                  <div>
                    <small>
                      {daily && !offset
                        ? "DAILY  /  " + today()
                        : "MODE  " +
                          String(i + 1).padStart(2, "0") +
                          "   /   10"}
                    </small>
                    <h2>{modes[i][0]}</h2>
                  </div>
                </div>
              );
            })}
          </div>
          {[-1, 1].map((n) => (
            <button
              key={n}
              className={"cycle " + (n === 1 ? "right" : "left")}
              aria-label={n === 1 ? "Next mode" : "Previous mode"}
              onClick={() => move(mode + n)}
            >
              {n === 1 ? <ChevronRight /> : <ChevronLeft />}
            </button>
          ))}
          <div className="dots">
            {modes.map(([name], i) => (
              <button
                key={name}
                aria-label={name}
                aria-pressed={mode === i}
                onClick={() => move(i)}
              />
            ))}
          </div>
          <p>{modes[mode][1]}</p>
          <button
            className="tryMode"
            onClick={() =>
              launch({
                mode,
                preview: true,
                kit: [...new Set([d.pen, 0, 1, 2])].slice(0, 3),
                venue: d.venue,
                level: 0,
                mods: d.mods,
              })
            }
          >
            Try one flick
          </button>
          <small>
            {records[mode]
              ? "Personal best · " + records[mode] + " flicks"
              : "No wins yet"}
            {daily ? " · Win on Skilled or above" : ""}
          </small>
          <button className="cta" onClick={() => next(mode === 7 ? 2 : 1)}>
            <Play size={18} fill="currentColor" />
            Play {modes[mode][0]}
          </button>
        </div>
      ) : (
        <div className={`setup${step === 1 ? " difficultySetup" : ""}`}>
          {step !== 1 && <img className="banner" src={"/art/" + (mode + 2) + ".webp"} />}
          <h2>{step === 1 ? "How tough?" : modes[mode][0]}</h2>
          {step === 1 && (
            <>
              <div className="difficultyHeading">
                <small>STEP 2 OF 4 · {modes[mode][0]}</small>
                <p>Pick the rival you want to face.</p>
              </div>
              <div className="difficultyCards">
                {levels.map((l, i) => {
                  const card = difficultyCards[i];
                  return (
                    <button
                      key={l}
                      className="difficultyCard"
                      aria-pressed={level === i}
                      disabled={daily && i === 0}
                      onClick={() => setLevel(i)}
                    >
                      <img src={face(card.face)} alt="" />
                      <span className="difficultyShade" />
                      <span className="difficultyCopy">
                        <small>{card.role}</small>
                        <b>{l}</b>
                        <span>{card.read}</span>
                      </span>
                      <span className="difficultyPips" aria-hidden="true">
                        {levels.map((_, pip) => <i key={pip} className={pip <= i ? "lit" : ""} />)}
                      </span>
                      {level === i && <span className="difficultyCheck" aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
              </div>
              {daily && <small className="difficultyDailyNote">Daily challenge starts at Skilled.</small>}
              <button className="cta difficultyContinue" onClick={continueDifficulty}>
                {mode === 9 ? "Start mystery battle" : "Pick a pen"}
              </button>
            </>
          )}
          {step === 2 && (
            <>
              <p>
                {squad
                  ? "Pick three different pens. Loaners are free for this match."
                  : "Choose your pen. Equipped modifications carry over."}
              </p>
              {!squad ? (
                <div className="modePenPicker">
                  <div className="modePenHeading">
                    <button aria-label="Previous pen" onClick={() => stepPen(-1)}>
                      <ChevronLeft />
                    </button>
                    <div>
                      <b>{models[activePen].name}</b>
                      <small>
                        {selectedPenIndex + 1} / {pool.length} · {models[activePen].mass} g
                      </small>
                    </div>
                    <button aria-label="Next pen" onClick={() => stepPen(1)}>
                      <ChevronRight />
                    </button>
                  </div>
                  <MarketPenRail
                    key={pool.join("-")}
                    items={railItems}
                    selectedIndex={selectedRailIndex}
                    onSelect={(index) => equip([railPens[index]])}
                  />
                  <small className="modePenHint">Choose an owned pen. Its equipped mods carry into the duel.</small>
                </div>
              ) : (
                <div className="loadout">
                  {pool.map((id) => (
                    <button
                      key={id}
                      aria-pressed={kit.includes(id)}
                      onClick={() =>
                        equip(
                          kit.includes(id)
                            ? kit.filter((n) => n !== id)
                            : kit.length < 3
                              ? [...kit, id]
                              : kit,
                        )
                      }
                    >
                      <i style={{ background: d.mods[id]?.color || models[id].color }} />
                      {models[id].name}
                      <small>{!d.owned.includes(id) ? "Loan" : models[id].mass + " g"}</small>
                    </button>
                  ))}
                </div>
              )}
              {squad && (
                <button
                  className="cta"
                  disabled={kit.length !== 3}
                  onClick={() => next(3)}
                >
                  Choose arena · {kit.length}/3
                </button>
              )}
              {!squad && (
                <button className="cta" onClick={() => next(3)}>
                  Choose arena · {models[kit[0]].name}
                </button>
              )}
            </>
          )}
          {step === 3 &&
            venues.map((v, i) => (
              <button
                key={v.name}
                aria-label={`Start ${modes[mode][0]} at ${v.name}`}
                onClick={() => begin(i)}
              >
                {v.name}
                <small>
                  Start match · {v.surface} · {v.drag}× friction
                </small>
              </button>
            ))}
        </div>
      )}
    </section>
  );
}
