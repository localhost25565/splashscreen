// What algae looks like up close, worked out per pixel (no texture files): the film on the glass (a thin green haze with the
// small, hard round spots of green spot algae in it, or the brown dust of diatoms, grazed clean in winding trails), and
// tufts of hair algae on wood and stone, swaying in the current.
import { DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from "three";
import { timeUniform } from "./materials";
import { addGrazed } from "./trailLook";
import { NOISE, addDetail } from "./surfaceDetail";

/** the bowl's glass the film bends to: the height of its middle and its inner radius (0 in a tank with flat panes) */
export const filmBowl = { value: [0, 0] };

/**
 * The film. Unlit: it is so thin that it takes the light of what is behind it. Each instance carries `aFilm`: its own number
 * (0..1), how far it has grown (0..1), and its height and width in tank units, the height below 0 for brown film. Its color is
 * the instance's.
 */
export const filmMat = new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
// (`flat`: blended between the corners, a patch's number would differ by a hair from pixel to pixel, and the spots' hash with it)
filmMat.onBeforeCompile = (shader) => {
  shader.uniforms.uBowl = filmBowl;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 aFilm;\nuniform float uBowl[2];\nflat varying vec4 vFilm;\nvarying vec2 vOn;")
    .replace("#include <project_vertex>", /* glsl */ `
      vFilm = aFilm;
      vOn = position.xy;
      vec4 alW = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
      if (uBowl[1] > 0.0) {
        // pressed against the round glass
        vec3 alC = vec3(0.0, uBowl[0], 0.0);
        alW.xyz = alC + normalize(alW.xyz - alC) * (uBowl[1] - 0.02);
      }
      vec4 mvPosition = viewMatrix * alW;
      gl_Position = projectionMatrix * mvPosition;`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nflat varying vec4 vFilm;\nvarying vec2 vOn;\n${NOISE}
vec2 alHash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }`)
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
    {
      float own = vFilm.x * 61.0, grown = vFilm.y;
      vec2 size = vec2(vFilm.w, abs(vFilm.z)), at = vOn * size; // (on the glass, in tank units: the grain is the same size on every patch)
      vec4 big = sdNoise(vec3(vOn * 1.5, own)), mid = sdNoise(vec3(vOn * 4.2, own + 9.0)), fine = sdNoise(vec3(at * 95.0, own + 20.0)), dust = sdNoise(vec3(at * 230.0, own + 40.0));
      // thickest in the middle, thinning out unevenly: young patches are small and thin
      float edge = length(vOn) + (big.x - 0.5) * 0.85 + (mid.x - 0.5) * 0.4;
      float cover = smoothstep(1.06, 0.12, edge / mix(0.45, 1.0, grown));
      vec3 col = diffuseColor.rgb;
      float a;
      if (vFilm.z < 0.0) {
        // diatoms: a fine golden dust that settles in flecks
        a = cover * (0.3 + 0.34 * fine.x + 0.26 * dust.x) * (0.65 + 0.7 * mid.x);
        col *= 0.75 + 0.35 * fine.x + 0.25 * dust.x;
        // where a snail has been: a winding trail rasped clean, in little zigzag strokes
        float turn = vFilm.x * 6.28, along = vOn.x * cos(turn) + vOn.y * sin(turn), over = vOn.y * cos(turn) - vOn.x * sin(turn);
        float way = over - 0.32 * sin(along * 2.6 + own) - 0.1 * sin(along * 6.0 + own * 2.0);
        float k = 0.5 * (size.x + size.y), wide = 0.02 / k * (1.0 + 0.25 * sin(along * k * 260.0));
        a *= 1.0 - 0.8 * step(0.45, fract(own * 7.3)) * smoothstep(wide * 1.25, wide * 0.8, abs(way));
      } else {
        // green film: hardly there at first, mottled where it thickens
        a = cover * (0.12 + 0.3 * smoothstep(0.3, 0.75, mid.x) + 0.16 * fine.x);
        col *= 0.8 + 0.4 * mid.x;
        // green spot algae: small round crusts, darker in the middle, the older the bigger
        vec2 cell = at * 34.0, id = floor(cell);
        vec4 crust = sdNoise(vec3(cell * 1.6, own + 60.0));
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 c = id + vec2(float(i), float(j)), h = alHash(c + own), g = alHash(c + own + 17.0);
          // (whether it is there, and how big, goes by where its middle is on the patch, so none is cut off)
          vec2 mid2 = c + 0.2 + 0.6 * h;
          float here = 1.0 - smoothstep(0.15, 0.95, length(mid2 / (34.0 * size)) / mix(0.45, 1.0, grown) + 0.3 * (g.x - 0.5));
          float r = (0.14 + 0.36 * g.x * g.x) * (0.4 + 0.6 * grown) * smoothstep(0.0, 0.35, here);
          float d = length(cell - mid2) + 0.14 * (crust.x - 0.5);
          float on = step(g.y, 0.8 * here) * (1.0 - smoothstep(r * 0.62, r + 0.03, d));
          a = mix(a, 0.78, on);
          col = mix(col, diffuseColor.rgb * mix(0.55, 0.95, smoothstep(0.0, r, d)), on);
        }
      }
      diffuseColor = vec4(col, a * (0.35 + 0.65 * grown));
      if (diffuseColor.a < 0.004) discard;
    }`);
  addGrazed(shader);
};
filmMat.customProgramCacheKey = () => "algaeFilm";

/** Hair algae (models/algae.ts, HAIR): threads thinner than a pixel from afar, lit through from behind, each swaying on its own. */
export const hairMat = new MeshStandardMaterial({ roughness: 0.55, side: DoubleSide });
hairMat.onBeforeCompile = (shader) => {
  addDetail(shader, "gear", timeUniform);
  shader.uniforms.uTime = timeUniform;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec3 aAlong;\nattribute vec4 aHair;\nuniform float uTime;\nvarying vec3 vHair, vHairN;")
    // (its normal faces the camera, rounded over the ribbon: see below)
    .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
    .replace("#include <project_vertex>", /* glsl */ `
      vHair = aHair.xyz;
      mat4 haM = modelMatrix * instanceMatrix;
      vec4 haW = haM * vec4(position, 1.0);
      float haS = length(haM[1].xyz), haU = aHair.y;
      // the current rolls through the tuft: the tips swing the widest
      float haT = uTime * 1.1 - dot(haW.xz, vec2(1.7, 1.1)) + aHair.z * 1.6;
      haW.xyz += haS * haU * haU * (vec3(0.13, -0.02, 0.05) * sin(haT) + vec3(-0.04, 0.02, 0.08) * sin(haT * 0.63 + 2.0) + 0.025 * vec3(sin(haT * 3.1 + aHair.z * 20.0), 0.0, cos(haT * 2.7 + aHair.z * 31.0)));
      transformed = (inverse(haM) * haW).xyz;
      vec4 mvPosition = viewMatrix * haW;
      // the ribbon turned to the camera, never thinner than most of a pixel
      vec3 haV = normalize(-mvPosition.xyz), haD = normalize(mat3(viewMatrix) * mat3(haM) * aAlong), haX = cross(haD, haV);
      haX = dot(haX, haX) > 1e-6 ? normalize(haX) : vec3(1.0, 0.0, 0.0);
      float haWide = haS * aHair.w * (1.0 - 0.75 * haU * haU);
      haWide = max(haWide, -mvPosition.z / projectionMatrix[1][1] * 0.0008);
      mvPosition.xyz += haX * aHair.x * haWide;
      vHairN = normalize(haV + haX * aHair.x * 0.8);
      gl_Position = projectionMatrix * mvPosition;
`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vHair, vHairN;")
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
    // dark and matted at the foot, fresh green toward the tips; every thread a shade of its own, with paler joints
    diffuseColor.rgb *= mix(0.32, 1.15, smoothstep(0.0, 0.75, vHair.y)) * (0.75 + 0.5 * vHair.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.06, 0.85), vHair.y * 0.6);
    diffuseColor.rgb *= 0.93 + 0.07 * sin(vHair.y * 90.0);`)
    // (both sides are its front: the normal already faces the camera)
    .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vHairN), nonPerturbedNormal = normal;\nfloat faceDirection = 1.0;")
    .replace("#include <lights_fragment_end>", /* glsl */ `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
      // (threads this thin let the light straight through)
      reflectedLight.directDiffuse += directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * vec3(0.36, 0.4, 0.26) * (0.4 + 0.6 * vHair.y);
    #endif`);
};
hairMat.customProgramCacheKey = () => "algaeHair";
