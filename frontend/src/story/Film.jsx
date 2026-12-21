import {useState,useEffect,useRef,useEffectEvent} from "react";
import {Pause,Play,RotateCcw,Volume2,VolumeX,ChevronsRight} from "lucide-react";
import {face,rivals} from "../data/catalog";
import {soundtrack} from "./score";
import "./film.css";

export default function Film({film,api,enabled,toggle,done}){
 const transport=useRef(),progress=useRef(),overlay=useRef();
 const [cue,show]=useState(film.cues[0]), [paused,pause]=useState(false),[take,replay]=useState(0);
 const finish=useEffectEvent(done);
 const createAudio=useEffectEvent(()=>soundtrack(film,enabled));
 useEffect(()=>{
   let frame,previous;
   const track=createAudio();
   transport.current=track;
   const loop=()=>{
    const time=track.time();
    if(time>=film.length){finish();return}
    const {cue:current,t}=film.at(time);
    if(current!==previous){show(current);previous=current}
    progress.current.style.transform="scaleX("+time/film.length+")";
    overlay.current.style.setProperty("--fade",Math.max(0,1-time*1.25));
    overlay.current.style.setProperty("--bar",current.shot==="handoff"?1-t:1);
    api.current.film(film,time);
    frame=requestAnimationFrame(loop);
   };
   const hidden=()=>{if(document.hidden)pause(true)};
   document.addEventListener("visibilitychange",hidden);
   frame=requestAnimationFrame(loop);
   return ()=>{cancelAnimationFrame(frame);track.close();document.removeEventListener("visibilitychange",hidden)};
 },[api,film,take]);
 useEffect(()=>{transport.current.mute(!enabled)},[enabled,take]);
 useEffect(()=>{
  const track=transport.current;
  if(paused)void track.pause();
  else void track.play().catch(()=>pause(true));
 },[paused,take]);
 const speaking=cue.speaker===rivals[film.i];
 return <section ref={overlay} className="lastBell" data-shot={cue.shot}>
 <div className="filmTools">
 <button aria-label={enabled?"Mute cinematic":"Enable cinematic audio"} onClick={toggle}>{enabled?<Volume2/>:<VolumeX/>}</button>
 <button aria-label="Restart cinematic" onClick={()=>{pause(false);replay(take+1)}}><RotateCcw/></button>
 <button aria-label={paused?"Resume cinematic":"Pause cinematic"} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
 <button onClick={done}>Skip <ChevronsRight/></button>
 </div>
 <div className="filmFrame" key={take+"-"+cue.start} style={{"--span":cue.seconds+"s"}}>
 {cue.shot==="hall"&&<div className="filmTitle"><small>Biro Brawl  /  Story</small>The Last Bell</div>}
 {cue.shot==="logo"&&<div className="filmTitle logoReveal"><svg viewBox="0 0 90 80"><path fill="#fff1db" d="M0 34L90 5 53 53 38 55 65 23Z"/><path fill="#ff7128" d="M39 33L62 26 8 79Z"/></svg>BIRO <em>BRAWL</em></div>}
 {cue.shot==="handoff"&&<div className="chapterSlate">{cue.kicker}</div>}
 <div className="filmLine" aria-live="polite">
 {speaking&&<img src={face(10-film.i)} alt={cue.speaker}/>}
 <div>
 <small>{speaking&&cue.shot!=="arrival" ? cue.speaker+"   /   ":""}{cue.shot==="handoff"?"The Last Bell":cue.kicker}</small>
 <div>{cue.text}</div>
 </div></div></div>
 <div className="filmProgress"><div ref={progress}/></div>
 </section>
}
