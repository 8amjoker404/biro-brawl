import { installPens } from "./shop";
import { serverClock } from "../game/networkClock";

const events=new Set(["aim","join","leave","status","watch","react","shoot","rematch","createInvite","joinInvite"]);
const listeners=new Set();
const inflight=new Map();
let socket, ready=false, seq=0, retry, heartbeat, delay=500;
export const connected=()=>ready && socket?.readyState===WebSocket.OPEN;
export function supports(action) { return connected() && events.has(action); }

export function request(body) {
  const id=++seq, sent=serverClock.local();
  return new Promise((resolve,reject)=>{
    if (socket?.readyState!==WebSocket.OPEN) return reject(Error("Disconnected"));
    const timeout=setTimeout(()=>{
      inflight.delete(id);
      socket?.close();
      reject(Error("Connection timed out"));
    },8000);
    inflight.set(id,{resolve,reject,timeout,sent});
    socket.send(JSON.stringify({seq:id,body}));
  });
}

function notify(event,data) {
  for (const sub of listeners) if (event===sub.event && (!sub.id || data.id===sub.id)) sub.receive(data);
}
function watch(id) {
  request({action:"watch",id}).then(data=>notify("watch",data)).catch(()=>{});
}
function open() {
  if (!listeners.size || socket || !window.WebSocket) return;
  const url=new URL((import.meta.env.VITE_API_URL || "http://localhost:3000")+"/api/play/ws",location.href);
  url.protocol=url.protocol==="https:"?"wss:":"ws:";
  const ws=new WebSocket(url);
  socket=ws;
  const timeout=setTimeout(()=>ws.close(),6000);
  ws.onopen=async()=>{
    try {
      const status=await request({action:"hello",auth:localStorage.biroAuthToken,token:localStorage.biroSession});
      if (ws!==socket) return;
      clearTimeout(timeout);
      ready=true;
      delay=500;
      notify("status",status);
      for(const sub of listeners) if(sub.event==="watch") watch(sub.id);
      const sync=()=>request({action:"sync"}).catch(()=>ws.close());
      sync();
      heartbeat=setInterval(sync,5000);
    } catch { ws.close(); }
  };
  ws.onmessage=({data})=>{
    const packet=JSON.parse(data);
    if(packet.data?.extraPens) installPens(packet.data.extraPens);
    if (packet.event) return notify(packet.event,packet.data);
    const pending=inflight.get(packet.seq);
    if (!pending) return;
    clearTimeout(pending.timeout);
    inflight.delete(packet.seq);
    if (packet.error) return pending.reject(Error(packet.error));
    serverClock.sample(pending.sent,packet.serverTime);
    pending.resolve(packet.data);
  };
  ws.onclose=()=>{
    clearTimeout(timeout);
    if (socket!==ws) return;
    ready=false;
    socket=null;
    clearInterval(heartbeat);
    for (const item of inflight.values()) {
      clearTimeout(item.timeout);
      item.reject(Error("Disconnected"));
    }
    inflight.clear();
    if (listeners.size) {
      retry=setTimeout(open,delay);
      delay=Math.min(15000,delay*2);
    }
  };
}

export function subscribe(event,receive,id) {
  const sub={event,receive,id};
  listeners.add(sub);
  clearTimeout(retry);
  if (connected() && event==="watch") watch(id);
  open();
  return ()=>{
    listeners.delete(sub);
    if (connected() && event==="watch") request({action:"unwatch"}).catch(()=>{});
    if (!listeners.size) {
      clearTimeout(retry);
      socket?.close();
    }
  };
}
