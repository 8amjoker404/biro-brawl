import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import { createPlayRouter } from "../routes/play.routes.js";
import { createAdminRouter } from "../routes/admin.routes.js";
import { createUserRouter } from "../routes/user.routes.js";
import { mountPlay } from "../server.js";

const hash = value => createHash("sha256").update(value).digest("hex");
// Substitute only the MySQL session lookups. Matches use the real SQLite store.
const pool = { async execute(sql, [digest]) {
  if (sql.includes("JOIN admins")) return [digest === hash("admin") ? [{id:1}] : []];
  if (sql.includes("JOIN users") && !sql.includes("LOWER")) {
    const id = ["sam","ada","sam-phone"].findIndex(s => hash(s) === digest);
    if (id >= 0) return [[{id:id%2+1}]];
  }
  return [[]];
} };

async function server(t, file = ":memory:") {
  let now = 1_000_000;
  const play = createPlayRouter(file, () => now);
  const app = express();
  app.use(express.json());
  mountPlay(app,play,createUserRouter(pool));
  app.use("/api/admin",createAdminRouter({ pool, bots:play.bots }));
  const http = app.listen(0, "127.0.0.1");
  await new Promise(resolve => http.once("listening",resolve));
  const stop = () => { if (http.listening) { http.close(); play.close(); } };
  t.after(stop);
  async function post(auth, action, data = {}) {
    const endpoint = action === "delete" ? "admin/biro-players/"+encodeURIComponent(data.token) : action === "admin" ? "admin/biro-players" : "play";
    const r = await fetch("http://127.0.0.1:"+http.address().port+"/api/"+endpoint,{
      method:action==="delete"?"DELETE":"POST", headers:{"Content-Type":"application/json",...(auth && {Authorization:"Bearer "+auth})},
      body:JSON.stringify({action,...data}),
    });
    return r.json();
  }
  return {post, stop, bots:play.bots, tick:ms => {now+=ms;}};
}

test("verified accounts, human priority, trophy floor, forfeit, persistence and casual isolation", async t => {
  const dir = mkdtempSync(join(tmpdir(),"biro-online-"));
  const file = join(dir,"matches.sqlite");
  const s = await server(t,file);
  const {post,tick} = s;
  const joinRanked = name => post(name,"join",{kind:"Ranked",name,trophies:9999});
  assert.ok((await joinRanked(null)).error);
  assert.ok((await joinRanked("expired")).error);
  assert.equal((await joinRanked("sam")).queued,true);
  tick(3000);
  await post("sam","status");
  tick(3000);
  const duel = await joinRanked("ada");
  assert.deepEqual(duel.names,["sam","ada"]);
  assert.equal((await post("sam-phone","status")).id,duel.id);
  assert.equal((await post("ada","leave")).trophies,0);
  assert.equal((await post("sam","status")).trophyChange,10);
  await post("ada","leave");
  assert.equal((await post("sam","leave")).trophies,10);
  await post("sam","join",{kind:"Casual",name:"sam"});
  await post("ada","join",{kind:"Casual",name:"ada"});
  assert.equal((await post("sam","leave")).trophies,10);
  await joinRanked("sam");
  await joinRanked("ada");
  assert.equal((await post("sam","leave")).trophies,5);
  s.stop();
  const reopened = await server(t,file);
  const board = await reopened.post("sam-phone","board");
  assert.deepEqual(board.rows.map(r=>r.trophies),[10,5]);
  assert.equal(board.rows[1].me,1);
  assert.equal((await reopened.post("sam-phone","status")).trophies,5);
  reopened.stop();
  rmSync(dir,{recursive:true});
});

test("admin roster, server-controlled turns, training, rematch and disabling matchmaking", async t => {
  const {post,tick,bots} = await server(t);
  assert.equal((await bots.list()).length,3);
  const player = {name:"Kemi Ajayi",avatar:1,pen:5,style:1,enabled:true};
  assert.ok((await post("sam","admin",player)).error);
  assert.ok((await post("admin","admin",{...player,pen:-5})).error);
  const roster = (await post("admin","admin",player)).bots;
  assert.equal(roster.length,4);
  for (const bot of roster.filter(b=>b.name!==player.name))
    await post("admin","admin",{...bot,enabled:false});
  await post("sam","join",{kind:"Ranked",name:"Sam"});
  let m;
  for (let i=0;i<4;i++) { tick(2000); m=await post("sam","status"); }
  assert.deepEqual(m.names,["Sam",player.name]);
  assert.equal(m.avatars[1],1);
  assert.equal(m.state.pieces[1].id,5);
  assert.ok((await post(null,"status",{token:"bot:1"})).error);
  for (let i=0;i<8 && !m.state.stats[1].shots;i++) {
    if (m.state.turn === 0)
      m = await post("sam","shoot",{match:m.id,serial:m.state.serial,shot:{index:0,power:0.1,angle:0,offset:0}});
    tick(3500);
    m = await post("sam","status");
  }
  assert.ok(m.state.stats[1].shots);
  const live = await post("ada","watch",{id:m.id});
  assert.equal(live.state.serial,m.state.serial);
  await post("sam","leave");
  const trained = (await bots.list()).find(b=>b.name===player.name);
  assert.equal(trained.games,1);
  assert.equal(trained.trophies,10);
  await post("sam","join",{kind:"Casual",name:"Sam"});
  for (let i=0;i<4;i++) { tick(2000); m=await post("sam","status"); }
  assert.equal(m.state.pieces[1].id,5);
  tick(31000);
  const lost = await post("sam","status");
  assert.equal(lost.reason,"Disconnected");
  const next = await post("sam","rematch",{match:m.id});
  assert.equal(next.previous,m.id);
  await post("sam","leave");
  await post("admin","admin",{...trained,enabled:false});
  await post("sam","join",{kind:"Ranked"});
  for (let i=0;i<6;i++) { tick(2000); m=await post("sam","status"); }
  assert.equal(m.queued,true);
});

test("a complete ranked Biro duel replays and retains its learned strategy across restarts", async t => {
  const dir = mkdtempSync(join(tmpdir(),"biro-training-"));
  const file = join(dir,"duel.sqlite");
  const game = await server(t,file);
  const {post,tick} = game;
  await post("sam","join",{kind:"Ranked",name:"Sam"});
  let m;
  for (let i=0;i<4;i++) { tick(2000); m=await post("sam","status"); }
  const id=m.id;
  for (let i=0; i<90 && m.state.winner === null; i++) {
    const {serial, turn, pieces} = m.state;
    if (turn === 0) {
      const angle = Math.atan2(pieces[1].y-pieces[0].y,pieces[1].x-pieces[0].x);
      m=await post("sam","shoot",{match:id,serial,shot:{index:0,power:0.65,angle,offset:0}});
    } else {
      tick(3600);
      m=await post("sam","status");
    }
    assert.equal(m.state.serial,serial+1);
  }
  assert.equal(m.reason,"Full time");
  assert.equal(m.state.score[m.state.winner],2);
  assert.equal(m.trophies,m.state.winner===0 ? 10 : 0);
  assert.ok(m.state.stats[1].shots>0);
  game.stop();
  const reopened=await server(t,file);
  const bot=(await reopened.bots.list()).find(row=>row.name===m.names[1]);
  assert.equal(bot.games,1);
  assert.equal(bot.trophies,10-m.trophies);
  const replay=await reopened.post("sam-phone","replay",{id});
  assert.deepEqual(replay.avatars,m.avatars);
  assert.equal(replay.moves.length,m.state.serial);
  assert.equal(replay.final.winner,m.state.winner);
  reopened.stop();
  rmSync(dir,{recursive:true});
});

test("first visit is account-wide and deleted starters stay deleted", async t => {
  const dir=mkdtempSync(join(tmpdir(),"biro-intro-"));
  const file=join(dir,"game.sqlite");
  const first=await server(t,file);
  assert.equal((await first.post("sam","status")).introSeen,false);
  await first.post("sam","introSeen");
  assert.ok((await first.post("sam","delete",{token:"bot:1"})).error);
  assert.equal((await first.post("admin","delete",{token:"bot:1"})).bots.length,2);
  first.stop();
  const next=await server(t,file);
  assert.equal((await next.post("sam-phone","status")).introSeen,true);
  assert.equal((await next.post("ada","status")).introSeen,false);
  assert.equal((await next.bots.list()).length,2);
  next.stop();
  rmSync(dir,{recursive:true});
});

test("MySQL 005 installs, plays, persists and can safely run twice", {skip:process.env.BIRO_TEST_MYSQL!=="1"}, async t => {
  const {default:mysql}=await import("mysql2/promise");
  const {migrateOnline}=await import("../db/online.js");
  const e=process.env;
  const config={host:e.MYSQL_HOST,port:e.MYSQL_PORT,user:e.MYSQL_USER,password:e.MYSQL_PASSWORD};
  const database="biro_test_"+process.pid+"_"+Date.now();
  const admin=await mysql.createConnection(config);
  await admin.query("CREATE DATABASE ?? CHARACTER SET utf8mb4",[database]);
  const db=mysql.createPool({...config,database});
  try {
    await migrateOnline(db);
    const game=await server(t,db);
    const {post,tick}=game;
    const roster=await game.bots.list();
    assert.equal(roster.length,3);
    assert.ok(roster.every(b=>b.trophies===0 && !b.games));
    assert.equal((await post("admin","delete",{token:"bot:1"})).bots.length,2);
    await post("sam","introSeen");
    await post("sam","join",{kind:"Ranked",name:"Sam"});
    let m;
    for(let i=0;i<4;i++) {tick(2000);m=await post("sam","status");}
    assert.ok(m.id);
    assert.ok((await post("admin","delete",{token:roster.find(b=>b.name===m.names[1]).token})).error);
    for(let i=0;i<8 && !m.state.stats[1].shots;i++) {
      if(!m.state.turn) await post("sam","shoot",{match:m.id,serial:m.state.serial,shot:{index:0,angle:0,power:0.1,offset:0}});
      tick(3600);
      m=await post("sam","status");
    }
    assert.ok(m.state.stats[1].shots);
    assert.equal((await post("sam","leave")).completed.state.winner,1);
    game.stop();
    await migrateOnline(db);
    const again=await server(t,db);
    assert.equal((await again.post("sam-phone","status")).introSeen,true);
    assert.equal((await again.post("sam","board")).rows[0].trophies,10);
    assert.equal((await again.post("sam","history")).rows[0].id,m.id);
    assert.equal((await again.post("sam","replay",{id:m.id})).final.winner,1);
    const saved=await again.bots.list();
    assert.equal(saved.length,2);
    assert.equal(saved.find(b=>b.trophies===10).games,1);
    again.stop();
  }finally{
    await db.end();
    await admin.query("DROP DATABASE ??",[database]);
    await admin.end();
  }
});
