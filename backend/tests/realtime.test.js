import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import WebSocket from "ws";
import { createPlayRouter } from "../routes/play.routes.js";
import { attachRealtime } from "../services/realtime.js";
import { schemaChecks, inspectHealth } from "../services/health.js";
import { networkClock, remainingSeconds } from "../shared/game/networkClock.js";

test("two seats and a read-only spectator share one refereed flick", {timeout:8000}, async t => {
  const play = createPlayRouter();
  const server = createServer();
  const origin = "http://game.test";
  attachRealtime(server, play, {}, new Set([origin]));
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const sockets = [];
  t.after(() => {
    for (const socket of sockets) socket.terminate();
    server.close();
    play.close();
  });
  async function connect() {
    const {token} = await play.request({action:"register"});
    const ws = new WebSocket("ws://127.0.0.1:"+server.address().port+"/api/play/ws",{origin});
    sockets.push(ws);
    await once(ws,"open");
    let seq = 0;
    function receive(filter) {
      return new Promise(resolve => {
        function handle(raw) {
          const packet = JSON.parse(raw);
          if (!filter(packet)) return;
          ws.off("message",handle);
          resolve(packet);
        }
        ws.on("message",handle);
      });
    }
    function send(action, fields={}) {
      const id = ++seq;
      const answer = receive(packet => packet.seq===id);
      ws.send(JSON.stringify({seq:id,body:{action,...fields}}));
      return answer;
    }
    assert.ok((await send("hello",{token})).data);
    return {send,receive,token};
  }
  const [a,b,viewer] = await Promise.all([connect(),connect(),connect()]);
  await a.send("join",{kind:"Casual",avatar:2,pen:3});
  const paired = a.receive(p=>p.event==="status");
  const {data:m} = await b.send("join",{kind:"Casual",avatar:7,pen:4});
  assert.equal((await paired).data.id,m.id);
  const watch = await viewer.send("watch",{id:m.id});
  assert.deepEqual(watch.data.state,m.state);
  assert.ok(!JSON.stringify(watch).includes(a.token));
  const turn = m.state.turn;
  const shot = {match:m.id,serial:m.state.serial,shot:{index:turn,power:0.1,angle:0,offset:0}};
  assert.equal((await viewer.send("shoot",shot)).error,"Spectators cannot play");
  assert.equal((await [a,b][1-turn].send("shoot",shot)).error,"Shot rejected");
  assert.deepEqual(m.avatars,[2,7]);
  assert.deepEqual(m.state.pieces.map(p=>p.id),[3,4]);
  assert.equal((await viewer.send("aim",shot)).error,"Spectators cannot play");
  assert.equal((await [a,b][1-turn].send("aim",shot)).data.accepted,false);
  const previews=[[a,b][1-turn],viewer].map(c=>c.receive(p=>p.event==="aim"));
  assert.equal((await [a,b][turn].send("aim",shot)).data.accepted,true);
  for(const {data} of await Promise.all(previews)){
    assert.deepEqual(data.shot,shot.shot);
    assert.equal(data.serial,shot.serial);
  }
  assert.equal((await [a,b][turn].send("aim",{...shot,shot:null})).data.accepted,true);
  const updates = [a,b,viewer].map((c,i)=>c.receive(p=>p.event===(i===2?"watch":"status")));
  const {data:result} = await [a,b][turn].send("shoot",shot);
  assert.equal(result.state.serial,m.state.serial+1);
  for (const update of await Promise.all(updates)) assert.deepEqual(update.data.state,result.state);
  assert.equal((await [a,b][turn].send("shoot",shot)).error,"Shot rejected");
  const final = viewer.receive(p=>p.event==="watch");
  await play.request({action:"leave",token:a.token});
  assert.equal((await final).data.state.winner,1);
});

test("database problems identify the migration and hide raw connection errors", async () => {
  const rows = schemaChecks([{tbl:"users",col:"id"}]);
  assert.match(rows.find(r=>r.name==="users").detail,/email/);
  assert.match(rows.find(r=>r.name==="health_reports").fix,/006_health_reports/);
  const report = await inspectHealth({query(){throw Object.assign(Error("secret"),{code:"ER_BAD_DB_ERROR"});}});
  assert.equal(report.status,"error");
  assert.match(report.checks[0].fix,/MYSQL_DATABASE/);
  assert.ok(!JSON.stringify(report).includes("secret"));
});

test("turn clock uses midpoint offset and ignores lag spikes", () => {
  let time = 100;
  const clock = networkClock(()=>time);
  clock.sample(80,1090);
  assert.equal(clock.now(),1100);
  time += 500;
  clock.sample(100,1500);
  assert.equal(clock.now(),1600);
  assert.equal(remainingSeconds(2000,clock.now()),1);
  assert.equal(remainingSeconds(1500,clock.now()),0);
});
