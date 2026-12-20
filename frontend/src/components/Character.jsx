import { useRef, useEffect, useImperativeHandle } from "react";
import { createCharacter } from "../scenes/character";
export default function Character({
  index,
  mood,
  uniform,
  background,
  preview,
  entrance,
}) {
  const ref = useRef(),
    instance = useRef();
  useImperativeHandle(
    preview,
    () => ({ snapshot: (...args) => instance.current.snapshot(...args) }),
    [],
  );
  useEffect(() => {
    const canvas = ref.current;
    const model = createCharacter(canvas, index);
    instance.current = model;
    const resize = new ResizeObserver(model.resize);
    resize.observe(canvas);
    let angle = index % 2 ? 0.3 : -0.26,
      frame;
    if (
      entrance &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const start = performance.now();
      function arrive(now) {
        const t = Math.min(1, (now - start) / 750);
        model.draw(angle + (index % 2 ? 1 : -1) * 0.97 * (1 - t) ** 3);
        if (t < 1) frame = requestAnimationFrame(arrive);
      }
      frame = requestAnimationFrame(arrive);
    }
    const turn = (delta) => {
      cancelAnimationFrame(frame);
      angle = Math.max(-1.2, Math.min(1.2, angle + delta));
      model.draw(angle);
    };
    canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) turn(e.movementX * 0.015);
    };
    canvas.onkeydown = (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        turn(e.key === "ArrowLeft" ? -0.16 : 0.16);
      }
    };
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      model.dispose();
    };
  }, [index, preview, entrance]);
  useEffect(() => {
    instance.current.style(mood, uniform);
  }, [index, mood, uniform, preview]);
  return (
    <canvas
      className="character"
      style={{ background }}
      ref={ref}
      tabIndex={0}
      aria-label="Turn character by dragging or using arrow keys"
    />
  );
}
