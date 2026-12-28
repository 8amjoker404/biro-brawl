import { switchCamera } from "./match-helper.mjs";
import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 160));
  });
  await p.addInitScript(() => { localStorage.biro1 = JSON.stringify({ flickHints: true }); });
  await p.goto(process.env.GAME_URL || "http://localhost:5173");
  await dismissRegister(p);
  p.setDefaultTimeout(16000);
  for (const [width, height] of [
    [1260, 780],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForSelector("nav");
    await p.waitForTimeout(900);

    if ((await p.locator("nav").count()) !== 1) throw Error("Menu missing");
  }
  const click = (t) => p.getByText(t, { exact: true }).click();
  await p.locator(".story").click();
  await p.locator("input").fill("King");
  await click("Change your look");
  await p.getByLabel("Character 5", { exact: true }).click();
  await p.waitForTimeout(350);
  await p.screenshot({ path: "/tmp/roster.jpg" });
  await click("Mood");
  await click("Laugh");
  await p.screenshot({ path: "/tmp/moods.jpg" });
  await click("Colours");
  await p.getByLabel("Uniform Forest").click();
  await p.getByLabel("Background Coral").click();
  await p.screenshot({ path: "/tmp/colours.jpg" });
  await click("Done");
  const photo = await p.locator(".changeLook img").getAttribute("src");
  if (!photo.startsWith("data:image/")) throw Error("Missing custom portrait");
  await click("Change your look");
  await p.getByLabel("Character 2", { exact: true }).click();
  await p.getByLabel("Back", { exact: true }).click();
  if ((await p.locator(".changeLook img").getAttribute("src")) !== photo)
    throw Error("Back saved edits");
  await click("Begin");
  await p.waitForTimeout(350);
  await p.screenshot({ path: "/tmp/starterM.jpg" });
  await p.setViewportSize({ width: 1360, height: 840 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: "/tmp/starterD.jpg" });
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Midnight");
  await click("Equip Midnight");
  await click("Skip");
  await p.getByText(/Your flick/).waitFor();

  if ((await p.locator(".score img").first().getAttribute("src")) !== photo)
    throw Error("Match portrait mismatch");
  await p.mouse.move(195, 548);
  await p.mouse.down();
  await p.mouse.move(195, 692, { steps: 5 });
  await p.locator(".meter").waitFor();
  await p.mouse.move(195, 548);
  await p.mouse.up();
  await p.getByText(/Your flick/).waitFor();
  await p.mouse.down();
  await p.mouse.move(195, 692, { steps: 5 });
  console.log(await p.locator("strong").innerText());
  await p.mouse.up();
  await p.getByText(/lining up/).waitFor({ timeout: 25000 });
  await switchCamera(p);
  await p.getByLabel("Pause").click();
  await click("Aim guide · Long");
  await click("Resume");
  await p.getByLabel("Pause").click();
  await click("Quit match");
  await p.locator(".home").waitFor();
  await p.reload();
  await p.locator(".profile").waitFor();
  if ((await p.locator(".profile img").getAttribute("src")) !== photo)
    throw Error("Reload lost portrait");
  console.log("passed");
} finally {
  await b.close();
}
