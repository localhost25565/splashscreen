// Renderer, camera, lights, room, tank frame, gravel floor, water surface and fog.
import { AdditiveBlending, type Box3, BackSide, PCFShadowMap, ShaderMaterial, SpotLight, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry, TorusGeometry, Vector2, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, Vector3, WebGLRenderer } from "three";
import { BOWL_FOOT, TANK, bowlRadius, bowlRim } from "#config";
import { lerpHex, paint, merge } from "#models/geo";
import { bedMat, craftMat, floorMat, decorMat, gearMat, glowMat, glowAmount, leafMat, plantMat, reefMat, stoneMat } from "./materials";
import { detail, netStrength, waterLine } from "./surfaceDetail";
import { backgroundTexture, skirtColor, substrateById, substrateColor } from "./look";
import { createRoom, roomLitMat, roomTint, type Room } from "./room";
import { graphics } from "#graphics";

/** let a pet or an item throw and catch real shadows from the Tank Light (High graphics) */
/** the spotlight's strength per unit of lamp brightness, and how much of it reaches the room's furniture (to cancel it there) */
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
const ROOM_SPILL = 0.045;
const _spot = new Vector3();

export function castShadows(o: Object3D) {
  o.traverse((c) => {
    if ((c as Mesh).isMesh && !c.userData.noShadow) c.castShadow = c.receiveShadow = true;
  });
}

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  fog: Fog;
  surface: Mesh;
  /** the warm strip on the lid's front edge: lit only while the bought Tank Light is on */
  lidStrip: Mesh;
  /** invisible box around the lid: tapping it shows or hides the lid */
  lidHit: Mesh;
  /** the sideboard picture frame, for holding it */
  photoHit: Mesh;
  /** the stand under the tank, for tapping it */
  standHit: Mesh;
  /** the player's own picture in that frame (undefined = the fish drawing); kept across a rebuild */
  setPhoto(url: string | undefined): void;
  /** the Tank Light as a real spotlight: it lights (and is blocked by) what is in the tank, so plants, decor and pets catch the beam and throw shadows. (At night the tank is kept out of the night tint while it shines, so it needs no extra push.) */
  setLightRig(color: number, strength: number): void;
  /** the even tint over the whole room (white in the 2D views; water-tinted and dimmer from inside the tank) */
  setRoomTint(c: Color): void;
  /** the room follows the clock: the view out of the window, and its lamp and screens (see Room.setTime) */
  setRoomTime(hour: number, night: number, lights: number, time: number): void;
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
  setPixelRatio(r: number): void;
  maxPixelRatio: number;
  resize(): void;
  updateSurface(t: number): void;
  floorHeight(x: number, z: number): number;
  glassMat: MeshBasicMaterial;
  /** the water color seen through a side pane (its color is the fog's: set its opacity for how murky the water is) */
  sideWaterMat: MeshBasicMaterial;
  setBackground(id: string): void;
  setSubstrate(id: string): void;
  /** framed (dark trim) or glass (rimless) tank */
  setFrame(style: "framed" | "glass"): void;
  /** green murk overlay just inside the front glass (2D view only) */
  murk: Mesh<BufferGeometry, MeshBasicMaterial>;
  /** the water between a camera inside the tank and the glass: hazes the room seen out through it (show it only then) */
  haze: Mesh;
  /** the haze's least strength (0..1) however near the glass: set it from how dirty the water is */
  hazeMin: { value: number };
  /** things that should only exist while the fish POV camera is (blending) active */
  povOnly: Object3D[];
  /** the room's ceiling and light: shown in the 3D views (fish's eye, swung round), from inside or outside the room */
  overhead: Object3D[];
  /** z of the 3D room's far wall (the phone's 2D camera sits beyond it, outside the room) */
  roomFrontZ: number;
  roomBounds: Room["bounds"];
  /** hide the furniture standing between the camera and the tank (free flight: only a piece the camera is inside) */
  roomCutaway(cam: Vector3, freeFly: boolean, wide?: boolean, orbit?: boolean): void;
  /** the room's furniture boxes */
  propBoxes: Box3[];
  /** opaque side panels of the tank, hidden in POV so the room shows through the glass */
  sidePanels: Object3D[];
  /** the tank size changed (setTankSize): rebuild the room and tank around it, in place, and refit the camera.
   *  The look (background, substrate, frame) has to be set again after. */
  rebuild(): void;
}

export const WATER_CLEAN = new Color(0x9fd8e8);
export const WATER_DIRTY = new Color(0x6f8a3a);
/** the murky water when it is the overfed, brown kind (tea-brown) rather than the over-lit, green kind */
export const WATER_BROWN = new Color(0x8a7447);
/** the algae film's color on the glass at its greenest and its brownest */
export const MURK_GREEN = new Color(0x5f7f2a), MURK_BROWN = new Color(0x7a6030);

/** Height of the rippling water surface at (x, z) and the slope of its wave (floating plants ride on this). */
export function surfaceWave(x: number, z: number, t: number): { h: number; dx: number; dz: number } {
  return {
    h: Math.sin(x * 1.6 + t * 1.4) * 0.035 + Math.cos(z * 2.1 + t * 1.1) * 0.03,
    dx: Math.cos(x * 1.6 + t * 1.4) * 0.035 * 1.6,
    dz: -Math.sin(z * 2.1 + t * 1.1) * 0.03 * 2.1,
  };
}

/** Gentle procedural gravel height. Floor top is ~TANK.sand. */
export function floorHeight(x: number, z: number) {
  return TANK.sand + 0.12 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8) + (-z / TANK.d) * 0.18;
}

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
  renderer.setPixelRatio(maxPixelRatio);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x1d3b42);
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const fog = new Fog(WATER_CLEAN.getHex(), 60, 120);
  scene.fog = fog;

  const camera = new PerspectiveCamera(20, 1, 0.05, 200);

  // ---- lights: soft & even, like a studio box ----
  const hemi = new HemisphereLight(0xffffff, 0xa9c9d2, 2.4);
  scene.add(hemi);
  const sun = new DirectionalLight(0xfff6e8, 0.55);
  sun.position.set(2, 10, 6);
  scene.add(sun);
  // the Tank Light: a real spotlight hanging at the lamp's spot, aimed down into the water. It falls off with distance,
  // lights the back panel, sand, plants and pets, and (on High) is blocked by them, so there is a beam, a lit pool and shade.
  const beam = new SpotLight(0xffffff, 0, 0, BEAM.angle, BEAM.penumbra, 1.1);
  beam.position.copy(BEAM.pos);
  beam.target.position.copy(BEAM.target);
  scene.add(beam, beam.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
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
  scene.add(key, key.target, rimLight, rimLight.target);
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
    waterLine.value = h;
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

  // ---- materials kept across tank rebuilds (their state, such as the chosen background, carries over) ----
  const glassMat = new MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.06, depthWrite: false, side: DoubleSide });
  // Looking into the tank from outside and out through a side pane, the room behind would show with no water in the way
  // (it reads as a white panel). Each side gets a sheet of water color just inside the glass, facing in: from outside
  // only the far one faces the camera, so it tints the room behind it but nothing in the tank in front of it
  const sideWaterMat = new MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  sideWaterMat.color = fog.color; // the water's color, kept in step as the water gets dirty
  // From inside the tank the room is out of the water fog (fogged piece by piece, the furniture washed out while the
  // walls stayed clear), so it would look as sharp through dirty water as through clean. This lines the glass on the
  // inside instead, seen only from in there, in the water's color and as opaque as the fog is at that distance: the
  // whole room behind a pane is hazed evenly by the water up to it, a little when clean and nearly hidden when filthy.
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
  const roomCancel = new Color(1, 1, 1); // the Tank Light canceled out on the room (before the room tint)
  const sheenMat = new ShaderMaterial({
    uniforms: { uCam: { value: new Vector3() }, uSize: { value: new Vector3() } },
    vertexShader: `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // uCam is the camera in the pane's own space (x across, y up, z out of the glass)
    fragmentShader: `varying vec2 vUv;
uniform vec3 uCam, uSize;
void main() {
  vec2 p = (vUv - 0.5) * uSize.xy;
  vec3 v = normalize(vec3(p, 0.0) - uCam);
  float fres = pow(1.0 - abs(v.z), 3.0);
  // a slanted coordinate across the pane; the reflection drifts as the camera moves
  // (driven by the viewing angle and capped, so even a glancing view keeps the band on the pane)
  float z = max(uCam.z, 0.5);
  float d = p.x + p.y * 0.6 + clamp(uCam.x / z, -1.5, 1.5) * uSize.x * 0.12 + clamp(uCam.y / z, -1.0, 1.0) * uSize.y * 0.1 + uSize.x * 0.2 - uSize.y * 0.18;
  float wide = exp(-pow(d / (uSize.x * 0.16), 2.0));
  float thin = exp(-pow((d - uSize.x * 0.11) / (uSize.x * 0.025), 2.0));
  float band = (wide * 0.55 + thin * 0.45) * smoothstep(-0.2, 0.8, vUv.y); // stronger up top, gone by the gravel
  // fade to nothing near every edge of the quad
  vec2 e = min(vUv, 1.0 - vUv) * uSize.xy;
  band *= smoothstep(0.0, 0.6, min(e.x, e.y));
  float a = band * (0.2 + 0.2 * fres);
  gl_FragColor = vec4(vec3(0.9, 0.97, 1.0) * a, 1.0);
}`,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  // The bowl's curved glass: nearly clear where you look straight through it, brighter toward its outline (glass seen
  // edge-on reflects more), with a soft window reflection that stays put as the camera moves round. It clouds with the
  // tank's glass (uBase follows glassMat's opacity, which a dirty tank raises).
  const bowlGlassMat = new ShaderMaterial({
    uniforms: { uBase: { value: 0.06 }, uWin: { value: 0.35 } },
    vertexShader: `varying vec3 vN; varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `varying vec3 vN; varying vec3 vW;
uniform float uBase, uWin;
void main() {
  vec3 v = normalize(cameraPosition - vW);
  vec3 n = normalize(vN);
  float f = pow(1.0 - abs(dot(n, v)), 2.6);
  // the window behind the camera, up and to the left, reflected in the near side of the glass only
  vec3 r = reflect(-v, n);
  float win = gl_FrontFacing ? smoothstep(0.86, 0.97, dot(r, normalize(vec3(-0.45, 0.55, 0.7)))) : 0.0;
  float a = uBase * 0.5 + f * 0.42 + win * uWin;
  gl_FragColor = vec4(mix(vec3(0.72, 0.92, 0.95), vec3(1.0), win), a);
}`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  });
  bowlGlassMat.onBeforeRender = () => {
    bowlGlassMat.uniforms.uBase.value = glassMat.opacity;
    // (in the showcase look the room is dark, and the window's reflection with it)
    bowlGlassMat.uniforms.uWin.value = showcase ? 0.35 * roomTint.g : 0.35;
  };
  const topFlags = new WeakMap<BufferGeometry, Uint8Array>();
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


  // ---- everything sized to the tank: the room around it and the tank itself. Built into one group so a new tank
  // size can replace it in place (see rebuild).
  function buildTank() {
    const root = new Group();
    // ---- room: the bedroom from the floor plan, the stand the tank sits on, furniture (see room.ts) ----
    const W = TANK.w, H = TANK.h, D = TANK.d;
    // the frame, glass and lid reach HEAD above the water line: an air gap for the Tank Light, like a real tank
    const HEAD = TANK.head, T = H + HEAD;
    const room = createRoom();
    root.add(room.group, room.povOnly, room.overhead);
    if (TANK.round) return buildBowl(root, room);

    // ---- tank frame (rounded black-ish trim) ----
    const trim = 0.14;
    const frameParts: BufferGeometry[] = [];
    const col = (hex: number) => (_x: number, _y: number, _z: number, o: Color) => o.setHex(hex);
    const fc = col(0x23313a);
    for (const y of [-0.2, T + 0.25]) {
      for (const z of [-D / 2 - trim / 2, D / 2 + trim / 2]) frameParts.push(paint(new BoxGeometry(W + trim * 2, y < 0 ? 0.4 : 0.2, trim), fc).translate(0, y, z));
      for (const x of [-W / 2 - trim / 2, W / 2 + trim / 2]) frameParts.push(paint(new BoxGeometry(trim, y < 0 ? 0.4 : 0.2, D + trim * 2), fc).translate(x, y, 0));
    }
    for (const x of [-W / 2 - trim / 2, W / 2 + trim / 2])
      for (const z of [-D / 2 - trim / 2, D / 2 + trim / 2]) frameParts.push(paint(new BoxGeometry(trim, T + 0.5, trim), fc).translate(x, T / 2, z));
    // lid: a dark hood; its slim front strip only lights up with the Tank Light (gear) on
    const hood = new Mesh(
      paint(new BoxGeometry(W + 0.4, 0.5, D + 0.4), (_x, y, _z, o) => o.setHex(0x34454f).offsetHSL(0, 0, y * 0.08)).translate(0, T + 0.6, 0),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    );
    root.add(hood);
    const lidStrip = new Mesh(new BoxGeometry(W + 0.2, 0.06, 0.05), new MeshBasicMaterial({ color: 0x2a3840 }));
    lidStrip.position.set(0, T + 0.4, D / 2 + 0.21);
    root.add(lidStrip);
    // a roomy invisible tap target around the hood (still raycast-able while the lid is hidden)
    const lidHit = new Mesh(new BoxGeometry(W + 0.8, 1, D + 0.8), new MeshBasicMaterial({ visible: false }));
    lidHit.position.set(0, T + 0.55, 0);
    root.add(lidHit);
    const frame = new Mesh(merge(frameParts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
    root.add(frame);

    // ---- glass: back + side panes faintly visible; front kept clear ----
    const back = new Mesh(new PlaneGeometry(W, T + 0.3), glassMat);
    back.position.set(0, T / 2, -D / 2);
    root.add(back);
    // back panel backdrop (swappable painted background, see look.ts)
    // lit by the Tank Light like everything else; with the light off its own emissive glow keeps it looking exactly as before
    const backdropMesh = new Mesh(new PlaneGeometry(W, T + 0.4), backdropMat);
    backdropMesh.position.set(0, T / 2, -D / 2 - 0.02);
    root.add(backdropMesh);
    // side panes: clear glass like the front, so you see the room through them (shares the glass material, so
    // they also fog up with a dirty tank)
    const sideGeo = new PlaneGeometry(D, T + 0.4);
    const sidePanels: Object3D[] = [];
    for (const sx of [-1, 1]) {
      const side = new Mesh(sideGeo, glassMat);
      side.rotation.y = sx * -Math.PI / 2;
      side.position.set(sx * (W / 2 + 0.02), T / 2, 0);
      root.add(side);
      sidePanels.push(side);
      // the water sheet, from the gravel up to the water line
      const water = new Mesh(new PlaneGeometry(D, H + 0.375), sideWaterMat);
      water.rotation.y = side.rotation.y;
      water.position.set(sx * (W / 2 - 0.01), (H - 0.375) / 2, 0);
      root.add(water);
      sidePanels.push(water);
    }
    // rimless (Glass style) edges: with no frame, the panes' polished edges show as thin teal-green lines, the way thick
    // aquarium glass looks edge-on. The bottom edges, where you look through the base pane's whole width, are deeper.
    const gyB = -0.375, gyT = T + 0.15, gx = W / 2 + 0.02, gz = D / 2 + 0.03, gt = 0.05;
    const edgeParts: BufferGeometry[] = [];
    const pale = col(0xa8eadb), deep = col(0x5cc3aa);
    for (const x of [-gx, gx]) for (const z of [-gz, gz]) edgeParts.push(paint(new BoxGeometry(gt, gyT - gyB, gt), pale).translate(x, (gyT + gyB) / 2, z));
    for (const z of [-gz, gz]) {
      edgeParts.push(paint(new BoxGeometry(W + 0.04 + gt, gt, gt), pale).translate(0, gyT, z));
      edgeParts.push(paint(new BoxGeometry(W + 0.04 + gt, 0.1, gt), deep).translate(0, gyB + 0.05, z));
    }
    for (const x of [-gx, gx]) {
      edgeParts.push(paint(new BoxGeometry(gt, gt, D + 0.06), pale).translate(x, gyT, 0));
      edgeParts.push(paint(new BoxGeometry(gt, 0.1, D + 0.06), deep).translate(x, gyB + 0.05, 0));
    }
    const glassEdges = new Mesh(merge(edgeParts), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false }));
    glassEdges.renderOrder = 4;
    glassEdges.visible = false;
    root.add(glassEdges);

    // glass sheen on the front and side panes: instead of painted streaks, a soft reflection that slides as the camera
    // moves (as a window reflected in real glass does) and grows at glancing angles. It fades out well before every edge
    // of its pane, so the quad itself never shows. Back-face culled: seen only from outside the tank, not in POV.
    const _camL = new Vector3();
    const addSheen = (w: number, x: number, z: number, rotY: number) => {
      const m = new Mesh(new PlaneGeometry(w, T), sheenMat);
      m.position.set(x, T / 2, z);
      m.rotation.y = rotY;
      m.renderOrder = 5;
      // each pane sees the camera from its own side: hand the shared material this pane's size and camera before drawing
      m.onBeforeRender = (_r, _s, cam) => {
        m.updateMatrixWorld();
        sheenMat.uniforms.uCam.value.copy(m.worldToLocal(_camL.copy(cam.position)));
        sheenMat.uniforms.uSize.value.set(w, T, 0);
        sheenMat.uniformsNeedUpdate = true;
      };
      root.add(m);
    };
    addSheen(W, 0, D / 2 + 0.04, 0); // front: clear of the gravel skirt (z-fighting made it flicker)
    for (const sx of [-1, 1]) addSheen(D, sx * (W / 2 + 0.05), 0, sx * Math.PI / 2);

    // ---- gravel floor (smooth undulating plane with pebble-tinted vertices) ----
    const fg = new PlaneGeometry(W, D, 80, 40);
    fg.rotateX(-Math.PI / 2);
    const fp = fg.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < fp.count; i++) fp.setY(i, floorHeight(fp.getX(i), fp.getZ(i)));
    const floor = paint(fg, (_x, _y, _z, o) => o.setHex(0xffffff), true);
    const floorMesh = new Mesh(floor, floorMat);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);
    // front skirt so the gravel bed reads as a solid layer through the glass
    const skirt = paint(new PlaneGeometry(W + 0.04, TANK.sand + 0.25, 80, 2), (_x, _y, _z, o) => o.setHex(0xffffff), true);
    // skirt tops follow the gravel surface at the glass, so no gap (or lip) shows beside the bed when the frame is hidden
    const SK = TANK.sand + 0.25, SKY = SK / 2 - 0.15; // skirt height and the world y of its center
    function shapeTop(g: BufferGeometry, edge: (x: number) => number) {
      const pos = g.getAttribute("position") as BufferAttribute;
      const top = new Uint8Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > 0.001) {
          top[i] = 1;
          pos.setY(i, edge(pos.getX(i)) - SKY);
        }
      }
      topFlags.set(g, top);
      pos.needsUpdate = true;
    }
    shapeTop(skirt, (x) => floorHeight(x, D / 2));
    const skirtMesh = new Mesh(skirt, bedMat);
    skirtMesh.position.set(0, (TANK.sand + 0.25) / 2 - 0.15, D / 2 + 0.01);
    root.add(skirtMesh);
    // side skirts too, so the gravel bed is a solid layer when you look in from the side (lid off)
    // double-sided: seen from inside the tank they would otherwise be culled, leaving a gap beside the gravel when the frame is hidden
    const sideSkirts = [-1, 1].map((sx) => {
      const g = paint(new PlaneGeometry(D, TANK.sand + 0.25, 40, 2), (_x, _y, _z, o) => o.setHex(0xffffff), true);
      shapeTop(g, (x) => floorHeight(sx * W / 2, sx > 0 ? -x : x));
      const m = new Mesh(g, bedMat);
      m.rotation.y = sx * Math.PI / 2;
      m.position.set(sx * (W / 2 + 0.01), (TANK.sand + 0.25) / 2 - 0.15, 0);
      root.add(m);
      return g;
    });
    // ---- water surface ----
    const sg = new PlaneGeometry(W, D, 16, 8);
    sg.rotateX(-Math.PI / 2);
    const surface = new Mesh(
      sg,
      new MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.45, roughness: 0.15, side: DoubleSide, depthWrite: false }),
    );
    surface.position.y = H;
    surface.renderOrder = 2;
    root.add(surface);
    const sPos = sg.getAttribute("position") as BufferAttribute;
    const sBase = Float32Array.from(sPos.array as Float32Array);

    const murk = new Mesh(
      new PlaneGeometry(W, H - TANK.sand + 0.1),
      new MeshBasicMaterial({ color: 0x5f7f2a, transparent: true, opacity: 0, depthWrite: false, fog: false }),
    );
    murk.position.set(0, (H + TANK.sand) / 2, D / 2 - 0.03);
    murk.renderOrder = 6;
    root.add(murk);
    // algae grows on the side panes too: the same film just inside each one, facing out (so from outside only the near
    // one shows, over whatever is behind it). Children of the front film: they show, hide and fade with it
    for (const sx of [-1, 1]) {
      const side = new Mesh(new PlaneGeometry(D - 0.06, H - TANK.sand + 0.1), murk.material);
      side.rotation.y = sx * Math.PI / 2;
      side.position.set(sx * (W / 2 - 0.03), 0, -(D / 2 - 0.03));
      side.renderOrder = 6;
      murk.add(side);
    }
    // ... and the dirty water clouds the view from above: a film just under the water line, facing up
    const top = new Mesh(new PlaneGeometry(W - 0.06, D - 0.06), murk.material);
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, H - 0.04 - murk.position.y, -(D / 2 - 0.03));
    top.renderOrder = 6;
    murk.add(top);
    // the water haze, just inside the glass and under the water line (drawn after the room's see-through bits, and
    // before what floats in the water in front of it)
    const haze = new Mesh(new BoxGeometry(W - 0.08, H - 0.06, D - 0.08), hazeMat);
    haze.position.y = (H - 0.06) / 2;
    haze.renderOrder = 1;
    haze.visible = false;
    root.add(haze);

    return { root, W, T, D, room, hood, lidStrip, lidHit, frame, glassEdges, sidePanels, floor, skirt, sideSkirts, surface, sg, sPos, sBase, murk, haze };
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
  function buildBowl(root: Group, room: Room) {
    const W = TANK.w, H = TANK.h, D = TANK.d, T = H + TANK.head;
    const FOOT = BOWL_FOOT, BASE = -0.375; // the inside of the glass foot, and the stand's top it rests on
    const rim = bowlRadius(T), rFoot = bowlRadius(FOOT);
    const col = (hex: number) => (_x: number, _y: number, _z: number, o: Color) => o.setHex(hex);

    // ---- glass: one smooth wall from the foot to the rim; its thick base and rolled lip are tinted like glass edge-on
    const glass = new Mesh(bowlWall(FOOT, T, 0.03, 40, 72), bowlGlassMat);
    glass.renderOrder = 5;
    root.add(glass);
    const edges = merge([
      // the thick glass foot it stands on (a little wider than the inside, like a real bowl's base)
      paint(new CylinderGeometry(rFoot + 0.03, rFoot - 0.06, FOOT - BASE, 56, 1), (_x, y, _z, o) => lerpHex(0x8fdcc8, 0x5cc3aa, 0.5 - y * 2, o), true).translate(0, (FOOT + BASE) / 2, 0),
      // the rolled lip round the opening
      paint(new TorusGeometry(rim + 0.04, 0.045, 10, 72).rotateX(Math.PI / 2), col(0xb6f0e2), true).translate(0, T, 0),
    ]);
    const glassEdges = new Mesh(edges, new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false }));
    glassEdges.renderOrder = 4;
    root.add(glassEdges);
    // (a bowl has no frame and no lid: these stay empty, so the frame style switch has nothing to show or hide)
    const frame = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ visible: false }));
    const hood = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ visible: false }));
    const lidStrip = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: 0x2a3840 }));
    const lidHit = new Mesh(new CylinderGeometry(rim + 0.4, rim + 0.4, 1, 24), new MeshBasicMaterial({ visible: false }));
    lidHit.position.set(0, T + 0.55, 0);
    root.add(frame, hood, lidStrip, lidHit);

    // (no backdrop: a bowl is clear all round, with the room seen through its far side. The tank keeps its background
    // setting for when it is swapped for a box tank.)

    // the water seen through the far side of the bowl: the inside of the wall up to the water line, facing in (so from
    // outside only the far half draws), in the water's color. It tints what's behind the bowl, a little less than a
    // tank's side panes do, since a bowl is all glass
    const bowlWaterMat = new MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: BackSide });
    bowlWaterMat.color = fog.color;
    const water = new Mesh(bowlWall(FOOT, H, -0.01, 24, 56), bowlWaterMat);
    water.onBeforeRender = () => (bowlWaterMat.opacity = sideWaterMat.opacity * 0.6);
    root.add(water);
    const sidePanels: Object3D[] = [glass, water]; // hidden from inside the water (fish cam), so the room shows clean

    // ---- gravel: a round bed out to the glass, bending with the same procedural floor as the tanks
    const bedR = (a: number) => {
      const r0 = bowlRadius(TANK.sand) - 0.01;
      return bowlRadius(floorHeight(Math.sin(a) * r0, Math.cos(a) * r0)) - 0.01;
    };
    const floor = paint(disc(bedR, 22, 72, floorHeight), (_x, _y, _z, o) => o.setHex(0xffffff), true);
    const floorMesh = new Mesh(floor, floorMat);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);
    // the bed's side, seen through the curved glass: a band from the foot up to the gravel's edge, hugging the glass
    const skirtPos: number[] = [], skirtIdx: number[] = [];
    const SEG = 72;
    for (let s = 0; s <= SEG; s++) {
      const a = (s / SEG) * Math.PI * 2, top = bedR(a);
      const ty = floorHeight(Math.sin(a) * top, Math.cos(a) * top), bot = bowlRadius(FOOT) - 0.008;
      skirtPos.push(Math.sin(a) * bot, FOOT, Math.cos(a) * bot, Math.sin(a) * (top + 0.002), ty, Math.cos(a) * (top + 0.002));
      if (s < SEG) skirtIdx.push(s * 2, s * 2 + 2, s * 2 + 1, s * 2 + 1, s * 2 + 2, s * 2 + 3);
    }
    const sk = new BufferGeometry();
    sk.setAttribute("position", new Float32BufferAttribute(skirtPos, 3));
    sk.setIndex(skirtIdx);
    const skirt = paint(sk, (_x, _y, _z, o) => o.setHex(0xffffff), true);
    const skPos = skirt.getAttribute("position") as BufferAttribute;
    const top = new Uint8Array(skPos.count);
    for (let i = 0; i < skPos.count; i++) top[i] = skPos.getY(i) > FOOT + 0.01 ? 1 : 0;
    topFlags.set(skirt, top);
    root.add(new Mesh(skirt, bedMat));

    // ---- water surface: a round sheet filling the bowl at the water line
    const rW = bowlRadius(H) - 0.01;
    const sg = disc(() => rW, 8, 48, () => 0);
    const surface = new Mesh(sg, new MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.45, roughness: 0.15, side: DoubleSide, depthWrite: false }));
    surface.position.y = H;
    surface.renderOrder = 2;
    root.add(surface);
    const sPos = sg.getAttribute("position") as BufferAttribute;
    const sBase = Float32Array.from(sPos.array as Float32Array);

    // ---- algae film just inside the glass, facing out (from outside only the near half shows), and one under the
    // water line facing up for the view from above
    const murk = new Mesh(bowlWall(TANK.sand - 0.1, H, -0.03, 16, 56), new MeshBasicMaterial({ color: 0x5f7f2a, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    murk.renderOrder = 6;
    const murkTop = new Mesh(disc(() => rW - 0.03, 4, 40, () => 0), murk.material);
    murkTop.position.y = H - 0.04;
    murkTop.renderOrder = 6;
    murk.add(murkTop);
    root.add(murk);
    // the water haze seen from inside (fish cam): the wall and the underside of the surface, facing in
    const haze = new Mesh(bowlWall(FOOT, H - 0.06, -0.05, 16, 48), hazeMat);
    const hazeTop = new Mesh(disc(() => bowlRadius(H - 0.06) - 0.05, 4, 40, () => 0), hazeMat);
    hazeTop.position.y = H - 0.06;
    hazeTop.renderOrder = 1;
    haze.add(hazeTop);
    haze.renderOrder = 1;
    haze.visible = false;
    root.add(haze);

    return { root, W, T, D, room, hood, lidStrip, lidHit, frame, glassEdges, sidePanels, floor, skirt, sideSkirts: [] as BufferGeometry[], surface, sg, sPos, sBase, murk, haze };
  }
  let t = buildTank();
  scene.add(t.root);
  placeSun();

  const front = { pos: new Vector3(), target: new Vector3(), fov: 20 };

  const stage: Stage = {
    renderer,
    scene,
    camera,
    fog,
    surface: t.surface,
    lidStrip: t.lidStrip,
    lidHit: t.lidHit,
    photoHit: t.room.photoHit,
    standHit: t.room.standHit,
    setPhoto(url) {
      photoUrl = url;
      t.room.setPhoto(url);
    },
    get showcase() {
      return showcase;
    },
    sunDir,
    setShowcase(on) {
      showcase = on;
      t.room.photoLight.visible = on;
      key.castShadow = on;
      key.shadow.needsUpdate = on;
      detail.value = on ? 1 : 0;
      netStrength.value = on ? 0.9 : 0;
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
        // the sun does the lighting and the fill drops right back, so what it doesn't reach falls into deep shade. The
        // Tank Light, when it shines, takes over most of the sun's part.
        hemi.intensity = 0.95 - 0.3 * k + 1.1 * night * (1 - k);
        hemi.color.setHex(0xd4ecf4).lerp(backTint.setHex(color), 0.3 * k);
        hemi.groundColor.setHex(0x33463c);
        sun.intensity = 0.12;
        key.color.copy(SUNLIT).lerp(MOONLIT, night);
        key.intensity = (3 + 2.6 * night) * (1 - 0.6 * k);
        rimLight.intensity = 1.5 * (1 - 0.5 * k);
        backdropMat.color.setScalar(0.55 + 0.45 * k);
        backdropMat.emissive.setHex(0xffffff).multiplyScalar((0.26 + 0.24 * night) * (1 - k)).add(backTint.setHex(color).multiplyScalar(0.05 * k));
      }
      // the light is for the tank: cancel its tint and brightness on the room's furniture, books and pictures
      const bc = beam.color, hs = hemi.color, hi = hemi.intensity, bi = beam.intensity * ROOM_SPILL;
      const ch = (a: number, b: number) => MathUtils.clamp(2.4 / Math.max(0.3, hi * a + bi * b + (sun.intensity + key.intensity) * 0.3), 0.55, 1.5);
      roomCancel.setRGB(ch(hs.r, bc.r), ch(hs.g, bc.g), ch(hs.b, bc.b));
      roomLitMat.color.copy(roomCancel).multiply(roomTint);
    },
    setRoomTime(hour, dark, lights, time) {
      night = dark;
      t.room.setTime(hour, dark, lights, time);
    },
    setRoomTint(c) {
      if (c.equals(roomTint)) return;
      roomTint.copy(c);
      roomLitMat.color.copy(roomCancel).multiply(roomTint);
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
    povOnly: [t.room.povOnly],
    overhead: [t.room.overhead],
    roomFrontZ: t.room.frontZ,
    roomBounds: t.room.bounds,
    roomCutaway: (cam, freeFly, wide, orbit) => t.room.cutaway(cam, freeFly, wide, orbit),
    propBoxes: t.room.propBoxes,
    sidePanels: t.sidePanels,
    floorHeight,
    setBackground(id) {
      const t = backgroundTexture(id);
      // free the old picture's GPU copy (its canvas stays cached, so going back to it just uploads it again)
      if (backdropMat.map && backdropMat.map !== t) backdropMat.map.dispose();
      backdropMat.map = backdropMat.emissiveMap = t;
      backdropMat.needsUpdate = true;
    },
    setFrame(style) {
      t.frame.visible = style !== "glass";
      // (the bowl's "edges" are its glass foot and lip: always there, whatever the style)
      t.glassEdges.visible = style === "glass" || TANK.round;
    },
    setSubstrate(id) {
      const def = substrateById(id);
      recolor(t.floor, (x, _y, z, o) => substrateColor(def, x, z, o));
      recolor(t.skirt, (x, y, _z, o) => skirtColor(def, x, y > 0, o));
      for (const g of t.sideSkirts) recolor(g, (x, y, _z, o) => skirtColor(def, x, y > 0, o));
    },
    setPixelRatio(r) {
      renderer.setPixelRatio(r);
      stage.resize();
    },
    resize() {
      const w = container.clientWidth, h = container.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = w + "px";
      renderer.domElement.style.height = h + "px";
      const aspect = w / h;
      camera.aspect = aspect;
      // Fit the tank (plus a little frame) into view, leaving room for HUD bars.
      const { W, T, D } = t;
      const fov = front.fov;
      const tan = Math.tan(MathUtils.degToRad(fov / 2));
      const portrait = aspect < 1;
      const fitW = portrait ? W / 2 / 0.97 : (W + 0.9) / 2; // phones: the tank fills the width (the camera stays in the room and widens its view: see player.ts)
      const fitH = (T + 1.2) / 2 / (portrait ? 0.62 : 0.78); // reserve room for HUD
      const dist = Math.max(fitH / tan, fitW / (tan * aspect));
      const cy = T / 2 + (portrait ? 0.15 : 0.05);
      front.target.set(0, cy, 0);
      front.pos.set(0, cy + dist * 0.05, D / 2 + dist);
      camera.updateProjectionMatrix();
    },
    rebuild() {}, // replaced below, once `stage` exists
    updateSurface(time) {
      const { sPos, sBase, sg } = t;
      const arr = sPos.array as Float32Array;
      for (let i = 0; i < sPos.count; i++) {
        const x = sBase[i * 3], z = sBase[i * 3 + 2];
        arr[i * 3 + 1] = surfaceWave(x, z, time).h;
      }
      sPos.needsUpdate = true;
      sg.computeVertexNormals();
    },
  };
  let photoUrl: string | undefined;
  // materials made fresh by each build (shared ones such as the gravel's are reused, so they're left alone)
  const keep = new Set<unknown>([glassMat, bowlGlassMat, sideWaterMat, hazeMat, backdropMat, sheenMat, bedMat, floorMat, decorMat, gearMat, glowMat, plantMat, leafMat, reefMat, stoneMat, roomLitMat, craftMat]);
  stage.rebuild = () => {
    const old = t;
    scene.remove(old.root);
    old.room.setPhoto(undefined); // frees its texture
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
    scene.add(t.root);
    placeSun();
    stage.surface = t.surface;
    stage.lidStrip = t.lidStrip;
    stage.lidHit = t.lidHit;
    stage.photoHit = t.room.photoHit;
    stage.standHit = t.room.standHit;
    t.room.setPhoto(photoUrl);
    t.room.photoLight.visible = showcase;
    stage.murk = t.murk;
    stage.haze = t.haze;
    stage.povOnly = [t.room.povOnly];
    stage.overhead = [t.room.overhead];
    stage.roomFrontZ = t.room.frontZ;
    stage.roomBounds = t.room.bounds;
    stage.propBoxes = t.room.propBoxes;
    stage.sidePanels = t.sidePanels;
    stage.resize();
  };
  stage.setSubstrate("sand");
  return stage;
}
