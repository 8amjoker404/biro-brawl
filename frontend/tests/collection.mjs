import { switchCamera } from "./match-helper.mjs";
import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1250, height: 800 } });
  p.setDefaultTimeout(25000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e.message);
  });
  await p.goto(process.env.GAME_URL || "http://localhost:5173");
  await dismissRegister(p);
  const click = (t) => p.getByText(t, { exact: true }).click();
  await p.locator(".home").waitFor();
  await p.waitForTimeout(600);
  await p.screenshot({ path: "/tmp/orbit.jpg" });
  await click("Black market");
  await p.waitForTimeout(3500);
  await p.screenshot({ path: "/tmp/drawer.jpg" });
  await p
    .getByText(/PEN .*\/ 42/i)
    .first()
    .waitFor();
  await p.getByLabel("Previous pen").click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/drawerM.jpg" });
  await p.getByLabel("Back", { exact: true }).click();
  await click("My pens");
  await click("Customize");
  await p.getByLabel("Finish 2").click();
  await click("Rear +2g");
  await p.getByText(/Grip tape/).click();
  await click("Done");
  await p.reload();
  const mod = await p.evaluate(() => JSON.parse(localStorage.biro1).mods[0]);
  assert.equal(mod.weight, 1);
  assert.ok(mod.wrap);
  await click("VS Friends");
  await click("Start duel");
  await p.locator(".duelCaption").waitFor();
  await p.screenshot({ path: "/tmp/duelPreview.jpg" });
  await p.locator(".match:not(.introducing) .desk").waitFor();
  await switchCamera(p);
  await p.waitForTimeout(600);
  await p.screenshot({ path: "/tmp/topM.jpg" });
  await switchCamera(p);
  await p.waitForTimeout(400);
  await p.mouse.move(195, 548);
  await p.mouse.down();
  await p.mouse.move(195, 674, { steps: 5 });
  await p.locator(".flickHand").waitFor();
  await p.screenshot({ path: "/tmp/ghost.jpg" });
  await p.mouse.move(195, 387, { steps: 5 });
  await p.locator(".meter").waitFor();
  await p.mouse.up();
  await p
    .locator("strong")
    .filter({ hasText: "wins the round" })
    .waitFor({ timeout: 60000 });
  await p.screenshot({ path: "/tmp/fallen.jpg" });
  assert.deepEqual(errors, []);
  console.log("Collection check passed");
} finally {
  await browser.close();
}
