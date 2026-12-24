import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Activity,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { models, tune } from "../../data/pens";
import Radar from "../../components/Radar";
import MarketPenRail from "../../components/MarketPenRail";
import "./BlackMarket.css";

const skins = [
  {
    id: "inferno",
    name: "Inferno",
    detail: "Heat-treated lacquer",
    color: "#ed5436",
    price: 100,
  },
  {
    id: "icebreaker",
    name: "Icebreaker",
    detail: "Cold-glass finish",
    color: "#83dce8",
    price: 125,
  },
  {
    id: "goldrush",
    name: "Gold Rush",
    detail: "Brushed gold wrap",
    color: "#d8a347",
    price: 150,
  },
  {
    id: "afterhours",
    name: "After Hours",
    detail: "Blacklight enamel",
    color: "#7355c7",
    price: 175,
  },
];

const salePrice = (id) => Math.max(10, Math.floor(models[id].price / 2));

export default function BlackMarket({
  d,
  edit,
  id,
  select,
  rotate,
  back,
  setPreview,
}) {
  const [tab, setTab] = useState("Buy");
  const [skinIndex, setSkinIndex] = useState(0);
  const [statsOpen, setStatsOpen] = useState(false);
  const sellable = d.owned.filter((penId) => penId !== d.pen);
  const selectedForSale = sellable.includes(id) ? id : sellable[0];
  const currentPen = models[id] || models[d.pen];
  const activeSkin = skins[skinIndex];
  const ownedSkins = d.skins || [];
  const currentMods = d.mods?.[id] || {};
  const skinOwned = ownedSkins.includes(activeSkin.id);
  const skinEquipped =
    currentMods.color === activeSkin.color && currentMods.wrap;
  const buyIndex = Math.max(
    0,
    models.findIndex((pen) => pen.id === id),
  );
  const sellIndex = Math.max(0, sellable.indexOf(selectedForSale ?? d.pen));
  const itemIndex = tab === "Sell" ? sellIndex : buyIndex;
  const stock =
    tab === "Sell" ? sellable.map((penId) => models[penId]) : models;
  const selectedStock = stock[itemIndex];
  const visibleStock = stock.length
    ? Array.from({ length: Math.min(5, stock.length) }, (_, slot) => {
        const index =
          (itemIndex +
            slot -
            Math.floor(Math.min(5, stock.length) / 2) +
            stock.length) %
          stock.length;
        return { pen: stock[index], index };
      })
    : [];
  const visibleSkins = Array.from({ length: skins.length }, (_, slot) => {
    const index =
      (skinIndex + slot - Math.floor(skins.length / 2) + skins.length) %
      skins.length;
    return { skin: skins[index], index };
  });
  const railItems =
    tab === "Skins"
      ? visibleSkins.map(({ skin }) => ({
          key: skin.id,
          id: d.pen,
          label: skin.name,
          price: ownedSkins.includes(skin.id) ? "OWNED" : `${skin.price}`,
          mods: { ...(d.mods?.[d.pen] || {}), color: skin.color, wrap: true },
        }))
      : visibleStock.map(({ pen }) => ({
          key: `pen-${pen.id}`,
          id: pen.id,
          label: pen.name,
          price:
            tab === "Sell"
              ? `${salePrice(pen.id)}`
              : d.owned.includes(pen.id)
                ? "OWNED"
                : `${pen.price}`,
          mods: d.mods?.[pen.id] || {},
        }));
  const selectedRailIndex =
    tab === "Skins"
      ? visibleSkins.findIndex(({ index }) => index === skinIndex)
      : visibleStock.findIndex(({ index }) => index === itemIndex);
  const productName =
    tab === "Skins" ? activeSkin.name : selectedStock?.name || "No spare pens";
  const productDescription =
    tab === "Skins"
      ? activeSkin.detail
      : tab === "Sell"
        ? selectedStock
          ? `Sell for ${salePrice(selectedStock.id)} cheese`
          : "Earn spare pens in solo matches"
        : `${currentPen.type || currentPen.material} · ${currentPen.length} mm`;
  const productCounter =
    tab === "Skins"
      ? `FINISH ${skinIndex + 1} / ${skins.length}`
      : `${tab === "Sell" ? "SPARE" : "PEN"} ${stock.length ? itemIndex + 1 : 0} / ${stock.length}`;
  const statsMod =
    tab === "Skins"
      ? { ...currentMods, color: activeSkin.color, wrap: true }
      : currentMods;
  const currentStats = tune(id, statsMod);

  useEffect(() => {
    if (!statsOpen) return;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setStatsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [statsOpen]);

  useEffect(() => {
    setPreview(
      tab === "Skins" ? { color: activeSkin.color, wrap: true } : null,
    );
  }, [activeSkin, setPreview, tab]);

  function changeTab(next) {
    setTab(next);
    select(next === "Sell" ? (sellable[0] ?? d.pen) : d.pen);
  }

  function stepStock(delta) {
    if (!stock.length) return;
    const next = (itemIndex + delta + stock.length) % stock.length;
    select(stock[next].id);
  }

  function stepProduct(delta) {
    if (tab === "Skins") {
      setSkinIndex((index) => (index + delta + skins.length) % skins.length);
      return;
    }
    stepStock(delta);
  }

  function selectRail(index) {
    if (tab === "Skins") setSkinIndex(visibleSkins[index].index);
    else select(visibleStock[index].pen.id);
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
        <div className="market-balance" aria-label={`${d.cash} cheese`}>
          <span aria-hidden="true">🧀</span> {d.cash}
        </div>
      </div>

      <div
        className="market-showroom"
        onPointerDown={(event) => {
          event.currentTarget.dataset.x = String(event.clientX);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const node = event.currentTarget;
          if (!node.hasPointerCapture(event.pointerId)) return;
          const dx = event.clientX - Number(node.dataset.x);
          node.dataset.x = String(event.clientX);
          rotate((value) => value + dx * 0.018);
        }}
      />
      <button
        className="market-stats-card"
        onClick={() => setStatsOpen(true)}
        aria-label={`View ${currentPen.name} stats`}
      >
        <span className="market-stats-title">
          <Activity size={14} /> Performance <ChevronRight size={14} />
        </span>
        <Radar stock={tune(id)} current={currentStats} compact />
      </button>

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
        <div className="market-product-heading" key={`${tab}-${productName}`}>
          <button
            className="market-product-step"
            aria-label={tab === "Skins" ? "Previous finish" : "Previous pen"}
            disabled={tab === "Sell" && stock.length < 2}
            onClick={() => stepProduct(-1)}
          >
            <ChevronLeft />
          </button>
          <div className="market-product-title">
            <h3>{productName}</h3>
            <p>{productDescription}</p>
            <small>{productCounter}</small>
          </div>
          <button
            className="market-product-step"
            aria-label={tab === "Skins" ? "Next finish" : "Next pen"}
            disabled={tab === "Sell" && stock.length < 2}
            onClick={() => stepProduct(1)}
          >
            <ChevronRight />
          </button>
        </div>
        {railItems.length > 0 ? (
          <MarketPenRail
            key={tab}
            items={railItems}
            selectedIndex={selectedRailIndex}
            onSelect={selectRail}
          />
        ) : (
          <div className="market-empty">
            No spare pens <span>Win a solo match to add one to your case.</span>
          </div>
        )}
        <div className="market-action" key={`${tab}-${id}-${skinIndex}`}>
          {tab === "Buy" ? (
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
          ) : tab === "Sell" ? (
            <button
              className="cta market-cta"
              disabled={selectedForSale === undefined}
              onClick={sellPen}
            >
              {selectedForSale === undefined
                ? "Nothing to sell"
                : `Sell · +${salePrice(selectedForSale)} cheese`}
            </button>
          ) : (
            <button
              className="cta market-cta"
              disabled={
                skinEquipped || (!skinOwned && d.cash < activeSkin.price)
              }
              onClick={applySkin}
            >
              {skinEquipped
                ? "Applied"
                : skinOwned
                  ? "Apply finish"
                  : `Buy finish · ${activeSkin.price}`}
            </button>
          )}
        </div>
      </div>
      {statsOpen && (
        <div
          className="market-stats-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setStatsOpen(false);
          }}
        >
          <section
            className="market-stats-menu"
            role="dialog"
            aria-modal="true"
            aria-labelledby="market-stats-heading"
          >
            <header className="market-stats-menu-heading">
              <div>
                <h3 id="market-stats-heading">{currentPen.name}</h3>
                <small>
                  {currentPen.type || currentPen.material} · Pen specs
                </small>
              </div>
              <button
                aria-label="Close stats"
                onClick={() => setStatsOpen(false)}
              >
                <X size={20} />
              </button>
            </header>
            <Radar stock={tune(id)} current={currentStats} />
            <button
              className="cta market-stats-done"
              onClick={() => setStatsOpen(false)}
            >
              Done
            </button>
          </section>
        </div>
      )}
    </section>
  );
}
