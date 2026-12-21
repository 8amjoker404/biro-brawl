import PenReward from "./components/PenReward";
import Collection from "./pages/Collection";
import { models } from "./data/pens";
const allPens = models.map((p) => p.id);
import { venues, homeCourts } from "./data/venues";
import Venues from "./pages/Venues";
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
import BlackMarket from "./pages/BlackMarket";
import { penSound } from "./lib/audio";
const initial = {
  name: "Guest",
  wins: 0,
  cash: 0,
  owned: [0],
  pen: 0,
  sound: true,
  venue: 0,
  mods: {},
  skins: [],
  avatar: 0,
  rank: 0,
  rep: 0,
  level: 1,
  guide: true,
};
export default function App() {
  const [sceneReady, setSceneReady] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [minimumLoadTimeElapsed, setMinimumLoadTimeElapsed] = useState(false);
  const [assetLoad, setAssetLoad] = useState({
    loaded: 0,
    total: 14,
    failures: 0,
    ready: false,
  });
  const [marketPreview, setMarketPreview] = useState(null);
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
  const [venue, preview] = useState(d.venue),
    [origin, returnTo] = useState("");
  function browse() {
    returnTo(page);
    preview(d.venue);
    go("Venues");
  }
  const [inspected, inspect] = useState(null),
    [rot, rotate] = useState(0);
  const [modify, setModify] = useState(false);
  const isMarket = ["Shop", "Black market"].includes(page);

  const drawer = isMarket || page === "My pens";
  const ids = isMarket ? allPens : d.owned;
  const model = ids.includes(inspected) ? inspected : d.pen;
  const api = useRef(null);
  const [draft, name] = useState(d.name === "Guest" ? "" : d.name);

  useEffect(() => {
    let active = true;
    let loaded = 0;
    let failures = 0;
    const images = Array.from({ length: 11 }, (_, i) => face(i));
    const fonts = [
      "400 34px Anton",
      "600 15px Barlow",
      '800 21px "Barlow Condensed"',
    ];
    const total = images.length + fonts.length;
    const settle = (success) => {
      if (!active) return;
      loaded += 1;
      if (!success) failures += 1;
      setAssetLoad({
        loaded,
        total,
        failures,
        ready: loaded === total,
      });
    };
    const monitor = (request) => {
      let timeout;
      Promise.race([
        request,
        new Promise((resolve) => {
          timeout = setTimeout(() => resolve(false), 8000);
        }),
      ])
        .then(settle, () => settle(false))
        .finally(() => clearTimeout(timeout));
    };

    images.forEach((src) => {
      const request = new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(true);
        image.onerror = () => resolve(false);
        image.src = src;
        if (image.complete) resolve(image.naturalWidth > 0);
      });
      monitor(request);
    });

    fonts.forEach((font) => {
      monitor(
        document.fonts && typeof document.fonts.load === "function"
          ? document.fonts.load(font).then(
              () => true,
              () => false,
            )
          : Promise.resolve(true),
      );
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!sceneReady || !assetLoad.ready) return;
    const timer = setTimeout(() => setMinimumLoadTimeElapsed(true), 900);
    return () => clearTimeout(timer);
  }, [sceneReady, assetLoad.ready]);

  useEffect(() => {
    if (!minimumLoadTimeElapsed) return;
    const timer = setTimeout(() => setShowLoader(false), 450);
    return () => clearTimeout(timer);
  }, [minimumLoadTimeElapsed]);

  const loadProgress = Math.round(
    ((assetLoad.loaded + Number(sceneReady)) / (assetLoad.total + 1)) * 100,
  );

  const [claiming, claim] = useState(false);
  const [reaction, react] = useState("");
  const [attempt, restart] = useState(0);
  const story = () => go(d.started ? "Ladder" : "New story");
  const back = () => {
    if (claiming) {
      claim(false);
      return;
    }
    if (drawer) {
      setMarketPreview(null);
      setModify(false);
      inspect(null);
      rotate(0);
      go("");
      return;
    }
    if (game && !result) pause(!paused);
    else if (result) exit();
    else if (page === "Venues") go(origin);
    else if (page === "Free period" && d.started) go("Ladder");
    else if (page === "Edit profile") go("Profile");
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
      venue: ladder ? homeCourts[i] : d.venue,
      mode,
      i,
      level: ladder ? d.level : i,
      opponent: mode === "Local" ? "Player 2" : ladder ? rivals[i] : peers[i],
      portrait: ladder ? 10 - i : [3, 8, 1][i],
      hadPen: d.owned.includes(rankPens[i]),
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
    claim(won && game.mode === "Ladder");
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
        if (d.sound && e.target.closest("button")) penSound("button");
      }}
    >
      <Room
        venue={
          game?.venue ??
          (page === "Venues"
            ? venue
            : page === "Ladder"
              ? homeCourts[selected]
              : d.venue)
        }
        api={api}
        player={result && !win ? game.reward : d.pen}
        opponent={game?.reward ?? (d.pen === 4 ? 0 : 4)}
        mods={
          isMarket && marketPreview
            ? {
                ...d.mods,
                [d.pen]: { ...d.mods[d.pen], ...marketPreview },
              }
            : d.mods
        }
        collection={ids}
        selected={claiming ? game.reward : model}
        rot={rot}
        mode={
          claiming
            ? "reward"
            : result
              ? "victory"
              : isMarket
                ? "market"
              : drawer
                ? modify
                  ? "workshop"
                  : "drawer"
                : game
                  ? top
                    ? "top"
                    : "desk"
                  : page === "Intro"
                    ? scene
                    : page === "Starter"
                      ? "starter"
                      : page === "Venues"
                        ? "venue"
                        : "home"
        }
        color={colors[page === "Starter" ? starter : d.pen]}
        onReady={() => setSceneReady(true)}
      />
      {showLoader && (
        <div
          className={`game-loader${sceneReady && assetLoad.ready && minimumLoadTimeElapsed ? " is-leaving" : ""}`}
          role="status"
          aria-live="polite"
        >
          <div className="loader-content">
            <div className="loader-kicker">
              <span className="loader-live-dot" />
              Game startup
            </div>
            <div className="loader-action" aria-hidden="true">
              <span className="loader-streak" />
              <span className="loader-pen">
                <i />
              </span>
            </div>
            <p className="loader-title">
              <span>BIRO</span>
              <span>BRAWL</span>
            </p>
            <p className="loader-status">
              {!assetLoad.ready
                ? "Loading game assets"
                : !sceneReady
                  ? assetLoad.failures
                    ? "Building classroom with fallback assets"
                    : "Building the classroom"
                  : !minimumLoadTimeElapsed
                    ? "Finalizing the classroom"
                    : assetLoad.failures
                      ? "Ready with fallback assets"
                      : "Ready to play"}
            </p>
            <div
              className="loader-track"
              role="progressbar"
              aria-label="Game loading progress"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={loadProgress}
            >
              <span style={{ width: `${loadProgress}%` }} />
            </div>
            <div className="loader-readout">
              <span>LOADING</span>
              <span className="loader-percent">{loadProgress}%</span>
            </div>
          </div>
        </div>
      )}
      {claiming && (
        <PenReward
          api={api}
          game={game}
          sound={d.sound}
          count={d.owned.length}
          onDone={() => claim(false)}
        />
      )}
      {isMarket ? (
        <BlackMarket
          d={d}
          edit={edit}
          id={model}
          select={inspect}
          rotate={rotate}
          back={back}
          setPreview={setMarketPreview}
        />
      ) : (
        drawer && (
          <Collection
            {...{ d, edit, go, ids, rotate, back, modify, setModify }}
            shop={page === "Shop"}
            id={model}
            select={inspect}
          />
        )
      )}
      {!game && !page && <Home {...{ d, go, story, browse }} />}
      {page === "Venues" && (
        <Venues
          {...{ venue, preview, back }}
          confirm={() => {
            edit({ venue });
            back();
          }}
        />
      )}
      {[
        "Edit profile",
        "Story look",
      ].includes(page) && (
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
      {game && !result && (
        <>
          <Match
            key={attempt}
            {...{ api, local, finish, top }}
            photo={d.photo || face(d.avatar)}
            rival={game.portrait}
            name={d.name}
            opponent={game.opponent}
            venue={game.venue}
            mod={d.mods[d.pen]}
            playerPen={d.pen}
            enemyPen={game.reward}
            rank={game.mode === "Ladder" ? game.i : undefined}
            level={game.level}
            paused={paused || !!result}
            sound={d.sound ? penSound : null}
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
        !drawer &&
        page !== "Intro" &&
        page !== "Venues" &&
        page !== "Starter" &&
        !["Edit profile", "Story look"].includes(page)) ||
        paused ||
        result) &&
        !claiming && (
          <aside className={result ? "afterMatch" : paused ? "paused" : ""}>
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
              {page === "Profile" && (
                <>
                  <button
                    className="changeLook"
                    onClick={() => go("Edit profile")}
                  >
                    <img src={d.photo || face(d.avatar)} alt="" />
                    {d.name} · Change name and look
                  </button>
                  <p>Class reputation · {d.rep}</p>
                  <p>Matches won · {d.wins}</p>
                  <p>Rivals beaten · {d.rank} / 10</p>
                  <p>Equipped · {pens[d.pen]}</p>
                  <button className="cta" onClick={() => go("My pens")}>
                    My pens · {d.owned.length} / {models.length}
                  </button>
                </>
              )}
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
              {["Free period", "Vs CPU", "Local duel"].includes(page) && (
                <button className="chooseVenue" onClick={browse}>
                  {venues[d.venue].name}
                  <small>{venues[d.venue].surface}</small>
                  <ChevronRight />
                </button>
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
                    Grab your pen and pull back. Release to flick. Start near
                    the tip for spin, or pull back to your starting point to
                    cancel.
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
                      {game.mode === "Ladder" && (
                        <button
                          disabled={d.pen === game.reward}
                          onClick={() => edit({ pen: game.reward })}
                        >
                          {d.pen === game.reward ? "Equipped" : "Equip"}{" "}
                          {pens[game.reward]}
                        </button>
                      )}
                      <p>
                        {pens[game.reward]} · +50 coins{" "}
                        {game.mode === "Free period" && "· +50 rep"}
                      </p>
                    </>
                  )}
                  <button
                    className="cta"
                    onClick={() => play(game.mode, game.i)}
                  >
                    Rematch
                  </button>
                  <button onClick={exit}>
                    {game.mode === "Free period" || game.mode === "Ladder"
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
