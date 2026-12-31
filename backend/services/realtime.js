import { WebSocket, WebSocketServer } from "ws";
import { randomUUID } from "node:crypto";

const actions = new Set(["aim","join","leave","status","watch","react","shoot","rematch","createInvite","joinInvite"]);
export function attachRealtime(server, play, users, origins) {
  const wss = new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
  const sockets = new Map();
  function upgrade(req,socket,head) {
    if (req.url !== "/api/play/ws" || !origins.has(req.headers.origin)) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    wss.handleUpgrade(req,socket,head,ws => wss.emit("connection",ws));
  }
  server.on("upgrade",upgrade);
  const send = (ws,packet) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 512*1024) return ws.terminate();
    ws.send(JSON.stringify(packet));
  };
  const unsubscribe = play.subscribe((id,seats,publicView) => {
    for(const [ws,client] of sockets) {
      if (!client.key) continue;
      const seat = seats.find(([key])=>key===client.key);
      if (seat) send(ws,{event:"status",data:seat[1]});
      if (publicView && client.watch === id)
        send(ws,{event:"watch",data:publicView});
    }
  });
  const stopAim=play.onAim((data,opponent,isPublic)=>{
    for(const [ws,client] of sockets){
      if(ws.bufferedAmount>32768)continue;
      if(client.key===opponent || (isPublic && client.watch===data.id)) send(ws,{event:"aim",data});
    }
  });
  function ping(ws,client) {
    if (client.nonce) {
      if (Date.now()-client.sent>10000) ws.terminate();
      return;
    }
    client.nonce=randomUUID();
    client.sent=Date.now();
    ws.ping(client.nonce);
  }
  wss.on("connection",ws=>{
    const client={opened:Date.now(),window:Date.now(),count:0};
    sockets.set(ws,client);
    ws.on("close",()=>sockets.delete(ws));
    ws.on("error",()=>ws.terminate());
    ws.on("pong",bytes=>{
      if (!client.key || bytes.toString()!==client.nonce) return;
      client.nonce=null;
      const rtt=Date.now()-client.sent;
      client.rtt=client.rtt==null?rtt:client.rtt*.75+rtt*.25;
      play.heartbeat(client.key,client.rtt);
    });
    async function receive(raw) {
      const {seq,body}=JSON.parse(raw.toString());
      if (!Number.isSafeInteger(seq) || !body || typeof body.action!=="string") return ws.close(1008);
      const reply = data => send(ws,{seq,data,serverTime:Date.now()});
      try {
        if (!client.key) {
          if (body.action!=="hello") return ws.close(1008);
          if (body.auth) {
            client.user=await users.sessionUser(body.auth);
            if (!client.user) return ws.close(4001);
          }
          client.token=body.token;
          const data=await play.request({action:"status",token:client.token},client.user);
          client.key=client.user ? "account:"+client.user.id : client.token;
          client.auth=body.auth;
          client.checked=Date.now();
          reply(data);
          ping(ws,client);
          return;
        }
        if (body.action==="sync") return reply(null);
        if (body.action==="unwatch") {client.watch=null;return reply(null);}
        if (!actions.has(body.action) || (body.action==="join" && body.kind==="Ranked" && !client.user))
          return send(ws,{seq,error:"Action unavailable"});
        if (client.watch && !["watch","status"].includes(body.action))
          return send(ws,{seq,error:"Spectators cannot play"});
        if (body.action==="aim") {
          // The socket is already authenticated. Avoid a MySQL lookup for each pointer sample.
          if (body.shot && Date.now()-(client.lastAim||0)<40) return reply({accepted:false});
          client.lastAim=Date.now();
          return reply(await play.request({...body,token:client.token},client.user));
        }
        if (client.auth && body.action!=="status" && !await users.sessionUser(client.auth))
          return ws.close(4001);
        const result=await play.request({...body,token:client.token},client.user);
        if (body.action==="watch") client.watch=result.id;
        reply(result);
      } catch(error) {
        send(ws,{seq,error:play.safeError(error)});
        if (!client.key) ws.close(4001);
      }
    }
    let chain=Promise.resolve();
    ws.on("message",(raw,binary)=>{
      if (Date.now()-client.window>=1000) {client.window=Date.now();client.count=0;}
      if(binary || ++client.count>24) return ws.close(1008);
      chain=chain.then(()=>ws.readyState===WebSocket.OPEN && receive(raw)).catch(()=>ws.close(1007));
    });
  });
  const timer=setInterval(()=>{
    for (const [ws,c] of sockets) {
      if (ws.readyState!==WebSocket.OPEN) continue;
      if (!c.key) {if(Date.now()-c.opened>6000) ws.terminate();continue;}
      if (c.auth && Date.now()-c.checked>15000) {
        c.checked=Date.now();
        users.sessionUser(c.auth).then(user=>{if(!user)ws.close(4001);}).catch(()=>ws.close(1011));
      }
      ping(ws,c);
    }
  },2000);
  timer.unref();
  function close() {
    clearInterval(timer);
    unsubscribe();
    stopAim();
    server.off("upgrade",upgrade);
    for(const ws of sockets.keys()) ws.terminate();
    wss.close();
  }
  server.once("close",close);
  return () => {
    const ok=server.listening && server.listeners("upgrade").includes(upgrade);
    return {name:"WebSocket",status:ok?"ok":"error",detail:sockets.size+" connections",
      fix:ok?"":"Restart the API and forward WebSocket upgrades at /api/play/ws."};
  };
}
