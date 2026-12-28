import { choose } from "./competition.js";

self.onmessage = ({ data: { id, state, options } }) => {
  const shot = choose(state, state.turn, undefined, Math.random, options);
  self.postMessage({ id, shot });
};
self.postMessage({ ready: true });
