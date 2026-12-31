import { startupAssets, trackAssets } from "./lib/gameAssets";
import Soundscape from "./components/Soundscape";
import Result from "./story/Result";
import { equipment, standing, migrate, settleStory } from "./story/elite";
import Film from "./story/Film";
import { storyFilm } from "./story/timeline";
import ModeSelect from "./components/ModeSelect";
import League from "./pages/Online/League";
import Online from "./pages/Online/Online";
import Friends from "./pages/Friends/Friends";
import DuelDialog from "./components/DuelDialog";
import { today } from "./game/competition";
import "./styles/competition.css";
import PenReward from "./components/PenReward";
import FullscreenSetting from "./components/FullscreenSetting";
import Attendance from "./components/Attendance";
import Collection from "./pages/Collection/Collection";
import { models } from "./data/pens";
import { applyModAccess, loadCatalog } from "./lib/shop";
import Classmates from "./components/Classmates";
import { venues, homeCourts } from "./data/venues";
import Venues from "./pages/Venues/Venues";
import { useState, useRef, useEffect, useCallback, lazy, Suspense } from "react";
import {
  Volume2,
  ChevronRight,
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
import HomePreview from "./pages/Home/HomePreview";
import { penSound } from "./lib/audio";
import SignIn from "./pages/SignIn/SignIn";
import { community, loadAccount, logoutAccount, resetAccountSave, saveAccount } from "./lib/auth";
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
  const [cinema, setCinema] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [minimumLoadTimeElapsed, setMinimumLoadTimeElapsed] = useState(false);
  const [loginRegister, setLoginRegister] = useState(() => localStorage.biroAuthToken ? undefined : null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(() =>
    window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true,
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
    total: 0,
    failures: 0,
    ready: false,
  });
  const [setupView, setSetupView] = useState(null);
  const [marketDirection, setMarketDirection] = useState(1);
  const [marketPreview, setMarketPreview] = useState(null);
  const [d, save] = useState(() => {
    const saved = JSON.parse(localStorage.getItem("biro1")) || {};
    const storedUser = localStorage.getItem("biroAuthUser");
    const account = storedUser && storedUser !== "undefined" ? JSON.parse(storedUser) || {} : {};
    const accountName = saved.name && saved.name !== "Guest"
      ? saved.name
      : account.display_name || saved.name || initial.name;
    const next=migrate({ ...initial, ...saved, name: accountName });
    return applyModAccess(next);
  });
  const edit = (patch) => save((old) => typeof patch === "function" ? patch(old) : ({ ...old, ...patch }));
  const flushAccountSave = useCallback(async () => {
    if (accountSyncing.current || !pendingAccountSave.current) return;
    const snapshot = pendingAccountSave.current;
    pendingAccountSave.current = null;
    accountSyncing.current = true;
    try {
      const {wallet}=await saveAccount(snapshot.token, snapshot.save);
      if(wallet && localStorage.biroAuthToken===snapshot.token) save(old=>{
        if(old!==snapshot.save || (old.walletRevision>=wallet.walletRevision && !old.practiceRewards?.length))return old;
        return {...old,...wallet,practiceRewards:[],pen:wallet.owned.includes(old.pen)?old.pen:wallet.owned[0]};
      });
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
        save(old => {
          const next={...old,...account.wallet,...account.profile,trophies:account.trophies??0};
          if(!next.owned.includes(next.pen)) next.pen=next.owned[0];
          return applyModAccess(next);
        });
        localSaveAtStart.current = true;
        setLoginRegister(account.attendance ? {
          ...account.attendance, resetAt: Date.now() + account.attendance.refreshIn,
        } : null);
      })
      .catch(() => { if (active) setLoginRegister(null); })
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
    window.addEventListener("beforeinstallprompt", deferInstall);
    window.addEventListener("appinstalled", installedApp);
    return () => {
      window.removeEventListener("beforeinstallprompt", deferInstall);
      window.removeEventListener("appinstalled", installedApp);
    };
  }, []);
  const [resumeData] = useState(() => {
    if (new URLSearchParams(window.location.search).has("highlight") || new URLSearchParams(window.location.search).has("join") ||
        sessionStorage.getItem("biroOpenOnline") === "1") return null;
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
    if (new URLSearchParams(window.location.search).has("highlight")) return "Online";
    if (new URLSearchParams(window.location.search).has("join")) return "Friends";
    const openOnline = sessionStorage.getItem("biroOpenOnline") === "1";
    sessionStorage.removeItem("biroOpenOnline");
    return openOnline ? "Online" : "";
  }),
    [game, setGame] = useState(() => resumeData?.game ?? null),
    [result, end] = useState(null),
    [selected, pick] = useState(Math.min(d.rank, 9)),
    [film, screen] = useState(null);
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
  const [catalogVersion,refreshCatalog]=useState(0);
  const ids = isMarket ? models.map(p=>p.id) : d.owned;
  useEffect(()=>{
    if (!drawer && page!=="Profile" && page!=="Settings") return;
    let active=true;
    if(drawer) void loadCatalog().then(changed=>{if(active&&changed)refreshCatalog(n=>n+1);});
    async function refresh(){
      if(!localStorage.biroAuthToken || document.hidden || pendingAccountSave.current || accountSyncing.current) return;
      try{
        const balance=await community("/wallet");
        if(active) save(old=>{
          if(pendingAccountSave.current || accountSyncing.current || balance.walletRevision <= (old.walletRevision||0))return old;
          return {...old,...balance,pen:balance.owned.includes(old.pen)?old.pen:balance.owned[0]};
        });
      }catch { /* A cached balance is usable for browsing. Purchases must still be confirmed. */ }
    }
    void refresh();
    const timer=setInterval(refresh,10000);
    return ()=>{active=false;clearInterval(timer);};
  },[drawer,page]);
  const model = ids.includes(inspected) ? inspected : d.pen;
  const api = useRef(null);
  const [draft, name] = useState(d.name === "Guest" ? "" : d.name);

  useEffect(() => trackAssets(startupAssets(), setAssetLoad), []);

  useEffect(() => {
    if (!sceneReady || !assetLoad.ready) return;
    const timer = setTimeout(() => setMinimumLoadTimeElapsed(true), 150);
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

  const [recap, setRecap] = useState();
  const [claiming, claim] = useState(false);
  const [attempt, restart] = useState(0);
  const [competition, launch] = useState(null);
  const [modeIndex, selectMode] = useState(0);
  const [paid, rewarded] = useState(false);
  const sealed = useRef(false);
  const story = () => {
    pick(Math.min(d.rank, 9));
    go(d.started || d.rank ? "Ladder" : "New story");
  };
  const hub = ["Computer", "Online", "Friends", "Leaderboard"].includes(page);
  function home() {
    launch(null);
    go("");
  }
  function closeFriends() {
    if (new URLSearchParams(window.location.search).has("join"))
      window.history.replaceState(null, "", window.location.pathname);
    home();
  }
  function begin(options) {
    selectMode(options.mode);
    launch(options);
    restart((n) => n + 1);
  }
  function record(s) {
    if (competition.preview) return;
    if (s.winner !== 0) return;
    const records = {
      ...d.records,
      [s.mode]: Math.min(d.records?.[s.mode] ?? Infinity, s.stats[0].shots),
    };
    const daily = competition.daily;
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
    if (hub || document.querySelector(".match")) {
      const scope = document.querySelector(".match aside") || document;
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
    if (result) exit();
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
  function play(mode, i, alreadyPaid = false, starterProfile = null, rematch = false) {
    if (mode === "Ladder" && !starterProfile && !standing(d, i).ready) return;
    sessionStorage.removeItem(activeMatchKey);
    setResumeCheckpoint(null);
    sealed.current = false;
    rewarded(false);
    const ladder = mode === "Ladder";
    if (ladder && !rematch)
      screen(
        storyFilm(starterProfile ? "opening" : "intro", starterProfile || d, i),
      );
    setGame({
      rematch,
      pen: (starterProfile || d).pen,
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
    end(null);
    go("");
  }
  function exit(quit = false) {
    go(
      quit || game.mode === "Local"
        ? ""
        : game.mode === "Practice"
          ? practiceOrigin
          : "Ladder",
    );
    setGame(null);
    end(null);
    pick(Math.min(d.rank, 9));
  }
  function finish(scores, finalState, shots) {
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
          ...(d.ownerId && {practiceRewards:[...(d.practiceRewards||[]),{
            pen:game.pen,foe:game.reward,venue:game.venue,mod:d.mods[game.pen],shots,
          }].slice(-8)}),
          rep: d.rep + 50,
          owned: [...new Set([...d.owned, game.reward])],
        });
    }
    end(scores);
    setRecap(finalState.stats[0]);
  }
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
    let accountWallet;
    try {
      if (token) accountWallet=(await resetAccountSave(token, initial)).wallet;
    } catch {
      setResetBusy(false);
      armReset(false);
      setResetError(true);
      return;
    }
    localStorage.removeItem("biro1");
    sessionStorage.removeItem(activeMatchKey);
    pendingAccountSave.current = null;
    save({ ...initial,...accountWallet,ownerId:d.ownerId,username:d.username,name:d.username?d.name:"Guest",avatar:d.avatar,pen:accountWallet?.owned[0]??0,trophies: d.trophies });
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
  const reminder = !showLoader && loginRegister !== undefined && (
    <Attendance d={d} save={edit} automatic initial={loginRegister} />
  );
  const matchProps = { api, sceneReady: sceneReady && assetLoad.ready, d, edit };
  return (
    <main
      className={game || film ? "playing" : ""}
      onClick={(e) => {
        if (!film && d.sound && e.target.closest("button")) penSound("button");
      }}
    >
      <Soundscape music={!cinema && d.music} atmosphere={!cinema && d.atmosphere} />
      <Suspense fallback={null}><Room
        direction={isMarket ? marketDirection : 1}
        quality={d.quality || "Auto"}
        sensitivity={d.sensitivity || 1}
        venue={
          (film ? homeCourts[film.i] : undefined) ??
          game?.venue ??
          (page === "Venues"
            ? venue
            : page === "Ladder"
              ? homeCourts[selected]
              : d.venue)
        }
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
              : claiming
                ? "reward"
                : result
                  ? "victory"
                  : isMarket
                    ? "market"
                    : drawer
                      ? modify ? "workshop" : "drawer"
                      : page === "Starter"
                        ? "starter"
                        : page === "Venues"
                          ? "venue"
                          : "home"
        }
        color={colors[page === "Starter" ? starter : d.pen]}
        onReady={() => setSceneReady(true)}
        {...(page === "Computer" && !competition ? setupView : null)}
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
              Game startup · {loadProgress}%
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
              {!assetLoad.ready ? `Loading game data · ${assetLoad.loaded}/${assetLoad.total}`
                : !sceneReady ? "Preparing the desk"
                : assetLoad.failures ? "Ready with fallback assets" : "Ready to play"}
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
        <Suspense fallback={null}><BlackMarket key={catalogVersion}
          d={d}
          edit={edit}
          id={model}
          select={inspect}
          rotate={rotate}
          back={back}
          direction={marketDirection}
          slide={setMarketDirection}
          setPreview={setMarketPreview}
        /></Suspense>
      ) : (
        drawer && (
          <Collection key={catalogVersion}
            {...{ d, edit, go, ids, rotate, back, modify, setModify }}
            shop={page === "Shop"}
            id={model}
            select={inspect}
          />
        )
      )}
      {!game && !page && reminder}
      {!game && !page && (
        window.location.pathname === "/preview"
          ? <HomePreview {...{ d, go, story }} />
          : <Home {...{ d, go, story }} />
      )}
      {page === "Ladder" && (
        <Ladder
          {...{ d, selected, pick, difficulty, play, practice, back, edit }}
        />
      )}
      {page === "Computer" &&
        (competition ? (
          <Match
            key={attempt}
            {...matchProps}
            options={competition}
            quit={home}
            finish={(_, state) => record(state)}
            again={() => begin({ ...competition, rematch: true })}
            menu={() => launch(null)}
          />
        ) : (
          <ModeSelect setSetupView={setSetupView} initial={modeIndex} launch={begin} d={d} home={home} />
        ))}
      {page === "Leaderboard" && <League {...matchProps} back={home} />}
      {page === "Online" && <Online reminder={reminder} {...matchProps} setCinema={setCinema} home={home} />}
      {page === "Friends" && (
        <Friends {...matchProps} onBack={closeFriends} />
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
          identity={page==="Edit profile" && Boolean(localStorage.biroAuthToken)}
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
      {!film && game && !(result && game.mode === "Ladder") && (
        <Match
          key={attempt}
          {...matchProps}
          {...{ game, local, finish }}
          options={{
            kit: [game.pen ?? d.pen],
            mods: d.mods,
            foe: game.reward,
            venue: game.venue,
            rivalMods: game.mode === "Ladder" ? { [game.reward]: equipment[game.i] } : {},
            storyRank: game.mode === "Ladder" ? game.i : undefined,
            level: Math.min(3, game.level + (game.mode === "Ladder" && game.i >= 6 ? 1 : 0)),
            openingLevel: game.level,
            moveLimit: null,
          }}
          checkpoint={resumeCheckpoint}
          onCheckpoint={saveMatchCheckpoint}
          resumePaused={game === resumeData?.game}
          again={() => play(game.mode, game.i, paid || game.alreadyPaid, null, true)}
          menu={!local ? () => exit() : undefined}
          menuLabel="Back to Backbench Elite"
          quit={() => exit(true)}
        >
          {paid && !local && (
            <>
              <Pen color={colors[game.reward]} />
              <p>{pens[game.reward]} · +50 cheese · +50 rep</p>
            </>
          )}
          {win && !paid && !local && <small>Rival already beaten · Reward claimed</small>}
        </Match>
      )}
      {result && game.mode === "Ladder" && !claiming && !film && (
        <Result {...{ d, game, win, paid, result, edit, play, exit, recap }} />
      )}
      {page && !hub && !drawer && !claiming && !film &&
        !["Ladder", "Venues", "Starter", "Edit profile", "Story look"].includes(page) && (
          <DuelDialog
            articleClass={["Settings", "Profile"].includes(page) ? "settingsArticle" : ""}
            ariaLabel={page}
            title={page}
            onBack={back}
          >
              {page === "Profile" && (
                <>
                  <p>{JSON.parse(localStorage.getItem("biroAuthUser") || "null")?.email || "Guest player"}</p>
                  <button
                    className="changeLook"
                    onClick={() => go("Edit profile")}
                  >
                    <img src={d.photo || face(d.avatar)} alt="" />
                    {d.name} · Change name and look
                  </button>
                  {localStorage.biroAuthToken && <Classmates d={d} editProfile={()=>go("Edit profile")} />}
                  <p>Cheese · {d.cash}</p>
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
                  {localStorage.biroAuthToken ? <button className="cta" onClick={signOut}>Sign out</button> :
                    <button className="cta" onClick={()=>window.location.assign("/signin")}>Sign in to add friends</button>}
                </>
              )}
              {page === "New story" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if(!d.username)edit({ name: draft.trim() || "Guest" });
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
                  <FullscreenSetting install={installApp} />
                  <button className="settingsRow" onClick={() => edit({ sound: !d.sound })}>
                    <span>Sound effects</span><small>{d.sound ? "On" : "Off"}</small><Volume2 />
                  </button>
                  {["Music", "Atmosphere"].map(label => {
                    const key = label.toLowerCase();
                    return <button key={key} className="settingsRow" onClick={() => edit({ [key]: !d[key] })}>
                      <span>{label}</span><small>{d[key] ? "On" : "Off"}</small><Volume2 />
                    </button>;
                  })}
                  <label className="settingsRow">Graphics
                    <select value={d.quality || "Auto"} onChange={e => edit({ quality:e.target.value })}>
                      {["Auto", "Low", "High"].map(q => <option key={q}>{q}</option>)}
                    </select>
                  </label>
                  <label className="settingsRow">Camera sensitivity
                    <input type="range" min="0.5" max="1.5" step="0.1" value={d.sensitivity || 1}
                      onChange={e => edit({ sensitivity:Number(e.target.value) })} />
                    <small>{Math.round((d.sensitivity || 1)*100)}%</small>
                  </label>
                  <button className="settingsRow" aria-pressed={!!d.flickHints}
                    onClick={() => edit({ flickHints: !d.flickHints })}>
                    <span>Flick hints</span><small>{d.flickHints ? "On" : "Off"}</small><ChevronRight />
                  </button>
                  <button className="settingsRow" onClick={() => edit({ flickLesson:false, flickHints:true })}>
                    <span>Flick tutorial</span><small>{d.flickHints && !d.flickLesson ? "Next solo flick" : "Show next game"}</small>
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
                  <p>When you choose a username, signed-in players can find your display name, avatar and ranked stats. Your email stays private. We store friend requests, purchases and cheese credits with your account.</p>
                  <p>Ranked trophies are linked to your account. Casual and friend matches leave them unchanged. This local build has no payment processing.</p>
                  <button className="cta" onClick={() => go("Settings")}>Back to settings</button>
                </div>
              )}
              {page === "Terms" && (
                <div className="settingsCopy">
                  <p>Play fairly and use only accounts you control. Ranked match results can change your trophy total.</p>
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
          </DuelDialog>
        )}
    </main>
  );
}
