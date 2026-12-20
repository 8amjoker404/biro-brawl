import { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Coins,
  Rotate3D,
} from "lucide-react";
import { models } from "../data/pens";
import "./BlackMarket.css";

const skins = [
  { id: "inferno", name: "Inferno", detail: "Heat-treated lacquer", color: "#ed5436", price: 100 },
  { id: "icebreaker", name: "Icebreaker", detail: "Cold-glass finish", color: "#83dce8", price: 125 },
  { id: "goldrush", name: "Gold Rush", detail: "Brushed gold wrap", color: "#d8a347", price: 150 },
  { id: "afterhours", name: "After Hours", detail: "Blacklight enamel", color: "#7355c7", price: 175 },
];

const salePrice = (id) => Math.max(10, Math.floor(models[id].price / 2));

export default function BlackMarket({ d, edit, id, select, rotate, back }) {
  const [tab, setTab] = useState("Buy");
  const [skinIndex, setSkinIndex] = useState(0);
  const sellable = d.owned.filter((penId) => penId !== d.pen);
  const selectedForSale = sellable.includes(id) ? id : sellable[0];
  const currentPen = models[id] || models[d.pen];
  const activeSkin = skins[skinIndex];
  const ownedSkins = d.skins || [];
  const currentMods = d.mods?.[d.pen] || {};
  const skinOwned = ownedSkins.includes(activeSkin.id);
  const skinEquipped =
    currentMods.color === activeSkin.color && currentMods.wrap;

  function changeTab(next) {
    setTab(next);
    select(next === "Sell" ? (sellable[0] ?? d.pen) : d.pen);
  }

  function purchasePen(penId) {
    const pen = models[penId];
    if (d.owned.includes(penId)) {
      edit({ pen: penId });
      return;
    }
    if (d.cash < pen.price) return;
    edit({
      owned: [...new Set([...d.owned, penId])],
      cash: d.cash - pen.price,
      pen: penId,
    });
  }

  function sellPen() {
    if (selectedForSale === undefined) return;
    edit({
      owned: d.owned.filter((penId) => penId !== selectedForSale),
      cash: d.cash + salePrice(selectedForSale),
    });
    select(d.pen);
  }

  function applySkin() {
    const alreadyOwned = ownedSkins.includes(activeSkin.id);
    if (!alreadyOwned && d.cash < activeSkin.price) return;
    edit({
      cash: alreadyOwned ? d.cash : d.cash - activeSkin.price,
      skins: alreadyOwned
        ? ownedSkins
        : [...new Set([...ownedSkins, activeSkin.id])],
      mods: {
        ...(d.mods || {}),
        [d.pen]: {
          ...currentMods,
          color: activeSkin.color,
          wrap: true,
        },
      },
    });
  }

  return (
    <section className="black-market">
      <div className="market-heading">
        <button onClick={back} aria-label="Back">
          <ArrowLeft />
        </button>
        <div className="market-heading-copy">
          <h2>Black market</h2>
          <small>Trade goods after the bell</small>
        </div>
        <div className="market-balance" aria-label={`${d.cash} coins`}>
          <Coins size={19} /> {d.cash}
        </div>
      </div>

      <div
        className="market-showroom"
        onPointerDown={(event) =>
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId))
            rotate((value) => value + event.movementX * 0.025);
        }}
      >
        <small>
          <Rotate3D size={16} /> Drag to rotate
        </small>
      </div>

      <div className="market-panel">
        <div className="market-tabs" role="tablist" aria-label="Market">
          {["Buy", "Sell", "Skins"].map((name) => (
            <button
              key={name}
              role="tab"
              aria-selected={tab === name}
              className={tab === name ? "active" : ""}
              onClick={() => changeTab(name)}
            >
              {name}
            </button>
          ))}
        </div>

        {tab === "Buy" && (
          <>
            <p className="market-caption">Pen stock · {models.length} models</p>
            <div className="market-stock">
              {models.map((pen) => {
                const owned = d.owned.includes(pen.id);
                return (
                  <button
                    key={pen.id}
                    className={id === pen.id ? "market-item selected" : "market-item"}
                    aria-pressed={id === pen.id}
                    onClick={() => select(pen.id)}
                  >
                    <span
                      className="market-swatch"
                      style={{ backgroundColor: pen.color }}
                    />
                    <span className="market-item-name">{pen.name}</span>
                    <small>{owned ? "Owned" : `${pen.price} coins`}</small>
                  </button>
                );
              })}
            </div>
            <div className="market-action">
              <div>
                <strong>{currentPen.name}</strong>
                <small>{currentPen.material}</small>
              </div>
              <button
                className="cta market-cta"
                disabled={
                  id === d.pen ||
                  (!d.owned.includes(id) && d.cash < currentPen.price)
                }
                onClick={() => purchasePen(id)}
              >
                {id === d.pen
                  ? "Equipped"
                  : d.owned.includes(id)
                    ? "Equip pen"
                    : `Buy & equip · ${currentPen.price}`}
              </button>
            </div>
          </>
        )}

        {tab === "Sell" && (
          <>
            <p className="market-caption">Spare pens · half the listed price</p>
            <div className="market-stock">
              {sellable.length ? (
                sellable.map((penId) => (
                  <button
                    key={penId}
                    className={selectedForSale === penId ? "market-item selected" : "market-item"}
                    aria-pressed={selectedForSale === penId}
                    onClick={() => select(penId)}
                  >
                    <span
                      className="market-swatch"
                      style={{ backgroundColor: models[penId].color }}
                    />
                    <span className="market-item-name">{models[penId].name}</span>
                    <small>+{salePrice(penId)} coins</small>
                  </button>
                ))
              ) : (
                <p className="market-empty">No spare pens to sell.</p>
              )}
            </div>
            <div className="market-action">
              <div>
                <strong>
                  {selectedForSale === undefined
                    ? "Keep your first pen"
                    : models[selectedForSale].name}
                </strong>
                <small>Equipped pens cannot be sold</small>
              </div>
              <button
                className="cta market-cta"
                disabled={selectedForSale === undefined}
                onClick={sellPen}
              >
                {selectedForSale === undefined
                  ? "Nothing to sell"
                  : `Sell · +${salePrice(selectedForSale)} coins`}
              </button>
            </div>
          </>
        )}

        {tab === "Skins" && (
          <>
            <p className="market-caption">Limited finishes · {ownedSkins.length} owned</p>
            <div className="market-skins">
              {skins.map((skin, index) => (
                <button
                  key={skin.id}
                  className={skinIndex === index ? "market-skin selected" : "market-skin"}
                  aria-pressed={skinIndex === index}
                  onClick={() => setSkinIndex(index)}
                >
                  <span
                    className="market-swatch"
                    style={{ backgroundColor: skin.color }}
                  />
                  <span>{skin.name}</span>
                  <small>{ownedSkins.includes(skin.id) ? "Owned" : `${skin.price} coins`}</small>
                </button>
              ))}
            </div>
            <div className="market-action">
              <div>
                <strong>{activeSkin.name}</strong>
                <small>{activeSkin.detail} · {models[d.pen].name}</small>
              </div>
              <button
                className="cta market-cta"
                disabled={skinEquipped || (!skinOwned && d.cash < activeSkin.price)}
                onClick={applySkin}
              >
                {skinEquipped
                  ? "Applied"
                  : skinOwned
                    ? "Apply finish"
                    : `Buy finish · ${activeSkin.price}`}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}