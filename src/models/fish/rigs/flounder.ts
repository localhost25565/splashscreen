// The peacock flounder lies on its side: its design (designs/flounder.ts) is built standing up, like any lifelike fish, then
// laid flat, the eyed side up and its back toward -X. It has the lifelike fish's skin, fins and eyes (lifeMaterial.ts) with
// its own ways of moving and hiding added here:
//   - it swims by waves that run back along its fringe of fins, its body rolling up and down behind the head
//   - lying down it follows the rise and fall of the bottom, the edge of its fins sunk in the sand
//   - its colors change to those of the bottom it lies on, whichever the player chose (uCamo), and it throws sand over
//     itself (uDust)
//   - each eye looks about on its own, and a male raises his long pectoral fin like a flag when he is worked up
import { BufferAttribute, type BufferGeometry, Color, Group, MathUtils, Mesh, Vector3, Vector4 } from "three";
import { SPECIES, adultLength, seedSex } from "#config";
import { padBounds } from "#models/geo";
import type { SubstrateDef } from "#scene/look";
import type { FishModel } from "..";
import { buildLife, type LifeDesign } from "#models/fish/anatomy";
import { flounderDesign } from "#models/fish/designs/flounder";
import { lifeMaterial } from "#models/fish/lifeMaterial";
import type { FishUniforms } from "#models/fish/swimMaterial";
import { idleUniforms, rigModel } from "./kit";

/** the uniforms a flounder's pet sets on top of the usual mood ones */
export interface FlounderUniforms extends FishUniforms {
  /** 0..1 how far its colors have changed to those of the bottom, and how much sand lies on it */
  uCamo: { value: number };
  uDust: { value: number };
  /** the fringe's wave (where it is, how high) and the body's */
  uRipP: { value: number };
  uRip: { value: number };
  uWaveP: { value: number };
  uSwim: { value: number };
  /** the shape of the bottom under it: how much it rises along z, z², x, x² (its own units), and how far it lies down on it (0..1) */
  uLay: { value: Vector4 };
  uLie: { value: number };
  /** where each eye looks (upper x, y, lower x, y) */
  uLook: { value: Vector4 };
  /** the bottom's two colors, up to four kinds of pebble in it, how many of those there are, and how fine they are */
  uSandA: { value: Color };
  uSandB: { value: Color };
  uSandS: { value: Color[] };
  uPebble: { value: number };
  uGrainy: { value: number };
}

/** how many different patterns of rings there are, for each sex */
const LOOKS = 6;
interface Laid { geo: BufferGeometry; design: LifeDesign; dz: number; tail: number; half: number; up: number }
const cache = new Map<string, Laid>();

/** the design as a mesh lying on its side: what pointed up (the back) points to -X, what pointed left points up */
function laid(male: boolean, look: number): Laid {
  const design = flounderDesign(male, look), hit = cache.get(design.key!);
  if (hit) return hit;
  const { geo, tailEnd } = buildLife(design), dz = -(0.5 + tailEnd) / 2;
  geo.translate(0, 0, dz);
  for (const name of ["position", "normal", "aGill"]) {
    const a = geo.getAttribute(name) as BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, -a.getY(i), a.getX(i), a.getZ(i));
  }
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  padBounds(geo, 1.4);
  geo.userData.shared = true;
  const made: Laid = { geo, design, dz, tail: tailEnd + dz, half: Math.max(box.max.x, -box.min.x), up: box.max.y };
  cache.set(design.key!, made);
  return made;
}

/** the colors of the bottom, for its skin to take on (`scale`: how big it is, so the pebbles come out their real size) */
export function matchFloor(u: FlounderUniforms, floor: SubstrateDef, scale: number) {
  u.uSandA.value.setHex(floor.a);
  u.uSandB.value.setHex(floor.b);
  const s = floor.speck ?? [floor.a, floor.b];
  u.uSandS.value.forEach((c, i) => c.setHex(s[i % s.length]));
  u.uPebble.value = floor.speck ? (floor.speckAmt ?? 0.5) : 0;
  u.uGrainy.value = (floor.grain ?? 10) * scale;
}

function flounderMaterial(u: FlounderUniforms, d: LifeDesign, dz: number) {
  const m = lifeMaterial(u, d, dz, adultLength("flounder")), life = m.onBeforeCompile;
  m.onBeforeCompile = (sh, renderer) => {
    life.call(m, sh, renderer);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uRipP, uRip, uWaveP, uSwim, uLie; uniform vec4 uLay;")
      // the skin is painted as it stands up, so it goes by the fish's own up and side
      .replace("vObj = position;", "vObj = vec3(position.y, -position.x, position.z);")
      .replace("vDown = normalMatrix * vec3(0.0, -1.0, 0.0);", "vDown = normalMatrix * vec3(1.0, 0.0, 0.0);")
      .replace("transformed.y += aFold * (0.55 * uFlare - 0.7 * uClamp);", "transformed.x -= aFold * (0.12 * uFlare - 0.5 * uClamp);")
      .replace(
        "// pectoral flutter",
        `// waves run back along the fringe, the body rolls up and down behind the head
        float reach = min(1.0, aFin * 4.6);
        transformed.y += sin(uRipP + position.z * 19.0) * uRip * reach * reach;
        transformed.y += sin(uWaveP - sw * 3.4) * uSwim * (0.1 + 0.9 * sw * sw) * (1.0 + 0.5 * reach);
        // lying down it follows the bottom, the edge of its fins sunk into it
        transformed.y += (dot(uLay, vec4(position.z, position.z * position.z, position.x, position.x * position.x)) - 0.03 * reach) * uLie;
        // pectoral flutter`,
      )
      .replace(
        "float bd = position.z",
        `float roll = cos(uWaveP - nw * 3.4) * 3.4 * uSwim * (0.1 + 0.9 * nw * nw) / (uZ0 - uZ1);
        objectNormal.z -= (roll + (uLay.x + 2.0 * uLay.y * position.z) * uLie) * objectNormal.y;
        objectNormal.x -= (uLay.z + 2.0 * uLay.w * position.x) * uLie * objectNormal.y;
        objectNormal = normalize(objectNormal);
        float bd = position.z`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uCamo, uDust, uPebble, uGrainy; uniform vec4 uLook; uniform vec3 uSandA, uSandB; uniform vec3 uSandS[4];")
      // an eye that turns on its own, its pupil a dark arch under a flap of skin
      .replace("float r = length(vSkin.xy), aa = max(fwidth(r), 0.004);", `vec2 lfE = vSkin.xy - (vObj.y > 0.03 ? uLook.xy : uLook.zw) * (1.0 - smoothstep(0.75, 1.1, length(vSkin.xy)));
  float r = length(lfE), aa = max(fwidth(r), 0.004);`)
      .replace("float pr = vSkin.z * (1.0 + 0.09 * vSkin.x);", "float pr = vSkin.z * r / max(0.001, length(lfE * vec2(0.92, 1.45)) + 0.42 * exp(-lfE.x * lfE.x * 26.0) * smoothstep(-0.08, 0.3, lfE.y));")
      .replace(
        "// the body is closed: its far side",
        `if (abs(lfKind - 2.0) > 0.4 && uCamo + uDust > 0.001 && vObj.x > -0.004) {
          // the bottom it lies on, as this patch of skin would look if it were part of it
          vec2 q = vObj.zy;
          float big = lfNoise(q * 8.0 + 3.0) * 0.62 + lfNoise(q * 23.0 + 11.0) * 0.38, fine = lfNoise(q * 120.0) * 0.5 + lfNoise(q * 260.0 + 5.0) * 0.5;
          vec3 bed = mix(uSandA, uSandB, smoothstep(0.3, 0.7, big));
          if (uPebble > 0.0) {
            vec2 stone = lfFleck(q * uGrainy);
            bed = mix(bed, uSandS[int(min(3.0, floor(stone.y * 4.0)))], uPebble * (0.25 + 0.4 * stone.x));
          }
          // its own pattern stays as a faint shading
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, bed * clamp(0.78 + 0.8 * lum, 0.7, 1.2), uCamo * 0.95);
          // sand thrown over it: thickest along the edge and in the hollows
          float rim = lfKind > 2.5 ? -0.3 : lfKind > 0.5 ? 0.45 + 0.4 * vSkin.y : 0.42 * (1.0 - smoothstep(0.012, 0.045, vObj.x));
          float dust = smoothstep(0.6, 0.72, lfNoise(q * 13.0 + 21.0) * 0.45 + fine * 0.3 + rim * 0.62 + 0.08) * uDust;
          diffuseColor.rgb = mix(diffuseColor.rgb, bed * (0.72 + 0.5 * fine), dust);
          diffuseColor.a = mix(diffuseColor.a, 1.0, dust * 0.8 * step(0.5, diffuseColor.a));
          lfGloss *= 1.0 - max(dust, uCamo * 0.6);
          lfRough = mix(lfRough, 0.9, dust);
        }
        // the body is closed: its far side`,
      );
  };
  m.customProgramCacheKey = () => "fishLifeFlat";
  return m;
}

export function buildFlounder(seed?: number): FishModel {
  const sd = seed ?? 0, def = SPECIES.flounder, male = seedSex(sd) === "m";
  const { geo, design, dz, tail, half, up } = laid(male, Math.abs(Math.floor(sd)) % LOOKS), nose = 0.5 + dz;
  const v = (value = 0) => ({ value });
  const uniforms: FlounderUniforms = {
    ...idleUniforms(), uZ0: v(0.175 + dz), uZ1: v(tail), uGill: v(), uGravid: v(), uBellyZ: v(), uBellyL: v(1), uFry: v(), uTorn: v(), uRegrown: v(), uIll: v(), uOwn: v((Math.abs(sd) * 7.31 + 3.7) % 97),
    uCamo: v(), uDust: v(), uRipP: v(), uRip: v(0.004), uWaveP: v(), uSwim: v(), uLay: { value: new Vector4() }, uLie: v(), uLook: { value: new Vector4() },
    uSandA: { value: new Color(0xe8d3a2) }, uSandB: { value: new Color(0xc9a978) }, uSandS: { value: [0, 1, 2, 3].map(() => new Color(0xc9a978)) }, uPebble: v(), uGrainy: v(24),
  };
  const material = flounderMaterial(uniforms, design, dz);
  const root = new Group(), body = new Group(), mesh = new Mesh(geo, material);
  mesh.renderOrder = 1.5; // (clear fins: after the water behind them)
  body.add(mesh);
  root.add(body);

  // ---- animation
  const eyes = [0, 1].map(() => ({ x: 0, y: 0, next: Math.random() * 2 })), aim = new Vector3();
  let flag = 0, flick = 3 + Math.random() * 6;
  const animate = (dt: number, move: number) => {
    const sick = uniforms.uClamp.value, keen = uniforms.uFlare.value, m = Math.min(1, move);
    // the fringe: a slow ripple while it rests, quick waves when it swims
    uniforms.uRipP.value += dt * (1.6 + 9 * m + 3 * keen) * (1 - 0.6 * sick);
    uniforms.uRip.value = MathUtils.damp(uniforms.uRip.value, (0.0025 + 0.03 * m + 0.006 * keen) * (1 - 0.7 * sick), 4, dt);
    uniforms.uWaveP.value += dt * (2.4 + 5.5 * m);
    uniforms.uSwim.value = MathUtils.damp(uniforms.uSwim.value, 0.062 * m * (1 - 0.5 * sick), 4, dt);
    // each eye darts somewhere new now and then, on its own
    const look = uniforms.uLook.value;
    eyes.forEach((e, i) => {
      e.next -= dt;
      if (e.next <= 0) { aim.randomDirection(); e.x = aim.x * 0.34; e.y = aim.y * 0.26 + 0.05; e.next = 0.5 + Math.random() * (sick > 0.5 ? 6 : 2.6); }
      const x = MathUtils.damp(i ? look.z : look.x, e.x, 16, dt), y = MathUtils.damp(i ? look.w : look.y, e.y, 16, dt);
      if (i) { look.z = x; look.w = y; } else { look.x = x; look.y = y; }
    });
    // the banner: laid back, flicked up now and then, held up while it is worked up
    flick -= dt;
    if (flick < -0.7) flick = 5 + Math.random() * 14;
    flag = MathUtils.damp(flag, sick > 0.5 ? 0 : Math.max(keen, flick < 0 ? 0.55 : 0), 5, dt);
    uniforms.uGill!.value = flag;
  };

  return rigModel(def, seed, { root, body, material, uniforms, animate }, { length: 1, total: 0.5 - tail + dz, noseZ: nose, radius: nose, up: up + 0.02, down: 0.05, girth: half * 0.62, mouthY: 0, real: 0.5 - tail + dz });
}
