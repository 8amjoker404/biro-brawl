import { models } from "../data/pens.js";
import { choose } from "./competition.js";

self.onmessage = ({ data: { id, state, options, models: catalog } }) => {
  if (catalog) models.splice(0,models.length,...catalog);
  const shot = choose(state, state.turn, undefined, Math.random, options);
  self.postMessage({ id, shot });
};
self.postMessage({ ready: true });
