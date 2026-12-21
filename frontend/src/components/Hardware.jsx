import { fittingNames } from "../data/hardware";
const options = [
  [
    "coin",
    "Taped coin",
    [undefined, "Off"],
    [-0.62, "Front"],
    [0, "Centre"],
    [0.62, "Rear"],
  ],
  ["eraser", "Eraser", [0, "Off"], [-1, "Front"], [1, "Rear"]],
  ["cap", "Cap", [0, "Off"], [-1, "Front"], [1, "Posted"]],
];
export default function Hardware({ mod, change, p }) {
  return (
    <details className="hardware">
      <summary>
        Attachments · {p.mass.toFixed(1)} g · {p.balance.toFixed(1)} mm
      </summary>
      <small>{fittingNames(mod)}</small>
      {options.map(([key, label, ...choices]) => (
        <div key={key}>
          <label>
            {label}
            <select
              value={mod[key] ?? choices[0][0] ?? "off"}
              onChange={(e) =>
                change({
                  [key]:
                    e.target.value === "off"
                      ? undefined
                      : Number(e.target.value),
                  ...(key === "coin" ? { double: false } : {}),
                })
              }
            >
              {choices.map(([value, title]) => (
                <option key={title} value={value ?? "off"}>
                  {title}
                </option>
              ))}
              {key === "coin" &&
                mod.coin != null &&
                !choices.some((c) => c[0] === mod.coin) && (
                  <option value={mod.coin}>Custom</option>
                )}
            </select>
          </label>
          {key === "coin" && mod.coin != null && (
            <>
              <input
                aria-label="Coin position"
                type="range"
                min="-.7"
                max=".7"
                step=".01"
                value={mod.coin}
                onChange={(e) => change({ coin: +e.target.value })}
              />
              <button
                aria-pressed={!!mod.double}
                onClick={() => change({ double: !mod.double })}
              >
                Second coin
              </button>
            </>
          )}
        </div>
      ))}
      <div className="fittings">
        {Object.entries({
          bands: "Rubber bands",
          sleeve: "Grip sleeve",
          pair: "Balance pair",
          tape: "Adhesive tape",
        }).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={!!mod[key]}
            onClick={() => change({ [key]: !mod[key] })}
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
