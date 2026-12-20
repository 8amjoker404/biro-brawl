import { models } from "./pens.js";
export const pens = models.map((p) => p.name),
  colors = models.map((p) => p.color);
export const rivals = [
  "Chip",
  "Maya",
  "Dee",
  "Zara",
  "Jax",
  "Ada",
  "Kofi",
  "Rio",
  "Ash",
  "Ace",
];
export const levels = ["Easy", "Medium", "Hard"];
export const peers = ["Theo", "Nia", "Max"];
export const face = (i) => "/faces/" + i + ".webp";
export const rankPens = [4, 5, 6, 1, 2, 3, 0, 4, 5, 6];
