import { useEffect, useRef, useState } from "react";
import { Camera, ChevronLeft, Pause, RotateCw } from "lucide-react";
import ReactionControl from "../../components/ReactionControl";

export default function MatchControls({
  top,
  rotate,
  toggleView,
  pause,
  react,
}) {
  const [open, setOpen] = useState(false);
  const drawer = useRef(null);
  const handle = useRef(null);
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!drawer.current.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      handle.current.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const label = top ? "Switch to desk view" : "Switch to top view";
  return (
    <div className="controls" role="group" aria-label="Match controls">
      <ReactionControl onReact={react} />
      <button
        className="pauseButton"
        data-back
        aria-label="Pause"
        onClick={pause}
      >
        <Pause size={18} />
      </button>
      <div className="viewControls" ref={drawer} data-open={open}>
        <button
          ref={handle}
          className="viewHandle"
          aria-label="Camera controls"
          title="Camera controls"
          aria-expanded={open}
          aria-controls="cameraTools"
          onClick={() => setOpen(!open)}
        >
          <ChevronLeft size={18} />
          {!open && <Camera size={19} />}
        </button>
        <div id="cameraTools" inert={!open}>
          <button
            aria-label={label}
            title={label}
            aria-pressed={top}
            onClick={toggleView}
          >
            <Camera size={20} />
          </button>
          <button
            aria-label="Rotate table view 90 degrees"
            title="Rotate table view 90°"
            onClick={rotate}
          >
            <RotateCw size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
