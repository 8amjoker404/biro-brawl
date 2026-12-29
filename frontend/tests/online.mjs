import { chromium } from "playwright";
import assert from "node:assert/strict";
import { checkMatch, pull, switchCamera } from "./match-helper.mjs";

const url = process.env.GAME_URL || "http://localhost:3210";
const browser = await chromium.launch({
  channel: "chrome",
  timeout: 120000,
  args: [process.env.LIGHTWEIGHT ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  const pages = [];
  for (const name of ["North", "South"]) {
    const p = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 960, height: 640 } });
    pages.push(p);
    p.setDefaultTimeout(60000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((name) => {
      if (!localStorage.biro1) {
        localStorage.biro1 = JSON.stringify({ name, started: true, flickHints: true });
        sessionStorage.biroOpenOnline = "1";
      }
    }, name);
    await p.goto(url, { timeout: 120000 });
    await p.locator(".game-loader").waitFor({ state: "detached" });
  }
  const click = (p, text) => p.getByText(text, { exact: true }).click();
  async function play(kind) {
    for (const p of pages) await checkMatch(p);
    const turn = (p) => p.locator(".matchPrompt").filter({ hasText: "Your flick" });
    const a = (await turn(pages[0]).isVisible()) ? 0 : 1;
    const first = pages[a], second = pages[1 - a];
    await turn(first).waitFor();
    await first.getByRole("button", { name: /React/ }).click();
    await click(first, "Nice flick!");
    await second.locator(".remoteReaction").getByText("Nice flick!").waitFor();
    await switchCamera(first);
    await pull(first, { side: a, travel: 32 });
    await turn(second).waitFor();
    await second.getByLabel("Pause", { exact: true }).click();
    await second.getByText("The online turn clock keeps running.").waitFor();
    await click(second, "Quit match");
    await click(first, "Victory");
    await click(first, "Main menu");
    for (const p of pages) await p.locator(".home").waitFor();
    console.log(kind, "reaction, turn transfer and forfeit passed");
  }
  for (const p of pages) {
    await p.locator(".onlineStory, [data-kind=Casual]:enabled").first().waitFor();
    if (await p.locator(".onlineStory").count()) await p.locator(".onlineStory [data-back]").click();
  }
  await pages[0].locator("[data-kind=Casual]").click();
  await pages[0].getByText("Cancel search").waitFor();
  await pages[1].locator("[data-kind=Casual]").click();
  await play("Casual");

  const [host, guest] = pages;
  await click(host, "VS Friends");
  await click(host, "Send a link");
  await click(host, "First Blood");
  await click(host, "Create invite link");
  const link = await host.getByLabel("Invite link").inputValue();
  await guest.goto(link);
  await guest.locator(".game-loader").waitFor({ state: "detached" });
  for (const p of pages) await p.getByLabel("First Blood pen health").waitFor();
  await play("First Blood invite");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
