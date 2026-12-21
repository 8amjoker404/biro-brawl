import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const size = process.argv[2] || "desktop",
  phone = size === "mobile",
  width = phone ? 390 : 1000,
  height = phone ? 844 : 616;
const dir = "/tmp/bell-" + size;
mkdirSync(dir, { recursive: true });
mkdirSync("../review/story", { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
try {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 700));
  });
  p.setDefaultTimeout(90000);
  await p.addInitScript(() => {
    const audio = new AudioContext(),
      sink = audio.createMediaStreamDestination(),
      old = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination && this.context !== audio) {
        const dest = this.context.createMediaStreamDestination();
        old.call(this, dest);
        audio.createMediaStreamSource(dest.stream).connect(sink);
      }
      return old.call(this, target, ...args);
    };
    const chunks = [],
      recorder = new MediaRecorder(sink.stream);
    recorder.ondataavailable = (e) => chunks.push(e.data);
    window.startCapture = async () => {
      await audio.resume();
      recorder.start();
      return Date.now() / 1000;
    };
    window.stopCapture = () =>
      new Promise((resolve) => {
        recorder.onstop = () => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(",")[1]);
          reader.readAsDataURL(new Blob(chunks));
        };
        recorder.stop();
      });
    window.log = [];
    new MutationObserver(() => {
      const shot = document.querySelector(".lastBell")?.dataset.shot;
      if (shot && window.log.at(-1)?.[0] !== shot)
        window.log.push([shot, Date.now() / 1000]);
    }).observe(document, {
      subtree: true,
      attributes: true,
      childList: true,
      attributeFilter: ["data-shot"],
    });
  });
  await p.goto(process.env.GAME_URL || "http://localhost:5174");
  await dismissRegister(p);
  await p.locator(".story").click();
  await p.locator("input").fill("Sam");
  const click = (t) => p.getByText(t, { exact: true }).click();
  await click("Begin");
  await click("Midnight");
  const c = await p.context().newCDPSession(p),
    frames = [];
  c.on("Page.screencastFrame", ({ sessionId, data, metadata }) => {
    void c.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    const file = dir + "/" + frames.length + ".jpg";
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push([file, metadata.timestamp]);
  });
  await c.send("Page.startScreencast", {
    format: "jpeg",
    quality: 89,
    everyNthFrame: 1,
  });
  const zero = await p.evaluate(() => window.startCapture());
  await click("Equip Midnight");
  await p.locator(".lastBell").waitFor();
  console.log("running");
  await p.locator(".match:not(.introducing) .desk").waitFor();
  const log = await p.evaluate(() => window.log);
  console.log(
    log.map(([s, t]) => [s, (t - zero).toFixed(1)]),
    frames.length,
  );
  const handoff = await p.evaluate(() => Date.now() / 1000);
  await p.waitForTimeout(500);
  let flick = false;
  for (const y of [
    phone ? 548 : Math.round(height * 0.7),
    ...Array.from({ length: 18 }, (_, i) => Math.round(height * 0.59 + i * 10)),
  ]) {
    const touch = (type, py) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: width / 2, y: py }],
      });
    const release = () => (phone ? touch("touchEnd") : p.mouse.up());
    if (phone) await touch("touchStart", y);
    else {
      await p.mouse.move(width / 2, y);
      await p.mouse.down();
    }
    await p.waitForTimeout(65);
    if (await p.locator(".grip").count()) {
      if (phone) {
        for (let j = 1; j <= 6; j++) await touch("touchMove", y + 22 * j);
      } else await p.mouse.move(width / 2, y + 135, { steps: 5 });
      await p.locator(".meter").waitFor();
      await p.waitForTimeout(510);
      await release();
      console.log("flick", y);
      flick = true;
      break;
    }
    await release();
  }
  await p.waitForTimeout(4100);
  await c.send("Page.stopScreencast");
  const stream = await p.evaluate(() => window.stopCapture());
  writeFileSync(dir + "/mix.webm", Buffer.from(stream, "base64"));
  const list = frames
    .map(
      ([file, time], i) =>
        "file '" +
        file +
        "'\nduration " +
        Math.max(0.001, (frames[i + 1]?.[1] ?? time + 0.1) - time),
    )
    .join("\n");
  writeFileSync(dir + "/shots.txt", list);
  writeFileSync(
    dir + "/info.json",
    JSON.stringify({ zero, frames, log, handoff }),
  );
  console.log(
    "saved",
    frames.length,
    frames[0][1] - zero,
    frames.at(-1)[1] - zero,
    errors,
  );
  const cut = log[1][1] - 5.45;
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    dir + "/shots.txt",
    "-i",
    dir + "/mix.webm",
    "-filter_complex",
    "[0:v]trim=start=" +
      Math.max(0, cut - frames[0][1]) +
      ",setpts=PTS-STARTPTS,fps=24,format=yuv420p[v];[1:a]atrim=start=" +
      Math.max(0, cut - zero) +
      ",asetpts=PTS-STARTPTS[a]",
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "19",
    "-c:a",
    "aac",
    "-shortest",
    "-movflags",
    "+faststart",
    "../review/story/" + size + ".mp4",
  ]);
  assert.equal(log.length, 8);
  assert.ok(flick);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
