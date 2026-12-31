import { models } from "../data/pens.js";
import { choose, opponentLevel } from "./competition.js";
import { withDeadline } from "../lib/gameAssets.js";

let worker, loading, sequence = 0;

export function preparePlanner() {
  if (loading) return loading;
  loading = withDeadline(new Promise((resolve, reject) => {
    worker = new Worker(new URL("./rival.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = e => { if (e.data.ready) resolve(); };
    worker.onerror = reject;
  })).catch(error => {
    worker?.terminate();
    worker = null;
    throw error;
  });
  return loading;
}

export function planRival(state, onShot) {
  const compact = matchMedia("(pointer: coarse)").matches || innerWidth < 700;
  const options = {
    limit: compact ? [2, 3, 4, 5][opponentLevel(state)] : undefined,
    counterChecks: !compact,
  };
  const id = ++sequence;
  const planner = worker;
  let timer;
  function stop() {
    clearTimeout(timer);
    planner?.removeEventListener("message", receive);
    planner?.removeEventListener("error", fallback);
  }
  function receive({ data }) {
    if (data.id !== id) return;
    stop();
    onShot(data.shot);
  }
  function fallback() {
    stop();
    planner?.terminate();
    worker = null;
    onShot(choose(state, state.turn, undefined, Math.random, options));
  }
  if (planner) {
    planner.addEventListener("message", receive);
    planner.addEventListener("error", fallback);
    timer = setTimeout(fallback, 8000);
    try {
      planner.postMessage({ id, state, options, models });
    } catch {
      fallback();
    }
  } else fallback();
  return stop;
}
