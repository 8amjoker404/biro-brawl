import Matter from "matter-js";
import { round, shoot, impulse } from "./physics.js";

// A self-contained match for the menu. Each tick is 1/120 second of simulation.
export function exhibition() {
  let state,
    series = -1,
    tick,
    launch,
    turns,
    ending,
    slow,
    accumulator = 0;
  function reset() {
    series++;
    state = round(series % 2, series % 3, 0);
    tick = 0;
    launch = series ? 90 : 34;
    turns = 0;
    ending = 0;
    slow = 0;
    Matter.Events.on(state.engine, "collisionStart", () => {
      slow = 36;
    });
  }
  reset();
  function step() {
    tick++;
    if (tick === launch) {
      const [p, q] = [state.pens[state.turn], state.pens[1 - state.turn]];
      const direction = Math.atan2(
        q.position.y - p.position.y,
        q.position.x - p.position.x,
      );
      const offset = [-36, 18, 44, -24, 0][(turns + series) % 5];
      shoot(state, impulse(p, direction, turns ? 0.97 : 1, offset));
      turns++;
    }
    if (state.moving) {
      Matter.Engine.update(state.engine, 1000 / 120);
      for (const p of state.pens) {
        const { x, y } = p.position;
        if (p.fall || x < 0 || x > 600 || y < 0 || y > 600) {
          p.collisionFilter.mask = 0;
          p.fall = (p.fall || 0) + 1;
          ending ||= tick + 94;
        }
      }
      if (
        !ending &&
        state.pens.every((p) => p.speed < 0.38 && p.angularSpeed < 0.006)
      ) {
        state.moving = false;
        state.turn = 1 - state.turn;
        launch = tick + 82;
        if (turns >= 5) ending = tick + 68;
      }
    }
    if (ending && tick >= ending) reset();
  }
  return function advance(seconds) {
    accumulator += Math.min(0.15, seconds) * 120;
    while (accumulator >= 1) {
      accumulator--;
      if (slow > 0 && --slow % 3) continue;
      step();
    }
    return {
      series,
      time: tick / 120,
      poses: state.pens.map((p) => [
        p.position.x - 300,
        p.position.y - 300,
        p.angle,
        Math.min(380, 0.11 * (p.fall || 0) ** 2),
      ]),
    };
  };
}
