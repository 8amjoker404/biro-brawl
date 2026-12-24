import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (err) => {
    errors.push(err);
    console.log(err.message);
  });
  await p.addInitScript(() => {
    if (!localStorage.biro1)
      localStorage.biro1 = JSON.stringify({
        started: true,
        rep: 100,
        owned: [0, 5],
      });
  });
  // Stub only the match outcome, keeping the real ladder, scene, reward and save logic.
  await p.route("**/pages/Match/Match.jsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import React from "/node_modules/.vite/deps/react.js"; export default function Match({finish}){return React.createElement("button",{style:{position:"fixed",top:200,zIndex:50},onClick:()=>finish([2,0])},"Finish test");}',
    }),
  );
  await p.goto(process.env.GAME_URL || "http://localhost:5173");
  await dismissRegister(p);
  const click = (t) => p.getByText(t, { exact: true }).click();
  await p.getByText(/Story/).first().click();
  await click("Practice for reputation");
  await p.keyboard.press("Escape");
  await click("Practice for reputation");
  await p.keyboard.press("Escape");
  await click("Challenge Tobi");
  assert.equal(await p.locator(".filmTools button").count(), 1);
  await click("Skip");
  await click("Finish test");
  await click("Skip");
  await p.getByText("Added to My pens").waitFor();
  await p.screenshot({ path: "/tmp/claim.jpg" });
  await click("Continue");
  await p.waitForTimeout(750);
  await p.screenshot({ path: "../review/register/victory.jpg" });
  await p.getByRole("button", { name: /^Equip / }).click();
  await click("Rematch");
  await click("Skip");
  await click("Finish test");
  await click("Skip");
  await p.getByText(/Rival already beaten/).waitFor();
  const saved = await p.evaluate(() => JSON.parse(localStorage.biro1));
  assert.deepEqual(saved.owned, [0, 5, 32]);
  assert.equal(saved.cash, 50);
  assert.equal(saved.rep, 200);
  assert.equal(saved.pen, 32);
  assert.equal(saved.rank, 1);
  assert.deepEqual(saved.encounters[0], {
    wins: 2,
    losses: 0,
    last: "win",
    score: [2, 0],
  });
  await p.reload();
  await p.locator(".story").click();
  assert.equal(await p.getByText("Replay The Last Bell").count(), 0);
  await p.getByText("Challenge Maya").waitFor();
  await p.waitForFunction(() => JSON.parse(localStorage.biro1).revealed === 1);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.biro1)), {
    ...saved,
    revealed: 1,
  });
  assert.deepEqual(errors, []);
  console.log("Story reward passed");
} finally {
  await browser.close();
}
