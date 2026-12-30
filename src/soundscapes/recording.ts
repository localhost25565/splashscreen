// The nature sounds: real recordings, trimmed to their best stretch and joined to themselves, so they go round and round
// without a seam. Where each one comes from, and its license: wiki/graphics-sound-ui.md (Sources).
import type { Job, Stage } from "./kit";

interface Recording {
  /** the address of the sound file */
  file: string;
  /** the stretches of it to play (seconds). Each melts into the next, and the last one into the first */
  parts: readonly (readonly [from: number, to: number])[];
  /** how long they take to melt together (seconds) */
  melt: number;
  /** what lies below this is wind, handling or traffic, and is left out (Hz) */
  low: number;
  /** a steady hum to take out (Hz) */
  hum?: readonly number[];
  /** anything louder than this is held back (0..1 in the file), so a sudden pop never startles */
  peak?: number;
  /** recorded with one microphone: played as two, half a loop apart, one towards each ear */
  wide?: boolean;
}

/** a soundscape that plays a recording. The file is only fetched when it is first picked */
export const recording = (r: Recording) => async (s: Stage): Promise<Job> => {
  const res = await fetch(r.file);
  if (!res.ok) throw new Error(`${r.file}: ${res.status}`);
  const bytes = await res.arrayBuffer();
  // (with callbacks: older versions of Safari give no promise)
  const take = await new Promise<AudioBuffer>((done, failed) => void s.ctx.decodeAudioData(bytes, done, failed)?.catch(failed));
  return play(s, r, take);
};

function* play(s: Stage, r: Recording, take: AudioBuffer): Job {
  const loop = yield* join(r, take), start = Math.random() * loop.duration;
  let to: AudioNode = s.filter("highpass", r.low, 0.7);
  for (const hz of r.hum ?? []) to = s.filter("notch", hz, 12, to);
  if (!r.wide) return s.loop(loop, start, to);
  for (const side of [-1, 1]) {
    const pan = s.ctx.createStereoPanner();
    pan.pan.value = side * 0.75;
    pan.connect(to);
    s.loop(loop, (start + (side > 0 ? loop.duration / 2 : 0)) % loop.duration, pan);
  }
}

/** lay the stretches end to end in a ring, overlapping by `melt`: one fades out as the next fades in, equally loud all along */
function* join({ parts, melt, peak, wide }: Recording, take: AudioBuffer): Job<AudioBuffer> {
  const rate = take.sampleRate, over = Math.round(melt * rate);
  const cuts = parts.map(([a, b]) => [Math.round(a * rate), Math.min(take.length, Math.round(b * rate))]);
  const length = cuts.reduce((sum, [a, b]) => sum + b - a - over, 0);
  const ring = new AudioBuffer({ numberOfChannels: wide ? 1 : take.numberOfChannels, length, sampleRate: rate });
  for (let c = 0; c < ring.numberOfChannels; c++) {
    const from = take.getChannelData(c), to = ring.getChannelData(c);
    let at = 0;
    for (const [a, b] of cuts) {
      const n = b - a;
      for (let i = 0; i < n; i++) {
        const edge = Math.min(i, n - 1 - i);
        let v = from[a + i];
        if (peak && Math.abs(v) > peak) v = Math.sign(v) * peak * (1 + 0.5 * Math.tanh((Math.abs(v) / peak - 1) * 2));
        to[(at + i) % length] += edge < over ? v * Math.sin((((edge + 0.5) / over) * Math.PI) / 2) : v;
        if (i % 65536 === 0) yield;
      }
      at += n - over;
    }
  }
  return ring;
}
