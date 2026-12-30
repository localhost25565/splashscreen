// The tools the soundscapes share, and the stage each one plays on.
//
// Preparing one is written as a generator that `yield`s often, so the player can do a few milliseconds of it at a time and the
// tank never stutters.

/** work done a little at a time, with a result at the end */
export type Job<T = void> = Generator<void, T>;
export type Sound = Float32Array<ArrayBuffer>;

/** strings and piano have nothing up high, so they are made at this rate to save memory */
export const DARK_RATE = 24000;

export const between = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** in-place FFT (radix 2), a little at a time */
export function* fft(re: Sound, im: Sound): Job {
  const n = re.length, cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
  for (let k = 0; k < n / 2; k++) {
    cos[k] = Math.cos((2 * Math.PI * k) / n);
    sin[k] = Math.sin((2 * Math.PI * k) / n);
    if (k % 16384 === 0) yield;
  }
  for (let i = 1, j = 0; i < n; i++) {
    if (i % 32768 === 0) yield;
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  yield;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) {
      if (i % 32768 === 0) yield;
      for (let from = 0; from < half; from += 32768) {
        for (let k = from; k < Math.min(half, from + 32768); k++) {
          const a = i + k, b = a + half, c = cos[k * step], d = sin[k * step];
          const x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c;
          re[b] = re[a] - x;
          im[b] = im[a] - y;
          re[a] += x;
          im[a] += y;
        }
        if (half > 32768) yield;
      }
    }
    yield;
  }
}

/** round off the very start and end, so nothing clicks */
export function soften(x: Sound, rate: number, attack: number, release = 0.002): Sound {
  const a = Math.min(x.length, Math.ceil(attack * rate)), b = Math.min(x.length, Math.ceil(release * rate));
  for (let i = 0; i < a; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
  for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
  return x;
}

/** where one soundscape plays: its loops, its now-and-then sounds and its own volume, all of which go when it ends */
export class Stage {
  readonly out: GainNode;
  /** the sample rate its sounds are made at */
  readonly rate: number;
  private readonly playing = new Set<AudioScheduledSourceNode>();
  private readonly tracks: { next: number; play: (t: number) => number }[] = [];

  constructor(readonly ctx: BaseAudioContext, to: AudioNode) {
    this.rate = Math.min(48000, ctx.sampleRate);
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(to);
  }

  private hold(src: AudioScheduledSourceNode, ...after: AudioNode[]) {
    this.playing.add(src);
    src.onended = () => {
      this.playing.delete(src);
      for (const n of [src, ...after]) n.disconnect();
    };
  }

  gain(value: number, to: AudioNode = this.out): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }

  filter(type: BiquadFilterType, freq: number, q: number, to: AudioNode = this.out): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    return f;
  }

  /** play a sound round and round, beginning `from` seconds into it */
  loop(sound: AudioBuffer, from: number, to: AudioNode = this.out) {
    const src = this.ctx.createBufferSource();
    src.buffer = sound;
    src.loop = true;
    src.connect(to);
    src.start(this.ctx.currentTime, from);
    this.hold(src);
  }

  /** any other source (it is stopped with the rest) */
  own(src: AudioScheduledSourceNode, ...after: AudioNode[]) {
    this.hold(src, ...after);
  }

  /** something that keeps happening: `play` starts it at the time it is given and returns the time of the next one */
  every(first: number, play: (t: number) => number) {
    this.tracks.push({ next: this.ctx.currentTime + first, play });
  }

  /** line up everything that starts before `until` */
  run(until: number) {
    const now = this.ctx.currentTime;
    for (const t of this.tracks) {
      // (after a long hitch, go on from now rather than cramming in all that was missed)
      if (t.next < now) t.next = now + 0.1;
      while (t.next < until) t.next = Math.max(t.next + 0.01, t.play(t.next));
    }
  }

  /** move its volume to `to` over `seconds`, along a curve that keeps a crossfade level */
  fade(to: number, seconds: number, from = this.out.gain.value) {
    const t = this.ctx.currentTime, g = this.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(from, t);
    for (let i = 1; i <= 16; i++) {
      const k = ((i / 16) * Math.PI) / 2;
      g.linearRampToValueAtTime(to > from ? from + (to - from) * Math.sin(k) : to + (from - to) * Math.cos(k), t + (seconds * i) / 16);
    }
  }

  /** fade out and take everything down */
  end(seconds: number) {
    this.tracks.length = 0;
    this.fade(0, seconds);
    const at = this.ctx.currentTime + seconds + 0.05;
    for (const s of this.playing) {
      try {
        s.stop(at);
      } catch {
        /* already over */
      }
    }
    setTimeout(() => this.out.disconnect(), (seconds + 1) * 1000);
  }
}

/** 0 → 1 between a and b, eased at both ends */
export const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
