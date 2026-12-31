import { installPens } from "./shop";
import { supports,request as liveRequest } from "./realtime";
import { serverClock } from "../game/networkClock";
export async function send(body) {
  // Never resend an uncertain mutation. A fresh snapshot reconciles it.
  if (supports(body.action)) return liveRequest(body);
  const sent=serverClock.local();
  const auth = localStorage.getItem("biroAuthToken");
  const session = localStorage.getItem("biroSession");
  const request = () =>
    fetch(`${import.meta.env.VITE_API_URL || "http://localhost:3000"}/api/play`, {
      signal: AbortSignal.timeout(8500),
      method: "POST",
      headers: { "Content-Type": "application/json", ...(auth && { Authorization: "Bearer " + auth }) },
      body: JSON.stringify({ ...body, token: localStorage.getItem("biroSession") }),
      keepalive: body.action === "leave" || body.action === "introSeen",
    });
  let r = await request();
  let data = await r.json();
  if (r.status === 400 && data.error === "Unknown login" && body.action !== "register") {
    if (localStorage.getItem("biroSession") === session)
      localStorage.removeItem("biroSession");
    await connect();
    r = await request();
    data = await r.json();
  }
  if (!r.ok) throw Error(data.error || "Match unavailable");
  if(data.extraPens) installPens(data.extraPens);
  serverClock.sample(sent,data.serverTime);
  return data;
}

let login;
export function connect() {
  async function register() {
    if (!localStorage.biroAuthToken && !localStorage.biroSession) {
      const { token } = await send({ action: "register" });
      if (!token) throw Error("Missing account");
      localStorage.biroSession = token;
    }
  }
  return (login ??= (
    navigator.locks
      ? navigator.locks.request("biro-login", register)
      : register()
  ).finally(() => {
    login = null;
  }));
}
