// Fish material: smooth vertex-colored standard material with a swim-wave vertex shader.
// The whole fish bends as one piece (no hinged tail), and pectoral fins flutter.
import { FrontSide, MeshStandardMaterial, type Vector2, type WebGLProgramParametersWithUniforms } from "three";
import { gfxUniforms } from "#graphics";

export interface FishUniforms {
  uPhase: { value: number };
  uAmp: { value: number };
  uPec: { value: number };
  /** wave starts at this z (just behind the head)… */
  uZ0: { value: number };
  /** …and is strongest at the tail tip */
  uZ1: { value: number };
  /** wave number along the body (more = more S-curves; eels need more) */
  uK: { value: number };
  /** share of the wave that already reaches the front of the body (eels wriggle head to tail) */
  uEA: { value: number };
  /** wave amplitude multiplier for this species */
  uWave: { value: number };
  /** body bend into a turn (C-curve of head and tail; + toward +x), set from the turn rate */
  uBend: { value: number };
  /** the head's share of that curve, which leads the tail */
  uHead?: { value: number };
  /** mood, 0..1: fins clamped (sick) and fins flared (excited). Rigs and critters read these in their animate() */
  uClamp: { value: number };
  uFlare: { value: number };
  /** 0..1 gill covers erected (bettas have the geometry for it) */
  uGill?: { value: number };
  /** 0..1 how wide its mouth is open, and how far its gill covers stand off as it breathes out (lifelike fish and the rigs) */
  uGape?: { value: number };
  uBreath?: { value: number };
  /** where its eyes look, from straight out to the side: forward (+) and up (+), as a share of the eye */
  uGaze?: { value: Vector2 };
  /** 0..1 how far along a pregnant livebearer is: her belly swells and the gravid spot darkens behind it */
  uGravid?: { value: number };
  /** where the belly is along the body (model z) and the body's length, for the swell */
  uBellyZ?: { value: number };
  uBellyL?: { value: number };
  /** 0..1 how much of its fins is torn off, how far in the new growth is still clear, and how plainly it looks ill */
  uTorn?: { value: number };
  uRegrown?: { value: number };
  uIll?: { value: number };
  /** a number of its own, so no two are torn or spotted alike */
  uOwn?: { value: number };
  /** 0..1 a newborn fry: its colors haven't come in yet (clear and silvery gray) */
  uFry?: { value: number };
}

/** shared by every fish: how brightly the Tank Light shines (0..1), how strongly it shines blue (0..1: moonlight or
 *  a blue / violet color, which makes glow fish fluoresce) and the clock for shimmer. `glowPass` is 1 only while
 *  systems/fishGlow.ts draws the glowing fish on their own, as flat shapes of their own color */
export const fishFx = { light: { value: 0 }, blue: { value: 0 }, time: { value: 0 }, glowPass: { value: 0 } };

const baseMaterial = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.75,
  metalness: 0,
  side: FrontSide,
});

/** A per-fish material sharing one compiled program; uniforms are per fish. */
export function swimMaterial(u: FishUniforms, _seeThrough = false, glow = 0, shine = 0) {
  const m = baseMaterial.clone();
  // fish render in the transparent pass (fin rims / edge-on fins fade smoothly) but still write depth, so bodies
  // and fins occlude correctly; only the faint fin rims of overlapping fish depend on draw order
  m.transparent = true;
  m.depthWrite = true;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.uniforms.uRim = gfxUniforms.rim;
    shader.uniforms.uGlowK = { value: glow };
    shader.uniforms.uShineK = { value: shine };
    shader.uniforms.uFxLight = fishFx.light;
    shader.uniforms.uFxBlue = fishFx.blue;
    shader.uniforms.uGlowPass = fishFx.glowPass;
    shader.uniforms.uFxTime = fishFx.time;
    shader.fragmentShader = shader.fragmentShader
      // High graphics: a soft rim light so fish pop off the water (uRim is 0 on Low)
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        gl_FragColor.rgb += diffuseColor.rgb * pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 3.0) * uRim * (1.0 - step(0.5, vMem));
        // fluorescent glow: the color lights itself, a little always and a lot under the Tank Light
        float pulse = 0.94 + 0.06 * sin(uFxTime * 1.7 + vObj.z * 6.0);
        gl_FragColor.rgb += diffuseColor.rgb * uGlowK * (0.3 + 0.9 * uFxLight) * pulse;
        // under blue light the pigment fluoresces: it gives back its own pure color whatever the color of the lamp
        // (a red fish burns red under blue), so the shading of the lamp gives way to the fish's own light
        float fluo = uGlowK * uFxBlue;
        if (fluo > 0.001) {
          float top = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
          vec3 hue = pow(diffuseColor.rgb / max(top, 0.001), vec3(1.6));
          // the pupil stays dark, and a little shading is kept so the body still looks round
          float lit = smoothstep(0.02, 0.2, top);
          float round = 0.7 + 0.3 * abs(dot(normalize(normal), normalize(vViewPosition)));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, (hue * 0.95 + 0.05) * lit * round * pulse, fluo * 0.85);
        }
        // shimmer (silver dollar, neon tetra), only under the Tank Light:
        //  - mirror flashes: the flank reflects the overhead light into the eye, so they flare as the body bends and turns
        //  - soft sweeps ripple along the body, so the flashes drift instead of sitting still (no fixed white spots)
        //  - scale glitter: single scales twinkle on and off
        //  - a faint rainbow tint that shifts with the viewing angle, like real guanine scales
        if (uShineK > 0.0 && uFxLight > 0.001 && vMem < 0.5) {
          vec3 nrm = normalize(normal), vv = normalize(vViewPosition);
          float ndv = clamp(abs(dot(nrm, vv)), 0.0, 1.0);
          float edge = pow(1.0 - ndv, 2.5);
          vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float tilt = dot(nrm, upV);
          // mirror flash off the lamp overhead (half-vector highlight): tight, so it reads as a quick glint along the
          // curve of the body as it bends, not a white patch
          float nh = max(dot(nrm, normalize(upV + vv)), 0.0);
          float flash = pow(nh, 40.0) * 0.8;
          // two slow sweeps at different angles, so the light drifts and overlaps instead of forming even stripes
          float b1 = sin(vObj.z * 14.0 + vObj.y * 7.0 - uFxTime * 1.3) * 0.5 + 0.5;
          float b2 = sin(vObj.z * 9.0 - vObj.y * 11.0 + vObj.x * 20.0 + uFxTime * 0.9 + 2.0) * 0.5 + 0.5;
          float sweep = b1 * b2;
          // scale glitter: a grid of scales, about one in four can catch the light; each twinkles on its own beat,
          // and the beat shifts with the body's tilt so they sparkle more while the fish is turning
          vec2 sc = vec2(vObj.z * 46.0, vObj.y * 40.0 + vObj.x * 14.0);
          vec2 id = floor(sc), f = fract(sc) - 0.5;
          float rnd = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
          float tw = pow(max(0.0, sin(uFxTime * (1.2 + rnd * 2.6) + rnd * 6.2832 + tilt * 9.0)), 14.0);
          float spark = tw * smoothstep(0.32, 0.0, length(f)) * step(0.75, rnd) * (0.4 + 0.6 * ndv);
          // a gentle rainbow tint that moves with the angle and along the body
          vec3 irid = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + (1.0 - ndv) * 1.3 + vObj.z * 1.2 + vObj.y * 0.8));
          vec3 silver = vec3(0.9, 0.97, 1.0);
          // an even, mirror-bright sheen on the flank facing you
          float mirror = 0.12 * ndv;
          float s = 0.3 * edge + mirror + flash * (0.4 + 0.6 * sweep) + spark * 0.9;
          // light from above: the back and upper flank catch more than the belly
          float top = 0.55 + 0.45 * smoothstep(-0.6, 0.6, tilt);
          gl_FragColor.rgb += mix(silver, irid, 0.3 + 0.25 * edge) * s * top * uShineK * 0.65 * uFxLight;
        }
        // the glow's own pass: just the fish's shape in its color (the pupil left dark)
        if (uGlowPass > 0.5) {
          float top = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
          gl_FragColor.rgb = pow(diffuseColor.rgb / max(top, 0.001), vec3(2.2)) * smoothstep(0.02, 0.2, top) * step(0.001, uGlowK);
        }`)
      .replace("#include <common>", "#include <common>\nuniform float uRim; uniform float uGlowK; uniform float uShineK; uniform float uFxLight; uniform float uFxBlue; uniform float uGlowPass; uniform float uFxTime; varying vec3 vObj;\nvarying float vAlpha; varying float vMem; varying vec3 vAxisV; varying vec3 vDirV;")
      // per-vertex opacity (clear Butterfly fin edges); only matters when the material is transparent
      .replace("#include <alphatest_fragment>", `#include <alphatest_fragment>
        diffuseColor.a *= vAlpha;
        // thin fin sheets fade out as they turn edge-on, so they never show as a hard sliver
        if (vMem > 0.5) diffuseColor.a *= 0.15 + 0.85 * smoothstep(0.03, 0.4, abs(dot(normalize(vAxisV), normalize(vDirV))));`);
    swimVertex(shader);
  };
  m.customProgramCacheKey = () => "fishSwim";
  return m;
}

/** The swim wave, turns, moods and flutter, in a material's vertex shader. Shared by every fish material. */
export function swimVertex(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
      uniform float uPhase; uniform float uAmp; uniform float uPec; uniform float uZ0; uniform float uZ1;
      uniform float uK; uniform float uEA; uniform float uWave; uniform float uBend; uniform float uHead; uniform float uClamp; uniform float uFlare; uniform float uGill;
      uniform float uGravid; uniform float uBellyZ; uniform float uBellyL; uniform float uFry;
      attribute vec3 aGill;
      attribute float aPec; attribute float aFin; attribute float aAlpha; attribute float aMem; attribute float aFold;
      varying vec3 vObj; varying float vAlpha; varying float vMem; varying vec3 vAxisV; varying vec3 vDirV;
      // traveling body wave: k = wave number along the body, envelope a*s + (1-a)*s^2`,
    )
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vAlpha = aAlpha; vMem = aMem; vObj = position;
      // fry: colorless at first (gray, a touch silvery), the colors coming in as it grows; the eyes stay dark
      if (uFry > 0.0) vColor.rgb = mix(vColor.rgb, vec3(dot(vColor.rgb, vec3(0.3, 0.59, 0.11))) * vec3(0.94, 0.98, 1.0) * 0.85 + 0.12, uFry * 0.9 * step(0.12, dot(vColor.rgb, vec3(0.33))));
      // pregnant: the belly rounds out downward and sideways, most just in front of the anal fin (the fins
      // there move with it, so nothing comes apart)
      if (uGravid > 0.0) {
        float bl = max(uBellyL, 0.001);
        float bump = exp(-pow((position.z - uBellyZ) / (0.2 * bl), 2.0)) * uGravid;
        float low = smoothstep(0.02 * bl, -0.12 * bl, position.y);
        transformed.y -= bump * low * 0.07 * bl;
        transformed.x *= 1.0 + bump * (0.1 + 0.2 * low);
        // the gravid spot: a dark patch low on the flank behind the swelling, darker as the fry grow inside
        float spot = exp(-pow((position.z - uBellyZ + 0.12 * bl) / (0.07 * bl), 2.0)) * smoothstep(-0.01 * bl, -0.07 * bl, position.y) * (1.0 - aMem);
        vColor.rgb *= 1.0 - spot * (0.15 + 0.55 * uGravid);
      }
      // mood: aFold is how far a fin vertex stands above (+) or below (-) the body, so fins fold down or spread
      transformed.y += aFold * (0.55 * uFlare - 0.7 * uClamp);
      transformed += aGill * uGill;
      transformed.x += aPec * sign(position.x) * (0.035 * uFlare - 0.025 * uClamp);
      // body wave: travels from just behind the head to the tail tip, growing as it goes
      float sw = clamp((uZ0 - position.z) / (uZ0 - uZ1), 0.0, 1.0);
      float amp = uAmp * uWave;
      transformed.x += sin(uPhase - sw * uK) * amp * (uEA * sw + (1.0 - uEA) * sw * sw);
      // the head swings gently against the tail (real fish don't keep the nose rigid)
      transformed.x -= sin(uPhase + 0.4) * amp * 0.55 * max(0.0, position.z - uZ0);
      // soft fins trail behind while the body is still swinging round
      transformed.x -= (uHead - uBend) * aFin * aFin * 1.4;
      // fin tissue lags behind the body and ripples like cloth
      float lag = aFin * aFin;
      transformed.x += sin(uPhase - sw * uK - 1.3 - aFin * 2.2) * uAmp * 0.9 * lag;
      transformed.y += sin(uPhase * 1.15 - aFin * 4.0 + position.z * 5.0) * (uAmp * 0.45 + 0.008) * lag;
      // pectoral flutter (sculling while hovering)
      transformed.x += aPec * uPec * (0.5 + 0.5 * sin(uPhase * 0.8)) * 0.05;
      // turning: the whole body curves into a C, head and tail both swinging toward the inside of the turn. It is laid
      // along two arcs that meet in the middle, so it keeps its length however far it folds (a long fish can fold in half)
      float bz = position.z - mix(uZ0, uZ1, 0.25), kap = 3.8 * (bz > 0.0 ? uHead : uBend) / ((uZ0 - uZ1) * (uZ0 - uZ1));
      if (abs(kap * bz) > 1e-4) {
        float ang = kap * bz, cs = cos(ang), sn = sin(ang), dz = transformed.z - position.z;
        transformed = vec3((1.0 - cs) / kap + transformed.x * cs + dz * sn, transformed.y, position.z - bz + sn / kap - transformed.x * sn + dz * cs);
      }`,
    )
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      vAxisV = mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0);
      vDirV = -mvPosition.xyz;`,
    )
    .replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      {
        float nw = clamp((uZ0 - position.z) / (uZ0 - uZ1), 0.0, 1.0);
        // tilt normals with the local slope of the wave so shading follows the bend
        float env = uEA * nw + (1.0 - uEA) * nw * nw;
        float denv = uEA + 2.0 * (1.0 - uEA) * nw;
        float slope = (cos(uPhase - nw * uK) * -uK * env + sin(uPhase - nw * uK) * denv) * uAmp * uWave / (uZ1 - uZ0);
        slope -= sin(uPhase + 0.4) * uAmp * uWave * 0.55 * step(uZ0, position.z);
        objectNormal.z -= slope * objectNormal.x;
        float bd = position.z - mix(uZ0, uZ1, 0.25), ba = 3.8 * (bd > 0.0 ? uHead : uBend) * bd / ((uZ0 - uZ1) * (uZ0 - uZ1));
        objectNormal.xz = vec2(objectNormal.x * cos(ba) + objectNormal.z * sin(ba), objectNormal.z * cos(ba) - objectNormal.x * sin(ba));
      }`,
    );
}
