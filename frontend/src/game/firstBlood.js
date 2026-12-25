import { tune } from "../data/pens.js";

export const firstBloodParts = [
  { id: "tail", label: "TAIL" },
  { id: "grip", label: "GRIP" },
  { id: "barrel", label: "BARREL" },
  { id: "tip", label: "TIP" },
];
export const firstBloodNails = [
  { x: -340, y: -180 },
  { x: 340, y: -180 },
  { x: -340, y: 180 },
  { x: 340, y: 180 },
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Toughness is the number of clean section hits needed to crack a part.
export function toughness(penId, mod = {}) {
  const pen = tune(penId, mod);
  const core = clamp(Math.round(pen.mass / 6), 2, 4);
  const grip = Math.round(pen.grip / 55);
  const tipBias = Math.round(pen.balance / 18);
  return [core, core + grip, core + 1, clamp(core - tipBias, 1, 5)];
}

export function firstBloodPartAt(along, length) {
  return clamp(Math.floor(((along + length / 2) / length) * 4), 0, 3);
}
