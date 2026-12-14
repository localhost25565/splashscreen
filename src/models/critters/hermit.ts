// Scarlet reef hermit crab (Paguristes cadenati), after photos: a small hermit whose soft rear lives inside a borrowed
// snail shell, carried behind it with the opening forward. Out of the opening come the scarlet front half: a small
// shield of a carapace, two equal, rounded claws dotted with pale granules, two pairs of long walking legs, long red
// feelers and bright yellow eyestalks with dark eyes, which dart about on their own like a mantis shrimp's.
// One merged mesh like the crabs: legs, claws, feelers and eyes are tagged joints for the critter shader.
import { BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { blob, combine, joint, lerpColor, limb, pair, spiralShell, tube, valueNoise, type Paint, type V3 } from "./kit";
import type { CritterParts } from "./index";

const RED = 0xd6221a;
const DARK = 0x8a1410;
const GRAIN = 0xf2c8a0;
const STALK = 0xf2c41c;
const EYE = 0x161a10;
const _c = new Color();

/** the shell's frame: its axis runs up and back, the opening faces forward and a little down */
function shellFrame() {
  const ax = new Vector3(0, Math.sin(0.5), -Math.cos(0.5));
  const fwd = new Vector3(0, -0.25, 1);
  const u = fwd.clone().addScaledVector(ax, -fwd.dot(ax)).normalize();
  const v = new Vector3().crossVectors(ax, u);
  return new Matrix4().makeBasis(u, v, ax).setPosition(0, 0.19, -0.13);
}

export function buildHermit(): CritterParts {
  // a turban-like shell, cream with brown spiral bands and growth ridges
  const shell = spiralShell({
    turns: 4.2, r0: 0.1, shrink: 0.6, tube0: 0.15, tubeShrink: 0.64, rise: 1.7, phase: 0, dir: 1, ribs: [0.05, 7], inside: 0x2a1a10, steps: 22, radial: 14,
    paint: (k, phi, o) => {
      lerpColor(0xcdb894, 0x7a5a3a, Math.max(0, Math.sin(phi * 3 + k * 2)) * 0.7, o);
      if (Math.sin(k * 40) > 0.75) o.multiplyScalar(0.86);
    },
  }, shellFrame());

  const red: Paint = (x, y, z, o) => {
    lerpColor(RED, DARK, Math.max(0, -y) * 0.5, o);
    // pale granules: the peaks of smooth noise, so each is a small round dot
    o.lerp(_c.setHex(GRAIN), Math.max(0, Math.min(1, (valueNoise(x * 24, y * 24, z * 24, 4) - 0.76) / 0.08)) * 0.55 * Math.max(0, y + 0.3));
  };
  const leg: Paint = (_x, y, _z, o) => lerpColor(RED, DARK, Math.max(0, Math.abs(y) - 0.3) * 3, o);

  const core: BufferGeometry[] = [shell];
  // the shield (carapace), its back tucked into the shell's opening, and the head in front
  core.push(blob([0, 0.17, 0.08], [0.085, 0.07, 0.14], red, [0.15, 0, 0], [16, 10]));
  core.push(blob([0, 0.19, 0.19], [0.06, 0.05, 0.05], red, [0, 0, 0], [12, 8]));

  const parts: BufferGeometry[] = [];
  // yellow eyestalks with dark eyes; each darts about on its own (kind 7: pivot at the stalk's base, x in aJ.z)
  for (const s of [1, -1]) {
    const base: V3 = [s * 0.025, 0.21, 0.2], tip: V3 = [s * 0.045, 0.31, 0.25];
    parts.push(...joint([limb(base, tip, 0.013, 0.012, STALK, 8), blob(tip, [0.02, 0.024, 0.02], EYE, [0, 0, 0], [10, 8])], 7, base[1], base[2], base[0]));
  }
  // long red feelers that sway (kind 3)
  parts.push(...pair((s) => joint(tube([[s * 0.02, 0.2, 0.22], [s * 0.1, 0.27, 0.42], [s * 0.24, 0.3, 0.64], [s * 0.36, 0.28, 0.8]], 0.007, 0.003, RED, 5), 3, 0.2, 0.22)));
  // two equal claws: arm out from under the head, a rounded palm, fingers pointing forward (kind 4 lifts them)
  const sy = 0.12, sz = 0.16;
  for (const s of [1, -1] as const) {
    const sh: V3 = [s * 0.05, sy, sz], elbow: V3 = [s * 0.11, 0.15, 0.22], palm: V3 = [s * 0.08, 0.12, 0.31];
    const arm = [
      limb(sh, elbow, 0.026, 0.024, red, 8),
      blob(elbow, [0.026, 0.026, 0.026], red, [0, 0, 0], [8, 6]),
      limb(elbow, palm, 0.024, 0.034, red, 8),
      blob(palm, [0.042, 0.038, 0.058], red, [0, s * -0.25, 0], [12, 9]),
      limb([palm[0] - s * 0.012, palm[1] - 0.012, palm[2] + 0.04], [palm[0] - s * 0.03, palm[1] - 0.016, palm[2] + 0.1], 0.016, 0.007, red, 7),
      limb([palm[0] - s * 0.012, palm[1] + 0.014, palm[2] + 0.04], [palm[0] - s * 0.03, palm[1] + 0.008, palm[2] + 0.095], 0.014, 0.006, red, 7),
      blob([palm[0] - s * 0.03, palm[1] - 0.016, palm[2] + 0.1], [0.007, 0.007, 0.007], DARK, [0, 0, 0], [6, 5]),
    ];
    parts.push(...joint(arm, 4, sy, sz, s));
  }
  // two pairs of long walking legs a side: up to the knee, then down to a pointed foot (kind 1 walks them)
  const legs: [number, number, number][] = [[0.15, 0.24, 0.3], [0.08, 0.1, 0.02]];
  legs.forEach(([hz, kz, fz], i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.07, 0.13, hz], knee: V3 = [s * 0.2, 0.22, kz], ankle: V3 = [s * 0.28, 0.12, (kz + fz) / 2 + 0.03], foot: V3 = [s * 0.32, 0.006, fz];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI;
      parts.push(...joint([
        limb(hip, knee, 0.02, 0.017, leg, 8),
        blob(knee, [0.017, 0.017, 0.017], DARK, [0, 0, 0], [7, 5]),
        limb(knee, ankle, 0.016, 0.013, leg, 8),
        blob(ankle, [0.013, 0.013, 0.013], DARK, [0, 0, 0], [7, 5]),
        limb(ankle, foot, 0.013, 0.004, (_x, y, _z, o) => lerpColor(RED, 0xf0d060, Math.max(0, y) * 0.8, o), 7),
      ], 1, hip[1], hip[2], phase));
    }
  });

  const coreGeo = combine(core);
  coreGeo.computeBoundingBox();
  const coreBox = coreGeo.boundingBox!.clone();
  return { body: combine([coreGeo, ...parts]), core: coreBox, hip: [0, 0.13, 0.1], claw: [sy, sz, 0.18, 0.7] };
}
