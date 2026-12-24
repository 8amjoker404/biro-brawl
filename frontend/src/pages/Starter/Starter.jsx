import { ArrowLeft, Check } from "lucide-react";
import { pens, colors } from "../../data/catalog";
import "./Starter.css";
const styles = [
  ["All-rounder", "Balanced speed and spin"],
  ["Control", "Less spin on off-center hits"],
  ["Glide", "Slides farther with each flick"],
];
export default function Starter({ selected, select, confirm, back }) {
  return (
    <section className="starter">
      <div className="starterTitle">
        <button onClick={back} aria-label="Back">
          <ArrowLeft />
        </button>
        <div>
          <small>STORY &nbsp; / &nbsp; YOUR KIT</small>
          <h2>Pick your first pen</h2>
        </div>
      </div>
      <div className="slots">
        {styles.map(([type], i) => (
          <button
            aria-label={"Preview " + type}
            key={i}
            onClick={() => select(i + 4)}
          />
        ))}
      </div>
      <div className="kit">
        <div className="choices">
          {styles.map(([type, detail], i) => (
            <button
              key={i}
              style={{ "--paint": colors[i + 4] }}
              aria-pressed={selected === i + 4}
              onClick={() => select(i + 4)}
            >
              <small>{type}</small>
              <b>{pens[i + 4]}</b>
              <span>{detail}</span>
              {selected === i + 4 && <Check size={18} />}
            </button>
          ))}
        </div>
        <button className="cta" onClick={confirm}>
          Equip {pens[selected]}
        </button>
      </div>
    </section>
  );
}
