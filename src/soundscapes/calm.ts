// Calm: an original piece for felt piano and strings, a very slow waltz in A flat. It is written down here as chords and
// melodies, but put together afresh each time round: other sections in another order and key, notes left out or answered an
// octave up, never quite the same timing. After each time round it rests, with only the echo left.
import { between, DARK_RATE, ease, fft, pick, soften, type Job, type Stage } from "./kit";

type Sound = Float32Array<ArrayBuffer>;
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// ------------------------------------------------------------ the music

/** seconds per beat; three beats to a bar */
const BEAT = 1.04;
/** a bar's harmony: the bass note, then the notes above it (MIDI numbers) */
type Bar = readonly [bass: number, ...upper: number[]];
/** a melody note: the beat it falls on (from the start of the section), the note, how firmly it is played */
type Tune = readonly (readonly [beat: number, note: number, touch: number])[];

const VERSE: Bar[] = [
  [44, 51, 55, 60], [43, 51, 58, 63], [41, 51, 56, 60], [37, 53, 56, 60],
  [36, 51, 56, 60], [37, 53, 56, 63], [34, 53, 56, 61], [39, 49, 56, 58],
];
const LIFT: Bar[] = [
  [37, 53, 56, 60], [39, 55, 58, 63], [36, 51, 55, 58], [41, 51, 56, 60],
  [37, 53, 56, 60], [36, 51, 56, 63], [34, 53, 56, 61], [39, 53, 56, 58],
];
const SWELL: Bar[] = [
  [41, 51, 56, 60], [37, 53, 56, 60], [44, 51, 60, 63], [43, 51, 58, 62],
  [41, 51, 56, 60], [37, 53, 56, 65], [34, 53, 56, 61], [39, 53, 56, 61],
];
const OPENING: Bar[] = [[44, 51, 58, 60], [37, 53, 56, 60], [44, 51, 55, 60], [39, 49, 56, 58]];
const CLOSING: Bar[] = [[44, 51, 58, 60], [44, 53, 56, 61], [44, 51, 58, 60], [44, 51, 56, 63]];

const VERSE_1: Tune = [
  [1, 75, 0.5], [2, 72, 0.4], [3, 70, 0.46], [7, 68, 0.36], [8, 72, 0.44], [9, 75, 0.54], [11, 77, 0.38],
  [12, 75, 0.46], [14, 72, 0.4], [15, 77, 0.56], [16.5, 75, 0.4], [18, 73, 0.46], [19, 72, 0.38], [21, 70, 0.42],
];
const VERSE_2: Tune = [
  [0, 72, 0.4], [1, 75, 0.46], [2, 79, 0.54], [3, 77, 0.46], [4, 75, 0.4], [7, 72, 0.38], [8, 75, 0.46],
  [9, 80, 0.58], [10.5, 79, 0.44], [11, 75, 0.38], [12, 72, 0.4], [15, 73, 0.42], [16, 75, 0.46], [17, 77, 0.5],
  [18, 75, 0.44], [19, 73, 0.38], [20, 72, 0.36], [21, 70, 0.4], [22.5, 68, 0.3],
];
const LIFT_1: Tune = [
  [0, 77, 0.5], [1, 80, 0.54], [2, 84, 0.6], [3, 82, 0.54], [5, 79, 0.42], [6, 79, 0.44], [7, 77, 0.38], [8, 75, 0.42],
  [9, 80, 0.5], [11, 75, 0.38], [12, 77, 0.5], [13, 80, 0.54], [14, 84, 0.6], [15, 87, 0.64], [16.5, 84, 0.46], [17, 80, 0.42],
  [18, 82, 0.5], [19, 80, 0.44], [20, 77, 0.4], [21, 75, 0.42], [22, 73, 0.34],
];
const SWELL_1: Tune = [
  [0, 80, 0.62], [2, 79, 0.48], [3, 84, 0.68], [5, 80, 0.48], [6, 87, 0.74], [7.5, 84, 0.54], [8, 82, 0.5],
  [9, 82, 0.64], [11, 79, 0.48], [12, 80, 0.66], [13, 84, 0.62], [14, 87, 0.68], [15, 89, 0.78], [17, 87, 0.56],
  [18, 84, 0.6], [19.5, 82, 0.48], [20, 80, 0.46], [21, 82, 0.5], [23, 79, 0.34],
];
const CLOSING_1: Tune = [[1, 75, 0.36], [2, 72, 0.3], [4, 77, 0.34], [5, 73, 0.28], [7, 72, 0.32], [9.5, 80, 0.26], [10.5, 87, 0.2]];

/** how the left hand plays: a chord let ring, a slow sway of bass and chord, or a gentle run up and down */
type Hand = "still" | "sway" | "flow";
interface Section {
  bars: Bar[];
  tune?: Tune;
  hand: Hand;
  /** how much the strings are there, at its start and at its end (0..1) */
  strings: [number, number];
  /** how often a melody note is left out */
  sparse?: number;
}
const open: Section = { bars: OPENING, hand: "still", strings: [0, 0.35] };
const verse1: Section = { bars: VERSE, tune: VERSE_1, hand: "sway", strings: [0.3, 0.42] };
const verse2: Section = { bars: VERSE, tune: VERSE_2, hand: "sway", strings: [0.4, 0.5] };
const alone: Section = { bars: VERSE, tune: VERSE_1, hand: "still", strings: [0.12, 0.3], sparse: 0.25 };
const lift: Section = { bars: LIFT, tune: LIFT_1, hand: "sway", strings: [0.45, 0.66] };
const swell: Section = { bars: SWELL, tune: SWELL_1, hand: "flow", strings: [0.62, 1] };
const breath: Section = { bars: OPENING.slice(0, 2), hand: "still", strings: [0.3, 0.3] };
const close: Section = { bars: CLOSING, tune: CLOSING_1, hand: "still", strings: [0.4, 0] };

/** the ways the piece can go. The swell only comes once in each, late, so that it is worth waiting for */
const FORMS: Section[][] = [
  [open, verse1, verse2, breath, lift, swell, close],
  [open, alone, lift, verse2, swell, close],
  [open, verse2, breath, alone, lift, swell, breath, close],
  [open, verse1, lift, close],
];
/** the key it is in each time round (semitones up or down) */
const KEYS = [0, -3, 2, -1];

// ------------------------------------------------------------ the instruments

/** one soft note of a felt-covered piano: two strings a hair apart, highs that die first, the hammer's thump under it */
function* feltNote(rate: number, midi: number): Job<Sound> {
  const f0 = hz(midi), long = Math.min(7.5, 4.2 * Math.pow(2, (60 - midi) / 26)), out = new Float32Array(Math.ceil(long * 1.15 * rate));
  const stiff = 0.00028 * Math.pow(2, (midi - 60) / 18);
  for (let n = 1; n < 40; n++) {
    const f = f0 * n * Math.sqrt(1 + stiff * n * n);
    // felt takes the edge off: little is left above 2 kHz. (The hammer strikes an eighth of the way along the string)
    const loud = Math.pow(n, -1.05) * Math.exp(-f / 950) * (0.25 + 0.75 * Math.abs(Math.sin((Math.PI * n) / 8.2)));
    if (f > 5200 || loud < 0.0012) break;
    for (const [part, cents, ring] of [[0.68, -0.35, 0.17], [0.32, 0.45, 0.42]]) {
      const w = (2 * Math.PI * f * Math.pow(2, cents / 1200)) / rate, tau = (long * ring) / (1 + 0.32 * (n - 1));
      const k = Math.exp(-1 / (tau * rate)), re = Math.cos(w) * k, im = Math.sin(w) * k;
      const stop = Math.min(out.length, Math.ceil(tau * 7.5 * rate));
      let x = 0, y = loud * part;
      for (let i = 0; i < stop; i++) {
        out[i] += x;
        const nx = x * re + y * im;
        y = y * re - x * im;
        x = nx;
      }
      yield;
    }
  }
  let thump = 0, slow = 0;
  for (let i = 0; i < rate * 0.12; i++) {
    thump += ((Math.random() * 2 - 1) - thump) * 0.05;
    slow += (thump - slow) * 0.012;
    out[i] += (thump - slow) * 0.24 * Math.exp(-i / (0.02 * rate));
  }
  return soften(out, rate, 0.007, 0.25);
}

/**
 * A string section holding one note, as a loop of about 5 s without a seam: each overtone is spread over a narrow band, as
 * when many players are never quite in tune with each other, and the whole is turned into sound in one go. (The "PADsynth" way.)
 */
function* strings(rate: number, midi: number): Job<Sound> {
  const n = 1 << 17, re = new Float32Array(n), im = new Float32Array(n), f0 = hz(midi), bin = rate / n;
  for (let h = 1; h * f0 < 4200; h++) {
    const f = h * f0, wide = Math.max(bin, f * 0.0085), loud = Math.pow(h, -1.25) * Math.exp(-f / 1900) * (h % 2 ? 1 : 0.8);
    for (let i = Math.floor((f - wide * 3) / bin); i <= (f + wide * 3) / bin; i++) {
      const d = (i * bin - f) / wide, a = (loud * Math.exp(-d * d)) / Math.sqrt(wide), ph = Math.random() * 2 * Math.PI;
      re[i] += a * Math.cos(ph);
      im[i] += a * Math.sin(ph);
    }
  }
  yield;
  yield* fft(re, im);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += re[i] * re[i];
  const k = 0.1 / Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) re[i] *= k;
  return re;
}

/** the echo of a large, soft room: noise dying away over a few seconds, its highs first */
function* room(ctx: BaseAudioContext, seconds: number): Job<AudioBuffer> {
  const rate = ctx.sampleRate, n = Math.ceil(seconds * rate), b = ctx.createBuffer(2, n, rate), lead = 0.022 * rate;
  for (let c = 0; c < 2; c++) {
    const x = b.getChannelData(c);
    let y = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, dull = Math.min(1, ((0.34 * Math.exp(-t * 1.5) + 0.05) * 48000) / rate);
      y += (Math.random() * 2 - 1 - y) * dull;
      z += (y - z) * dull;
      x[i] = i < lead ? 0 : (z * Math.exp((-6.2 * t) / seconds) * ease(0, 0.03, t - 0.022)) / Math.sqrt(dull);
      if (i % 16384 === 0) yield;
    }
  }
  return b;
}

/** a sound at several pitches, each used for the notes nearest to it */
class Keys {
  private readonly made: [midi: number, buffer: AudioBuffer][] = [];
  add(midi: number, buffer: AudioBuffer) {
    this.made.push([midi, buffer]);
  }
  near(midi: number): { buffer: AudioBuffer; speed: number } {
    const [m, buffer] = this.made.reduce((a, b) => (Math.abs(b[0] - midi) < Math.abs(a[0] - midi) ? b : a));
    return { buffer, speed: Math.pow(2, (midi - m) / 12) };
  }
}

// ------------------------------------------------------------ playing it

export function* calm(s: Stage): Job {
  const { ctx } = s;
  const piano = new Keys(), section = new Keys();
  for (let m = 31; m <= 91; m += 4) {
    const x = yield* feltNote(DARK_RATE, m), b = ctx.createBuffer(1, x.length, DARK_RATE);
    b.copyToChannel(x, 0);
    piano.add(m, b);
  }
  for (let m = 38; m <= 86; m += 8) {
    const x = yield* strings(DARK_RATE, m), b = ctx.createBuffer(2, x.length, DARK_RATE), half = x.length / 2;
    // (each ear hears another part of the same loop: a whole section sitting side by side)
    b.copyToChannel(x, 0);
    b.copyToChannel(x.slice(half), 1);
    b.copyToChannel(x.slice(0, half), 1, half);
    section.add(m, b);
  }
  const echo = ctx.createConvolver();
  echo.buffer = yield* room(ctx, 3);
  echo.connect(s.gain(0.5));
  const pianoOut = s.gain(1), send = s.gain(0.55, echo);
  // the strings open up as they grow: brighter as well as louder
  const bow = s.filter("lowpass", 700, 0.3), bowSend = s.gain(0.7, echo);
  bow.connect(bowSend);

  /** one piano note: high ones to the right, as when you sit at it, low ones only a little left. Softly played ones are darker */
  const strike = (t: number, midi: number, touch: number) => {
    const { buffer, speed } = piano.near(midi);
    const pan = ctx.createStereoPanner(), tone = ctx.createBiquadFilter(), g = ctx.createGain(), src = ctx.createBufferSource();
    pan.pan.value = Math.min(0.4, Math.max(-0.16, (midi - 60) / 70));
    tone.type = "lowpass";
    tone.frequency.value = 500 + 4200 * touch * touch;
    tone.Q.value = 0.3;
    g.gain.value = 0.62 * Math.pow(touch, 1.35);
    src.buffer = buffer;
    src.playbackRate.value = speed;
    src.connect(tone).connect(g).connect(pan);
    pan.connect(pianoOut);
    pan.connect(send);
    src.start(t);
    s.own(src, tone, g, pan);
  };
  /** the strings hold a note from `t` for `len` seconds, easing in and out so that one chord melts into the next */
  const bowNote = (t: number, len: number, midi: number, loud: number) => {
    const { buffer, speed } = section.near(midi), src = ctx.createBufferSource(), g = ctx.createGain();
    const rise = Math.min(2.4, len * 0.5), fall = 3.2;
    g.gain.setValueAtTime(0, t);
    for (let i = 1; i <= 8; i++) g.gain.linearRampToValueAtTime(loud * ease(0, 1, i / 8), t + (rise * i) / 8);
    g.gain.setValueAtTime(loud, t + len);
    for (let i = 1; i <= 8; i++) g.gain.linearRampToValueAtTime(loud * (1 - ease(0, 1, i / 8)), t + len + (fall * i) / 8);
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = speed * Math.pow(2, between(-3, 3) / 1200);
    src.connect(g).connect(bow);
    src.start(t, Math.random() * 5);
    src.stop(t + len + fall + 0.1);
    s.own(src, g);
  };

  /** a bar with everything in it. `at` turns a beat within the bar into a time */
  const playBar = (part: Section, i: number, key: number, at: (beat: number) => number) => {
    const [bass, ...upper] = part.bars[i], k = part.bars.length > 1 ? i / (part.bars.length - 1) : 0;
    const level = part.strings[0] + (part.strings[1] - part.strings[0]) * k, soft = 0.3 + 0.16 * level;
    const human = () => between(-0.012, 0.018);
    // left hand
    strike(at(0) + human(), bass + key, soft + 0.08);
    if (part.hand === "still") upper.forEach((m, j) => strike(at(0) + 0.07 + j * between(0.06, 0.1), m + key, soft * between(0.8, 0.95)));
    else if (part.hand === "sway") {
      for (const m of upper.slice(0, 2)) strike(at(1) + human(), m + key, soft * between(0.78, 0.9));
      if (Math.random() < 0.8) strike(at(2) + human(), upper[2] + key, soft * between(0.7, 0.85));
    } else {
      [upper[0], upper[1], upper[2], upper[1], upper[0]].forEach((m, j) => strike(at(0.5 + j * 0.5) + human(), m + key, soft * between(0.72, 0.88)));
    }
    // right hand
    for (const [beat, note, touch] of part.tune ?? []) {
      const b = beat - i * 3;
      if (b < 0 || b >= 3) continue;
      if (b % 1 !== 0 || touch < 0.5) if (Math.random() < (part.sparse ?? 0.07)) continue;
      const t = at(b) + between(0, 0.03), firm = touch * between(0.93, 1.05);
      strike(t, note + key, firm);
      if (level > 0.8) strike(t + 0.012, note + key - 12, firm * 0.66); // (in octaves at the height of the swell)
      else if (touch >= 0.5 && Math.random() < 0.13) strike(t + BEAT * 1.5, note + key + 12, 0.24); // (a faint answer from above)
    }
    // strings: the chord an octave apart, and as the swell nears its top a high, held line over everything
    if (level > 0.02) {
      const t = at(0), len = at(3) - t, loud = 0.42 * Math.pow(level, 1.2);
      bowNote(t, len, bass + 12 + key, loud * 0.9);
      for (const m of upper) bowNote(t + between(0, 0.15), len, m + key, loud * 0.62);
      if (level > 0.6) bowNote(t, len, upper[1] + 12 + key, loud * 0.5 * ease(0.55, 0.9, level));
      if (level > 0.75) bowNote(t, len, upper[1] + 24 + key, loud * 0.26 * ease(0.7, 1, level));
      bow.frequency.setTargetAtTime(480 + 1900 * level * level, t, 1.6);
    }
  };

  let form = FORMS[0], turn = 0, part = 0, bar = 0;
  s.every(0.4, (t) => {
    const now = form[part], last = bar === now.bars.length - 1;
    // the end of each section slows a little, like a breath before the next
    const beat = BEAT * between(0.985, 1.02) * (now.strings[1] > 0.9 ? 0.93 : 1), drag = last ? 0.16 : 0;
    const at = (b: number) => t + beat * (b + (drag * b * b) / 3);
    playBar(now, bar, KEYS[turn % KEYS.length], at);
    if (!last) return bar++, at(3);
    bar = 0;
    if (++part < form.length) return at(3);
    part = 0;
    turn++;
    form = pick(FORMS.filter((f) => f !== form));
    return at(3) + between(7, 13);
  });
}
