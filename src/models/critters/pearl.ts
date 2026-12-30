// The pearl in a shellfish (the pearl oyster, bivalve.ts, and the freshwater mussels, mussel.ts): its shapes, its luster,
// how it sits in the open shell and catches the light now and then, and how it rises out when it is harvested.
import { AdditiveBlending, Box3, type BufferAttribute, type BufferGeometry, Color, MathUtils, Mesh, MeshPhysicalMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type Camera, type Material, type Object3D } from "three";
import { PEARL_COLORS, type PearlColor, type PearlShape } from "#config";
import { valueNoise } from "./kit";

const sm = MathUtils.smoothstep;
const _v = new Vector3();
const _q = new Quaternion();

// ------------------------------------------------------------ pearls
const pearlGeos = new Map<PearlShape, BufferGeometry>();
/** a unit pearl (radius ~1) of a shape: round, a little out of round, an egg, a pear-shaped drop, a flat-backed button,
 *  a lumpy baroque or a long rice grain */
function pearlGeometry(shape: PearlShape): BufferGeometry {
  let g = pearlGeos.get(shape);
  if (g) return g;
  g = new SphereGeometry(1, 32, 22);
  const pos = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i);
    const { x, y, z } = _v;
    let k = 1, sx = 1, sy = 1, sz = 1;
    if (shape === "nearRound") { sx = 1.02; sy = 0.95; k = 1 + 0.02 * valueNoise(x * 2 + 3, y * 2, z * 2); }
    else if (shape === "oval") { sx = sy = 0.86; sz = 1.16; }
    else if (shape === "drop") { const t = (z + 1) / 2; sx = sy = 0.72 + 0.32 * Math.sin(Math.PI * Math.pow(t, 0.8)); sz = 1.2; }
    else if (shape === "button") { sy = y < 0 ? 0.45 : 0.8; sx = sz = 1.05; }
    else if (shape === "baroque") k = 0.82 + 0.36 * valueNoise(x * 1.6 + 5, y * 1.6, z * 1.6);
    else if (shape === "rice") { sx = sy = 0.58; sz = 1.35; k = 0.92 + 0.16 * valueNoise(x * 2, y * 2 + 1, z * 2); }
    pos.setXYZ(i, x * sx * k, y * sy * k, z * sz * k);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  pearlGeos.set(shape, g);
  return g;
}

/** a lustrous pearl material: pale body color, a soft rainbow sheen (thin-film iridescence) and a bright clear coat */
function pearlMaterial(color: PearlColor) {
  const c = PEARL_COLORS[color];
  return new MeshPhysicalMaterial({
    color: c.hex, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06,
    iridescence: 0.85, iridescenceIOR: 1.55, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 620, sheen: 0.6, sheenColor: new Color(c.glow), sheenRoughness: 0.3,
  });
}

// ------------------------------------------------------------ the twinkle on a ready pearl
const GLINT_VERT = `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GLINT_FRAG = `varying vec2 vUv; uniform float uK; uniform vec3 uColor;
void main() {
  vec2 p = abs(vUv);
  // a four-pointed star with a soft round glow at its heart
  float star = max(0.0, 1.0 - (p.x * 7.0 + p.y)) + max(0.0, 1.0 - (p.y * 7.0 + p.x));
  float core = exp(-dot(vUv, vUv) * 18.0);
  float a = (star * 0.9 + core) * uK;
  gl_FragColor = vec4(uColor * a, a);
}`;

const GLINT_QUAD = new PlaneGeometry(1, 1);
// an empty box: the twinkle never counts toward the shell's size (thumbnails frame the model by its box)
GLINT_QUAD.boundingBox = new Box3();

// ------------------------------------------------------------ the pearl in its shell
export interface PearlLook {
  c: PearlColor;
  sh: PearlShape;
  ready: boolean;
  /** its radius, in the shell's own units */
  size: number;
}

export interface ShellPearl {
  /** the pearl growing in it (null: none); only a ready one shows */
  set(p: PearlLook | null): void;
  /** the harvest: it rises out of the gape */
  harvest(): void;
  /** rising out right now: the shell is held wide open */
  readonly rising: boolean;
  update(dt: number, open: number): void;
  world(out: Vector3): Vector3;
}

/**
 * The pearl of one shell and its twinkle, hung in `holder`. `home` is where it rests there (it may move with the shell),
 * `blank` the material it wears until it has a color of its own.
 */
export function shellPearl(root: Object3D, holder: Object3D, home: Vector3, blank: Material): ShellPearl {
  const own = (m: Mesh) => ((m.userData.ownMaterial = true), m); // freed by releaseFish
  let mat: MeshPhysicalMaterial | null = null;
  const pearl = own(new Mesh(pearlGeometry("round"), blank));
  pearl.visible = false;
  holder.add(pearl);
  const glintMat = new ShaderMaterial({
    vertexShader: GLINT_VERT, fragmentShader: GLINT_FRAG, uniforms: { uK: { value: 0 }, uColor: { value: new Color(1, 0.97, 0.9) } },
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, // (drawn over the shell's lip: a cue to look)
  });
  const glint = own(new Mesh(GLINT_QUAD, glintMat));
  glint.renderOrder = 5;
  glint.visible = false;
  // face the camera wherever the shell is turned
  glint.onBeforeRender = (_r, _s, cam: Camera) => {
    (glint.parent as Object3D).getWorldQuaternion(_q).invert();
    glint.quaternion.copy(_q).multiply(cam.quaternion);
    glint.updateMatrix();
    glint.updateMatrixWorld(true);
  };
  holder.add(glint);
  let ready = false, size = 0.05, twinkle = 2 + Math.random() * 3, tw = 0;
  /** harvest: seconds since it began (-1 = none) */
  let pop = -1;
  return {
    get rising() { return pop >= 0; },
    harvest() { pop = 0; tw = 1; },
    world: (out) => pearl.getWorldPosition(out),
    set(p) {
      if (!p) { ready = false; pearl.visible = false; return; }
      ready = p.ready;
      size = p.size;
      pearl.geometry = pearlGeometry(p.sh);
      if (!mat || mat.userData.c !== p.c) {
        mat?.dispose();
        mat = pearlMaterial(p.c);
        mat.userData.c = p.c;
        pearl.material = mat;
      }
    },
    update(dt, open) {
      // tucked in the gape, only once it's ready
      if (pop >= 0) {
        pop += dt;
        const k = pop / 1.6;
        // it floats up out of the gape (straight up in the tank, whichever way the shell lies), then fades away
        root.updateMatrixWorld(true);
        holder.localToWorld(pearl.position.copy(home));
        root.getWorldScale(_v);
        pearl.position.y += 0.6 * _v.y * sm(k, 0.05, 0.8);
        holder.worldToLocal(pearl.position);
        // (drawn bigger as it comes up, so even a small mussel pearl shows)
        pearl.scale.setScalar(MathUtils.lerp(size, Math.max(size, 0.07) * 1.5, sm(k, 0.05, 0.5)) * (1 - sm(k, 0.82, 1)));
        pearl.visible = true;
        tw = 1 - sm(k, 0.2, 1);
        if (k >= 1) {
          pop = -1;
          pearl.visible = false;
        }
      } else {
        pearl.position.copy(home);
        pearl.scale.setScalar(size);
        pearl.visible = ready && open > 0.05;
        // now and then it catches the light
        if (ready && open > 0.4) {
          twinkle -= dt;
          if (twinkle <= 0) { twinkle = 1.6 + Math.random() * 2.4; tw = 1; }
        }
        tw = Math.max(0, tw - dt * 1.4);
      }
      glint.visible = tw > 0.01;
      glint.position.copy(pearl.position).add(_v.set(0.02, 0.03, 0.02));
      const k = Math.sin(Math.PI * Math.min(1, tw));
      glint.scale.setScalar((0.26 + size * 4) * (0.4 + 0.6 * k));
      glintMat.uniforms.uK.value = k;
    },
  };
}
