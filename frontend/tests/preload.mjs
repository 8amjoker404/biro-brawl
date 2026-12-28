import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pull } from "./match-helper.mjs";

const browser = await chromium.launch({
  channel: "chrome", timeout: 180000,
  args: [process.env.LIGHTWEIGHT ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({viewport:{width:690,height:560}, reducedMotion:"reduce"});
  p.setDefaultTimeout(120000);
  const errors = [];
  p.on("worker", worker => console.log("Worker started", worker.url()));
  p.on("console", msg => { if(msg.text().startsWith("Rival")) console.log(msg.text()); });
  p.on("pageerror", e => { errors.push(e.message); console.error(e); });
  await p.addInitScript(() => {
    localStorage.biro1 = JSON.stringify({started:true, flickHints:true, flickLesson:true});
    window.shotsPlanned = 0;
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(...args) {
        super(...args);
        this.addEventListener("error", e => console.log("Rival error", e.message));
        this.addEventListener("message", e => { console.log("Rival message",JSON.stringify(e.data)); if (e.data.shot) window.shotsPlanned++; });
      }
    };
  });
  let count = 0;
  await p.route("**/materials/mobile/grain.jpg", async route => {
    count++;
    await new Promise(resolve => setTimeout(resolve, 1200));
    await route.continue();
  });
  await p.route("**/faces/10.webp", route => route.abort());
  await p.goto(process.env.GAME_URL || "http://localhost:5173/", {waitUntil:"domcontentloaded"});
  await p.locator(".game-loader").waitFor({state:"detached"});
  assert.equal(count,1);
  if (!process.env.LIGHTWEIGHT) assert.equal(await p.locator(".room[data-lightweight]").count(),0);
  console.log("Startup completed with one delayed texture and one missing avatar");
  await p.getByText("VS Computer",{exact:true}).click();
  for (const selector of [".picker .cta",".difficultyCard",".difficultyContinue",".matchSetup .cta",".matchSetup .cta",".reviewing .cta"]) {
    await p.locator(selector).first().click();
  }
  await p.locator(".match:not(.introducing) .controls").waitFor();
  console.log("Match ready");
  await pull(p,{travel:45});
  console.log("Released");
  await p.waitForFunction(() => window.shotsPlanned > 0, null, {timeout:30000});
  await p.locator(".matchPrompt, .afterMatch").filter({hasText:/Your flick|Victory|Defeat/}).first().waitFor({timeout:45000}).catch(async error => {
    console.log(await p.locator("body").innerText());
    throw error;
  });
  assert.equal(count,1);
  assert.deepEqual(errors,[]);
  console.log("Worker planned a shot and playback completed");
} finally {
  await browser.close();
}
