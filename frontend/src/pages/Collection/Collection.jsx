import { Pen } from "../../components/Pen";
import { useTrade, workshop } from "../../lib/shop";
import PenStats from "../../components/PenStats";
import Hardware from "../../components/Hardware";
import { finishesById } from "../../data/register";
import Radar from "../../components/Radar";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { models, tune } from "../../data/pens";
import "./Collection.css";
const finishes = [
  "#192035",
  "#fb5845",
  "#1960db",
  "#ffbc32",
  "#4dd8ab",
  "#f6f1e2",
  "#9644db",
];
export default function Collection({
  d,
  edit,
  shop,
  go,
  ids,
  id,
  select,
  rotate,
  back,
  modify,
  setModify,
}) {
  const { trade, busy, error } = useTrade(d, edit);
  const pos = ids.indexOf(id),
    first = Math.floor(Math.max(0, pos) / 8) * 8,
    page = ids.slice(first, first + 8),
    owned = d.owned.includes(id),
    unlocked = d.modPens?.includes(id),
    mod = d.mods[id] || {},
    p = tune(id, mod);
  function change(patch) {
    edit({ mods: { ...d.mods, [id]: { ...mod, ...patch } } });
  }
  function step(delta) {
    if (busy) return;
    select(ids[(pos + delta + ids.length) % ids.length]);
    rotate(0);
    setModify(false);
  }
  useEffect(() => {
    function keys(e) {
      if (
        e.target.tagName !== "SELECT" &&
        ["ArrowRight", "ArrowLeft"].includes(e.key)
      )
        step(e.key === "ArrowRight" ? 1 : -1);
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  return (
    <section className="collection">
      <div className="caseHeading">
        <button onClick={back} aria-label="Back">
          <ArrowLeft />
        </button>
        <div>
          {shop ? "Pen shop" : "My pens"}
          <small>
            {d.owned.length} / {models.length} collected · {d.cash} cheese
          </small>
        </div>
        <button
          onClick={() => {
            select(d.pen);
            setModify(false);
            go(shop ? "My pens" : "Shop");
          }}
        >
          {shop ? "My pens" : "Black market"}
        </button>
      </div>
      <div
        className="inspect"
        onPointerDown={(e) => {
          e.currentTarget.dataset.x = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            const delta = e.clientX - Number(e.currentTarget.dataset.x);
            e.currentTarget.dataset.x = e.clientX;
            rotate((x) => x + delta * 0.025);
          }
        }}
      />
      <div className="penPanel">
        <div className="switchPen">
          <button
            disabled={busy || ids.length === 1}
            aria-label="Previous pen"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <div>
            <small>
              {pos + 1} / {ids.length} · {p.type || p.material}
            </small>
            <select
              disabled={busy}
              aria-label="Pen model"
              value={id}
              onChange={(e) => {
                select(Number(e.target.value));
                rotate(0);
                setModify(false);
              }}
            >
              {ids.map((i) => (
                <option value={i} key={i}>
                  {models[i].name}
                </option>
              ))}
            </select>
          </div>
          <button
            aria-label="Next pen"
            disabled={busy || ids.length === 1}
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </div>
        {!modify && ids.length > 1 && (
          <div
            className="caseGrid"
            style={{ "--cols": Math.ceil(page.length / 2) }}
          >
            {page.map((n) => (
              <button
                key={n}
                disabled={busy}
                aria-pressed={id === n}
                aria-label={"Inspect " + models[n].name}
                onClick={() => step(ids.indexOf(n) - pos)}
              >
                <Pen color={d.mods[n]?.color || models[n].color} />
                <span>{models[n].name}</span>
              </button>
            ))}
          </div>
        )}
        {!modify && <PenStats d={d} pen={p} />}
        <Radar stock={tune(id)} current={p} />
        {modify && owned && unlocked ? (
          <>
            <Hardware mod={mod} change={change} p={p} />
            <div className="paintsRow">
              {[
                models[id].color,
                ...finishes,
                ...d.skins.map((id) => finishesById[id]).filter(Boolean),
              ].map((c, i) => (
                <button
                  key={i}
                  aria-label={
                    c === finishesById.lagoon
                      ? "Lagoon skin"
                      : c === finishesById.sakura
                        ? "Sakura skin"
                        : "Finish " + (i + 1)
                  }
                  aria-pressed={p.color === c}
                  style={{ background: c }}
                  onClick={() => change({ color: c })}
                />
              ))}
            </div>
            <div className="weights">
              {[-1, 0, 1].map((w) => (
                <button
                  key={w}
                  aria-pressed={(mod.weight || 0) === w}
                  onClick={() => change({ weight: w })}
                >
                  {["Front +2g", "Stock", "Rear +2g"][w + 1]}
                </button>
              ))}
            </div>
            <button onClick={() => change({ wrap: mod.wrap !== true })}>
              Grip tape · {p.wrap === true ? "On" : "Off"}
            </button>
            {d.copper && (
              <button
                onClick={() =>
                  change({ wrap: mod.wrap === "copper" ? false : "copper" })
                }
              >
                Copper grip · {mod.wrap === "copper" ? "On" : "Off"}
              </button>
            )}
            <button className="cta" onClick={() => setModify(false)}>
              Done
            </button>
          </>
        ) : (
          <>
            <button
              className="cta"
              disabled={busy || d.pen === id || (!owned && d.cash < p.price)}
              onClick={() =>
                owned
                  ? edit({ pen: id })
                  : trade("pen:" + id, p.price, {
                      owned: [...d.owned, id],
                      pen: id,
                    })
              }
            >
              {d.pen === id
                ? "Equipped"
                : owned
                  ? "Equip pen"
                  : "Buy & equip · " + p.price}
            </button>
            {owned ? (
              unlocked ? (
                <button onClick={() => setModify(true)}>Customize</button>
              ) : (
                <>
                  <button
                    disabled={busy || d.cash < workshop.price}
                    onClick={async () => {
                      if (
                        await trade(
                          "mod:all",
                          workshop.price,
                          { modPens: [...(d.modPens || []), id] },
                          false,
                          id,
                        )
                      )
                        setModify(true);
                    }}
                  >
                    Unlock mods · {workshop.price} cheese
                  </button>
                  <small>
                    {error ||
                      (d.cash < workshop.price
                        ? "Earn " +
                          (workshop.price - d.cash) +
                          " more cheese · "
                        : "") +
                        "Unlock mods for " +
                        p.name +
                        " only"}
                  </small>
                </>
              )
            ) : (
              <small>Win 50 cheese per solo match</small>
            )}
          </>
        )}
      </div>
    </section>
  );
}
