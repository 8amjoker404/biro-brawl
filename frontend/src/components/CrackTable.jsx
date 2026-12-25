import { models } from "../data/pens.js";
import { firstBloodParts, toughness } from "../game/firstBlood.js";

export default function CrackTable({ penId, mod }) {
  const values = toughness(penId, mod);
  const weakest = values.indexOf(Math.min(...values));

  return (
    <div className="crackTable" aria-label={`${models[penId]?.name || "Pen"} section toughness`}>
      <span className="crackTableTitle">{models[penId]?.name || "Selected pen"} · HITS TO CRACK</span>
      <div className="crackTableParts">
        {firstBloodParts.map((part, index) => (
          <span
            className={`crackTablePart${index === weakest ? " weakest" : ""}`}
            key={part.id}
            aria-label={`${part.label}: ${values[index]} hits${index === weakest ? ", weakest part" : ""}`}
          >
            <b>{part.label}</b>
            <strong>{values[index]}</strong>
            {index === weakest && <small>WEAKEST</small>}
          </span>
        ))}
      </div>
    </div>
  );
}
