import { roster } from "../data/roster.js";
// One audio clock for the score, dialogue and picture. The transport is private
// to the film so pausing it never suspends match or menu audio.
export function soundtrack(film, enabled) {
  const ctx = new AudioContext(),
    bus = ctx.createGain(),
    mix = ctx.createGain();
  mix.gain.value = enabled ? 1 : 0;
  bus.connect(mix).connect(ctx.destination);
  let start,
    closed = false;
  function note(time, hz, duration, volume, attack = 0.009, type = "sine") {
    const source = ctx.createOscillator(),
      envelope = ctx.createGain();
    source.type = type;
    source.frequency.value = hz;
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume, time + attack);
    envelope.gain.exponentialRampToValueAtTime(0.00005, time + duration);
    source.connect(envelope).connect(bus);
    source.start(time);
    source.stop(time + duration);
  }
  const load = async (cue) => {
    if (!cue.key) return null;
    try {
      const response = await fetch(
        "/story/" +
          (/^[1-8]-/.test(cue.key) ? "elite-" : "") +
          cue.key +
          ".mp3",
      );
      if (!response.ok) throw Error(cue.key);
      return await ctx.decodeAudioData(await response.arrayBuffer());
    } catch {
      return null;
    }
  };
  const ready = Promise.all(film.cues.map(load)).then((clips) => {
    if (closed) return;
    start = ctx.currentTime + 0.1;
    const finish = start + film.length;
    bus.gain.setValueAtTime(0.85, finish - 0.65);
    bus.gain.linearRampToValueAtTime(0, finish);
    // Filtered air and a slow, uneven ceiling fan.
    const air = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = air.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] =
        (Math.random() - 0.5) *
        0.125 *
        (1 + 0.22 * Math.sin((i / ctx.sampleRate) * Math.PI * 4));
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    filter.frequency.value = 850;
    noise.buffer = air;
    noise.loop = true;
    noise.connect(filter).connect(bus);
    noise.start(start);
    noise.stop(finish);
    // D minor, Bb major 7, F add 9, suspended C. A bell-like felt piano motif.
    const chords = [
      [38, 53, 57, 64],
      [34, 50, 57, 62],
      [41, 48, 55, 57],
      [36, 50, 55, 60],
    ];
    const hz = (n) => 440 * 2 ** ((n - 69) / 12);
    const r = roster[film.i];
    const motif =
      film.kind === "outro" && film.victor ? [...r.notes].reverse() : r.notes;
    motif.forEach((n, k) =>
      note(
        start +
          (film.kind === "opening" ? 22 : 0) +
          k * (0.12 + 0.016 * (film.i % 5)),
        hz(n),
        0.85,
        0.085,
        0.012,
        film.i % 2 ? "triangle" : "sine",
      ),
    );
    for (let bar = 0; bar * 3.2 < film.length; bar++) {
      const time = start + bar * 3.2,
        chord = chords[(bar + film.i) % 4];
      chord.forEach((n, i) =>
        note(
          time + i * 0.06,
          hz(n),
          4.4,
          i ? 0.038 : 0.074,
          0.5,
          i ? "sine" : "triangle",
        ),
      );
      [1, 3, 2, 1, 2].forEach((index, i) => {
        const f = hz(chord[index] + 12),
          at = time + [0, 0.8, 1.2, 2, 2.8][i];
        note(at, f, 2.3, 0.037);
        note(at, f * 2.007, 0.59, 0.01);
      });
    }
    if (film.kind === "opening") {
      for (const at of [0, 0.12, 0.24, 0.36, 0.49, 0.64, 1.02, 1.16, 1.3])
        [808, 1287, 1966, 2850].forEach((f, i) =>
          note(start + at, f, 0.82, 0.068 / (i + 1)),
        );
      for (const t of [3.1, 6.6, 8.7]) {
        note(start + t, 1780, 0.21, 0.012);
        note(start + t + 0.12, 2100, 0.19, 0.009);
      }
    }
    film.cues.forEach((cue, i) => {
      const time = start + cue.start;
      if (cue.shot === "logo") {
        [49, 98, 146.83, 293.66, 440].forEach((f, j) =>
          note(
            time + j * 0.065,
            f,
            3.9,
            0.15 / (1 + j * 0.6),
            0.055,
            "triangle",
          ),
        );
      }
      if (["player", "arrival", "ace", "salute"].includes(cue.shot)) {
        const at = time + (cue.shot === "arrival" ? cue.seconds * 0.41 : 0.15);
        [0, 0.043, 0.107].forEach((delay, j) => {
          note(
            at + delay,
            604 + j * 304,
            0.09,
            0.115 / (j + 1),
            0.001,
            "triangle",
          );
          note(at + delay, 1810 + j * 98, 0.045, 0.061 / (j + 1), 0.001);
        });
      }
      if (!clips[i]) return;
      const voice = ctx.createBufferSource();
      voice.buffer = clips[i];
      voice.connect(bus);
      const delay = i === 0 && film.kind === "opening" ? 1.45 : 0.47;
      voice.playbackRate.value = Math.max(
        1,
        voice.buffer.duration / (cue.seconds - delay - 0.18),
      );
      voice.start(time + delay);
    });
  });
  return {
    ready,
    time: () =>
      start === undefined ? 0 : Math.max(0, ctx.currentTime - start),
    play: () => ctx.resume(),
    pause: () => ctx.suspend(),
    close() {
      closed = true;
      void ctx.close();
    },
  };
}
