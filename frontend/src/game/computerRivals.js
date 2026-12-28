import { models } from "../data/pens.js";
import { roster } from "../data/roster.js";

export const rivals = [
  { name: "Theo", face: 1, pens: [4, 6, 10, 20, 14, 26], color: "#69e7ae", hint: "Leaves room for a comeback. Practise lining up your shots." },
  { name: "Nia", face: 2, pens: [2, 1, 13, 9, 8, 15], color: "#67c4ff", hint: "Plays a steady game and punishes exposed pens." },
  { name: "Max", face: 3, pens: [7, 11, 17, 25, 19, 22], color: "#ffc260", hint: "Looks for counters. Keep your pen away from the edge." },
  { name: "Milo", face: 4, pens: [5, 27, 23, 30, 16, 24], color: "#ff7454", hint: "Checks more angles before committing to a hit." },
  { name: "Kai", face: 5, pens: [3, 18, 28, 12, 21, 31], color: "#d79aff", hint: "Adjusts the challenge as your accuracy changes." },
];

export function computerSetup(mode, level, kit) {
  if ([4, 6].includes(mode)) return { preview: roster[0].pen, label: "Rotating rivals" };
  if (mode === 5) return { preview: (kit[0] + 5) % models.length, label: "Five rivals" };
  if (mode === 7) return { preview: kit[0] === 4 ? 5 : 4, label: "Target practice" };
  const rival = rivals[level];
  const available = rival.pens.filter(id => !kit.includes(id));
  const preview = available[0];
  const options = { computer: level };
  if (mode === 2) options.rivalKit = available.slice(0, 3);
  else if (mode !== 9) options.foe = preview;
  return { preview, label: rival.name, rival, options };
}
