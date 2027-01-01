// Shared materials + small shader patches (sway for plants, caustics for the floor).
import { addGrains } from "./substrateSkin";
import { type BufferGeometry, CustomBlending, DoubleSide, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector4, type WebGLProgramParametersWithUniforms } from "three";
import { TANK } from "#config";
import { gfxUniforms } from "#graphics";
import { fishFx } from "#models/fish/swimMaterial";
import { addCraft } from "./craftSkin";
import { addClear, addGear } from "./gearSkin";
import { addBites, addVeins } from "./leafVeins";
import { addReef } from "./reefSkin";
import { addFurrows } from "./trailLook";
import { addStone } from "./stoneSkin";
import { addDetail, withDetail, waterLine } from "./surfaceDetail";

export const timeUniform = { value: 0 };

/** Vertex-colored material used by rocks and decor (hard or smooth edges come from each geometry's normals), with a
 *  pitted, worn surface in the showcase look (see surfaceDetail.ts). */
export const decorMat = withDetail(new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8 }), "hard", timeUniform);
/** The lifelike reef pieces: the same light, with their pores, crusts, streaks and ridges drawn per pixel (reefSkin.ts).
 *  An anemone's tentacles wave in the water. */
export const reefMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8 });
reefMat.onBeforeCompile = (shader) => {
  addDetail(shader, "reef", timeUniform);
  addReef(shader, timeUniform);
};
reefMat.customProgramCacheKey = () => "reefSkin";
/** The lifelike stones and the clay pot: the same light, with their crystals, veins, layers and grain drawn per pixel
 *  (stoneSkin.ts). */
export const stoneMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8 });
stoneMat.onBeforeCompile = (shader) => {
  addDetail(shader, "stone", timeUniform);
  addStone(shader);
};
stoneMat.customProgramCacheKey = () => "stoneSkin";
/** The ornaments people made: the same light, with their planks, iron, gold, cloth, carved stone and pineapple rind drawn
 *  per pixel (craftSkin.ts). */
export const craftMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8 });
craftMat.onBeforeCompile = (shader) => {
  addDetail(shader, "craft", timeUniform);
  addCraft(shader);
};
craftMat.customProgramCacheKey = () => "craftSkin";
/** the material a decor model is made for */
export const decorSkin = (g: BufferGeometry) => (g.getAttribute("aReef") ? reefMat : g.getAttribute("aStone") ? stoneMat : g.getAttribute("aCraft") ? craftMat : decorMat);
/** below this height the floor has been dug right down: nothing is drawn there, and the bottom glass shows */
export const floorBare = { value: -1 };
/** The gravel bed's cut edge, behind the glass: the same grain as the bed's top. Double-sided, for the edges seen
 *  through the end panes. */
export const bedMat = withDetail(new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.95, side: DoubleSide }), "floor", timeUniform);
// (where the floor is dug bare its edge goes too: see floorBare)
const bedDetail = bedMat.onBeforeCompile.bind(bedMat);
bedMat.onBeforeCompile = (shader, renderer) => {
  bedDetail(shader, renderer);
  shader.uniforms.uBare = floorBare;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uBare;")
    .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vSdW.y < uBare) discard;");
};
bedMat.customProgramCacheKey = () => "bedCut";
addGrains(bedMat, "edge");
/** The gear, the basking platform and the breeder box: the same light, with their plastic, metal, turf, froth and print
 *  drawn per pixel (gearSkin.ts) ... */
export const gearMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.6 });
gearMat.onBeforeCompile = (shader) => {
  addDetail(shader, "gear", timeUniform);
  addGear(shader);
};
gearMat.customProgramCacheKey = () => "gearSkin";
/** ... and their clear parts */
export const gearClearMat = new MeshStandardMaterial({
  vertexColors: true, roughness: 0.15, transparent: true, depthWrite: false,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
});
gearClearMat.onBeforeCompile = (shader) => {
  addDetail(shader, "gear", timeUniform);
  addClear(shader);
};
gearClearMat.customProgramCacheKey = () => "gearClear";
/** both, for a model of `GearMesher` with clear parts (its two groups) */
export const GEAR_SKIN = [gearMat, gearClearMat];

/** Glow-in-the-dark decor: the vertex colors also shine on their own, more the darker the tank (`glowAmount`, set from
 *  the Tank Light's strength in stage.ts: 1 with the lamp off, a faint sheen with it on). */
export const glowAmount = { value: 1 };
export const glowMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8 });
glowMat.onBeforeCompile = (shader) => {
  addDetail(shader, "stone", timeUniform);
  addStone(shader);
  shader.uniforms.uGlow = glowAmount;
  shader.uniforms.uGlowPass = fishFx.glowPass;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uGlow;\nuniform float uGlowPass;")
    // the night glow pass (systems/fishGlow.ts) draws these flat in their own green, to be laid above the night tint
    .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n#ifdef USE_COLOR\nif (uGlowPass > 0.5) {\nfloat top = max(max(vColor.r, vColor.g), max(vColor.b, 0.001));\ngl_FragColor = vec4(pow(vColor.rgb / top, vec3(2.2)) * (0.3 + 0.7 * smoothstep(0.3, 0.95, top)) * (0.65 + 0.35 * abs(dot(normalize(normal), normalize(vViewPosition)))), 1.0);\n}\n#endif")
    .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance += vColor.rgb * uGlow;\n#endif");
};
glowMat.customProgramCacheKey = () => "glowDecor";

/** Plants sway in the vertex shader based on height (attribute-free: uses local y). */
export const plantMat = new MeshStandardMaterial({
  vertexColors: true,
  flatShading: false,
  roughness: 0.7,
  side: DoubleSide,
});
/** the room inside the glass, for the sway: half the tank's width and depth, or for the bowl 0, 0, its radius and its middle's height */
const room = new Vector4();
const glassRoom = {
  get value() {
    return TANK.round ? room.set(0, 0, TANK.R, TANK.cy) : room.set(TANK.w / 2, TANK.d / 2, 0, 0);
  },
};
/** the sway, shared by both plant materials */
function addSway(shader: WebGLProgramParametersWithUniforms, amp = 0.06) {
  shader.uniforms.uTime = timeUniform;
  shader.uniforms.uGlass = glassRoom;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform vec4 uGlass;\nattribute float aRoot;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      // sways about aRoot: the gravel for most plants, the point a leaf leaves its stiff stem for others
      float h = max(position.y - aRoot, 0.0);
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = modelMatrix[3].xyz;
      #endif
      float ph = ip.x * 1.7 + ip.z * 2.3;
      float k = h * h * ${amp.toFixed(3)};
      vec3 sway = vec3(sin(uTime * 1.3 + ph + h * 0.9) * k, 0.0, cos(uTime * 1.1 + ph * 1.3 + h * 0.7) * k * 0.6);
      #ifndef USE_INSTANCING
        // (the nearer the glass, the less of it goes that way: nothing sways through)
        mat3 turnM = mat3(modelMatrix);
        vec3 at = (modelMatrix * vec4(position, 1.0)).xyz, go = turnM * sway;
        if (uGlass.z > 0.0) {
          vec2 outward = at.xz / max(length(at.xz), 1e-4);
          float gap = max(sqrt(max(uGlass.z * uGlass.z - (at.y - uGlass.w) * (at.y - uGlass.w), 0.0)) - length(at.xz), 0.0), far = max(dot(go.xz, outward), 0.0);
          go.xz -= outward * (far * far / (gap + far + 1e-5));
        } else {
          vec2 gap = max(uGlass.xy - sign(go.xz) * at.xz, 0.0);
          go.xz *= gap / (gap + abs(go.xz) + 1e-5);
        }
        // (back into the plant's own space: it is only turned and scaled)
        sway = (go * turnM) / vec3(dot(turnM[0], turnM[0]), dot(turnM[1], turnM[1]), dot(turnM[2], turnM[2]));
      #endif
      transformed += sway;`,
    );
}
plantMat.onBeforeCompile = (shader) => {
  addSway(shader);
  addDetail(shader, "leaf", timeUniform);
};
plantMat.customProgramCacheKey = () => "plantSway";

/** The lifelike plants: the same sway and light, with the veins of each leaf drawn per pixel (leafVeins.ts). */
export const leafMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.7, side: DoubleSide });
leafMat.onBeforeCompile = (shader) => {
  addSway(shader);
  addDetail(shader, "leaf", timeUniform);
  addVeins(shader);
};
leafMat.customProgramCacheKey = () => "leafVeins";
/** the material a plant model is made for */
export const plantSkin = (g: BufferGeometry) => (g.getAttribute("aVein") ? leafMat : plantMat);

/** what a plant's color is multiplied by as it suffers: yellowing, browning, dead */
const WILT = [0xffffff, 0xf2e08c, 0xc99a58, 0x6e5238];
const looks = new Map<string, MeshStandardMaterial>();
/** plantSkin as this plant stands now: `wilt` 0 healthy .. 3 dead, `still` out of the water (it barely stirs), and
 *  `chewed` how much of it is bitten away (0..1; few different values, each has a material of its own) */
export function plantLook(g: BufferGeometry, wilt: number, still: boolean, chewed = 0): MeshStandardMaterial {
  const base = plantSkin(g);
  if (base !== leafMat && !g.getAttribute("aLeaf")) chewed = 0;
  if (!wilt && !still && !chewed) return base;
  const key = `${base === leafMat ? "leaf" : "plant"}${wilt}${still ? "s" : ""}${chewed ? `c${chewed}` : ""}`;
  let m = looks.get(key);
  if (!m) {
    m = base.clone();
    m.color.setHex(WILT[wilt]);
    m.onBeforeCompile = (shader) => {
      addSway(shader, still ? 0.008 : 0.06);
      addDetail(shader, "leaf", timeUniform);
      if (base === leafMat) addVeins(shader);
      if (chewed) addBites(shader, chewed, base === leafMat);
    };
    m.customProgramCacheKey = () => `${base === leafMat ? "leafVeins" : "plantSway"}${still ? "Still" : ""}${chewed ? "Bitten" : ""}`;
    looks.set(key, m);
  }
  return m;
}

/** the floor's underside, on the glass: faces down only, so it isn't seen through a spot dug bare */
export const underMat = withDetail(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), "floor", timeUniform);
/** Gravel floor with animated caustic light ripples. */
export const floorMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.95 });
export const causticStrength = { value: 0.2 };
floorMat.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = timeUniform;
  shader.uniforms.uCaustic = causticStrength;
  shader.uniforms.uC2 = gfxUniforms.caustic2;
  shader.uniforms.uLevel = waterLine;
  shader.uniforms.uBare = floorBare;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
    .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nuniform float uTime;\nuniform float uCaustic;\nuniform float uC2;\nuniform float uLevel;\nuniform float uBare;")
    .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vWPos.y < uBare) discard;")
    .replace(
      "#include <dithering_fragment>",
      `float c1 = sin(vWPos.x * 3.1 + uTime * 0.9 + sin(vWPos.z * 2.3 + uTime * 0.6));
       float c2 = sin(vWPos.z * 3.7 - uTime * 0.7 + sin(vWPos.x * 2.1 - uTime * 0.5));
       float c = pow(clamp(1.0 - abs(c1 + c2) * 0.5, 0.0, 1.0), 6.0);
       // High graphics: a finer, faster second layer so the light net looks like real caustics
       float d1 = sin(vWPos.x * 7.3 - uTime * 1.4 + sin(vWPos.z * 5.1 + uTime * 1.1));
       float d2 = sin(vWPos.z * 8.1 + uTime * 1.2 + sin(vWPos.x * 4.7 - uTime * 0.9));
       c += uC2 * 0.55 * pow(clamp(1.0 - abs(d1 + d2) * 0.5, 0.0, 1.0), 8.0);
       // (only under the water: dry ground has no light net)
       gl_FragColor.rgb += c * uCaustic * step(vWPos.y, uLevel) * vec3(0.75, 0.95, 1.0);
       #include <dithering_fragment>`,
    );
  addDetail(shader, "floor", timeUniform);
};
floorMat.customProgramCacheKey = () => "floorCaustic";
addGrains(floorMat, "floor");
addFurrows(floorMat);
