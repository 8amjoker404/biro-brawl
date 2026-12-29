import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel:"chrome",timeout:120000,args:["--disable-webgl"] });
try {
  const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on("pageerror",e=>{ errors.push(e.message); console.log(e.message); });
  let seen=false;
  await page.addInitScript(()=>{
    localStorage.biroSession="test";
    localStorage.biro1=JSON.stringify({started:true,name:"Emeka",sound:true});
    sessionStorage.biroOpenOnline="1";
  });
  await page.route("**/api/play",async route=>{
    const {action}=route.request().postDataJSON();
    if(action==="introSeen") seen=true;
    await route.fulfill({json:{introSeen:seen,queued:false,trophies:0}});
  });
  await page.goto(process.env.GAME_URL || "http://localhost:4173/");
  await page.waitForFunction(()=>document.querySelector(".onlineStory video")?.currentTime>0.8);
  await page.locator(".game-loader").waitFor({state:"detached"});
  const film=page.locator(".onlineStory video");
  assert.equal(await film.evaluate(el=>el.controls),false);
  await page.screenshot({path:"../output/playwright/online-intro.png"});
  await page.locator(".onlineStory [data-back]").click();
  await page.locator("[data-kind=Ranked]").waitFor();
  await page.waitForTimeout(800);
  assert.ok(seen);
  await page.reload();
  await page.locator("[data-kind=Ranked]:enabled").waitFor();
  assert.equal(await page.locator(".onlineStory").count(),0);
  await page.getByRole("button",{name:/Replay story/}).click();
  await page.waitForFunction(()=>document.querySelector(".onlineStory video")?.readyState>=2);
  await film.evaluate(el=>{ el.currentTime=70; });
  await page.locator(".storyHandoff").waitFor();
  await page.locator("[data-kind=Ranked]").waitFor();
  assert.deepEqual(errors,[]);
  console.log("Online opening, skip, reload, replay and ending passed");
} finally {
  await browser.close();
}
