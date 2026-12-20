import { ArrowLeft, ChevronLeft, ChevronRight, Rotate3D } from "lucide-react";
import { useEffect, useState } from "react";
import { models, tune } from "../data/pens";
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
}) {
  const [modify, setModify] = useState(false);
  const pos = ids.indexOf(id),
    owned = d.owned.includes(id),
    mod = d.mods[id] || {},
    p = tune(id, mod);
  function change(patch) {
    edit({ mods: { ...d.mods, [id]: { ...mod, ...patch } } });
  }
  function step(delta) {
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
            {d.owned.length} / {models.length} collected · {d.cash} coins
          </small>
        </div>
        <button
          onClick={() => {
            select(d.pen);
            setModify(false);
            go(shop ? "My pens" : "Shop");
          }}
        >
          {shop ? "My pens" : "Shop"}
        </button>
      </div>
      <div
        className="inspect"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            rotate((x) => x + e.movementX * 0.025);
        }}
      >
        <small>
          <Rotate3D size={17} />
          Drag to rotate
        </small>
      </div>
      <div className="penPanel">
        <div className="switchPen">
          <button
            disabled={ids.length === 1}
            aria-label="Previous pen"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <div>
            <small>
              {pos + 1} / {ids.length} · {p.material}
            </small>
            <select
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
            disabled={ids.length === 1}
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="specs">
          {[
            ["Mass", p.mass + " g"],
            ["Length", p.length + " mm"],
            [
              "Balance",
              Math.abs(p.balance) < 0.1
                ? "Center"
                : Math.abs(p.balance).toFixed(1) +
                  (p.balance < 0 ? " front" : " rear"),
            ],
            ["Grip", p.grip + "/100"],
            ["Inertia", Math.round(p.inertia / 100) + " g·cm²"],
            ["Width", p.width + " mm"],
          ].map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              {value}
            </div>
          ))}
        </div>
        {modify && owned ? (
          <>
            <div className="paintsRow">
              {[models[id].color, ...finishes].map((c, i) => (
                <button
                  key={i}
                  aria-label={"Finish " + (i + 1)}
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
            <button onClick={() => change({ wrap: !mod.wrap })}>
              Grip tape · {p.wrap ? "On" : "Off"}
            </button>
            <button className="cta" onClick={() => setModify(false)}>
              Done
            </button>
          </>
        ) : (
          <>
            <button
              className="cta"
              disabled={d.pen === id || (!owned && d.cash < p.price)}
              onClick={() =>
                edit(
                  owned
                    ? { pen: id }
                    : {
                        owned: [...d.owned, id],
                        cash: d.cash - p.price,
                        pen: id,
                      },
                )
              }
            >
              {d.pen === id
                ? "Equipped"
                : owned
                  ? "Equip pen"
                  : "Buy & equip · " + p.price}
            </button>
            {owned ? (
              <button onClick={() => setModify(true)}>Customize</button>
            ) : (
              <small>Win 50 coins per solo match</small>
            )}
          </>
        )}
      </div>
    </section>
  );
}
