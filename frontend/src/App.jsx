import Result from "./story/Result";
import { equipment, standing, migrate, settleStory } from "./story/elite";
import Film from "./story/Film";
import { storyFilm } from "./story/timeline";
import ModeSelect from "./components/ModeSelect";
import Online from "./pages/Online/Online";
import Friends from "./pages/Friends/Friends";
import Arena from "./pages/Arena/Arena";
import { start, today } from "./game/competition";
import "./styles/competition.css";
import PenReward from "./components/PenReward";
import Attendance from "./components/Attendance";
import Collection from "./pages/Collection/Collection";
import { models } from "./data/pens";
const allPens = models.map((p) => p.id);
import { venues, homeCourts } from "./data/venues";
import Venues from "./pages/Venues/Venues";
import { useState, useRef, useEffect, useCallback, lazy, Suspense } from "react";
import {
  ArrowLeft,
  Volume2,
  ChevronRight,
  Camera,
  Pause,
  Trophy,
  Smartphone,
  MapPin,
} from "lucide-react";
import Match from "./pages/Match/Match";
import { Pen } from "./components/Pen";
import "./styles/App.css";
import {
  signature,
  pens,
  colors,
  rivals,
  levels,
  peers,
  face,
} from "./data/catalog";
import Look from "./pages/Look/Look";
import Starter from "./pages/Starter/Starter";
import Ladder from "./pages/Ladder/Ladder";
import Home from "./pages/Home/Home";
import { penSound } from "./lib/audio";
import SignIn from "./pages/SignIn/SignIn";
import { loadAccount, logoutAccount, resetAccountSave, saveAccount } from "./lib/auth";
const Room = lazy(() => import("./scenes/Room"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard/AdminDashboard"));
const BlackMarket = lazy(() => import("./pages/BlackMarket/BlackMarket"));
const initial = {
  name: "Guest",
  wins: 0,
  trophies: 0,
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
const activeMatchKey = "biroActiveMatch";
export default function App() {
  if (window.location.pathname === "/lia/admin-dashboard")
    return <Suspense fallback={null}><AdminDashboard /></Suspense>;
  if (["/lia", "/signin"].includes(window.location.pathname)) return <SignIn />;
  return <GameApp />;
}

function GameApp() {
  const [sceneReady, setSceneReady] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [minimumLoadTimeElapsed, setMinimumLoadTimeElapsed] = useState(false);
  const [fullScreen, setFullScreen] = useState(Boolean(document.fullscreenElement));
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(() =>
    window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true,
  );
  const [resetArmed, armReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState(false);
  const localSaveAtStart = useRef(localStorage.getItem("biro1") !== null);
  const pendingAccountSave = useRef(null);
  const accountSyncing = useRef(false);
  const [accountReady, setAccountReady] = useState(
    () => !localStorage.getItem("biroAuthToken") || localSaveAtStart.current,
  );
  const [assetLoad, setAssetLoad] = useState({
    loaded: 0,
    total: 14,
    failures: 0,
    ready: false,
  });
  const [marketPreview, setMarketPreview] = useState(null);
  const [d, save] = useState(() => {
    const saved = JSON.parse(localStorage.getItem("biro1")) || {};
    const account = JSON.parse(localStorage.getItem("biroAuthUser")) || {};
    const accountName = saved.name && saved.name !== "Guest"
      ? saved.name
      : account.display_name || saved.name || initial.name;
    return migrate({ ...initial, ...saved, name: accountName });
  });
  const edit = (patch) => save((old) => ({ ...old, ...patch }));
  const flushAccountSave = useCallback(async () => {
    if (accountSyncing.current || !pendingAccountSave.current) return;
    const snapshot = pendingAccountSave.current;
    pendingAccountSave.current = null;
    accountSyncing.current = true;
    try {
      await saveAccount(snapshot.token, snapshot.save);
    } catch {
      if (!pendingAccountSave.current) pendingAccountSave.current = snapshot;
    } finally {
      accountSyncing.current = false;
      if (pendingAccountSave.current)
        setTimeout(() => void flushAccountSave(), 5000);
    }
  }, []);
  useEffect(() => {
    const token = localStorage.getItem("biroAuthToken");
    if (!token) return;
    let active = true;
    loadAccount(token)
      .then((account) => {
        if (!active) return;
        if (account.user) localStorage.setItem("biroAuthUser", JSON.stringify(account.user));
        if (account.isAdmin) {
          localStorage.setItem("biroAdminToken", token);
          localStorage.setItem("biroAdmin", JSON.stringify({ email: account.user.email }));
        }
        const ownerId = String(account.user?.id ?? "");
        const local = JSON.parse(localStorage.getItem("biro1") || "null");
        const localOwner = local?.ownerId == null ? null : String(local.ownerId);
        if (localOwner && localOwner !== ownerId) {
          const next = account.save ? migrate({ ...initial, ...account.save }) : migrate(initial);
          save({ ...next, ownerId });
        } else if (local) {
          save({ ...migrate({ ...initial, ...local }), ownerId });
        } else if (account.save) {
          save({ ...migrate({ ...initial, ...account.save }), ownerId });
        } else {
          save({ ...initial, ownerId });
        }
        localSaveAtStart.current = true;
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAccountReady(true);
      });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!accountReady) return;
    localStorage.setItem("biro1", JSON.stringify(d));
    const token = localStorage.getItem("biroAuthToken");
    if (!token) return;
    const user = JSON.parse(localStorage.getItem("biroAuthUser") || "null");
    const ownerId = d.ownerId == null ? null : String(d.ownerId);
    if (!user?.id || ownerId !== String(user.id)) return;
    pendingAccountSave.current = { token, save: d };
    const timer = setTimeout(() => void flushAccountSave(), 1200);
    return () => clearTimeout(timer);
  }, [d, accountReady, flushAccountSave]);
  useEffect(() => {
    const deferInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const installedApp = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    const syncFullscreen = () => setFullScreen(Boolean(document.fullscreenElement));
    window.addEventListener("beforeinstallprompt", deferInstall);
    window.addEventListener("appinstalled", installedApp);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      window.removeEventListener("beforeinstallprompt", deferInstall);
      window.removeEventListener("appinstalled", installedApp);
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, []);
  const [resumeData] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(activeMatchKey));
      if (!stored?.game || Date.now() - stored.savedAt > 6 * 60 * 60 * 1000) {
        sessionStorage.removeItem(activeMatchKey);
        return null;
      }
      return stored;
    } catch {
      sessionStorage.removeItem(activeMatchKey);
      return null;
    }
  });
  const [resumeCheckpoint, setResumeCheckpoint] = useState(
    () => resumeData?.checkpoint ?? null,
  );
  const [page, setPage] = useState(() => {
    if (new URLSearchParams(window.location.search).has("join")) return "Friends";
    const openOnline = sessionStorage.getItem("biroOpenOnline") === "1";
    sessionStorage.removeItem("biroOpenOnline");
    return openOnline ? "Online" : "";
  }),
    [game, setGame] = useState(() => resumeData?.game ?? null),
    [result, end] = useState(null),
    [paused, pause] = useState(() => Boolean(resumeData?.game)),
    [top, view] = useState(false),
    [selected, pick] = useState(Math.min(d.rank, 9)),
    [film, screen] = useState(null);
  const [friendRule, setFriendRule] = useState(() => new URLSearchParams(window.location.search).get("r") || "straight");
  const go = (next) => {
    if (next !== "Settings") armReset(false);
    setPage(next);
  };
  const [starter, selectStarter] = useState(4);
  const [venue, preview] = useState(d.venue),
    [origin, returnTo] = useState("");
  const [practiceOrigin, setPracticeOrigin] = useState(
    () => resumeData?.practiceOrigin || "Ladder",
  );
  const gameRef = useRef(game);
  gameRef.current = game;
  const practiceOriginRef = useRef(practiceOrigin);
  practiceOriginRef.current = practiceOrigin;
  const saveMatchCheckpoint = useCallback((checkpoint) => {
    if (!gameRef.current) return;
    try {
      sessionStorage.setItem(activeMatchKey, JSON.stringify({
        game: gameRef.current,
        checkpoint,
        practiceOrigin: practiceOriginRef.current,
        savedAt: Date.now(),
      }));
    } catch {
      // Keep the live match running if session storage is unavailable.
    }
  }, []);
  useEffect(() => {
    if (!game || result) {
      sessionStorage.removeItem(activeMatchKey);
      return;
    }
    try {
      const prior = JSON.parse(sessionStorage.getItem(activeMatchKey));
      sessionStorage.setItem(activeMatchKey, JSON.stringify({
        game,
        checkpoint: prior?.checkpoint ?? null,
        practiceOrigin,
        savedAt: Date.now(),
      }));
    } catch {
      sessionStorage.removeItem(activeMatchKey);
    }
  }, [game, result, practiceOrigin]);
  function practice() {
    setPracticeOrigin(page);
    go("Practice");
  }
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
    images.push("/art/elite.png");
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
    if (!sceneReady) return;
    const timer = setTimeout(() => setMinimumLoadTimeElapsed(true), 900);
    return () => clearTimeout(timer);
  }, [sceneReady]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSceneReady(true);
      setMinimumLoadTimeElapsed(true);
    }, 6500);
    return () => clearTimeout(timer);
  }, []);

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
  const [reactionMenu, setReactionMenu] = useState(false);
  const [attempt, restart] = useState(0);
  const [competition, launch] = useState(null);
  const [modeIndex, selectMode] = useState(0);
  const [paid, rewarded] = useState(false);
  const sealed = useRef(false);
  const story = () => {
    pick(Math.min(d.rank, 9));
    go(d.started || d.rank ? "Ladder" : "New story");
  };
  const hub = ["Computer", "Online", "Friends"].includes(page);
  function home() {
    launch(null);
    go("");
    pause(false);
    view(false);
  }
  function closeFriends() {
    if (new URLSearchParams(window.location.search).has("join"))
      window.history.replaceState(null, "", window.location.pathname);
    home();
  }
  function begin(options) {
    selectMode(options.mode);
    launch({ initial: start(options), options });
    restart((n) => n + 1);
  }
  function record(s) {
    if (s.winner !== 0) return;
    const records = {
      ...d.records,
      [s.mode]: Math.min(d.records?.[s.mode] ?? Infinity, s.stats[0].shots),
    };
    const daily = competition.options.daily;
    edit({
      records,
      wins: d.wins + 1,
      ...(daily === today() && d.daily !== daily
        ? { daily, cash: d.cash + 50 }
        : {}),
    });
  }
  const back = () => {
    if (film) {
      screen(null);
      return;
    }
    if (hub) {
      const scope = document.querySelector(".arenaOverlay") || document;
      scope.querySelector("[data-back]")?.click();
      return;
    }
    if (page === "Ladder") {
      go("");
      return;
    }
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
    else if (page === "Practice") go(practiceOrigin);
    else if (page === "Edit profile") go("Profile");
    else if (page === "Story look") go("New story");
    else if (page === "Starter") go("New story");
    else go("");
  };
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") back();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function play(mode, i, alreadyPaid = false, starterProfile = null) {
    if (mode === "Ladder" && !starterProfile && !standing(d, i).ready) return;
    sessionStorage.removeItem(activeMatchKey);
    setResumeCheckpoint(null);
    sealed.current = false;
    rewarded(false);
    view(false);
    const ladder = mode === "Ladder";
    if (ladder)
      screen(
        storyFilm(starterProfile ? "opening" : "intro", starterProfile || d, i),
      );
    setGame({
      venue: ladder ? homeCourts[i] : d.venue,
      mode,
      i,
      level: ladder ? d.level : i,
      opponent: mode === "Local" ? "Player 2" : ladder ? rivals[i] : peers[i],
      portrait: ladder ? 10 - i : [3, 8, 1][i],
      alreadyPaid,
      hadPen: d.owned.includes(signature(d, i)),
      reward: ladder ? signature(d, i) : [4, 6, 5][i],
    });
    restart(attempt + 1);
    pause(false);
    end(null);
    go("");
  }
  function exit(quit = false) {
    view(false);
    go(
      quit || game.mode === "Local"
        ? ""
        : game.mode === "Practice"
          ? practiceOrigin
          : "Ladder",
    );
    setGame(null);
    end(null);
    pause(false);
    pick(Math.min(d.rank, 9));
  }
  function finish(scores) {
    if (sealed.current) return;
    sealed.current = true;
    const won = scores[0] === 2;
    if (game.mode === "Ladder") {
      const { first, changes } = settleStory(d, game.i, scores);
      rewarded(first);
      claim(first);
      edit(changes);
      screen(storyFilm("outro", { ...d, ...changes }, game.i, scores));
    } else {
      const pay = won && !game.alreadyPaid && game.mode === "Practice";
      rewarded(pay);
      if (pay)
        edit({
          wins: d.wins + 1,
          cash: d.cash + 50,
          rep: d.rep + 50,
          owned: [...new Set([...d.owned, game.reward])],
        });
    }
    end(scores);
  }
  useEffect(() => {
    if (reaction) {
      const t = setTimeout(() => react(""), 2400);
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
  async function installApp() {
    if (!installPrompt) {
      go("Install app");
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }
  async function newStory() {
    if (!resetArmed) {
      setResetError(false);
      armReset(true);
      setTimeout(() => armReset(false), 5000);
      return;
    }
    setResetBusy(true);
    const token = localStorage.getItem("biroAuthToken");
    try {
      if (token) await resetAccountSave(token, initial);
    } catch {
      setResetBusy(false);
      armReset(false);
      setResetError(true);
      return;
    }
    localStorage.removeItem("biro1");
    sessionStorage.removeItem(activeMatchKey);
    pendingAccountSave.current = null;
    save({ ...initial });
    armReset(false);
    setResetBusy(false);
    go("New story");
  }
  async function signOut() {
    const token = localStorage.getItem("biroAuthToken");
    pendingAccountSave.current = null;
    localStorage.setItem("biro1", JSON.stringify(d));
    const user = JSON.parse(localStorage.getItem("biroAuthUser") || "null");
    const ownedHere = user?.id != null && String(d.ownerId) === String(user.id);
    let savedToCloud = false;
    if (token && ownedHere) {
      try {
        await saveAccount(token, d);
        savedToCloud = true;
      } catch {
        // Keep the local save if the cloud copy could not be confirmed.
      }
    }
    if (token) await logoutAccount(token).catch(() => {});
    if (savedToCloud) localStorage.removeItem("biro1");
    localStorage.removeItem("biroAuthToken");
    localStorage.removeItem("biroAuthUser");
    localStorage.removeItem("biroAdminToken");
    localStorage.removeItem("biroAdmin");
    window.location.assign("/");
  }
  const settings = (
    <>
      <button onClick={() => edit({ guide: !d.guide })}>
        Aim guide · {d.guide ? "Long" : "Short"}
      </button>
      <button onClick={() => edit({ sound: !d.sound })}>
        <Volume2 /> Sound {d.sound ? "on" : "off"}
      </button>
    </>
  );
  return (
    <main
      className={game || film ? "playing" : ""}
      onClick={(e) => {
        if (!film && d.sound && e.target.closest("button")) penSound("button");
      }}
    >
      <Suspense fallback={null}><Room
        venue={
          (film ? homeCourts[film.i] : undefined) ??
          competition?.initial.venue ??
          (page === "Online" ? 0 : undefined) ??
          game?.venue ??
          (page === "Venues"
            ? venue
            : page === "Ladder"
              ? homeCourts[selected]
              : d.venue)
        }
        firstBlood={page === "Friends" && friendRule === "firstblood"}
        api={api}
        player={result && (!win || paid) ? game.reward : d.pen}
        opponent={
          page === "Ladder"
            ? signature(d, selected)
            : (game?.reward ?? (d.pen === 4 ? 0 : 4))
        }
        rivalKit={
          page === "Ladder"
            ? equipment[selected]
            : game?.mode === "Ladder"
              ? equipment[game.i]
              : undefined
        }
        mods={
          result && !film && game.mode === "Ladder" && (!win || paid)
            ? { ...d.mods, [game.reward]: win ? {} : equipment[game.i] }
            : isMarket && marketPreview
              ? {
                  ...d.mods,
                  [d.pen]: { ...d.mods[d.pen], ...marketPreview },
                }
              : d.mods
        }
        collection={ids}
        selected={page === "Ladder" ? selected : claiming ? game.reward : model}
        rot={rot}
        mode={
          page === "Ladder"
            ? "elite"
            : film
              ? "film"
              : competition || page === "Online" || page === "Friends"
                ? "contest"
                : claiming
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
                          : page === "Starter"
                            ? "starter"
                            : page === "Venues"
                              ? "venue"
                              : "home"
        }
        color={colors[page === "Starter" ? starter : d.pen]}
        onReady={() => setSceneReady(true)}
      /></Suspense>
      {showLoader && (
        <div
          className={`game-loader${sceneReady && minimumLoadTimeElapsed ? " is-leaving" : ""}`}
          role="status"
          aria-live="polite"
        >
          <div className="loader-content">
            <div className="loader-kicker">
              <span className="loader-live-dot" />
              Game startup
            </div>
            <div className="loader-title">
              <span>BIRO</span>
              <span>BRAWL</span>
            </div>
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
            <p className="loader-status">
              {sceneReady && minimumLoadTimeElapsed ? "READY TO PLAY" : "BUILDING THE CLASSROOM"}
            </p>
          </div>
        </div>
      )}
      {film && (
        <Film
          film={film}
          api={api}
          enabled={d.sound}
          done={() => screen(null)}
        />
      )}
      {!film && claiming && (
        <PenReward
          api={api}
          game={game}
          sound={d.sound}
          count={d.owned.length}
          onDone={() => claim(false)}
        />
      )}
      {isMarket ? (
        <Suspense fallback={null}><BlackMarket
          d={d}
          edit={edit}
          id={model}
          select={inspect}
          rotate={rotate}
          back={back}
          setPreview={setMarketPreview}
        /></Suspense>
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
      {!game && !page && (
        <Home {...{ d, go, story }} />
      )}
      {page === "Ladder" && (
        <Ladder
          {...{ d, selected, pick, difficulty, play, practice, back, edit }}
        />
      )}
      {page === "Computer" &&
        (competition ? (
          <Arena
            key={attempt}
            api={api}
            d={d}
            preview={competition.options.preview}
            initial={competition.initial}
            quit={home}
            complete={record}
            again={() => begin(competition.options)}
            menu={() => launch(null)}
          />
        ) : (
          <ModeSelect initial={modeIndex} launch={begin} d={d} home={home} />
        ))}
      {page === "Online" && <Online api={api} home={home} d={d} />}
      {page === "Friends" && (
        <Friends
          d={d}
          api={api}
          onBack={closeFriends}
          onSameScreen={() => go("Local duel")}
          onModeChange={setFriendRule}
        />
      )}
      {page === "Venues" && (
        <Venues
          {...{ venue, preview, back }}
          confirm={() => {
            edit({ venue });
            back();
          }}
        />
      )}
      {["Edit profile", "Story look"].includes(page) && (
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
      {page === "Starter" && (
        <Starter
          selected={starter}
          select={selectStarter}
          back={() => go("New story")}
          confirm={() => {
            const profile = {
              started: true,
              bellStarted: true,
              owned: [...new Set([...d.owned, starter])],
              pen: starter,
            };
            edit(profile);
            play("Ladder", 0, false, { ...d, ...profile });
          }}
        />
      )}
      {!film && game && !result && (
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
            matchMode={game.mode}
            playerReaction={reaction}
            checkpoint={resumeCheckpoint}
            onCheckpoint={saveMatchCheckpoint}
          />
          <div className="controls">
            <button
              aria-expanded={reactionMenu}
              onClick={() => setReactionMenu((open) => !open)}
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
          {reactionMenu && (
            <div className="reactionMenu">
              <div className="reactionEmojis">
                {["😂", "😮", "😤", "👏", "🔥", "😭"].map((emoji) => (
                  <button key={emoji} onClick={() => { react({ emoji, text: "" }); setReactionMenu(false); }} aria-label={`React ${emoji}`}>
                    {emoji}
                  </button>
                ))}
              </div>
              <div className="reactionLines">
                {["Nice flick!", "So close!", "Is that all?", "Bye bye, pen 👋", "It's done, bro", "Time's running! ⏰", "GG"].map((line) => (
                  <button key={line} onClick={() => { react({ emoji: "", text: line }); setReactionMenu(false); }}>
                    {line}
                  </button>
                ))}
              </div>
            </div>
          )}
          {reaction && (reaction.text ? <div className="playerBubble"><b>{d.name}</b><span>{reaction.text}</span></div> : <div className="emoji">{reaction.emoji}</div>)}
        </>
      )}
      {result && game.mode === "Ladder" && !claiming && !film && (
        <Result {...{ d, game, win, paid, result, edit, play, exit }} />
      )}
      {((page &&
        !hub &&
        page !== "Ladder" &&
        !drawer &&
        page !== "Venues" &&
        page !== "Starter" &&
        !["Edit profile", "Story look"].includes(page)) ||
        paused ||
        (result && game.mode !== "Ladder")) &&
        !claiming &&
        !film && (
          <aside className={result ? "afterMatch" : paused ? "paused" : ""}>
            <article
              className={["Settings", "Profile"].includes(page) ? "settingsArticle" : ""}
              role="dialog"
              aria-label={page || "Match"}
            >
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
                  <p>{JSON.parse(localStorage.getItem("biroAuthUser") || "null")?.email || "Google account"}</p>
                  <button
                    className="changeLook"
                    onClick={() => go("Edit profile")}
                  >
                    <img src={d.photo || face(d.avatar)} alt="" />
                    {d.name} · Change name and look
                  </button>
                  <p>Class reputation · {d.rep}</p>
                  <p>Matches won · {d.wins}</p>
                  <p>Trophies · {d.trophies ?? 0}</p>
                  <p>Rivals beaten · {d.rank} / 10</p>
                  <p>Equipped · {pens[d.pen]}</p>
                  <button className="cta" onClick={() => go("My pens")}>
                    My pens · {d.owned.length} / {models.length}
                  </button>
                  {localStorage.getItem("biroAdminToken") && (
                    <button className="cta" onClick={() => window.location.assign("/lia/admin-dashboard")}>
                      Admin dashboard
                    </button>
                  )}
                  <button className="cta" onClick={signOut}>
                    Sign out
                  </button>
                </>
              )}
              {page === "New story" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    edit({ name: draft.trim() || "Guest" });
                    go("Starter");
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
              {["Practice", "Local duel"].includes(page) && (
                <button className="chooseVenue" onClick={browse}>
                  {venues[d.venue].name}
                  <small>{venues[d.venue].surface}</small>
                  <ChevronRight />
                </button>
              )}
              {page === "Practice" && (
                <>
                  <p>Choose a rival. Win their pen and 50 rep.</p>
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
                <div className="settingsList">
                  <button
                    className="settingsRow"
                    onClick={() => localStorage.getItem("biroAuthToken") ? go("Profile") : window.location.assign("/signin")}
                  >
                    <span>Account</span>
                    <small>{localStorage.getItem("biroAuthToken") ? "Connected" : "Sign in"}</small>
                    <ChevronRight />
                  </button>
                  <button className="settingsRow" onClick={() => go("Shop")}>
                    <span>Cheese</span><small>{d.cash}</small><ChevronRight />
                  </button>
                  <button className="settingsRow" onClick={browse}>
                    <span>Battle venue</span><small>{venues[d.venue].name}</small><MapPin />
                  </button>
                  <div className="settingsAttendance"><Attendance d={d} save={edit} /></div>
                  <button
                    className="settingsRow"
                    onClick={() => fullScreen ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.()}
                  >
                    <span>Full screen</span><small>{fullScreen ? "On" : "Off"}</small><ChevronRight />
                  </button>
                  <button className="settingsRow" onClick={() => edit({ sound: !d.sound })}>
                    <span>Sound</span><small>{d.sound ? "On" : "Off"}</small><Volume2 />
                  </button>
                  <button className="settingsRow" onClick={() => edit({ guide: !d.guide })}>
                    <span>Aim guide</span><small>{d.guide ? "Long" : "Short"}</small><ChevronRight />
                  </button>
                  <button className="settingsRow" onClick={installApp}>
                    <span>Install app</span><small>{installed ? "Installed" : "Add to device"}</small><Smartphone />
                  </button>
                  <button className="settingsRow" onClick={() => go("How to play")}>
                    <span>How it works</span><ChevronRight />
                  </button>
                  <button className="settingsRow" onClick={() => go("Collect pens")}>
                    <span>Getting started</span><small>How to collect pens</small><ChevronRight />
                  </button>
                  <button
                    className="settingsRow"
                    onClick={() => window.location.assign("mailto:?subject=Biro%20Brawl%20feedback")}
                  >
                    <span>Send feedback</span><ChevronRight />
                  </button>
                  <button className="settingsRow settingsDanger" onClick={newStory} disabled={resetBusy}>
                    <span>New story</span>
                    <small>{resetBusy ? "Saving reset…" : resetError ? "Reset failed · try again" : resetArmed ? "Click again to wipe progress" : "Reset story progress"}</small>
                    <ChevronRight />
                  </button>
                  <div className="settingsSupport">
                    <Trophy size={21} />
                    <div><b>Made by Light Potato</b><p>Thanks for playing Biro Brawl.</p></div>
                  </div>
                  <footer className="settingsLegal">
                    <span>© 2026 Biro Brawl</span>
                    <button onClick={() => go("About")}>About</button>
                    <button onClick={() => go("Privacy")}>Privacy</button>
                    <button onClick={() => go("Terms")}>Terms</button>
                  </footer>
                </div>
              )}
              {page === "Collect pens" && (
                <div className="settingsCopy">
                  <p><b>Play Story mode</b><br />Beat rivals to win their pens and cheese.</p>
                  <p><b>Play Ranked matches</b><br />Challenge real players and climb the ladder.</p>
                  <p><b>Visit the Black market</b><br />Spend cheese earned in fights on new pens.</p>
                  <button className="cta" onClick={() => go("Settings")}>Got it</button>
                </div>
              )}
              {page === "Install app" && (
                <div className="settingsCopy">
                  <p>Add Biro Brawl to your home screen for quick, full-screen play.</p>
                  {/iphone|ipad|ipod/i.test(navigator.userAgent) ? (
                    <p>In Safari, tap Share, then choose <b>Add to Home Screen</b>.</p>
                  ) : (
                    <p>Open your browser menu and choose <b>Install app</b> or <b>Add to Home Screen</b>.</p>
                  )}
                  <button className="cta" onClick={() => go("Settings")}>Got it</button>
                </div>
              )}
              {page === "About" && (
                <div className="settingsCopy">
                  <p><b>Biro Brawl</b> is a stationery desk fighting game. Flick your pen, outplay rivals, collect pens, and battle friends.</p>
                  <p>Made by Light Potato for people who know a pen can do more than take notes.</p>
                  <button className="cta" onClick={() => go("Settings")}>Back to settings</button>
                </div>
              )}
              {page === "Privacy" && (
                <div className="settingsCopy">
                  <p>Your game progress, inventory, and settings are saved in this browser first. When you sign in with Google, save changes sync to MySQL in the background so slow network activity does not pause play.</p>
                  <p>If you sign in with Google, Biro Brawl stores your verified email, Google account identifier, display name, and profile image in its account database. Login sessions are stored as token hashes.</p>
                  <p>Online play uses a browser session token for matchmaking and ratings. This local build has no payment processing.</p>
                  <button className="cta" onClick={() => go("Settings")}>Back to settings</button>
                </div>
              )}
              {page === "Terms" && (
                <div className="settingsCopy">
                  <p>Play fairly and use only accounts you control. Ranked match results can change your rating.</p>
                  <p>Biro Brawl is a local development game. Game progress or account data may be reset while the project is being developed.</p>
                  <p>By playing, you agree to use the game responsibly and respect other players.</p>
                  <button className="cta" onClick={() => go("Settings")}>Back to settings</button>
                </div>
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
                  <button onClick={() => exit(true)}>Quit match</button>
                </>
              )}
              {result && (
                <>
                  <p>
                    {d.name} {result.join(" – ")} {game.opponent}
                  </p>
                  {paid && !local && (
                    <>
                      <Pen color={colors[game.reward]} />
                      <p>
                        {pens[game.reward]} · +50 cheese{" "}
                        {game.mode === "Practice" && "· +50 rep"}
                      </p>
                    </>
                  )}
                  {win && !paid && !local && (
                    <small>Rival already beaten · Reward claimed</small>
                  )}
                  <button
                    className="cta"
                    onClick={() =>
                      play(game.mode, game.i, paid || game.alreadyPaid)
                    }
                  >
                    Rematch
                  </button>
                  <button onClick={() => exit()}>
                    {game.mode === "Practice" || game.mode === "Ladder"
                      ? "Back to Backbench Elite"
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
