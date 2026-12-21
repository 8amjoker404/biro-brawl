import {chapters,opening} from './script.js';
import {pens,rivals,rankPens} from '../data/catalog.js';
import durations from './durations.js';

export function timeline(shots){
 let length=0;
 const cues=shots.map(shot=>{
 const start=length;
 length+=shot.seconds;
 return {...shot,start,end:length};
 });
 return {cues,length,at(time){
 const cue=cues.find(c=>time<c.end)??cues.at(-1);
 return {cue,t:Math.min(1,Math.max(0,(time-cue.start)/cue.seconds))};
 }};
}

export function storyFilm(kind,d,i=0,scores){
 const name=rivals[i], chapter=chapters[i], pen=pens[rankPens[i]];
 const memory=d.encounters?.[i]||{};
 const won=memory.wins||d.rank>i;
 const returning=memory.last==="loss"?"retry":won?"returning":"first";
 const headline="Chapter "+String(i+1).padStart(2,"0")+"  /  "+chapter.title;
 const identity=d.name+"  ·  "+pens[d.pen];
 const rival=name+"  ·  "+pen;
 const post=kind==="outro",opener=kind==="opening";
 const line=(shot,key,text,speaker,kicker,seconds)=>({
 shot,key,text,speaker,kicker,seconds:seconds??Math.max(3.6,(durations[key]||4)+1.25)
 });
 let shots;
 if(opener){
 const shotsList=["hall","graffiti","player","ace","arrival","orbit","logo","handoff"];
 const labels=["The Last Bell","Back row  /  3:45 PM",identity,"Ace  ·  "+pens[rankPens[9]],rival,d.name+"  vs  "+name,"Biro Brawl",headline];
 shots=opening.map((text,n)=>line(shotsList[n],"bell"+n,text,[4,5].includes(n)?name:"Narrator",labels[n],[5,6.3,5.5,5.2,5,4.2,4.5,4.3][n]));
 } else {
 const branch=post?(scores[0]===2?"win":"loss"):returning;
 const record=(memory.wins||0)+" W  /  "+(memory.losses||0)+" L";
 const note= post ? d.name+"   "+scores.join(" – ")+"   "+name:
    returning!=="first" ? "Last meetings   ·   "+record :
    d.rep>=300? "I hear the whole school knows your name, "+d.name+"." :
    i? "So you beat "+rivals[i-1]+", "+d.name+"." : "Pull up a chair, "+d.name+".";
 shots=[
 {shot:post?"winner":"player",kicker:headline,text:note,speaker:post?"Final score":name,seconds:2.8},
 line(post?"portrait":"arrival",i+"-"+branch,chapter[branch],name,rival),
 {shot:post?"salute":"handoff",seconds:2.7,kicker:post?d.rep+" REP  /  "+d.rank+" of 10":identity,
 text:post?(branch==="win"?(i===9?"The desk is yours, "+d.name+".":rivals[i+1]+" is watching."):"The desk will be here tomorrow.") : headline}
 ];
 }
 return {...timeline(shots),kind,i,player:d.pen,enemy:rankPens[i],champion:rankPens[9],victor:post&&scores[1]===2?1:0,level:d.level};
}
