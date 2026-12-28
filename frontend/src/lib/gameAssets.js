// Keep decoded images available across menu changes and rematches.
const images = new Map();
export function withDeadline(job, ms = 8000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Asset timed out")), ms);
  });
  return Promise.race([job, timeout]).finally(() => clearTimeout(timer));
}

export function loadImage(src) {
  if (!images.has(src)) {
    const image = new Image();
    const loaded = new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = src;
    });
    const job = withDeadline(loaded.then(() => image.decode?.()).then(() => image))
      .catch(error => {
        images.delete(src);
        throw error;
      });
    images.set(src, job);
  }
  return images.get(src);
}

export const mobileMaps = matchMedia("(pointer:coarse)").matches || innerWidth < 700;
export const mapURL = name => "/materials/" + (mobileMaps ? "mobile/" : "") + name + ".jpg";

const fonts = ["400 34px Anton", "600 15px Barlow", '800 21px "Barlow Condensed"'];
export function startupAssets() {
  const paths = [
    ...["grain", "fibre", "varnish"].map(mapURL),
    "/art/elite.png", "/art/1.webp", "/art/2.webp", "/art/4.webp",
    ...Array.from({length:11}, (_, i) => "/faces/" + i + ".webp"),
  ];
  return [
    ...paths.map(loadImage),
    ...fonts.map(font => withDeadline(Promise.resolve().then(() => document.fonts?.load(font)))),
  ];
}

export function trackAssets(jobs, report) {
  let loaded = 0, failures = 0, active = true;
  const total = jobs.length;
  function update() {
    if (active) report({loaded, total, failures, ready: loaded === total});
  }
  update();
  for (const job of jobs) {
    job.catch(() => { failures++; }).then(() => {
      loaded++;
      update();
    });
  }
  return () => { active = false; };
}
