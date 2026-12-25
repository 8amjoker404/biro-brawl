import { useEffect, useRef } from "react";
import * as T from "three";
import { penModel } from "../scenes/penModel";
import "./MarketPenRail.css";

export default function MarketPenRail({ items, selectedIndex, onSelect }) {
  const canvas = useRef(null);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const itemKey = items
    .map(({ key, id, mods }) => `${key ?? id}:${JSON.stringify(mods || {})}`)
    .join("|");

  useEffect(() => {
    const element = canvas.current;
    const renderItems = itemsRef.current;
    if (!element || !renderItems.length) return;

    let renderer;
    try {
      renderer = new T.WebGLRenderer({
        canvas: element,
        alpha: true,
        antialias: false,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 32, -32, 1, 1200);
    camera.position.set(0, 170, 700);
    camera.lookAt(0, 0, 0);
    scene.add(new T.HemisphereLight(0xfff1dc, 0x35231b, 2.2));
    const keyLight = new T.DirectionalLight(0xffe6ca, 2.8);
    keyLight.position.set(-180, 240, 450);
    scene.add(keyLight);

    const models = renderItems.map((item, index) => {
      const model = penModel(scene);
      model.userData.build(item.id, item.mods || {});
      model.userData.slot = index;
      return model;
    });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let width = 0;
    let height = 0;

    function resize() {
      const bounds = element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      width = bounds.width;
      height = bounds.height;
      renderer.setSize(width, height, false);
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.updateProjectionMatrix();
      const slotWidth = width / models.length;
      models.forEach((model, index) => {
        model.scale.setScalar(Math.min(0.34, (slotWidth * 0.82) / 180));
        model.position.set((index - (models.length - 1) / 2) * slotWidth, 0, 0);
      });
      render(performance.now());
    }

    function render(now) {
      cancelAnimationFrame(frame);
      if (!width || !height) return;
      models.forEach((model, index) => {
        model.rotation.set(
          reduced.matches ? 0 : now * 0.0009 + index * 0.35,
          0.22,
          0,
          "YXZ",
        );
      });
      renderer.render(scene, camera);
      if (!reduced.matches && !document.hidden)
        frame = requestAnimationFrame(render);
    }

    function resume() {
      if (!document.hidden && !reduced.matches) render(performance.now());
    }

    const observer = new ResizeObserver(resize);
    observer.observe(element.parentElement);
    document.addEventListener("visibilitychange", resume);
    reduced.addEventListener("change", resume);
    resize();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", resume);
      reduced.removeEventListener("change", resume);
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material))
          object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
    };
  }, [itemKey]);

  return (
    <div className="market-mini-rail" style={{ "--item-count": items.length }}>
      <canvas className="market-mini-canvas" ref={canvas} aria-hidden="true" />
      <div className="market-mini-selectors">
        {items.map((item, index) => (
          <button
            key={item.key ?? item.id}
            className={index === selectedIndex ? "selected" : ""}
            aria-label={item.label}
            aria-pressed={index === selectedIndex}
            onClick={() => onSelect(index)}
          >
            <span>{item.price}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
