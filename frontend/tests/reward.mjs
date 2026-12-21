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
  await p.route("**/pages/Match.jsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import React from "/node_modules/.vite/deps/react.js"; export default function Match({finish}){return React.createElement("button",{style:{position:"fixed",top:200,zIndex:50},onClick:()=>finish([2,0])},"Finish test");}',
    }),
  );
  await p.goto(process.env.GAME_URL || "http://localhost:5173");
  const click = (t) => p.getByText(t, { exact: true }).click();
  await p.getByText(/Story/).first().click();
  await click("Practice for reputation");
  await p.keyboard.press("Escape");
  await click("Open ladder");
  await click("Practice for reputation");
  await p.keyboard.press("Escape");
  await click("Challenge Chip");
  await click("Finish test");
  await p.getByText("Added to My pens").waitFor();
  await p.screenshot({ path: "/tmp/claim.jpg" });
  await click("Continue");
  await p.getByRole("button", { name: /^Equip / }).click();
  await click("Rematch");
  await click("Finish test");
  await p.getByText(/Rival already beaten/).waitFor();
  const saved = await p.evaluate(() => JSON.parse(localStorage.biro1));
  assert.deepEqual(saved.owned, [0, 5, 4]);
  assert.equal(saved.cash, 50);
  assert.equal(saved.rep, 200);
  assert.equal(saved.pen, 4);
  assert.equal(saved.rank, 1);
  assert.deepEqual(errors, []);
  console.log("Story reward passed");
} finally {
  await browser.close();
}
