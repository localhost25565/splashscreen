// Renderer, camera, lights, tank frame, gravel floor, water surface and fog.
import { floorHeight, floorSlope, groundTop, layerOrder, MATERIALS, strata, glassFloor, bedMaterial, BARE } from "./ground";
import { bedKind, SHARE_ATTRIBUTES } from "./substrateSkin";
import { createPieces } from "./substratePieces";
import { BackSide, SpotLight, BoxGeometry, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, LatheGeometry, Vector2, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer } from "three";
import { BOWL_FOOT, TANK, bowlRadius, bowlRim } from "#config";
import { lidOn } from "#models/gear/lid";
import { paint } from "#models/geo";
import { underMat, floorBare, bedMat, craftMat, floorMat, decorMat, gearMat, gearClearMat, glowMat, glowAmount, leafMat, plantMat, reefMat, stoneMat } from "./materials";
import { detail, natural, netStrength, waterLine } from "./surfaceDetail";
import { bowlMat, CASE_BASE, CASE_MATERIALS, createBowlGlass, createPanes, createTrim, edgeMat, paneThickness, setBed, setCase } from "./tankCase";
import { GLASS_GAP, createSurface, createWaterline, surfaceLook } from "./waterSurface";
import { backgroundById, backgroundTexture, layerDef, skirtColor, substrateById, substrateColor } from "./look";
import { createDarkness, createGround } from "./surround";
import { Shown } from "./shown";
import { Surroundings } from "./surroundings";
import { fitMirror, mirrorPane, tankMirror } from "./tankMirror";
import { FINISH } from "#config/finish";
import { graphics } from "#graphics";

/** let a pet or an item throw and catch real shadows from the Tank Light (High graphics) */
/** the spotlight's strength per unit of lamp brightness */
const BEAM_POWER = 30;
/** where the lamp hangs and where it points, shared with the volumetric beam so both match */
export const BEAM = { pos: new Vector3(0, TANK.h + 0.6, 0.2), target: new Vector3(0, 0, -0.4), angle: 1.05, penumbra: 0.8 };
/** the default aim, kept when the lamp moves: straight down and a little toward the back */
const BEAM_AIM = BEAM.target.clone().sub(BEAM.pos);
/** how long the Tank Light's bar is: it spans the tank, 0.3 in from each end glass */
export const lightBarLength = () => (TANK.round ? 2 * bowlRim() + 0.6 : Math.max(1.4, TANK.w - 0.6));
/** how far the lamp's vertex may travel (Lv 2 "Position"): along the bar left/right, and the bar itself front/back,
 *  kept clear of the filter and feeder on the back rim and the lid strip at the front */
export const BEAM_RANGE = { x: TANK.round ? 0 : lightBarLength() / 2 - 0.35, zBack: TANK.round ? 0 : Math.max(0, TANK.d / 2 - 0.85), zFront: TANK.round ? 0 : Math.max(0, TANK.d / 2 - 0.45) };
/** put the lamp back over the middle of the (new) tank and work out its range again: after the tank size changes */
function resetBeam() {
  BEAM.pos.set(0, TANK.h + 0.6, 0.2);
  BEAM.target.set(0, 0, -0.4);
  BEAM_AIM.copy(BEAM.target).sub(BEAM.pos);
  BEAM_RANGE.x = TANK.round ? 0 : lightBarLength() / 2 - 0.35;
  // the bowl's desk lamp stays put; a tank's bar slides front and back
  BEAM_RANGE.zBack = TANK.round ? 0 : Math.max(0, TANK.d / 2 - 0.85);
  BEAM_RANGE.zFront = TANK.round ? 0 : Math.max(0, TANK.d / 2 - 0.45);
}
/** the cone's half-angle for a 0..1 Beam width (Lv 2): 0.5 is the original 1.05 rad, 1 floods the top corners too */
export function beamAngle(width: number) {
  return MathUtils.lerp(0.65, 1.45, MathUtils.clamp(width, 0, 1));
}
/** lamp vertex for a -1..1 spot: x along the bar, z = where the bar hangs (the vertex sits 0.2 in front of the bar's middle) */
export function lampSpot(sx: number, sz: number, out = new Vector3()) {
  const x = MathUtils.clamp(sx, -1, 1) * BEAM_RANGE.x;
  const z = sz < 0 ? sz * BEAM_RANGE.zBack : sz * BEAM_RANGE.zFront;
  return out.set(x, TANK.h + 0.6, MathUtils.clamp(z, -BEAM_RANGE.zBack, BEAM_RANGE.zFront) + 0.2);
}
const _spot = new Vector3();

export function castShadows(o: Object3D) {
  o.traverse((c) => {
    if ((c as Mesh).isMesh && !c.userData.noShadow) c.castShadow = c.receiveShadow = true;
  });
}

export interface Stage {
  renderer: WebGLRenderer;
  /** filled by React (world/vivarium.tsx) with what follows, the pets and all that is in the water */
  scene: Scene;
  readonly lights: readonly Object3D[];
  /** the tank itself: its case, ground and water (one thing, a new one after rebuild) */
  readonly case: Shown<Object3D>;
  readonly darkness: Object3D;
  camera: PerspectiveCamera;
  fog: Fog;
  surface: Mesh;
  /** the warm strip on the lid's front edge: lit only while the bought Tank Light is on */
  lidStrip: Mesh;
  /** the Tank Light as a real spotlight: it lights (and is blocked by) what is in the tank, so plants, decor and pets catch the beam and throw shadows. (At night the tank is kept out of the night tint while it shines, so it needs no extra push.) */
  setLightRig(color: number, strength: number): void;
  /** 0 day .. 1 deep night: the showcase sun turns into a moon */
  setNight(night: number): void;
  /** the showcase look: low, even light gives way to one strong sun with real shadows, and surfaces get fine detail */
  setShowcase(on: boolean): void;
  readonly showcase: boolean;
  /** the way the showcase sun shines (a unit vector, pointing down into the tank): the light shafts follow it */
  readonly sunDir: Vector3;
  /** move the lamp's vertex (Lv 2 Position, -1..1 each way) and set the cone's width (0..1); the spotlight and the light shafts both follow */
  setBeamSpot(sx: number, sz: number, width: number): void;
  /** real shadows from the Tank Light, only while it shines (Low graphics: a smaller map, refreshed a third as often; High: every frame, up to ~60 a second) */
  setShadows(on: boolean): void;
  /** show or hide the lid (the hood and its strip) */
  setLid(on: boolean): void;
  /** 2D front-view camera pose, recomputed on resize */
  front: { pos: Vector3; target: Vector3; fov: number };
  /** how sharp to draw: device pixels per point */
  setPixelRatio(r: number): void;
  readonly pixelRatio: number;
  /** size the canvas: set by React Three Fiber (world/canvas.tsx), the only one that does. Null until it has started */
  fit: ((width: number, height: number, pixelRatio: number) => void) | null;
  maxPixelRatio: number;
  resize(): void;
  updateSurface(t: number): void;
  floorHeight(x: number, z: number): number;
  /** the ground changed shape (ground.ts): refit the bed to it */
  reshape(): void;
  /** no crumbs or pebbles at these places (x, z and radius, one after another): a crab has dug there */
  clearPieces(spots: readonly number[]): void;
  /** the water level changed (or the ground, at the glass): refit the water to TANK.level */
  fill(): void;
  /** the gravel, for finding where on the ground a touch lands */
  readonly floorMesh: Mesh;
  glassMat: MeshBasicMaterial;
  /** the water color seen through a side pane (its color is the fog's: set its opacity for how murky the water is) */
  sideWaterMat: MeshBasicMaterial;
  setBackground(id: string): void;
  setSubstrate(id: string): void;
  /** framed (dark trim) or glass (rimless) tank */
  setFrame(style: "framed" | "glass"): void;
  /** green murk overlay just inside the front glass (2D view only) */
  murk: Mesh<BufferGeometry, MeshBasicMaterial>;
  /** the water between a camera inside the tank and the glass: hazes the dark seen out through it (show it only then) */
  haze: Mesh;
  /** the haze's least strength (0..1) however near the glass: set it from how dirty the water is */
  hazeMin: { value: number };
  /** opaque side panels of the tank, hidden in Play mode so the view out through the glass is clear */
  sidePanels: Object3D[];
  /** the tank size changed (setTankSize): rebuild the tank, in place, and refit the camera.
   *  The look (background, substrate, frame) has to be set again after. */
  rebuild(): void;
}

export const WATER_CLEAN = new Color(0x9fd8e8);
export const WATER_DIRTY = new Color(0x6f8a3a);
/** the murky water when it is the overfed, brown kind (tea-brown) rather than the over-lit, green kind */
export const WATER_BROWN = new Color(0x8a7447);
/** the algae film's color on the glass at its greenest and its brownest */
export const MURK_GREEN = new Color(0x5f7f2a), MURK_BROWN = new Color(0x7a6030);

export { floorHeight, floorSlope };

export function createStage(container: HTMLElement): Stage {
  const maxPixelRatio = graphics.maxPixelRatio();
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true, // MSAA keeps thin fin edges smooth (cheap on tile-based mobile GPUs)
      powerPreference: "high-performance",
      stencil: false,
    });
  } catch (err) {
    throw new Error(
      "This browser couldn't start 3D graphics (WebGL 2). On iPhone, check that Lockdown Mode is off " +
        "and that Settings → Apps → Safari → Advanced → Feature Flags has WebGL 2.0 turned on. " +
        "(" + (err as Error).message + ")",
    );
  }
  renderer.setClearColor(0x1d3b42);
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const fog = new Fog(WATER_CLEAN.getHex(), 60, 120);

  const camera = new PerspectiveCamera(20, 1, 0.05, 200);

  // ---- lights: soft & even, like a studio box ----
  const hemi = new HemisphereLight(0xffffff, 0xa9c9d2, 2.4);
  const sun = new DirectionalLight(0xfff6e8, 0.55);
  sun.position.set(2, 10, 6);
  // the Tank Light: a real spotlight hanging at the lamp's spot, aimed down into the water. It falls off with distance,
  // lights the back panel, sand, plants and pets, and (on High) is blocked by them, so there is a beam, a lit pool and shade.
  const beam = new SpotLight(0xffffff, 0, 0, BEAM.angle, BEAM.penumbra, 1.1);
  beam.position.copy(BEAM.pos);
  beam.target.position.copy(BEAM.target);
  beam.castShadow = true;
  let lowShadows = false, shadowTick = 0, lastShadow = -1e9;
  beam.shadow.autoUpdate = false;
  beam.shadow.mapSize.set(1024, 1024);
  beam.shadow.camera.near = 0.4;
  beam.shadow.camera.far = 16;
  beam.shadow.bias = -0.0005;
  beam.shadow.normalBias = 0.03;
  beam.shadow.radius = 5;
  beam.shadow.intensity = 0.7;
  // the showcase look's sun: one strong, warm light from up front and to the left, throwing real shadows across the
  // tank, with a cool light from behind that rims leaves and fins. Off (0) in the plain look.
  /** 0 day .. 1 night: the showcase sun turns into a cool moon, strong enough to read through the night tint */
  let night = 0;
  const SUNLIT = new Color(0xffedcf), MOONLIT = new Color(0xa4c4ff);
  let showcase = false, lampAt = 0, lampHex = 0xeaf6ff, sunShadowTick = 0;
  const key = new DirectionalLight(0xffedcf, 0);
  const rimLight = new DirectionalLight(0x9fd0e8, 0);
  const sunDir = new Vector3();
  key.shadow.autoUpdate = false;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 3;
  /** aim the sun at the tank and fit its shadow map round it (again when the tank size changes) */
  function placeSun() {
    const { w, h, d } = TANK;
    key.target.position.set(0, h * 0.35, 0);
    key.position.set(-w * 0.28 - 1.2, h * 1.6 + 5, d * 0.55 + 3.2);
    rimLight.target.position.set(0, h * 0.4, 0);
    rimLight.position.set(w * 0.5 + 2, h + 3, -d - 3);
    sunDir.subVectors(key.target.position, key.position).normalize();
    const c = key.shadow.camera, r = Math.hypot(w, h, d) / 2 + 0.6, far = key.position.distanceTo(key.target.position);
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = Math.max(0.5, far - r - 1.5);
    c.far = far + r + 1;
    c.updateProjectionMatrix();
    key.updateMatrixWorld();
    key.target.updateMatrixWorld();
    rimLight.updateMatrixWorld();
    rimLight.target.updateMatrixWorld();
    key.shadow.needsUpdate = true;
  }
  // Low graphics keep the shadows too, just cheaper: a smaller, harder map that refreshes a third as often
  graphics.onChange((q) => {
    lowShadows = q !== "high";
    const sunSize = lowShadows ? 1024 : 2048;
    if (key.shadow.mapSize.x !== sunSize) {
      key.shadow.mapSize.set(sunSize, sunSize);
      key.shadow.map?.dispose();
      key.shadow.map = null;
      key.shadow.needsUpdate = true;
    }
    const size = lowShadows ? 512 : 1024;
    if (beam.shadow.mapSize.x !== size) {
      beam.shadow.mapSize.set(size, size);
      beam.shadow.map?.dispose();
      beam.shadow.map = null;
      beam.shadow.needsUpdate = true; // redraw the new map on the next frame, whatever the refresh rate
    }
    beam.shadow.radius = lowShadows ? 2 : 5;
  });

  // the finish of the showcase look (config/finish.ts): what surfaces reflect, and the mirrors inside the tank
  const surroundings = new Surroundings(renderer);
  const around = { back: new Color(), bed: new Color(), light: new Color(1, 1, 1) };
  function finish() {
    const f = FINISH[graphics.quality], on = showcase;
    tankMirror.strength.value = on && !TANK.round && f.shade > 0 ? f.mirror : 0; // (the mirrors look at the shaded picture)
    tankMirror.panes.value = f.panes;
    natural.value = on ? f.natural : 0;
    pieces.wear(natural.value > 0);
    if (!on || !f.reflect) {
      scene.environment = null;
      surroundings.drop();
    }
  }

  // ---- materials kept across tank rebuilds (their state, such as the chosen background, carries over) ----
  const glassMat = new MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.06, depthWrite: false, side: DoubleSide });
  // Looking into the tank from outside and out through a side pane, what is behind would show with no water in the way. Each side gets a sheet of water color just inside the glass, facing in: from outside
  // only the far one faces the camera, so it tints what is behind it but nothing in the tank in front of it
  const sideWaterMat = new MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  sideWaterMat.color = fog.color; // the water's color, kept in step as the water gets dirty
  mirrorPane(sideWaterMat);
  // What is outside the glass is out of the water fog, so from inside the tank it would look as sharp through dirty water
  // as through clean. This lines the glass on the inside, seen only from in there, in the water's color and as opaque as
  // the fog is at that distance: the view out is hazed evenly by the water up to the pane.
  // Dirty water clouds even the nearest pane, though: hazeMin sets a least strength (the fog only builds with distance).
  const hazeMat = new MeshBasicMaterial({ side: BackSide, transparent: true, opacity: 0.94, depthWrite: false });
  hazeMat.color = fog.color;
  const hazeMin = { value: 0 };
  hazeMat.onBeforeCompile = (sh) => {
    sh.uniforms.uHazeMin = hazeMin;
    sh.fragmentShader = "uniform float uHazeMin;\n" + sh.fragmentShader.replace("#include <fog_fragment>",
      "#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.a *= uHazeMin + (1.0 - uHazeMin) * fogFactor;\n#endif");
  };
  hazeMat.customProgramCacheKey = () => "water-haze";
  const backdropTex = backgroundTexture("classic");
  const backdropMat = new MeshStandardMaterial({ map: backdropTex, emissiveMap: backdropTex, emissive: 0xffffff, color: 0x000000, roughness: 1, metalness: 0 });
  const backTint = new Color();
  const topFlags = new WeakMap<BufferGeometry, Uint8Array>();
  // the pebbles, beads and chips on the bed: kept across tank rebuilds, like the materials
  const pieces = createPieces();
  graphics.onChange(finish);
  const _col = new Color();
  function recolor(geo: BufferGeometry, fn: (x: number, y: number, z: number, o: Color) => void) {
    const pos = geo.getAttribute("position") as BufferAttribute;
    const col = geo.getAttribute("color") as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const tf = topFlags.get(geo);
      fn(pos.getX(i), tf ? (tf[i] ? 1 : -1) : pos.getY(i), pos.getZ(i), _col);
      col.setXYZ(i, _col.r, _col.g, _col.b);
    }
    col.needsUpdate = true;
  }


  /**
   * The floor's mesh, white until setSubstrate colors it. It stays indexed, so sculpting works out each point once
   * (paint() would repeat every point for each triangle round it, six times over).
   */
  function floorGeo(g: BufferGeometry) {
    g.computeVertexNormals();
    g.deleteAttribute("uv");
    return g.setAttribute("color", new BufferAttribute(new Float32Array(g.getAttribute("position").count * 3).fill(1), 3));
  }

  /**
   * The bed seen through the glass: a band from `foot` up to the ground, in strips, one for each layer of it (ground.ts),
   * `segs` columns along. `col` says where column j is: its top (x, z) and the ground point it shows (wx, wz). Where the
   * wall curves, `out` gives how far out from the middle it is at each height, and the band bends along it. `zero` is the
   * height the mesh itself sits at. `userData.columns` lists where each column's corners start, and their end.
   */
  function strip(segs: number, col: (u: number) => { x: number; z: number; wx: number; wz: number }, foot: number, zero: number, out?: (y: number) => number) {
    const BEND = 0.08, pos: number[] = [], grain: number[] = [], nor: number[] = [], mats: number[] = [], tops: number[] = [], columns: number[] = [], layers: [number, number][] = [];
    // (the grain is drawn by how far along the wall and up it a spot is, so it never smears where the wall turns or leans)
    const climb = [0], round = out ? Math.PI * 2 * out(TANK.sand) : 0;
    if (out) for (let y = foot; y < TANK.h; y += BEND) climb.push(climb[climb.length - 1] + Math.hypot(BEND, out(y + BEND) - out(y)));
    const up = (y: number) => {
      const k = Math.max(0, (y - foot) / BEND), i = Math.min(climb.length - 2, Math.floor(k));
      return climb[i] + (climb[i + 1] - climb[i]) * (k - i);
    };
    // each column is built on its own, in one order of layers, so where the order changes the colors don't smear
    for (let j = 0; j < segs; j++) {
      const a = col(j / segs), b = col((j + 1) / segs), order = layerOrder((a.wx + b.wx) / 2, (a.wz + b.wz) / 2);
      const sides = [a, b].map((c) => {
        strata(c.wx, c.wz, order, layers);
        const rows = layers.length, top = floorHeight(c.wx, c.wz), r = Math.hypot(c.x, c.z) || 1;
        let y0 = foot;
        return {
          at: (y: number) => (out ? [(c.x / r) * out(y), y - zero, (c.z / r) * out(y)] : [c.x, y - zero, c.z]),
          rows: layers.map(([m, up], l) => {
            const from = y0;
            y0 = l === rows - 1 ? top : Math.max(y0, Math.min(top, up));
            return { m, y0: from, y1: y0 };
          }),
        };
      });
      // (facing out: along +z for a flat wall, from the middle for the bowl's; set by hand, as a layer may be flat)
      const n = out ? [(a.x + b.x) / 2, 0, (a.z + b.z) / 2] : [0, 0, 1];
      const len = Math.hypot(n[0], n[2]) || 1;
      columns.push(pos.length / 3);
      for (let l = 0; l < sides[0].rows.length; l++) {
        const thick = Math.max(...sides.map((s) => s.rows[l].y1 - s.rows[l].y0));
        if (thick <= 0) continue;
        const parts = out ? Math.ceil(thick / BEND) : 1;
        for (let p = 0; p < parts; p++) {
          const corner = (side: number, end: number) => {
            const { at, rows } = sides[side], { m, y0, y1 } = rows[l];
            const y = y0 + ((y1 - y0) * (p + end)) / parts, c = side ? b : a;
            pos.push(...at(y));
            if (out) grain.push(((j + side) / segs) * round, up(y));
            else grain.push(c.wx + c.wz, y);
            nor.push(n[0] / len, 0, n[2] / len);
            mats.push(m);
            tops.push((p + end) / parts);
          };
          corner(0, 0), corner(1, 0), corner(0, 1), corner(0, 1), corner(1, 0), corner(1, 1);
        }
      }
    }
    columns.push(pos.length / 3);
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("aGrain", new Float32BufferAttribute(grain, 2));
    g.setAttribute("aMat", new Float32BufferAttribute(mats, 1));
    g.setAttribute("aTop", new Float32BufferAttribute(tops, 1));
    const made = paint(g, (_x, _y, _z, o) => o.setHex(0xffffff), false);
    made.setAttribute("normal", new Float32BufferAttribute(nor, 3));
    made.userData.columns = columns;
    return made;
  }

  /** the sheet of water and its edge on the glass, made again for the level and the ground as they are now */
  function refit(surface: Mesh, line: Mesh) {
    for (const [mesh, made] of [[surface, createSurface()], [line, createWaterline()]]) {
      mesh.geometry.dispose();
      mesh.geometry = made.geometry;
      mesh.position.y = made.position.y;
      (made.material as ShaderMaterial).dispose();
    }
    const u = (line.material as ShaderMaterial).uniforms;
    u.uLine.value = TANK.level;
    waterLine.value = TANK.level;
    fitMirror();
  }

  // ---- everything sized to the tank: the ground under it and the tank itself. Built into one group so a new tank
  // size can replace it in place (see rebuild).
  function buildTank() {
    floorBare.value = glassFloor() + BARE;
    const root = new Group();
    const W = TANK.w, H = TANK.h, D = TANK.d;
    // the frame, glass and lid reach HEAD above the water line: an air gap for the Tank Light, like a real tank
    const HEAD = TANK.head, T = H + HEAD;
    root.add(createGround()); // (see surround.ts)
    if (TANK.round) return buildBowl(root);

    // lid: a dark hood; its slim front strip only lights up with the Tank Light (gear) on
    const hood = new Mesh(lidOn(W + 0.4, D + 0.4, T + 0.35), gearMat);
    root.add(hood);
    const lidStrip = new Mesh(new BoxGeometry(W + 0.2, 0.06, 0.05), new MeshBasicMaterial({ color: 0x2a3840 }));
    lidStrip.position.set(0, T + 0.4, D / 2 + 0.21);
    root.add(lidStrip);
    // ---- the case: the plastic trim (framed style) and the glass (tankCase.ts)
    const frame = createTrim();
    const { panes, edges: glassEdges } = createPanes();
    const line = createWaterline();
    root.add(frame, panes, glassEdges, line);
    // back panel backdrop (swappable painted background, see look.ts)
    // lit by the Tank Light like everything else; with the light off its own emissive glow keeps it looking exactly as before
    const backdropMesh = new Mesh(new PlaneGeometry(W, T + 0.4), backdropMat);
    backdropMesh.position.set(0, T / 2, -D / 2 - 0.02);
    root.add(backdropMesh);
    const sidePanels: Object3D[] = [panes];
    // a sheet of the water's color inside each end pane, from the gravel up to the water line
    for (const sx of [-1, 1]) {
      const water = new Mesh(new PlaneGeometry(D, 1), sideWaterMat);
      water.rotation.y = sx * -Math.PI / 2;
      water.position.set(sx * (W / 2 - 0.01), 0, 0);
      root.add(water);
      sidePanels.push(water);
    }
    // ... and one inside the front pane, facing in: the water as seen from behind the tank (from there the backdrop is not drawn)
    const frontWater = new Mesh(new PlaneGeometry(W, 1), sideWaterMat);
    frontWater.rotation.y = Math.PI;
    frontWater.position.set(0, 0, D / 2 - 0.01);
    root.add(frontWater);
    sidePanels.push(frontWater);
    // ---- gravel floor (undulating plane with pebble-tinted vertices, shaped by the ground: ground.ts) ----
    // the bed goes down to the glass floor: skirt height and the world y of its center
    const FLOOR = CASE_BASE + paneThickness(), SK = TANK.sand + 0.1 - FLOOR, SKY = SK / 2 + FLOOR;
    const white = (g: BufferGeometry, smooth = true) => paint(g, (_x, _y, _z, o) => o.setHex(0xffffff), smooth);
    /** the floor, and the skirts that make the bed a solid layer through the front, side and back glass */
    function bed() {
      // (its edges reach out to the skirts and have their points at the same places, or a slit would show between them)
      const LIP = 0.01, w = W + LIP * 2, d = D + LIP * 2, inX = (x: number) => MathUtils.clamp(x, -W / 2, W / 2), inZ = (z: number) => MathUtils.clamp(z, -D / 2, D / 2);
      const fg = new PlaneGeometry(w, d, 80, 40);
      fg.rotateX(-Math.PI / 2);
      const fp = fg.getAttribute("position") as BufferAttribute;
      for (let i = 0; i < fp.count; i++) fp.setY(i, floorHeight(inX(fp.getX(i)), inZ(fp.getZ(i))));
      // the skirt tops follow the gravel surface at the glass, so no gap (or lip) shows beside the bed with the frame hidden
      const skirt = (width: number, segs: number, at: (x: number) => [number, number]) =>
        strip(segs, (u) => {
          const x = (u - 0.5) * width, [wx, wz] = at(x);
          return { x, z: 0, wx, wz };
        }, FLOOR, SKY);
      return [
        floorGeo(fg),
        skirt(w, 80, (x) => [inX(x), D / 2]),
        ...[-1, 1].map((sx) => skirt(d, 40, (x) => [(sx * W) / 2, inZ(sx > 0 ? -x : x)])),
        skirt(w, 80, (x) => [inX(-x), -D / 2]),
      ];
    }
    const [floor, skirt, ...sideSkirts] = bed();
    const floorMesh = new Mesh(floor, floorMat);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);
    const skirtMesh = new Mesh(skirt, bedMat);
    skirtMesh.position.set(0, SKY, D / 2 + 0.01);
    root.add(skirtMesh);
    // side skirts too, so the gravel bed is a solid layer when you look in from the side (lid off), and one along the
    // back, for the view from behind
    const bedMeshes = [floorMesh, skirtMesh];
    sideSkirts.forEach((g, i) => {
      const m = new Mesh(g, bedMat);
      const sx = i === 0 ? -1 : i === 1 ? 1 : 0;
      m.rotation.y = sx ? (sx * Math.PI) / 2 : Math.PI;
      m.position.set(sx * (W / 2 + 0.01), SKY, sx ? 0 : -D / 2 - 0.01);
      root.add(m);
      bedMeshes.push(m);
    });
    // ... and its underside, on the glass floor
    const under = white(new PlaneGeometry(W + GLASS_GAP, D + GLASS_GAP, 40, 12));
    topFlags.set(under, new Uint8Array(under.getAttribute("position").count));
    const underMesh = new Mesh(under, underMat);
    underMesh.rotation.x = Math.PI / 2;
    underMesh.position.y = FLOOR;
    root.add(underMesh);
    // ---- water surface (waterSurface.ts)
    const surface = createSurface();
    root.add(surface);

    const murk = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: 0x5f7f2a, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    murk.position.set(0, 0, D / 2 - 0.03);
    murk.renderOrder = 6;
    root.add(murk);
    // algae grows on the side panes too: the same film just inside each one, facing out (so from outside only the near
    // one shows, over whatever is behind it). Children of the front film: they show, hide and fade with it
    const sideMurk = [-1, 1].map((sx) => {
      const side = new Mesh(new BufferGeometry(), murk.material);
      side.rotation.y = sx * Math.PI / 2;
      side.position.set(sx * (W / 2 - 0.03), 0, -(D / 2 - 0.03));
      side.renderOrder = 6;
      murk.add(side);
      return side;
    });
    const behind = new Mesh(new BufferGeometry(), murk.material);
    behind.rotation.y = Math.PI;
    behind.position.set(0, 0, -(D - 0.06));
    behind.renderOrder = 6;
    murk.add(behind);
    // ... and the dirty water clouds the view from above: a film just under the water line, facing up
    const top = new Mesh(new PlaneGeometry(W - 0.06, D - 0.06), murk.material);
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, 0, -(D / 2 - 0.03));
    top.renderOrder = 6;
    murk.add(top);
    // the water haze, just inside the glass and under the water line (drawn before what floats in the water in front of it)
    const haze = new Mesh(new BufferGeometry(), hazeMat);
    haze.renderOrder = 1;
    haze.visible = false;
    root.add(haze);
    const set = (m: Mesh, g: BufferGeometry) => {
      m.geometry.dispose();
      m.geometry = g;
    };
    /** stand the water at TANK.level */
    const fill = () => {
      const L = TANK.level;
      for (const water of [...sidePanels.slice(1)] as Mesh[]) {
        water.scale.y = L + 0.375;
        water.position.y = (L - 0.375) / 2;
      }
      const low = Math.min(TANK.sand - 0.1, L - 0.01), high = L - low;
      set(murk, new PlaneGeometry(W, high));
      murk.position.y = (L + low) / 2;
      for (const side of sideMurk) set(side, new PlaneGeometry(D - 0.06, high));
      set(behind, new PlaneGeometry(W - 0.06, high));
      top.position.y = L - 0.04 - murk.position.y;
      set(haze, new BoxGeometry(W - 0.08, Math.max(0.01, L - 0.06 - glassFloor()), D - 0.08));
      haze.position.y = glassFloor() + Math.max(0.01, L - 0.06 - glassFloor()) / 2;
      refit(surface, line);
    };

    return { root, W, T, D, hood, lidStrip, frame, glassEdges, sidePanels, bedMeshes, bed, surface, murk, haze, under, fill };
  }

  // ---- the round fishbowl (the Bowl size): a glass ball with a flat foot and an open top. TANK.w / d are its widest
  // diameter and bowlRadius(y) the glass's inner radius at each height; the rest of the game keeps inside it with
  // keepInTank() and friends (config/tank.ts).
  /** a band of the bowl's wall from y0 to y1, `off` out from the inside of the glass (closed round, open top and bottom) */
  function bowlWall(y0: number, y1: number, off: number, rows = 24, segs = 64) {
    const pts: Vector2[] = [];
    for (let i = 0; i <= rows; i++) {
      const y = y0 + ((y1 - y0) * i) / rows;
      pts.push(new Vector2(bowlRadius(y) + off, y));
    }
    return new LatheGeometry(pts, segs);
  }
  /** a round, flat grid (rings × segments), so it can be bent (the gravel, the water surface) */
  function disc(radius: (a: number) => number, rings: number, segs: number, y: (x: number, z: number) => number) {
    const pos: number[] = [], idx: number[] = [];
    pos.push(0, y(0, 0), 0);
    for (let r = 1; r <= rings; r++)
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2, k = (r / rings) * radius(a);
        const x = Math.sin(a) * k, z = Math.cos(a) * k;
        pos.push(x, y(x, z), z);
      }
    const at = (r: number, s: number) => (r === 0 ? 0 : 1 + (r - 1) * segs + (s % segs));
    for (let r = 0; r < rings; r++)
      for (let s = 0; s < segs; s++) {
        if (r === 0) idx.push(0, at(1, s), at(1, s + 1));
        else idx.push(at(r, s), at(r + 1, s), at(r + 1, s + 1), at(r, s), at(r + 1, s + 1), at(r, s + 1));
      }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function buildBowl(root: Group) {
    const W = TANK.w, H = TANK.h, D = TANK.d, T = H + TANK.head;
    const FOOT = BOWL_FOOT; // the inside of the glass foot

    // ---- glass: the wall, and its rolled lip and solid foot (tankCase.ts)
    const { ball: glass, solid: glassEdges } = createBowlGlass();
    const line = createWaterline();
    root.add(glass, glassEdges, line);
    // (a bowl has no frame and no lid: these stay empty, so the frame style switch has nothing to show or hide)
    const frame = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ visible: false }));
    const hood = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ visible: false }));
    const lidStrip = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: 0x2a3840 }));
    root.add(frame, hood, lidStrip);

    // (no backdrop: a bowl is clear all round, with the dark seen through its far side. The tank keeps its background
    // setting for when it is swapped for a box tank.)

    // the water seen through the far side of the bowl: the inside of the wall up to the water line, facing in (so from
    // outside only the far half draws), in the water's color. It tints what's behind the bowl, a little less than a
    // tank's side panes do, since a bowl is all glass
    const bowlWaterMat = new MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: BackSide });
    bowlWaterMat.color = fog.color;
    const water = new Mesh(new BufferGeometry(), bowlWaterMat);
    water.onBeforeRender = () => (bowlWaterMat.opacity = sideWaterMat.opacity * 0.6);
    root.add(water);
    const sidePanels: Object3D[] = [glass, water]; // hidden from inside the water (Play mode), so the view out is clean

    // ---- gravel: a round bed out to the glass, bending with the same procedural floor as the tanks
    /** where the ground meets the glass that way round: the first place, going out, where the wall is no higher than it */
    const bedR = (a: number) => {
      const sx = Math.sin(a), sz = Math.cos(a), STEPS = 24;
      const inside = (r: number) => r < bowlRadius(Math.max(FOOT, floorHeight(sx * r, sz * r))) - 0.008; // (as far in as the skirt: no slit between them)
      let lo = bowlRadius(FOOT) - 0.02, hi = TANK.R;
      const step = (hi - lo) / STEPS;
      for (let i = 0; i < STEPS && inside(lo + step); i++) lo += step;
      hi = Math.min(hi, lo + step);
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2;
        if (inside(mid)) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    /** the floor, and the bed's side seen through the curved glass, bent along it from the foot up to the gravel's edge */
    function bed() {
      const SEGS = 72, edge = Array.from({ length: SEGS + 1 }, (_, i) => bedR(((i % SEGS) / SEGS) * Math.PI * 2));
      const radius = (a: number) => edge[Math.round((a / (Math.PI * 2)) * SEGS)];
      const floor = floorGeo(disc(radius, 22, SEGS, floorHeight));
      // (the solid foot shows the bed's color only where there is one)
      const r = bowlRadius(FOOT) * 0.8;
      let laid = 0;
      for (let i = 0; i < 16; i++) if (floorHeight(Math.sin(i * 2.4) * r * Math.sqrt(i / 15), Math.cos(i * 2.4) * r * Math.sqrt(i / 15)) > floorBare.value) laid += 1 / 16;
      bowlMat.uniforms.uLaid.value = laid;
      const skirt = strip(SEGS, (u) => {
        const a = u * Math.PI * 2, x = Math.sin(a) * radius(a), z = Math.cos(a) * radius(a);
        return { x, z, wx: x, wz: z };
      }, FOOT, 0, (y) => bowlRadius(y) - 0.008);
      return [floor, skirt];
    }
    const [floor, skirt] = bed();
    const floorMesh = new Mesh(floor, floorMat);
    floorMesh.receiveShadow = true;
    const skirtMesh = new Mesh(skirt, bedMat);
    root.add(floorMesh, skirtMesh);
    const bedMeshes = [floorMesh, skirtMesh];
    // ... and its underside, on the glass foot
    const under = paint(disc(() => bowlRadius(FOOT), 5, 48, () => 0), (_x, _y, _z, o) => o.setHex(0xffffff), true);
    topFlags.set(under, new Uint8Array(under.getAttribute("position").count));
    const underMesh = new Mesh(under, underMat);
    underMesh.rotation.x = Math.PI;
    underMesh.position.y = FOOT;
    root.add(underMesh);

    // ---- water surface (waterSurface.ts)
    const surface = createSurface();
    root.add(surface);

    // ---- algae film just inside the glass, facing out (from outside only the near half shows), and one under the
    // water line facing up for the view from above
    const murk = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: 0x5f7f2a, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    murk.renderOrder = 6;
    const murkTop = new Mesh(new BufferGeometry(), murk.material);
    murkTop.renderOrder = 6;
    murk.add(murkTop);
    root.add(murk);
    // the water haze seen from inside (Play mode): the wall and the underside of the surface, facing in
    const haze = new Mesh(new BufferGeometry(), hazeMat);
    const hazeTop = new Mesh(new BufferGeometry(), hazeMat);
    hazeTop.renderOrder = 1;
    haze.add(hazeTop);
    haze.renderOrder = 1;
    haze.visible = false;
    root.add(haze);
    const set = (m: Mesh, g: BufferGeometry) => {
      m.geometry.dispose();
      m.geometry = g;
    };
    /** stand the water at TANK.level */
    const fill = () => {
      const L = TANK.level, under = Math.max(FOOT + 0.01, L - 0.06), low = Math.max(FOOT, Math.min(TANK.sand - 0.1, L - 0.05));
      set(water, bowlWall(FOOT, Math.max(FOOT + 0.01, L), -0.01, 24, 56));
      set(murk, bowlWall(low, Math.max(low + 0.01, L), -0.03, 16, 56));
      set(murkTop, disc(() => Math.max(0.05, bowlRadius(L) - 0.04), 4, 40, () => 0));
      murkTop.position.y = L - 0.04;
      set(haze, bowlWall(FOOT, under, -0.05, 16, 48));
      set(hazeTop, disc(() => Math.max(0.05, bowlRadius(under) - 0.05), 4, 40, () => 0));
      hazeTop.position.y = under;
      refit(surface, line);
    };

    return { root, W, T, D, hood, lidStrip, frame, glassEdges, sidePanels, bedMeshes, bed, surface, murk, haze, under, fill };
  }
  let t = buildTank();
  let substrate = "sand";
  t.fill();
  const shown = new Shown<Object3D>(t.root);
  placeSun();

  const front = { pos: new Vector3(), target: new Vector3(), fov: 20 };
  let pixelRatio = maxPixelRatio;

  const stage: Stage = {
    renderer,
    scene,
    lights: [hemi, sun, beam, beam.target, key, key.target, rimLight, rimLight.target],
    case: shown,
    darkness: createDarkness(),
    camera,
    fog,
    surface: t.surface,
    lidStrip: t.lidStrip,
    get showcase() {
      return showcase;
    },
    sunDir,
    clearPieces: pieces.clear,
    setShowcase(on) {
      showcase = on;
      key.castShadow = on;
      key.shadow.needsUpdate = on;
      detail.value = on ? 1 : 0;
      netStrength.value = on ? 0.9 : 0;
      finish();
      stage.setLightRig(lampHex, lampAt);
    },
    setLightRig(color, strength) {
      lampHex = color;
      lampAt = strength;
      const k = Math.min(1, strength);
      // with the lamp on, the flat ambient steps back and the lamp does the lighting
      glowAmount.value = 0.12 + 0.6 * (1 - k); // glow-in-the-dark decor shines most in the dark
      hemi.intensity = 2.4 - 1.4 * k;
      hemi.color.setHex(0xffffff).lerp(backTint.setHex(color), 0.2 * k);
      hemi.groundColor.setHex(0xa9c9d2).lerp(backTint.setHex(color).multiplyScalar(0.35), 0.7 * k);
      sun.intensity = 0.55 * (1 - 0.8 * k);
      beam.color.setHex(color).lerp(backTint.setHex(0xfff8ee), color === 0xeaf6ff ? 0.85 : 0.1);
      beam.intensity = BEAM_POWER * strength;
      // the back panel: lit by the beam; a faint glow of its own so the unlit corners aren't pure black
      backdropMat.color.setScalar(k);
      backdropMat.emissive.setHex(0xffffff).multiplyScalar(1 - k).add(backTint.setHex(color).multiplyScalar(0.07 * k));
      key.intensity = rimLight.intensity = 0;
      if (showcase) {
        // the sun does the lighting and the fill steps back, so there is shade, but never so deep that plants and pets get lost in it. The
        // Tank Light, when it shines, takes over most of the sun's part.
        hemi.intensity = 2 - 0.8 * k + 0.9 * night * (1 - k);
        hemi.color.setHex(0xd4ecf4).lerp(backTint.setHex(color), 0.3 * k);
        hemi.groundColor.setHex(0x6a8074);
        sun.intensity = 0.75 - 0.35 * k; // (from the front: it reaches in under the leaves)
        key.color.copy(SUNLIT).lerp(MOONLIT, night);
        key.intensity = (3 + 2.6 * night) * (1 - 0.6 * k);
        rimLight.intensity = 1.5 * (1 - 0.5 * k);
        backdropMat.color.setScalar(0.5 + 0.5 * k);
        backdropMat.emissive.setHex(0xffffff).multiplyScalar((0.26 + 0.24 * night) * (1 - k)).add(backTint.setHex(color).multiplyScalar(0.05 * k));
        // what is round a surface takes over part of the even fill light, and shows in what is smooth
        const { reflect } = FINISH[graphics.quality];
        if (reflect > 0) {
          around.light.setHex(0xfffaf0).lerp(backTint.setHex(color), 0.75 * k);
          scene.environment = surroundings.get(around);
          scene.environmentIntensity = 0.62 * hemi.intensity * reflect;
          hemi.intensity *= 1 - 0.36 * Math.min(1, reflect);
        }
      }
    },
    setNight(dark) {
      night = dark;
    },
    setBeamSpot(sx, sz, width) {
      lampSpot(sx, sz, _spot);
      const angle = beamAngle(width);
      if (_spot.equals(BEAM.pos) && angle === BEAM.angle) return;
      BEAM.angle = beam.angle = angle;
      BEAM.pos.copy(_spot);
      BEAM.target.copy(_spot).add(BEAM_AIM);
      beam.position.copy(BEAM.pos);
      beam.target.position.copy(BEAM.target);
      beam.target.updateMatrixWorld();
      beam.shadow.needsUpdate = true;
    },
    setShadows(on) {
      // the showcase sun shines whether or not the Tank Light does: pets' shadows move with them, every other frame
      if (showcase && ++sunShadowTick % (lowShadows ? 3 : 2) === 0) key.shadow.needsUpdate = true;
      beam.shadow.autoUpdate = false;
      if (!on) return;
      if (lowShadows) {
        if (++shadowTick % 3 === 0) beam.shadow.needsUpdate = true;
        return;
      }
      // High: every frame, but no more than about 60 a second. On a 120 or 144 Hz screen every pet would otherwise be
      // drawn into the map twice as often, for a soft shadow on the gravel that can't look any different
      const now = performance.now();
      if (now - lastShadow >= 1000 / 72) {
        lastShadow = now;
        beam.shadow.needsUpdate = true;
      }
    },
    setLid(on) {
      t.hood.visible = on;
      t.lidStrip.visible = on;
    },
    front,
    maxPixelRatio,
    glassMat,
    sideWaterMat,
    murk: t.murk,
    haze: t.haze,
    hazeMin,
    sidePanels: t.sidePanels,
    floorHeight,
    setBackground(id) {
      const { swatch } = backgroundById(id);
      around.back.set(swatch[0]).lerp(backTint.set(swatch[1]), 0.5);
      const t = backgroundTexture(id);
      // free the old picture's GPU copy (its canvas stays cached, so going back to it just uploads it again)
      if (backdropMat.map && backdropMat.map !== t) backdropMat.map.dispose();
      backdropMat.map = backdropMat.emissiveMap = t;
      backdropMat.needsUpdate = true;
    },
    setFrame(style) {
      t.frame.visible = style !== "glass";
      // framed tanks are glued with black silicone, rimless ones with clear
      edgeMat.uniforms.uSeal.value = style === "glass" ? 0 : 1;
    },
    setSubstrate(id) {
      const def = substrateById(id);
      substrate = id;
      setBed(_col.setHex(def.skirtTop));
      around.bed.setHex(def.skirtTop);
      const [floor, ...skirts] = t.bedMeshes.map((m) => m.geometry);
      // what lies on top at each point, blending over one grid cell where two materials meet (substrateSkin.ts draws it)
      const bedAt = MATERIALS.indexOf(bedMaterial(id)), fp = floor.getAttribute("position");
      const mix = SHARE_ATTRIBUTES.map(() => new Float32Array(fp.count * 3));
      for (let i = 0; i < fp.count; i++)
        for (const [m, w] of groundTop(fp.getX(i), fp.getZ(i))) {
          const k = m < 0 ? bedAt : m;
          mix[Math.floor(k / 3)][i * 3 + (k % 3)] += w;
        }
      mix.forEach((values, n) => floor.setAttribute(SHARE_ATTRIBUTES[n], new BufferAttribute(values, 3)));
      bedKind.value = bedAt;
      // the sides: each layer in its own color, the starting bed at the bottom
      for (const g of skirts) {
        const pos = g.getAttribute("position"), mat = g.getAttribute("aMat"), top = g.getAttribute("aTop"), col = g.getAttribute("color") as BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const m = mat.getX(i);
          skirtColor(m < 0 ? def : layerDef(MATERIALS[m]), pos.getX(i) + pos.getZ(i), top.getX(i) > 0.5, _col);
          col.setXYZ(i, _col.r, _col.g, _col.b);
        }
        col.needsUpdate = true;
      }
      recolor(t.under, (x, y, _z, o) => skirtColor(def, x, y > 0, o));
      const [floorMesh, ...sides] = t.bedMeshes;
      t.root.add(pieces.group);
      pieces.update(bedAt, floorMesh, sides);
    },
    reshape() {
      t.bed().forEach((g, i) => {
        t.bedMeshes[i].geometry.dispose();
        t.bedMeshes[i].geometry = g;
      });
      stage.setSubstrate(substrate);
      t.fill();
      beam.shadow.needsUpdate = key.shadow.needsUpdate = true;
    },
    fill() {
      t.fill();
    },
    get floorMesh() {
      return t.bedMeshes[0];
    },
    setPixelRatio(r) {
      pixelRatio = r;
      stage.resize();
    },
    get pixelRatio() {
      return pixelRatio;
    },
    fit: null,
    resize() {
      const w = container.clientWidth, h = container.clientHeight;
      stage.fit?.(w, h, pixelRatio);
      const aspect = w / h;
      camera.aspect = aspect;
      // Fit the tank (plus a little frame) into view, leaving room for HUD bars.
      const { W, T, D } = t;
      const fov = front.fov;
      const tan = Math.tan(MathUtils.degToRad(fov / 2));
      const portrait = aspect < 1;
      const fitW = portrait ? W / 2 / 0.97 : (W + 1.9) / 2; // phones: the tank fills the width
      const fitH = (T + 1.4) / 2 / (portrait ? 0.62 : 0.78); // reserve room for HUD
      const dist = Math.max(fitH / tan, fitW / (tan * aspect));
      const cy = T / 2 - 0.1; // (a little low, to take in the light under it)
      front.target.set(0, cy, 0);
      front.pos.set(0, cy + dist * 0.05, D / 2 + dist);
      camera.updateProjectionMatrix();
    },
    rebuild() {}, // replaced below, once `stage` exists
    updateSurface(time) {
      surfaceLook.time.value = time;
      surfaceLook.water.value.copy(fog.color).convertLinearToSRGB();
      surfaceLook.sunDir.value.copy(sunDir);
      setCase(night, glassMat.opacity);
    },
  };
  // materials made fresh by each build (shared ones such as the gravel's are reused, so they're left alone)
  const keep = new Set<unknown>([...CASE_MATERIALS, glassMat, sideWaterMat, hazeMat, backdropMat, bedMat, underMat, floorMat, decorMat, gearMat, gearClearMat, glowMat, plantMat, leafMat, reefMat, stoneMat, craftMat]);
  stage.rebuild = () => {
    const old = t;
    shown.remove(old.root);
    old.root.remove(pieces.group); // (it moves to the new tank)
    old.root.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) if (!keep.has(mat)) mat.dispose();
    });
    resetBeam();
    beam.position.copy(BEAM.pos);
    beam.target.position.copy(BEAM.target);
    beam.target.updateMatrixWorld();
    beam.angle = BEAM.angle;
    beam.shadow.needsUpdate = true;
    t = buildTank();
    t.fill();
    finish();
    shown.add(t.root);
    placeSun();
    stage.surface = t.surface;
    stage.lidStrip = t.lidStrip;
    stage.murk = t.murk;
    stage.haze = t.haze;
    stage.sidePanels = t.sidePanels;
    stage.resize();
  };
  stage.setSubstrate("sand");
  return stage;
}
