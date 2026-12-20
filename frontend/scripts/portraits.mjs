import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(process.env.GAME_URL || "http://localhost:5173");
  for (let i = 0; i < 11; i++) {
    const url = await page.evaluate(async (i) => {
      const { createCharacter } = await import("/src/scenes/character.js");
      const c = document.createElement("canvas");
      c.width = c.height = 420;
      const model = createCharacter(c, i, true);
      const image = c.toDataURL("image/webp", 0.96);
      model.dispose();
      return image;
    }, i);
    await writeFile(
      "public/faces/" + i + ".webp",
      Buffer.from(url.split(",")[1], "base64"),
    );
  }
} finally {
  await browser.close();
}
