// Nerite snail, lifelike: a glazed half-dome of a shell that is nearly all one big whorl, its small worn spire low at the
// back, with stripes that fan out from the spire to the lip. Under it a broad gray foot, a wide flat snout and two long,
// hair-thin feelers with an eye on a stub at the foot of each. The shell is 1 long; +Z is forward, the ground is y = 0.
import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from "three";
import { blob, pair, tube, valueNoise, lerpColor, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { FLESH, TIGER, WET_EYE, ZEBRA, fuse, made } from "./skin";

const { smoothstep } = MathUtils;

interface Look {
  /** the shell's ground color, and the stripes painted on it */
  shell: number;
  mark: number;
  foot: number;
  head: number;
  kind: number;
  stripes: number;
}
export const NERITE_LOOKS: Record<string, Look> = {
  zebra: { shell: 0xa8862e, mark: 0x12110d, foot: 0x8c8878, head: 0x56534a, kind: ZEBRA, stripes: 34 },
  tiger: { shell: 0xbe6a20, mark: 0x1c0e08, foot: 0x94877a, head: 0x5c5046, kind: TIGER, stripes: 36 },
};

/** half the shell's width, height and length, and where its middle sits */
const R = new Vector3(0.415, 0.44, 0.5), MID = new Vector3(0, 0.17, 0), RIM = 0.075;
/** the way the spire points: back and to the side, a little up (the finished shell is turned over, so that it ends up on the
 *  snail's right, where it is in life: -X, since the snail faces +Z) */
const APEX = new Vector3(0.52, 0.24, -0.8).normalize();
/** the stripes follow the shell's growth: they leave the spire on one side and run together again out of sight under the
 *  shell, here. Each lies in a plane through both points. */
const FOLD = new Vector3(-0.35, -0.86, 0.36).normalize();

/** The shell alone. */
export function neriteShell(variant: string): BufferGeometry {
  const L = NERITE_LOOKS[variant] ?? NERITE_LOOKS.zebra;
  const e1 = new Vector3(0, 1, 0).addScaledVector(APEX, -APEX.y).normalize(), e2 = new Vector3().crossVectors(APEX, e1);
  const COLS = 72, ROWS = 34;
  const pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [];
  const n = new Vector3(), p = new Vector3(), c = new Color(), base = new Color(L.shell);
  const line = new Vector3().subVectors(FOLD, APEX).normalize(), f1 = new Vector3(0, 1, 0).addScaledVector(line, -line.y).normalize(), f2 = new Vector3().crossVectors(line, f1);
  const turnOf = (q: Vector3) => {
    const s = q.clone().sub(APEX);
    return Math.atan2(s.dot(f2), s.dot(f1));
  };
  /** the last stripe angle, to carry it on without a jump: along a row, and down the first column */
  let along = 0, first = 0;
  const put = (x: number, u: number, worn: number, color: Color, kind: number) => {
    pos.push(p.x, p.y, p.z);
    col.push(color.r, color.g, color.b);
    skin.push(x, u, worn, kind);
  };
  for (let r = 0; r <= ROWS + 4; r++) {
    for (let i = 0; i <= COLS; i++) {
      const th = (i / COLS) * Math.PI * 2, u = Math.min(1, r / ROWS);
      // how far round from the spire this line of the shell runs before it meets the rim
      const A = APEX.y, B = e1.y * Math.cos(th) + e2.y * Math.sin(th), S = Math.hypot(A, B);
      const end = Math.atan2(B, A) + Math.acos(MathUtils.clamp((RIM - MID.y) / R.y / S, -1, 1));
      const rho = end * Math.pow(u, 1.15);
      n.copy(APEX).multiplyScalar(Math.cos(rho)).addScaledVector(e1, Math.cos(th) * Math.sin(rho)).addScaledVector(e2, Math.sin(th) * Math.sin(rho));
      // which stripe this is, counted round the spire
      let g = turnOf(n);
      const last = i ? along : first;
      g += Math.round((last - g) / (Math.PI * 2)) * Math.PI * 2;
      along = g;
      if (!i) first = g;
      // the spire: two small whorls wound into the tip, each stepping up over the next
      const turn = Math.log(Math.max(rho, 0.012) / 0.12) / 0.34 - th; // grows by 2π from one whorl to the next
      const step = (((turn / (Math.PI * 2)) % 1) + 1) % 1, near = 1 - smoothstep(rho, 0.35, 0.95);
      let out = 1 + 0.045 * near * (1 - step) - 0.028 * near * Math.exp(-(((step > 0.5 ? step - 1 : step) / 0.07) ** 2));
      out += 0.05 * Math.exp(-((rho / 0.22) ** 2));
      // the whorl swells toward the lip, on the left
      out += 0.05 * Math.sin(th - 0.4) * smoothstep(rho, 0.3, 1.2);
      out += (valueNoise(n.x * 4, n.y * 4, n.z * 4, 5) - 0.5) * 0.025;
      p.set(MID.x + n.x * R.x * out, MID.y + n.y * R.y * out, MID.z + n.z * R.z * out);
      if (r > ROWS) {
        // round the lip and in under the shell: a pale, smooth edge, then the dark hollow the body fills
        const k = r - ROWS, inX = [0, 0.965, 0.9, 0.86, 0][k], y = [0, RIM - 0.014, RIM - 0.006, RIM + 0.05, RIM + 0.09][k];
        p.set(MID.x + (p.x - MID.x) * inX, y, MID.z + (p.z - MID.z) * inX);
        c.setHex(k < 3 ? 0xcfc4a4 : 0x2c241a);
        put(0, 1, 1, c, k < 3 ? FLESH : 0);
      } else {
        const shade = 0.75 + 0.4 * valueNoise(n.x * 3, n.y * 3, n.z * 3, 9);
        c.copy(base).multiplyScalar(shade);
        put((g / (Math.PI * 2)) * L.stripes, u, 1 - smoothstep(rho, 0.05, 0.42), c, L.kind);
      }
    }
  }
  const W = COLS + 1;
  for (let r = 0; r < ROWS + 4; r++) for (let i = 0; i < COLS; i++) {
    const a = r * W + i, b = a + 1;
    idx.push(a, a + W, b, b, a + W, b + W);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the first and last column are the same line: give them one normal, so no seam shows
  const nor = g.getAttribute("normal");
  for (let r = 0; r <= ROWS + 4; r++) {
    const a = r * W, b = a + COLS;
    n.set(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize();
    nor.setXYZ(a, n.x, n.y, n.z);
    nor.setXYZ(b, n.x, n.y, n.z);
  }
  // (all of the first row is the tip itself)
  for (let i = 0; i <= COLS; i++) nor.setXYZ(i, APEX.x, APEX.y, APEX.z);
  const at = g.getAttribute("position"), ix = g.index!;
  for (let i = 0; i < at.count; i++) {
    at.setX(i, -at.getX(i));
    nor.setX(i, -nor.getX(i));
  }
  for (let i = 0; i < ix.count; i += 3) {
    const a = ix.getX(i);
    ix.setX(i, ix.getX(i + 1));
    ix.setX(i + 1, a);
  }
  return g;
}

export function buildNerite(variant: string): CritterParts {
  const L = NERITE_LOOKS[variant] ?? NERITE_LOOKS.zebra;
  const _c = new Color();
  const shell = neriteShell(variant);
  shell.computeBoundingBox();
  const core = shell.boundingBox!.clone();

  /** gray flesh, darker on top, with thin dark lines running back over it; pale underneath, where the sole is */
  const soft = (x: number, y: number, z: number, o: Color) => {
    lerpColor(L.foot, L.head, smoothstep(y, 0, 0.8), o);
    if (y < -0.2) o.lerp(_c.setHex(0xc4bca4), 0.6);
    o.multiplyScalar(0.86 + 0.28 * valueNoise(x * 9, y * 4, z * 3, 3));
  };
  const sole = blob([0, 0.05, 0.015], [0.315, 0.05, 0.47], soft, [0, 0, 0], [22, 7]);
  // its edge is thin and ripples as it glides
  const pos = sole.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getX(i), pos.getZ(i)), k = 1 + 0.03 * Math.sin(a * 11) + 0.02 * Math.sin(a * 5 + 1), low = smoothstep(0.06 - pos.getY(i), 0, 0.05);
    pos.setXYZ(i, pos.getX(i) * (1 + (k - 1) * low), Math.max(0.002, pos.getY(i)), pos.getZ(i) * (1 + (k - 1) * low));
  }
  sole.computeVertexNormals();
  const foot = fuse(made([sole], FLESH));

  const hz = 0.36;
  const head: BufferGeometry[] = made([
    blob([0, 0.085, hz + 0.03], [0.17, 0.062, 0.17], soft, [0.1, 0, 0], [14, 8]),
    // a broad snout, cleft in the middle
    ...pair((s) => blob([s * 0.058, 0.052, hz + 0.165], [0.095, 0.034, 0.085], soft, [0.16, s * 0.2, 0], [12, 7])),
    ...pair((s) => tube([[s * 0.1, 0.112, hz + 0.1], [s * 0.18, 0.15, hz + 0.24], [s * 0.27, 0.15, hz + 0.42], [s * 0.37, 0.115, hz + 0.6]] as V3[], 0.017, 0.0035, (x, y, _z, o) => {
      lerpColor(L.head, L.foot, 0.25 + 0.5 * Math.abs(Math.sin(y * 40)), o).multiplyScalar(x > 0 ? 0.8 : 1);
    }, 4)),
    ...pair((s) => blob([s * 0.135, 0.118, hz + 0.105], [0.026, 0.024, 0.026], L.head, [0, 0, 0], [6, 5])),
  ], FLESH);
  head.push(...made(pair((s) => blob([s * 0.15, 0.127, hz + 0.118], [0.0155, 0.0155, 0.0155], 0x08080a, [0, 0, 0], [6, 5])), WET_EYE));

  return {
    body: shell,
    core,
    foot,
    withdraw: [0, 0.2, 0],
    head: fuse(head),
    hip: [0, 0.09, hz - 0.1],
    mark: L.mark,
  };
}
