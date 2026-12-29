// A midpoint sample estimates server time. Prefer short round trips so
// queueing and a slow first login do not keep shifting the turn clock.
export function networkClock(now = () => performance.timeOrigin + performance.now()) {
  let offset = 0, best = Infinity, last = -Infinity;
  return {
    sample(sent, serverTime) {
      const received = now(), rtt = received - sent;
      if (!Number.isFinite(serverTime) || rtt < 0 || rtt > 8000) return;
      if (received-last > 30000) best=Infinity;
      if (rtt <= best + 20) {
        const measured=serverTime-(sent+received)/2;
        offset = best===Infinity || Math.abs(measured-offset)>300 ? measured : offset*.8+measured*.2;
        best=Math.min(best,rtt);
        last=received;
      }
    },
    now: () => now()+offset,
    local: now,
  };
}
export const serverClock=networkClock();

export function remainingSeconds(deadline,now) {
  return Math.max(0,Math.min(90,Math.ceil((deadline-now)/1000)));
}
