import { chromium } from "playwright";
import assert from "node:assert/strict";
import { rivals } from "../src/data/catalog.js";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1250, height: 760 } });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await p.addInitScript(() => {
    if (!localStorage.biro1)
      localStorage.biro1 = JSON.stringify({
        name: "Sam",
        started: true,
        rank: 3,
        rep: 550,
        owned: [0, 4, 5, 6],
        pen: 5,
      });
  });
  const snap = async (name) => {
    await p.waitForTimeout(950);
    await p.screenshot({
      path: "../review/register/" + name + ".jpg",
      quality: 89,
    });
    console.log(name);
  };
  const phone = { width: 390, height: 844 };
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:5221");
  await p.locator(".game-loader").waitFor({ state: "detached" });
  await p.locator(".register[open]").waitFor();
  await snap("register");
  await p.setViewportSize(phone);
  await snap("phone");
  await p.getByLabel("Close attendance").click();
  await snap("menu");
  await p.locator(".rollCall").click();
  await p.getByText("Claim 25 coins").click();
  await p.locator(".signed").waitFor();
  await snap("claimed");
  await p.keyboard.press("Escape");
  await p.locator(".story").click();
  await p.getByText("Challenge Kairo").waitFor();
  await p.waitForTimeout(1600);
  await p.getByText(/The Vanishing Point/).waitFor();
  await snap("story-phone");
  await p.setViewportSize({ width: 1250, height: 760 });
  await snap("elite");
  await p.getByText("Archive", { exact: true }).click();
  await snap("archive");
  await p.getByText("Back to desk").click();
  for (const name of rivals) {
    await p.getByLabel("View " + name, { exact: true }).click();
    await p.locator(".bioRow h2").getByText(name, { exact: true }).waitFor();
  }
  assert.equal(await p.locator(".rivalFile").count(), 0);
  await p.getByText(/executive pen/).waitFor();
  await snap("ace");
  await p.getByLabel("View Tobi").click();
  await p.getByText("Rematch Tobi").waitFor();
  await p.getByText("Practice for reputation").click();
  await p.keyboard.press("Escape");
  await p.locator(".elite").waitFor();
  await p.getByLabel("Back", { exact: true }).click();
  await p.locator(".home").waitFor();
  await p.reload();
  await p.locator(".rollCall:not(.due)").waitFor();
  await p.locator(".rollCall").click();
  await p.locator(".signed").waitFor();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.biro1).cash), 25);
  await p.keyboard.press("Escape");
  await p.locator(".story").click();
  await p.getByText("Challenge Kairo").click();
  await p.getByText("Skip").click();
  await p.getByLabel("Pause", { exact: true }).click();
  await p.getByText("Quit match").click();
  await p.locator(".home").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
