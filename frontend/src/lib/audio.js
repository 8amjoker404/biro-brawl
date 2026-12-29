let audio;
// Each transient excites several short, inharmonic barrel resonances.
// [delay in ms, body frequency, decay in ms, level]
const sounds = {
  bell: [
    [0, 830, 155, 0.65], [1, 1730, 112, 0.38],
    [134, 830, 152, 0.54], [135, 1730, 104, 0.32],
  ],
  stamp: [
    [0, 185, 22, 1],
    [8, 452, 12, 0.7],
    [81, 1450, 21, 0.55],
    [145, 2180, 18, 0.4],
  ],
  button: [
    [0, 1180, 7, 0.55],
    [35, 1840, 9, 0.75],
    [43, 720, 6, 0.25],
  ],
  grip: [[0, 840, 7, 0.38]],
  flick: [
    [0, 670, 8, 0.8],
    [9, 1660, 11, 0.6],
  ],
  clash: [
    [0, 1250, 12, 1],
    [4, 2010, 9, 0.65],
    [19, 830, 6, 0.22],
  ],
  floor: [
    [0, 340, 19, 0.85],
    [11, 910, 11, 0.65],
    [30, 1340, 6, 0.25],
  ],
  win: [
    [0, 1250, 9, 0.6],
    [45, 1920, 12, 0.72],
    [118, 1540, 9, 0.5],
    [158, 2130, 12, 0.64],
  ],
};
export function penSound(event, strength = 1, pen) {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  const rate = audio.sampleRate;
  const buffer = audio.createBuffer(1, Math.ceil(rate * (event === "bell" ? 0.95 : 0.24)), rate);
  const samples = buffer.getChannelData(0);
  const wood = pen?.type === "wooden pencil";
  const metal = pen?.style === 6 || pen?.wrap === "copper";
  const pitch = (0.96 + Math.random() * 0.08) * (metal ? 1.42 : wood ? 0.62 : 1)
    * (pen ? Math.sqrt(13 / pen.mass) : 1);
  const resonance = metal ? 2.3 : wood ? 0.62 : 1;
  for (const [delay, hz, decay, level] of sounds[event]) {
    const start = Math.round((delay * rate) / 1000);
    let prev = 0;
    for (let i = 0; i < rate * decay * resonance * 0.005 && start + i < samples.length; i++) {
      const t = i / rate,
        phase = t * hz * pitch * 2 * Math.PI;
      const noise = Math.random() * 2 - 1;
      const snap = (noise - prev) * Math.exp(-t * 680);
      prev = noise;
      const tone =
        Math.sin(phase) +
        0.51 * Math.sin(phase * 2.34) +
        0.26 * Math.sin(phase * 3.77);
      samples[start + i] +=
        level * (0.24 * tone + (wood ? 0.55 : metal ? 0.12 : 0.32) * snap) * Math.exp((-1000 * t) / (decay * resonance));
    }
  }
  const source = audio.createBufferSource(),
    gain = audio.createGain();
  gain.gain.value = Math.min(1, Math.max(0.14, strength)) * 0.68;
  source.buffer = buffer;
  source.connect(gain).connect(audio.destination);
  source.start();
}
