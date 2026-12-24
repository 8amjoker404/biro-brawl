export async function send(body) {
  const r = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:3000"}/api/play`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, token: localStorage.biroSession }),
    keepalive: body.action === "leave",
  });
  if (!r.ok) throw Error("Match unavailable");
  return r.json();
}

let login;
export function connect() {
  async function register() {
    if (!localStorage.biroSession) {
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
