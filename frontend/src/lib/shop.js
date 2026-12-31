import { useRef, useState } from "react";
import { models } from "../data/pens";
import { pens, colors } from "../data/catalog";
import { finishesById } from "../data/register";
import { community, errorMessage } from "./auth";
export const skins = [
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

export function applyModAccess(player) {
  const modPens=player.modPens ?? (player.modUnlocked ? [...player.owned] : []);
  const mods=Object.fromEntries(Object.entries(player.mods||{}).map(([id,mod])=>
    [id,modPens.includes(Number(id)) ? mod : {color:mod?.color}]));
  const updated={...player,mods,modPens};
  delete updated.modUnlocked;
  return updated;
}
export const workshop = { price: 150 };
const stock = models.slice();
export function installPens(extra) {
  for (const pen of extra || []) {
    if (
      !Number.isInteger(pen.id) ||
      pen.id < stock.length ||
      pen.id > models.length
    )
      continue;
    models[pen.id] = pen;
    pens[pen.id] = pen.name;
    colors[pen.id] = pen.color;
  }
}
export function installCatalog(items) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    const { itemKey: key, price, name, color } = item;
    if (item.kind === "pen") {
      const id = Number(key);
      if (!stock[item.template]) continue;
      const pen = { ...stock[item.template], id, price, name, color };
      if (stock[id]) models[id] = pen;
      else installPens([pen]);
    } else if (item.kind === "skin") {
      const current = skins.find((s) => s.id === key);
      if (current) Object.assign(current, { name, color, price });
      else skins.push({ id: key, name, color, price, detail: "Custom finish" });
      finishesById[key] = color;
    } else if (item.kind === "mod") workshop.price = price;
  }
}
export async function loadCatalog() {
  try {
    installCatalog(JSON.parse(localStorage.biroCatalog || "[]"));
  } catch {
    /* rebuild invalid cache */
  }
  try {
    const items = await community("/catalog", "GET", undefined, null);
    installCatalog(items);
    const serialized=JSON.stringify(items);
    const changed=localStorage.biroCatalog!==serialized;
    localStorage.biroCatalog = serialized;
    return changed;
  } catch {
    /* The cached catalogue supports offline solo play. */
  }
}
export function useTrade(d, edit) {
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const pending = useRef(false);
  async function trade(sku, price, patch, sell = false, pen) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    report("");
    try {
      let wallet;
      if (localStorage.biroAuthToken) {
        wallet = await community("/trade", "POST", { sku, price, sell, pen });
      } else wallet = { cash: d.cash + (sell ? price : -price) };
      edit({ ...patch, ...wallet });
      return true;
    } catch (e) {
      report(
        errorMessage(
          e,
          "Could not confirm purchase. Check your connection and reopen the shop.",
        ),
      );
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { trade, busy, error };
}
