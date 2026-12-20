import { useState, useRef, useEffect } from "react";
import { ArrowLeft, Volume2, ChevronRight, Camera, Pause } from "lucide-react";
import Match from "./pages/Match";
import Room from "./scenes/Room";
import { Pen } from "./components/Pen";
import "./styles/App.css";
import {
  rankPens,
  pens,
  colors,
  rivals,
  levels,
  peers,
  face,
} from "./data/catalog";
import Look from "./pages/Look";
import Starter from "./pages/Starter";
import Ladder from "./pages/Ladder";
import Home from "./pages/Home";
import { beep } from "./lib/audio";
const initial = {
  name: "Guest",
  wins: 0,
  cash: 0,
  owned: [0],
  pen: 0,
  sound: true,
  avatar: 0,
  rank: 0,
  rep: 0,
  level: 1,
  guide: true,
};
export default function App() {
  const [d, save] = useState(() => ({
    ...initial,
    ...JSON.parse(localStorage.getItem("biro1")),
  }));
  const edit = (patch) => save((old) => ({ ...old, ...patch }));
  useEffect(() => localStorage.setItem("biro1", JSON.stringify(d)), [d]);
  const [page, go] = useState(""),
    [game, setGame] = useState(null),
    [result, end] = useState(null),
    [paused, pause] = useState(false),
    [top, view] = useState(false),
    [selected, pick] = useState(Math.min(d.rank, 9)),
    [scene, cut] = useState(0);
  const [starter, selectStarter] = useState(4);
  const api = useRef(null);
  const [draft, name] = useState(d.name === "Guest" ? "" : d.name);

  const [reaction, react] = useState("");
  const [attempt, restart] = useState(0);
  const story = () => go(d.started ? "Ladder" : "New story");
  const back = () => {
    if (game && !result) pause(!paused);
    else if (result) exit();
    else if (page === "Free period" && d.started) go("Ladder");
    else if (page === "Story look") go("New story");
    else if (page === "Starter") go("New story");
    else if (page === "Intro") go("Starter");
    else go("");
  };
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") back();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function play(mode, i) {
    const ladder = mode === "Ladder";
    setGame({
      mode,
      i,
      level: ladder ? d.level : i,
      opponent: mode === "Local" ? "Player 2" : ladder ? rivals[i] : peers[i],
      portrait: ladder ? 10 - i : [3, 8, 1][i],
      reward: ladder ? rankPens[i] : [4, 6, 5][i],
    });
    restart(attempt + 1);
    pause(false);
    end(null);
    go("");
  }
  function exit() {
    go(["Free period", "Ladder"].includes(game.mode) ? "Ladder" : "");
    setGame(null);
    end(null);
    pause(false);
    pick(Math.min(d.rank, 9));
  }
  function finish(scores) {
    const won = scores[0] === 2;
    const advance = game.mode === "Ladder" && game.i === d.rank;
    if (won && game.mode !== "Local")
      edit({
        wins: d.wins + 1,
        cash: d.cash + 50,
        rep: d.rep + (game.mode === "Free period" ? 50 : advance ? 100 : 0),
        rank: d.rank + Number(advance),
        owned: [...new Set([...d.owned, game.reward])],
      });
    end(scores);
  }
  const lines = [
    "Everyone at this school knows the sound of a pen hitting the floor.",
    d.name + ", the last desk is yours. For now.",
    "The bell rings. A challenger slides a pen across your desk.",
  ];
  useEffect(() => {
    if (page !== "Intro") return;
    const t = setTimeout(
      () => (scene === 2 ? go("Starter") : cut(scene + 1)),
      3400,
    );
    return () => clearTimeout(t);
  }, [page, scene]);
  useEffect(() => {
    if (reaction) {
      const t = setTimeout(() => react(""), 1300);
      return () => clearTimeout(t);
    }
  }, [reaction]);
  const difficulty = (
    <div className="tabs">
      {levels.map((l, i) => (
        <button
          key={l}
          className={i === d.level ? "on" : ""}
          onClick={() => edit({ level: i })}
        >
          {l}
        </button>
      ))}
    </div>
  );

  const local = game?.mode === "Local";
  const win = result?.[0] === 2;
  const settings = (
    <>
      <button onClick={() => edit({ guide: !d.guide })}>
        Aim guide · {d.guide ? "Long" : "Short"}
      </button>
      <button onClick={() => edit({ sound: !d.sound })}>
        <Volume2 />
        Sound {d.sound ? "on" : "off"}
      </button>
    </>
  );
  return (
    <main
      className={game ? "playing" : ""}
      onClick={(e) => {
        if (d.sound && e.target.closest("button")) beep(420);
      }}
    >
      <Room
        api={api}
        mode={
          game
            ? top
              ? "top"
              : "desk"
            : page === "Intro"
              ? scene
              : page === "Starter"
                ? "starter"
                : "home"
        }
        color={colors[page === "Starter" ? starter : d.pen]}
        enemy={colors[game?.reward === d.pen ? 2 : game?.reward]}
      />
      {!game && !page && <Home {...{ d, go, story }} />}
      {["Profile", "Story look"].includes(page) && (
        <Look
          data={d}
          initialName={page === "Story look" ? draft : d.name}
          back={back}
          save={(look) => {
            edit(look);
            name(look.name);
            back();
          }}
        />
      )}
      {page === "Intro" && (
        <div className="intro">
          <div>{lines[scene]}</div>
          <button onClick={() => go("Starter")}>Skip</button>
        </div>
      )}
      {page === "Starter" && (
        <Starter
          selected={starter}
          select={selectStarter}
          back={() => go("New story")}
          confirm={() => {
            edit({
              started: true,
              owned: [...new Set([...d.owned, starter])],
              pen: starter,
            });
            go("Ladder");
          }}
        />
      )}
      {game && (
        <>
          <Match
            key={attempt}
            {...{ api, local, finish, top }}
            photo={d.photo || face(d.avatar)}
            rival={game.portrait}
            name={d.name}
            opponent={game.opponent}
            playerPen={d.pen}
            enemyPen={game.reward}
            rank={game.mode === "Ladder" ? game.i : undefined}
            level={game.level}
            paused={paused || !!result}
            sound={d.sound ? beep : null}
            guide={d.guide}
          />
          <div className="controls">
            <button
              onClick={() =>
                react(["🔥", "😮", "👏"][Math.floor(Math.random() * 3)])
              }
            >
              😄 React
            </button>
            <button aria-label="Pause" onClick={() => pause(true)}>
              <Pause size={18} />
            </button>
            <button onClick={() => view(!top)}>
              <Camera size={18} />
              {top ? "Top view" : "Desk view"}
            </button>
          </div>
          {reaction && <div className="emoji">{reaction}</div>}
        </>
      )}
      {((page &&
        page !== "Intro" &&
        page !== "Starter" &&
        !["Profile", "Story look"].includes(page)) ||
        paused ||
        result) && (
        <aside>
          <article role="dialog" aria-label={page || "Match"}>
            {!result && (
              <button className="back" aria-label="Back" onClick={back}>
                <ArrowLeft />
              </button>
            )}
            <h2>
              {result
                ? local
                  ? (win ? d.name : "Player 2") + " wins"
                  : win
                    ? "Victory"
                    : "Defeat"
                : paused
                  ? "Paused"
                  : page}
            </h2>
            {page === "New story" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  edit({ name: draft.trim() || "Guest" });
                  cut(0);
                  go("Intro");
                }}
              >
                <button
                  type="button"
                  className="changeLook"
                  onClick={() => go("Story look")}
                >
                  <img src={d.photo || face(d.avatar)} alt="" />
                  Change your look
                </button>
                <label>
                  Write your name on the desk
                  <input
                    placeholder="Your name"
                    value={draft}
                    maxLength={12}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <p>Difficulty</p>
                {difficulty}
                <button className="cta">Begin</button>
              </form>
            )}
            {page === "Ladder" && (
              <Ladder {...{ d, selected, pick, difficulty, play, go }} />
            )}
            {["Free period", "Vs CPU"].includes(page) && (
              <>
                <p>
                  {page === "Free period"
                    ? "Choose a rival. Win their pen and 50 rep."
                    : "Choose your practice opponent."}
                </p>
                {peers.map((r, i) => (
                  <button key={r} onClick={() => play(page, i)}>
                    <img className="portrait" src={face([3, 8, 1][i])} />
                    <span>
                      {r}
                      <small>{levels[i]}</small>
                    </span>
                    <span className="sample">
                      <Pen color={colors[[4, 6, 5][i]]} />
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              </>
            )}
            {page === "Local duel" && (
              <>
                <p>Take turns on one device. First to two rounds wins.</p>
                <button className="cta" onClick={() => play("Local", 0)}>
                  Start duel
                </button>
              </>
            )}
            {page === "Settings" && (
              <>
                {settings}
                <button onClick={() => go("How to play")}>How to play</button>
              </>
            )}
            {page === "How to play" && (
              <>
                <p>
                  Grab your pen and pull back. Release to flick. Start near the
                  tip for spin, or pull back to your starting point to cancel.
                </p>
                <p>
                  Knock the other pen’s center off the desk. If both fall,
                  replay the round. First to two wins.
                </p>
                <p>Tap the camera to switch between desk and top views.</p>
                <button className="cta" onClick={back}>
                  Got it
                </button>
              </>
            )}
            {["My pens", "Shop"].includes(page) && (
              <>
                <p>{d.cash} coins · Win 50 per solo match</p>
                {pens.map((p, i) => {
                  const owned = d.owned.includes(i),
                    price = i * 50;
                  return (
                    (owned || page === "Shop") && (
                      <button
                        key={p}
                        disabled={d.pen === i || (!owned && d.cash < price)}
                        onClick={() =>
                          edit(
                            owned
                              ? { pen: i }
                              : {
                                  pen: i,
                                  cash: d.cash - price,
                                  owned: [...d.owned, i],
                                },
                          )
                        }
                      >
                        <span className="sample">
                          <Pen color={colors[i]} />
                        </span>
                        {p}
                        <small>
                          {owned
                            ? i === d.pen
                              ? "Equipped"
                              : "Equip"
                            : "Buy · " + price}
                        </small>
                      </button>
                    )
                  );
                })}
                <button
                  onClick={() => go(page === "Shop" ? "My pens" : "Shop")}
                >
                  {page === "Shop" ? "My pens" : "Shop"}
                </button>
              </>
            )}
            {paused && (
              <>
                <button className="cta" onClick={back}>
                  Resume
                </button>
                {settings}
                <button onClick={exit}>Quit match</button>
              </>
            )}
            {result && (
              <>
                <p>
                  {d.name} {result.join(" – ")} {game.opponent}
                </p>
                {win && !local && (
                  <>
                    <Pen color={colors[game.reward]} />
                    <p>
                      {pens[game.reward]} · +50 coins{" "}
                      {game.mode === "Free period" && "· +50 rep"}
                    </p>
                  </>
                )}
                <button className="cta" onClick={() => play(game.mode, game.i)}>
                  Rematch
                </button>
                <button onClick={exit}>
                  {["Free period", "Ladder"].includes(game.mode)
                    ? "Back to rankings"
                    : "Main menu"}
                </button>
              </>
            )}
          </article>
        </aside>
      )}
    </main>
  );
}
