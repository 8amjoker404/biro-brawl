import { ArrowUpRight, ChevronRight, Cpu, Globe2, PenLine, Settings, ShoppingBag, Trophy, Users } from "lucide-react";
import { face, pens, rivals } from "../../data/catalog";
import RivalArt from "../../components/RivalArt";
import "./HomePreview.css";

export default function HomePreview({ d, go, story }) {
  return <section className="arcade">
    <div className="arcadeBar">
      <div className="arcadeLogo">BIRO <em>BRAWL</em></div>
      <button className="arcadeProfile" aria-label="Open player profile" onClick={()=>go("Profile")}>
        <img src={d.photo || face(d.avatar)} alt=""/>
        <span>{d.name}<b><Trophy size={13}/>{d.trophies || 0}</b></span>
      </button>
      <button aria-label="Settings" onClick={()=>go("Settings")}><Settings size={21}/></button>
    </div>
    <div className="arcadeModes">
      <button className="arcadeHero" onClick={()=>go("Computer")}>
        <span><Cpu size={17}/> Solo · 10 modes</span>
        <strong>VS Computer</strong>
        <b>Play now <ChevronRight size={21}/></b>
      </button>
      <button className="arcadeStory" onClick={story}>
        <RivalArt i={Math.min(d.rank,9)} full/>
        <span>{d.started ? "Continue" : "Start here"}</span>
        <strong>Story</strong>
        <div>{rivals[d.rank] || "Cleared"} · {d.rank}/10</div>
        <progress max="10" value={d.rank} aria-label="Rivals beaten"/>
      </button>
      <button className="arcadeOnline" onClick={()=>{
        if (localStorage.getItem("biroAuthToken")) go("Online");
        else window.location.assign("/signin?intent=online");
      }}>
        <span><Globe2 size={16}/> Ranked & casual</span>
        <strong>Online</strong>
        <ArrowUpRight/>
      </button>
      <button className="arcadeFriends" onClick={()=>go("Friends")}>
        <span><Users size={17}/> Multiplayer</span>
        <strong>VS Friends</strong>
        <ArrowUpRight/>
      </button>
    </div>
    <div className="arcadeDock">
      <button onClick={()=>go("My pens")}><PenLine/><span>My pens<b>{pens[d.pen]}</b></span><ChevronRight/></button>
      <button onClick={()=>go("Shop")}><ShoppingBag/><span>Black market<b>{d.cash} cheese</b></span><ChevronRight/></button>
    </div>
  </section>;
}
