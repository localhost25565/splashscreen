// Where a seahorse can hold on with its tail: the free stems of a coral or a plant (each model lists its own), and for each
// the side a seahorse can stand on without its body running into the rest. In the model's own space.
import { Vector3 } from "three";
import type { V3 } from "#models/critters/kit";

/** a branch or a blade: from its root to its tip, and half its thickness. `hold`: a tail can go round it */
export interface Stem {
  from: V3;
  to: V3;
  r: number;
  hold: boolean;
}
/** a spot to hold on to: where on the stem, which way it runs (up), half its thickness, and where the body stands (level, away from the stem) */
export interface Grip {
  at: Vector3;
  up: Vector3;
  r: number;
  out: Vector3;
}

/** how near two line pieces come to each other (checked at points along the first: close enough here) */
function apart(a: Vector3, b: Vector3, s: Stem) {
  const p = new Vector3(), f = new Vector3(...s.from), d = new Vector3(...s.to).sub(f), l = d.lengthSq();
  let best = Infinity;
  for (let i = 0; i <= 6; i++) {
    p.lerpVectors(a, b, i / 6);
    const t = Math.min(1, Math.max(0, p.clone().sub(f).dot(d) / l));
    best = Math.min(best, p.distanceTo(f.clone().addScaledVector(d, t)));
  }
  return best - s.r;
}

/** the best spots on these stems, for a grown seahorse (15 cm) */
export function gripsOn(stems: Stem[]): Grip[] {
  const found: { g: Grip; room: number }[] = [];
  for (const s of stems) {
    if (!s.hold) continue;
    const a = new Vector3(...s.from), b = new Vector3(...s.to), up = b.clone().sub(a);
    if (up.y < 0) up.negate();
    const len = up.length();
    up.normalize();
    const at = a.lerp(b, len > 0.35 ? 0.55 : 0.45);
    let best: { g: Grip; room: number } | null = null;
    for (let i = 0; i < 16; i++) {
      const h = (i / 16) * Math.PI * 2, out = new Vector3(Math.sin(h), 0, Math.cos(h));
      // its trunk stands beside the stem, its head reaches back over it
      const foot = at.clone().addScaledVector(out, 0.22).add(new Vector3(0, 0.25, 0)), neck = foot.clone().addScaledVector(out, 0.06).add(new Vector3(0, 0.45, 0)), snout = neck.clone().addScaledVector(out, -0.27).add(new Vector3(0, -0.12, 0));
      let room = 1;
      for (const o of stems) room = Math.min(room, apart(foot, neck, o) - (o === s ? 0.06 : 0.1), apart(neck, snout, o) - 0.04);
      if (!best || room > best.room) best = { g: { at, up, r: s.r, out }, room };
    }
    found.push(best!);
  }
  found.sort((p, q) => q.room - p.room);
  const free = found.filter((f) => f.room > 0);
  return (free.length >= 3 ? free : found.slice(0, 3)).map((f) => f.g);
}
