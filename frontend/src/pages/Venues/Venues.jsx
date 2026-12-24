import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { venues } from "../../data/venues";
import "./Venues.css";

export default function Venues({ venue, preview, confirm, back }) {
  const v = venues[venue];
  useEffect(() => {
    function key(e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft")
        preview(
          (venue + (e.key === "ArrowRight" ? 1 : -1) + venues.length) %
            venues.length,
        );
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [preview, venue]);
  return (
    <section className="venues" style={{ "--tint": v.accent }}>
      <div className="venueTitle">
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        Battle environments <small>0{venue + 1} / 06</small>
      </div>
      <div className="cycle">
        <button
          aria-label="Previous venue"
          onClick={() => preview((venue + 5) % 6)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Next venue"
          onClick={() => preview((venue + 1) % 6)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="venueDetails" aria-live="polite">
        <small>
          {v.surface} &nbsp; / &nbsp; {v.drag.toFixed(2)}× friction
        </small>
        <h2>{v.name}</h2>
        <p>{v.tip}</p>
        <div className="venueList">
          {venues.map((item, i) => (
            <button
              key={item.name}
              aria-pressed={i === venue}
              onClick={() => preview(i)}
            >
              {item.name}
              <span>
                {item.drag < 1
                  ? "Fast"
                  : item.drag === 1
                    ? "Balanced"
                    : "Grippy"}
              </span>
              <i style={{ width: 73 / item.drag + "%" }} />
            </button>
          ))}
        </div>
        <button className="cta" onClick={confirm}>
          Choose {v.name}
        </button>
      </div>
    </section>
  );
}
