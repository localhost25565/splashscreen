// The lifelike soft-skinned swimmers (the dwarf frog, the axolotl, the musk turtle and the seahorse) are each ONE skin stretched over
// bones: joints bend softly, no part can come loose, and a whole animal draws in one go. What the skin is made of (grains,
// slime, horny plates, eyes) and its markings are worked out per pixel, the same way as for the shrimp and crabs
// (critters/skin.ts), so it is the same with the showcase look on or off; only the lights differ.
//   +Z = forward, +Y = up, +X = the animal's left. Shapes are modeled where they sit on the animal, limbs stretched out.
import { Bone, Box3, BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, MeshStandardMaterial, Skeleton, SkinnedMesh, SphereGeometry, Sphere, Uint16BufferAttribute, Vector3 } from "three";
import type { V3 } from "#models/critters/kit";
import { MARKED, loft, through, type Ring } from "#models/critters/loft";
import { CLEAR, HIDE, IRIS, critterSkin, fuse, illOf, skinKey, skinKinds } from "#models/critters/skin";
import { fishFx } from "#models/fish/swimMaterial";

const { clamp, lerp, smoothstep } = MathUtils;

/** the skin of one look, and the bones it hangs on: built once, then shared by every animal that wears it */
export interface Hide {
  geometry: BufferGeometry;
  /** each bone's place (in the animal's own space) and its parent (-1: none) */
  joints: { at: V3; parent: number }[];
  /** what it is made of (skin.ts) */
  kinds: number[];
}

const cache = new Map<string, Hide>();

/** Collects the parts of an animal and says which bones carry them. */
export class HideBuilder {
  readonly joints: Hide["joints"] = [];
  private parts: BufferGeometry[] = [];

  bone(at: V3, parent = -1): number {
    this.joints.push({ at, parent });
    return this.joints.length - 1;
  }
  /** parts that move with one bone */
  on(bone: number, ...parts: BufferGeometry[]) {
    for (const g of parts) this.weigh(g, () => [bone, bone, 0]);
  }
  /**
   * Parts that follow a line of bones (bone i carries the stretch from `pts[i]` to `pts[i + 1]`), bending softly where two
   * meet: `soft` is how much of each stretch takes part in the bend (0.5: all of it, one flowing curve).
   */
  along(pts: V3[], bones: number[], soft: number, ...parts: BufferGeometry[]) {
    const a = new Vector3(), d = new Vector3(), q = new Vector3(), n = bones.length;
    const lines = bones.map((_, i) => ({ a: new Vector3(...pts[i]), d: new Vector3(...pts[i + 1]).sub(a.set(...pts[i])) }));
    for (const g of parts)
      this.weigh(g, (p) => {
        let best = Infinity, seg = 0, at = 0;
        lines.forEach((l, i) => {
          const raw = d.subVectors(p, l.a).dot(l.d) / l.d.lengthSq(), t = clamp(raw, 0, 1);
          const far = q.copy(l.a).addScaledVector(l.d, t).distanceToSquared(p);
          if (far < best - 1e-9) { best = far; seg = i; at = t; }
        });
        if (at < soft && seg > 0) return [bones[seg], bones[seg - 1], 0.5 * (1 - at / soft)];
        if (at > 1 - soft && seg < n - 1) return [bones[seg], bones[seg + 1], 0.5 * (1 - (1 - at) / soft)];
        return [bones[seg], bones[seg], 0];
      });
  }
  /** each point's two bones, and how much the second one has of it */
  private weigh(g: BufferGeometry, of: (p: Vector3) => [number, number, number]) {
    const pos = g.getAttribute("position"), n = pos.count, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4), p = new Vector3();
    for (let i = 0; i < n; i++) {
      const [a, b, k] = of(p.fromBufferAttribute(pos, i));
      idx.set([a, b, 0, 0], i * 4);
      w.set([1 - k, k, 0, 0], i * 4);
    }
    g.setAttribute("skinIndex", new Uint16BufferAttribute(idx, 4));
    g.setAttribute("skinWeight", new Float32BufferAttribute(w, 4));
    this.parts.push(g);
  }
  finish(): Hide {
    const geometry = fuse(this.parts);
    geometry.deleteAttribute("aJ");
    geometry.userData.shared = true; // (releaseFish leaves it alone: others may be wearing it)
    return { geometry, joints: this.joints, kinds: skinKinds([geometry]) };
  }
}

/** the hide for one look, made the first time it is needed */
export function hideFor(key: string, make: (b: HideBuilder) => void): Hide {
  let h = cache.get(key);
  if (!h) {
    const b = new HideBuilder();
    make(b);
    cache.set(key, (h = b.finish()));
  }
  return h;
}

export interface HideLook {
  /** its markings: their color, which (PATTERN in skin.ts) and how fine */
  mark?: number;
  pattern?: [number, number];
  seed?: number;
  pupil?: number;
  /** some of it is see-through (webbed feet, fins, gill filaments) */
  clear?: boolean;
  /** glows this color under blue light and at night (GFP axolotls) */
  glow?: number;
}

/** One animal: its own bones and material under a shared hide. `box` is what it can reach in any pose. */
export function wear(h: Hide, look: HideLook, box: Box3): { root: Group; body: Group; bones: Bone[]; material: MeshStandardMaterial } {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
  const mark = new Color(look.mark ?? 0), pupil = new Color(look.pupil ?? 0x050505), sd = (look.seed ?? 0) % 997;
  // (steps that aren't whole numbers, so the noise under the markings is never the same twice)
  const shift = new Vector3((sd * 0.377) % 7, (sd * 0.713) % 5, (sd * 0.191) % 3);
  material.onBeforeCompile = (shader) => {
    critterSkin(shader, h.kinds, mark, look.pattern, shift, pupil, illOf(material));
    if (look.glow !== undefined) fluoresce(shader, look.glow);
  };
  material.customProgramCacheKey = () => (look.glow === undefined ? "hide" : "hide-glow") + skinKey(h.kinds, look.pattern);
  if (look.clear) material.transparent = true;

  const bones = h.joints.map(() => new Bone());
  const body = new Group(), root = new Group();
  h.joints.forEach(({ at, parent }, i) => {
    const from: V3 = parent < 0 ? [0, 0, 0] : h.joints[parent].at;
    bones[i].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    (parent < 0 ? body : bones[parent]).add(bones[i]);
  });
  root.add(body);
  const mesh = new SkinnedMesh(h.geometry, material);
  if (look.clear) mesh.renderOrder = 1.5; // after the water behind it, before the surface
  body.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new Skeleton(bones));
  // worked out once by hand: three would measure every point through its bones, and only for the pose it is in just then
  mesh.boundingBox = box;
  mesh.boundingSphere = box.getBoundingSphere(new Sphere());
  return { root, body, bones, material };
}

/**
 * GFP: the skin fluoresces green. A faint green cast under white light; under blue light or moonlight the green takes over
 * (its own light, whatever the lamp's color), and in the night glow pass (systems/fishGlow.ts) it draws as flat green.
 * Dark bits (eyes, mouth, dark markings) stay dark.
 */
function fluoresce(shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0], glow: number) {
  shader.uniforms.uGfp = { value: new Color(glow) };
  shader.uniforms.uFxLight = fishFx.light;
  shader.uniforms.uFxBlue = fishFx.blue;
  shader.uniforms.uGlowPass = fishFx.glowPass;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform vec3 uGfp; uniform float uFxLight; uniform float uFxBlue; uniform float uGlowPass;")
    .replace("#include <opaque_fragment>", `#include <opaque_fragment>
      float gfpTop = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
      float gfpLit = smoothstep(0.25, 0.6, gfpTop);
      gl_FragColor.rgb += uGfp * gfpLit * 0.05 * (0.4 + uFxLight);
      float gfpRound = 0.65 + 0.35 * abs(dot(normalize(normal), normalize(vViewPosition)));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uGfp * gfpLit * gfpRound, uFxBlue * 0.85);
      if (uGlowPass > 0.5) gl_FragColor.rgb = uGfp * gfpLit;`);
}

// ------------------------------------------------------------------ shapes

/** one cross-section of a trunk, nose first: where it is (z, y), its reach up, down and to the side */
export type Station = [z: number, y: number, up: number, down: number, w: number];

/** the cross-section `u` of the way (0 nose .. 1 tail) through the stations */
export function stationAt(s: Station[], u: number): Ring {
  const col = (k: number) => through(s.map((r) => r[k]), u);
  return { z: col(0), y: col(1), up: Math.max(1e-3, col(2)), down: Math.max(1e-3, col(3)), w: Math.max(1e-3, col(4)) };
}
/** smooth rings through them, for hull() */
export const ringsOf = (s: Station[], n: number): Ring[] => Array.from({ length: n + 1 }, (_, i) => stationAt(s, i / n));

/** a point on the skin at `z`: `a` runs round it from the top (0) to the right (π/2) and the belly (π); `out` 1 = on it */
export function onSkin(s: Station[], z: number, a: number, out = 1): V3 {
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (stationAt(s, m).z > z) lo = m;
    else hi = m;
  }
  const r = stationAt(s, lo), k = Math.cos(a), side = Math.sin(a);
  return [r.w * Math.sign(side) * Math.pow(Math.abs(side), k > 0 ? 1 : 0.72) * out, r.y + (k > 0 ? r.up : r.down) * k * out, z];
}

/** say what a finished part is made of; `marked` ones carry the markings, by where they are and which way they face */
export function stamp<T extends BufferGeometry>(g: T, kind: number, thin = 0, marked = false): T {
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), a = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) a.set([marked ? MARKED + p.getZ(i) : 0, marked ? n.getY(i) : 0, thin, kind], i * 4);
  g.setAttribute("aSkin", new Float32BufferAttribute(a, 4));
  return g;
}

/** an eye looking along `to`: `iris` its color, `pupil` how much of it the pupil fills */
export function eyeball(at: V3, r: number, to: V3, iris: number, pupil: number): BufferGeometry {
  const g = new SphereGeometry(1, 22, 14), p = g.getAttribute("position"), n = p.count, skin = new Float32Array(n * 4), col = new Float32Array(n * 3);
  const d = new Vector3(...to).normalize(), s = new Vector3().crossVectors(new Vector3(0, 1, 0), d).normalize(), u = new Vector3().crossVectors(d, s), v = new Vector3(), c = new Color(iris);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i);
    const front = v.dot(d), x = v.dot(s), y = v.dot(u), k = front > 0 ? 1 : 1 / Math.max(1e-3, Math.hypot(x, y));
    skin.set([x * k, y * k, pupil, IRIS], i * 4);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g.scale(r, r, r).translate(...at) as BufferGeometry;
}

export interface Paw {
  /** the wrist or ankle it grows from, and which way it points (radians from +Z toward +X) */
  at: V3;
  heading: number;
  /** each toe's length, and how far the outer ones splay (radians either side) */
  toes: number[];
  spread: number;
  /** thickness at the root and at the tip */
  r: [number, number];
  color: number;
  tip?: number;
  kind?: number;
  thin?: number;
  marked?: boolean;
  /** how far the tips sink below the wrist */
  drop?: number;
  /** skin between the toes: how far out it reaches (1 = to the tips), its color and how solid it is */
  web?: { reach: number; color: number; solid: number };
  /** claws: their color, their length, and how many toes have one (counted from the inside: `side` 1 = the right foot) */
  claw?: { color: number; len: number; count: number };
  side: 1 | -1;
}

/** A hand or a foot, laid flat: long toes, with skin between them if it is webbed. */
export function paw(p: Paw): BufferGeometry[] {
  const { at, toes, spread, r, drop = 0, kind = HIDE, thin = 0, side } = p, n = toes.length, out: BufferGeometry[] = [];
  /** the way toe `i` points (0 = the inner one); fractions lie between two toes */
  const way = (i: number) => p.heading + side * lerp(-spread, spread, i / (n - 1));
  const point = (i: number, len: number, k: number): V3 => {
    const a = way(i);
    return [at[0] + Math.sin(a) * len * k, at[1] - drop * k * k + Math.sin(k * Math.PI) * len * 0.05, at[2] + Math.cos(a) * len * k];
  };
  const c0 = new Color(p.color), c1 = new Color(p.tip ?? p.color);
  toes.forEach((len, i) => {
    out.push(stamp(loft({
      pts: [at, point(i, len, 0.4), point(i, len, 0.75), point(i, len, 1)],
      r: [r[0], lerp(r[0], r[1], 0.4), lerp(r[0], r[1], 0.65), r[1]],
      radial: 9, rings: 3, paint: (u, _x, _y, o) => o.copy(c0).lerp(c1, u),
    }), kind, thin, p.marked));
    if (p.claw && i < p.claw.count) {
      const tip = point(i, len, 0.98), a = way(i), l = p.claw.len, w = r[1] * 0.85;
      out.push(stamp(loft({
        pts: [tip, [tip[0] + Math.sin(a) * l * 0.6, tip[1] + l * 0.06, tip[2] + Math.cos(a) * l * 0.6], [tip[0] + Math.sin(a) * l, tip[1] - l * 0.24, tip[2] + Math.cos(a) * l]],
        r: [w, w * 0.62, w * 0.08], radial: 7, rings: 3, paint: p.claw.color,
      }), HIDE, 1));
    }
  });
  if (p.web) {
    const per = 6, cols = (n - 1) * per, rows = 5, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new Color(p.web.color), root = new Color(p.color);
    for (const face of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= cols; i++) {
        const t = i / per, k = Math.min(n - 2, Math.floor(t)), f = t - k;
        // it dips between the toes, and runs out along each one
        const len = lerp(toes[k], toes[k + 1], f), reach = p.web.reach * (1 - 0.3 * Math.sin(f * Math.PI));
        for (let j = 0; j <= rows; j++) {
          const v = (j / rows) * reach, q = point(t, len, v);
          pos.push(q[0], q[1] - Math.sin(f * Math.PI) * v * r[0] * 0.25 + face * r[1] * 0.22, q[2]);
          const o = root.clone().lerp(c, smoothstep(v, 0.05, 0.4));
          col.push(o.r, o.g, o.b);
        }
      }
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const a = base + i * (rows + 1) + j, b = a + rows + 1, up = (face > 0) === (side > 0);
        if (up) idx.push(a, a + 1, b, b, a + 1, b + 1);
        else idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    out.push(stamp(sheet(pos, col, idx), CLEAR, p.web.solid));
  }
  return out;
}

export function sheet(pos: number[], col: number[], idx: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A soft fin standing on the body along a line: at `u` it runs from `root` (sunk in the body) to `edge`, `thick` through at
 * the root and thin as skin at its edge. One closed fold of skin, for tails and back fins.
 */
export function finFold(n: number, of: (u: number) => { root: V3; edge: V3; thick: number }, paint: (u: number, v: number, o: Color) => void): BufferGeometry {
  const half = 7, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new Color(), M = half * 2 + 1;
  for (let i = 0; i <= n; i++) {
    const u = i / n, { root, edge, thick } = of(u);
    for (let j = 0; j < M; j++) {
      const s = j < half ? 1 : j > half ? -1 : 0, v = 1 - Math.abs(j - half) / half, t = thick * (1 - 0.88 * Math.pow(v, 0.7));
      pos.push(lerp(root[0], edge[0], v) + s * t, lerp(root[1], edge[1], v), lerp(root[2], edge[2], v));
      paint(u, v, c);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < M; j++) {
    const a = i * M + j, b = a + M;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return sheet(pos, col, idx);
}
