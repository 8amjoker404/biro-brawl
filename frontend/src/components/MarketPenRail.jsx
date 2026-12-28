import { useEffect, useRef } from "react";
import * as T from "three";
import { penModel } from "../scenes/penModel";
import "./MarketPenRail.css";

export default function MarketPenRail({ items, selectedIndex, onSelect }) {
  const canvas = useRef(null);
  const update = useRef(null);
  const itemKey = JSON.stringify(items.map(({id,mods}) => [id, mods]));

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;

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

    // Recycle the offscreen slot when the row moves. Only the new pen
    // needs a build, and the thumbnail canvas can stay idle between changes.
    let models = [];
    function resize() {
      const {clientWidth:width, clientHeight:height} = element;
      if (!width || !height || !models.length) return;
      renderer.setSize(width,height,false);
      camera.left = -width/2;
      camera.right = width/2;
      camera.top = height/2;
      camera.bottom = -height/2;
      camera.updateProjectionMatrix();
      const slot = width / models.length;
      models.forEach((model,i) => {
        model.scale.setScalar(Math.min(.38, slot*.82/180));
        model.position.set((i-(models.length-1)/2)*slot,0,0);
        model.rotation.set(.3,.15,.06,"YXZ");
      });
      renderer.render(scene,camera);
    }
    update.current = key => {
      const entries = JSON.parse(key);
      const remaining = new Set(models);
      const next = entries.map(([id]) => {
        const found = models.find(m => remaining.has(m) && m.userData.penId === id);
        remaining.delete(found);
        return found;
      });
      models = entries.map(([id,mods],index) => {
        const model = next[index] || remaining.values().next().value || penModel(scene);
        remaining.delete(model);
        model.visible = true;
        model.userData.penId = id;
        model.userData.build(id,mods || {});
        return model;
      });
      for (const unused of remaining) unused.visible = false;
      resize();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element.parentElement);
    return () => {
      observer.disconnect();
      update.current = null;
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material))
          object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => update.current?.(itemKey));
    return () => cancelAnimationFrame(frame);
  }, [itemKey]);

  return (
    <div className="market-mini-rail" style={{ "--item-count": items.length }}>
      <canvas className="market-mini-canvas" ref={canvas} aria-hidden="true" />
      <div className="market-mini-selectors" key={itemKey}>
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
