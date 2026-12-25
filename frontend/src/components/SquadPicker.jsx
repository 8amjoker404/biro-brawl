import { models } from "../data/pens";

export default function SquadPicker({ pool, kit, onChange, owned = [], mods = {}, label = "Choose three pens" }) {
  return (
    <div className="squadPicker" aria-label={label}>
      <small>{label} · {kit.length}/3</small>
      <div>
        {pool.map((id) => {
          const selected = kit.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              disabled={!selected && kit.length >= 3}
              onClick={() => onChange(id)}
            >
              <i style={{ background: mods[id]?.color || models[id].color }} />
              {models[id].name}
              <small>{!owned.includes(id) ? "Loan" : models[id].mass + " g"}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
