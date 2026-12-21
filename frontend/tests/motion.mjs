import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1250, height: 760 } });
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto(process.env.GAME_URL || "http://localhost:5173");
  await dismissRegister(p);
  await p.locator(".story").waitFor();
  await p.waitForTimeout(900);
  const a = await p.screenshot({ path: "/tmp/motion1.jpg" });
  await p.waitForTimeout(1100);
  assert.ok(!a.equals(await p.screenshot({ path: "/tmp/motion2.jpg" })));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(600);
  await p.screenshot({ path: "/tmp/menuPhone.jpg" });
  await p.evaluate(() => {
    const save = JSON.parse(localStorage.biro1);
    save.started = true;
    localStorage.biro1 = JSON.stringify(save);
  });
  await p.reload();
  await p.locator(".story").click();
  await p.getByLabel("View Maya").click();
  await p.waitForTimeout(950);
  await p.screenshot({ path: "/tmp/maya.jpg" });
  await p.setViewportSize({ width: 1250, height: 760 });
  await p.getByLabel("View Ace").click();
  await p.waitForTimeout(950);
  await p.screenshot({ path: "/tmp/ace.jpg" });
  await p.getByLabel("Back", { exact: true }).click();
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForTimeout(700);
  const still = await p.screenshot();
  await p.waitForTimeout(700);
  assert.ok(still.equals(await p.screenshot()));
  console.log("Motion, rival navigation and reduced motion passed");
} finally {
  await browser.close();
}
