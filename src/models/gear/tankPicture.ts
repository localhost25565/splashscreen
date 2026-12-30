// The pictures of the tank sizes (the Shop's upgrades and Extra Habitat, My Habitats and friends' lists): real clear glass, so
// the page's dark water shows through, with a little water, a sand bed, rocks and grass inside. A box tank has the real
// tank's molded trim (scene/tankCase.ts); the Bowl is a glass ball on a solid foot with a rolled lip, like the real one.
// Origin = the middle of the underside.
import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, NormalBlending,
  PlaneGeometry, ShaderMaterial, TorusGeometry, Vector2,
} from "three";
import { lerpHex, merge, paint } from "#models/geo";
import { vallisneria } from "#models/plants/vallisneria";
import { pebbleRocks } from "#models/decor/pebbleRocks";
import { trim } from "#scene/tankCase";
import { decorSkin, plantSkin } from "#scene/materials";

/** clear glass or water: `face` how much it covers seen square on, `edge` how much where it is seen along the sheet;
 *  `streak` adds the window's reflection across the front */
const clear = (color: number, face: number, edge: number, streak = 0) =>
  new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uFace: { value: face }, uEdge: { value: edge }, uStreak: { value: streak } },
    vertexShader: /* glsl */ `
varying vec3 vN, vV, vP;
void main() {
  vec4 v = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * normal; vV = -v.xyz; vP = position;
  gl_Position = projectionMatrix * v;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uColor;
uniform float uFace, uEdge, uStreak;
varying vec3 vN, vV, vP;
void main() {
  float c = abs(dot(normalize(vN), normalize(vV)));
  float s = vP.x + vP.y * 0.45;
  float glint = uStreak * smoothstep(-0.95, -0.75, s) * (1.0 - smoothstep(-0.6, -0.4, s)) * step(0.0, vP.z) * smoothstep(0.45, 0.8, vP.y);
  float a = clamp(mix(uFace, uEdge, pow(1.0 - c, 3.0)) + glint, 0.0, 1.0);
  gl_FragColor = vec4(mix(uColor, vec3(1.0), min(1.0, glint * 3.0)), a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
  });

const glass = clear(0xbfe9e6, 0.035, 0.6, 0.22);
const water = clear(0x57b6d6, 0.1, 0.3);
const surface = clear(0xc4f0f7, 0.22, 0.55);
/** the polished edges of the panes, and the line of the water's surface */
const bright = clear(0xd6fbf2, 0.75, 0.9);
/** the bowl's rolled lip: a solid rod of glass */
const lip = clear(0xc4ece4, 0.3, 0.85);
const painted = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

const sandColor = (x: number, y: number, z: number, o: Color) => {
  const grain = Math.abs(Math.sin(x * 91.7 + z * 47.3 + y * 63.1) * 43758.5) % 1;
  lerpHex(0xb89560, 0xe6d09c, grain, o);
};

/** clear things go on after what is inside them, far ones first */
function add(group: Group, geo: BufferGeometry, mat: ShaderMaterial | MeshStandardMaterial, order = 0) {
  const m = new Mesh(geo, mat);
  m.renderOrder = order;
  group.add(m);
  return m;
}

/** a clump of rocks and a few tufts of grass on the sand, to show how big the tank is */
function scape(group: Group, y: number, halfW: number, halfD: number, tall: number) {
  const rocks = pebbleRocks();
  const r = new Mesh(rocks, decorSkin(rocks));
  r.scale.setScalar(Math.min(1, halfD / 1.1));
  r.position.set(halfW * 0.3, y, 0);
  group.add(r);
  const grass = vallisneria(tall);
  // (drawn in, so no leaf arches out through the glass)
  for (const [x, z, s] of [[-0.45, -0.3, 1], [-0.55, 0.2, 0.65], [0.5, -0.35, 0.8]]) {
    const g = new Mesh(grass, plantSkin(grass));
    g.scale.set(s * 0.5, s, s * 0.5);
    g.position.set(x * halfW, y, z * halfD);
    group.add(g);
  }
}

function box(w: number, h: number, d: number): Group {
  const g = new Group(), hw = w / 2, hd = d / 2, line = h * 0.86, sand = 0.3;
  add(g, paint(new BoxGeometry(w - 0.04, sand, d - 0.04, 48, 4, 32), sandColor).translate(0, sand / 2, 0), painted);
  scape(g, sand, hw, hd, line * 0.65);
  add(g, new BoxGeometry(w - 0.06, line - sand, d - 0.06).translate(0, (line + sand) / 2, 0), water, 1);
  add(g, new PlaneGeometry(w - 0.06, d - 0.06).rotateX(-Math.PI / 2).translate(0, line, 0), surface, 2);
  add(g, new BoxGeometry(w, h, d).translate(0, h / 2, 0), glass, 3);
  for (const x of [-hw, hw]) for (const z of [-hd, hd]) add(g, new BoxGeometry(0.035, h, 0.035).translate(x, h / 2, z), bright, 4);
  for (const z of [-hd, hd]) add(g, new BoxGeometry(w, 0.022, 0.012).translate(0, line, z), bright, 4);
  for (const x of [-hw, hw]) add(g, new BoxGeometry(0.012, 0.022, d).translate(x, line, 0), bright, 4);
  add(g, trim(hw, hd, 0.07, -0.16, h + 0.06, w > 5 ? 2 : w > 3.5 ? 1 : 0, 0.24), painted);
  return g;
}

// the Bowl: most of the ball shows, so its outline reads round in a small picture (the foot about half the bowl's width,
// the opening well under half: cut any higher or wider and it reads as a jar or a barrel)
const R = 1.1, CY = 1.2; // the ball the glass is part of: radius and the height of its middle
const FOOT = 0.16, WATER = 1.92, RIM = 2.22, SAND = 0.5;
/** the glass's radius at height y */
const radius = (y: number) => Math.sqrt(Math.max(0.0025, R * R - (y - CY) * (y - CY)));

/** a lathe following the glass from y0 to y1, `off` out from it */
function wall(y0: number, y1: number, rows: number, off = 0) {
  const pts: Vector2[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = y0 + ((y1 - y0) * i) / rows;
    pts.push(new Vector2(radius(y) + off, y));
  }
  return new LatheGeometry(pts, 64);
}

function bowl(): Group {
  const g = new Group();
  add(g, merge([
    paint(wall(FOOT, SAND, 8, -0.04), sandColor),
    paint(new CircleGeometry(radius(SAND) - 0.04, 48).rotateX(-Math.PI / 2).translate(0, SAND, 0), sandColor),
  ]), painted);
  scape(g, SAND, radius(SAND), radius(SAND), 0.9);
  add(g, wall(SAND, WATER, 24, -0.03), water, 1);
  add(g, new CircleGeometry(radius(WATER) - 0.03, 56).rotateX(-Math.PI / 2).translate(0, WATER, 0), surface, 2);
  add(g, new TorusGeometry(radius(WATER) - 0.025, 0.012, 8, 64).rotateX(Math.PI / 2).translate(0, WATER, 0), bright, 4);
  add(g, wall(FOOT, RIM, 40), glass, 3);
  add(g, new TorusGeometry(radius(RIM) + 0.02, 0.045, 14, 64).rotateX(Math.PI / 2).translate(0, RIM, 0), lip, 4);
  const footR = radius(FOOT);
  // the solid foot, spreading a little to a rounded heel
  add(g, paint(new LatheGeometry([[0, 0.02], [footR - 0.02, 0], [footR + 0.055, 0.012], [footR + 0.085, 0.045], [footR + 0.075, 0.11], [radius(0.22) + 0.012, 0.22]].map(([r, y]) => new Vector2(r, y)), 64),
    (_x, y, _z, o) => lerpHex(0x3f6a62, 0xbfe6da, y / 0.22, o), true), painted);
  return g;
}

/** the picture model of a tank size, by its catalog id */
export function tankPicture(id: string): Group {
  if (id === "tankS") return box(3, 2.2, 1.8);
  if (id === "tankM") return box(4, 2.6, 2.2);
  if (id === "tankL") return box(5.4, 3, 2.6);
  return bowl(); // tankExtra: an Extra Habitat is a new Bowl
}
