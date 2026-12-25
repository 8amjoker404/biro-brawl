import { pens } from "../../data/catalog";
import { team } from "../../game/competition";
import { firstBloodParts, toughness } from "../../game/firstBlood";

export default function RuleExtras({ state, info, markers, onPick, canPick }) {
  if (info.showDamage) return (
    <div className="penHealth" aria-label={info.title + " pen health"}>
      {[info.seat, 1 - info.seat].map((index) => {
        const p = state.pieces[index];
        const limits = toughness(p.id, p.mod);
        return (
          <div key={index}>
            <span>{info.name(index)}</span>
            <div className="healthParts">
              {firstBloodParts.map((part, i) => {
                const remaining = Math.max(0, limits[i] - p.damage[i]);
                return (
                  <span key={part.id} className={remaining === 0 ? "cracked" : p.damage[i] ? "damaged" : ""}>
                    {part.label} {remaining}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
  if (!info.showMarkers) return null;
  return state.pieces.map((p, i) => {
    if (p.out) return null;
    const mine = team(state.mode, i) === info.viewSeat;
    const props = {
      ref: (element) => { markers.current[i] = element; },
      className: "penMarker" + (mine ? " mine" : "") + (i === info.active ? " active" : ""),
    };
    return mine && info.squad && canPick ? (
      <button key={i} {...props} aria-pressed={i === info.active} onClick={() => onPick(i)}>
        {pens[p.id]}
      </button>
    ) : (
      <span key={i} {...props}>{info.nameOfPen(i)}</span>
    );
  });
}
