import { community, errorMessage } from "../../lib/auth";
import { useRef, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import Character from "../../components/Character";
import { face } from "../../data/catalog";
import "./Look.css";
const moods = ["Smirk", "Fierce", "Bored", "Laugh"];
const uniforms = {
  Navy: "#253e78",
  Berry: "#962543",
  Forest: "#227156",
  Slate: "#607186",
  Gold: "#f1ac34",
};
const backgrounds = {
  Mint: "#8ed5ae",
  Sky: "#89bddb",
  Rose: "#e795b0",
  Honey: "#f3bf66",
  Lilac: "#af9bd5",
  Coral: "#d65c50",
  Cream: "#f0dfbe",
  Pine: "#31584b",
};
function Swatches({ label, options, value, onChange }) {
  return (
    <div className="swatches">
      <span>{label}</span>
      <div>
        {Object.entries(options).map(([title, paint]) => (
          <button
            type="button"
            aria-label={label + " " + title}
            aria-pressed={value === paint}
            key={title}
            style={{ background: paint }}
            onClick={() => onChange(paint)}
          >
            {paint === value && <Check size={18} />}
          </button>
        ))}
      </div>
    </div>
  );
}
export default function Look({ data, initialName, back, save, identity }) {
  const [username,handle]=useState(data.username||"");
  const [error,report]=useState("");
  const [busy,wait]=useState(false);
  const [tab, setTab] = useState("Character"),
    [avatar, choose] = useState(data.avatar),
    [name, rename] = useState(initialName === "Guest" ? "" : initialName);
  const [mood, express] = useState(data.mood || moods[0]),
    [uniform, dress] = useState(data.uniform || uniforms.Navy),
    [background, paint] = useState(data.background || backgrounds.Cream);
  const [shots, setShots] = useState([]);
  const preview = useRef();
  function open(label) {
    if (label === "Mood")
      setShots(moods.map((m) => preview.current.snapshot(m, background)));
    setTab(label);
  }
  async function done(e) {
    e.preventDefault();
    const look={
      avatar,
      name: name.trim() || "Guest",
      mood,
      uniform,
      background,
      photo: preview.current.snapshot(mood, background),
    };
    if(!identity)return save(look);
    wait(true);
    try{
      const profile=await community("/profile","PUT",{username,avatar,name:name.trim()});
      save({...look,...profile});
    }catch(e){report(errorMessage(e,"Unable to save your profile. Try again."));wait(false);}
  }
  return (
    <section className="look">
      <div className="lookHeading">
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          Your look<small>How other players see you</small>
        </div>
      </div>
      <form onSubmit={done}>
        <Character {...{ index: avatar, mood, uniform, background, preview }} />
        <input
          aria-label="Player name"
          placeholder="Your name"
          required={identity}
          maxLength={16}
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
        {identity && <>
          <input aria-label="Username" placeholder="@username" autoComplete="username" value={username}
            onChange={e=>handle(e.target.value.replace(/^@/,"").toLowerCase())} maxLength={20} required />
          <small>Friends find you by @username. Use 3–20 letters, numbers or underscores, starting with a letter.</small>
          {error && <p role="alert">{error}</p>}
        </>}
        <div className="lookPanel">
          <div className="lookTabs">
            {["Character", "Mood", "Colours"].map((label) => (
              <button
                type="button"
                key={label}
                aria-pressed={tab === label}
                onClick={() => open(label)}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "Character" && (
            <div className="cast">
              {Array.from({ length: 10 }, (_, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={"Character " + (i + 1)}
                  aria-pressed={avatar === i}
                  onClick={() => choose(i)}
                >
                  <img src={face(i)} alt="" />
                </button>
              ))}
            </div>
          )}
          {tab === "Mood" && (
            <div className="moods">
              {moods.map((m, i) => (
                <button
                  type="button"
                  key={m}
                  aria-pressed={mood === m}
                  onClick={() => express(m)}
                >
                  <img alt="" src={shots[i]} />
                  {m}
                </button>
              ))}
            </div>
          )}
          {tab === "Colours" && (
            <div className="paints">
              <Swatches
                label="Uniform"
                options={uniforms}
                value={uniform}
                onChange={dress}
              />
              <Swatches
                label="Background"
                options={backgrounds}
                value={background}
                onChange={paint}
              />
            </div>
          )}
        </div>
        <button disabled={busy} className="cta">{busy?"Saving…":"Done"}</button>
      </form>
    </section>
  );
}
