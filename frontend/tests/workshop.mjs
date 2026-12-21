import { chromium } from "playwright";
import assert from "node:assert/strict";
import { dismissRegister } from "./attendance-helper.mjs";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1160, height: 760 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(65000);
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
        rep: 100,
        pen: 34,
        owned: [0, 34],
        cash: 1000,
      });
  });
  const btn = (t) => p.getByRole("button", { name: t, exact: true });
  const snap = async (n) => {
    await p.waitForTimeout(700);
    await p.screenshot({
      path: "../review/register/" + n + ".jpg",
      quality: 90,
    });
  };
  const save = () => p.evaluate(() => JSON.parse(localStorage.biro1));
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:5221");
  await dismissRegister(p);
  await btn("Black market").click();
  await btn("Next pen").click();
  await p.getByText("Cyclone HB", { exact: true }).first().waitFor();
  await snap("pencil");
  await p.locator(".market-cta").click();
  assert.equal((await save()).pen, 35);
  await btn("Back").click();
  await btn("My pens").click();
  await btn("Customize").click();
  await p.locator(".hardware summary").click();
  await p.getByRole("combobox", { name: "Eraser" }).selectOption("1");
  await p.getByRole("combobox", { name: "Taped coin" }).selectOption("-0.62");
  await btn("Rubber bands").click(); await snap("attachments");
  await p.locator(".hardware summary").click();
  await snap("workshop");
  await btn("Done").click();
  const mod = (await save()).mods[35];
  assert.equal(mod.eraser, 1);
  assert.equal(mod.coin, -0.62);
  assert.equal(mod.bands, true);
  await btn("Back").click();
  await p.locator(".story").click();
  await btn("Challenge Tobi").click();
  await btn("Skip").click();
  await btn("Pause").waitFor();
  await snap("pencil-match");
  await btn("Pause").click();
  await btn("Quit match").click();
  await btn("Black market").click();
  await btn("Previous pen").click();
  await p.locator(".market-cta").click();
  await p.getByRole("tab", { name: "Sell" }).click();
  await btn("Next pen").click();
  await p.getByText("Cyclone HB", { exact: true }).first().waitFor();
  await p.locator(".market-cta").click();
  const sold = await save();
  assert.equal(sold.owned.includes(35), false);
  assert.equal(sold.cash, 775);
  assert.deepEqual(errors, []);
  console.log("Pencil lifecycle passed");
} finally {
  await b.close();
}
