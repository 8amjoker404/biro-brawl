import { models } from "./pens.js";
import { roster } from "./roster.js";
export const pens = models.map((p) => p.name),
  colors = models.map((p) => p.color);
export const rivals = roster.map((r) => r.name);
export const levels = ["Easy", "Medium", "Hard"];
export const peers = ["Theo", "Nia", "Max"];
export const face = (i) => "/faces/" + i + ".webp";
export const rankPens = roster.map((r) => r.pen);
export function signature(_d, i) {
  return rankPens[i];
}
