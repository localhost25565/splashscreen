// The soundscapes a player can pick in Settings → Sound, and the player that prepares them and fades from one to the next.
// Calm is music made in code. The others are real recordings (recording.ts), each downloaded when it is first picked.
import type { IconName } from "#ui/icons";
import { calm } from "./calm";
import { Stage, type Job } from "./kit";
import { recording } from "./recording";
import fire from "./recordings/fire.mp3";
import ocean from "./recordings/ocean.mp3";
import quiet from "./recordings/quiet.mp3";
import rain from "./recordings/rain.mp3";
import stream from "./recordings/stream.mp3";

interface Soundscape {
  name: string;
  icon: IconName;
  /** what you hear, and what it is good for (under the picker) */
  about: string;
  make: (s: Stage) => Job | Promise<Job>;
  /** brings them all to the same loudness (measured) */
  level: number;
}

export const SOUNDSCAPES = {
  calm: { name: "Calm", icon: "music", about: "Soft piano and warm strings. Good for winding down.", make: calm, level: 2.55 },
  ocean: {
    name: "Ocean", icon: "ocean", about: "Waves washing over a sandy beach. Good for falling asleep.", level: 30.4,
    make: recording({ file: ocean, parts: [[0.372, 64.972]], melt: 4, low: 35 }),
  },
  rain: {
    name: "Rain", icon: "rain", about: "Light rain on fallen leaves. Good for blocking street noise.", level: 30.7,
    make: recording({ file: rain, parts: [[0.352, 18.852], [19.592, 42.092]], melt: 3, low: 60, wide: true, peak: 0.06 }),
  },
  stream: {
    name: "Stream", icon: "stream", about: "A gentle stream over stones. Good for studying and covering voices.", level: 4.8,
    make: recording({ file: stream, parts: [[0.372, 14.072], [14.784, 49.184]], melt: 3, low: 60 }),
  },
  quiet: {
    name: "Quiet Night", icon: "moon", about: "One cricket in the still night air. Good for light sleepers.", level: 72.6,
    make: recording({ file: quiet, parts: [[0.359, 23.999]], melt: 2.5, low: 110, hum: [643, 702] }),
  },
  fire: {
    name: "Fire", icon: "flame", about: "A campfire, crackling and popping. Good for getting cozy.", level: 48,
    make: recording({ file: fire, parts: [[0.366, 63.966]], melt: 3, low: 40, peak: 0.032 }),
  },
} as const satisfies Record<string, Soundscape>;

export type SoundscapeId = keyof typeof SOUNDSCAPES;
export const SOUNDSCAPE_IDS = Object.keys(SOUNDSCAPES) as SoundscapeId[];
export const isSoundscape = (v: unknown): v is SoundscapeId => typeof v === "string" && Object.hasOwn(SOUNDSCAPES, v);

/** how long the player works on a new soundscape before it lets the game draw again (ms) */
const SLICE = 4;
/** the crossfade from one to the next, and how long the first one takes to come in (seconds) */
const CROSSFADE = 2.5, FADE_IN = 1.5;
/** sounds are lined up this far ahead (seconds) */
const AHEAD = 1.2;
/** without a connection, try again after this long (ms) */
const RETRY = 15000;

export class SoundscapePlayer {
  private wanted: SoundscapeId | null = null;
  private on: { id: SoundscapeId; stage: Stage } | null = null;
  /** goes up with every change of mind, so work on a soundscape nobody wants any more stops */
  private turn = 0;

  constructor(private readonly ctx: BaseAudioContext, private readonly to: AudioNode) {}

  /** change to a soundscape, or to none. The one playing carries on until the new one is ready */
  play(id: SoundscapeId | null) {
    if (id === this.wanted) return;
    this.wanted = id;
    const turn = ++this.turn;
    if (id === null) {
      this.on?.stage.end(1.2);
      this.on = null;
      return;
    }
    if (this.on?.id === id) return; // back to the one still playing
    void this.prepare(id, turn);
  }

  /** get a soundscape ready bit by bit, then fade over to it */
  private async prepare(id: SoundscapeId, turn: number) {
    const stage = new Stage(this.ctx, this.to);
    let job: Job;
    try {
      job = await SOUNDSCAPES[id].make(stage);
    } catch {
      // it can't be downloaded now: what is playing carries on. If nothing is, Calm fills in, which needs no download
      stage.end(0);
      if (turn !== this.turn) return;
      if (!this.on) void this.prepare("calm", turn);
      setTimeout(() => turn === this.turn && void this.prepare(id, turn), RETRY);
      return;
    }
    const work = () => {
      if (turn !== this.turn) return stage.end(0);
      const stop = performance.now() + SLICE;
      while (performance.now() < stop) {
        if (!job.next().done) continue;
        stage.fade(SOUNDSCAPES[id].level, this.on ? CROSSFADE : FADE_IN, 0);
        this.on?.stage.end(CROSSFADE);
        this.on = { id, stage };
        stage.run(this.ctx.currentTime + AHEAD);
        return;
      }
      setTimeout(work);
    };
    work();
  }

  /** call a few times a second: lines up what comes next */
  tick() {
    this.on?.stage.run(this.ctx.currentTime + AHEAD);
  }
}
