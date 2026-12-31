// The look test: surroundings for wet and shiny surfaces to reflect, and soft shading where things meet (GTAO, from
// Three.js). It draws the game's own picture with these added, so today's look stays as it is and both can be shown side
// by side. No game file is changed: this wraps the lens the game draws through (scene/lens.ts).
import {
  BackSide, Color, Mesh, MeshBasicMaterial, BufferGeometry, Float32BufferAttribute, OrthographicCamera, PMREMGenerator, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, Vector2,
  WebGLRenderTarget, type HemisphereLight, type PerspectiveCamera, type Texture, type WebGLRenderer,
} from "three";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { Lens, type LensSettings } from "#scene/lens";
import { graphics } from "#graphics";

export type Shown = "today" | "new" | "split";
export const look = {
  show: "today" as Shown,
  reflections: true,
  shading: true,
  /** how strong each is, 0..2 (1 = as designed) */
  reflect: 1,
  shade: 1,
  /** where the split is, 0..1 */
  at: 0.5,
};

/**
 * What the surfaces reflect: a bright window of light over the tank, tall soft lamps round it (where the glass already
 * shows them: scene/studio.ts), water-green sides and warm sand below. Drawn once, into a small blurred picture.
 */
function surroundings(renderer: WebGLRenderer): Texture {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(20, 32, 24), new ShaderMaterial({
    side: BackSide,
    vertexShader: "varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP;
void main() {
  float y = normalize(vP).y;
  vec3 c = mix(vec3(0.30, 0.25, 0.17), vec3(0.16, 0.27, 0.29), smoothstep(-0.55, 0.0, y));
  c = mix(c, vec3(0.75, 0.95, 1.0), smoothstep(0.1, 0.95, y));
  gl_FragColor = vec4(c, 1.0);
}`,
  })));
  const lamp = (w: number, h: number, power: number, az: number, y: number, r = 12) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(1, 0.96, 0.88).multiplyScalar(power) }));
    m.position.set(Math.sin(az) * r, y, Math.cos(az) * r);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp(3, 13, 5, -0.5, 4);
  lamp(3, 13, 3.5, 1.32, 4);
  lamp(3, 13, 3.5, 2.75, 4);
  lamp(3, 13, 3, -1.85, 4);
  const top = new Mesh(new PlaneGeometry(13, 5), new MeshBasicMaterial({ color: new Color(1, 0.98, 0.94).multiplyScalar(6) }));
  top.position.y = 12;
  top.rotation.x = Math.PI / 2;
  s.add(top);
  const pm = new PMREMGenerator(renderer), out = pm.fromScene(s, 0.03, 0.1, 50).texture;
  s.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    (m.material as ShaderMaterial | undefined)?.dispose();
  });
  pm.dispose();
  return out;
}

/** the picture with its soft shading: the shade is taken off the light, not off the display colors */
const SHADE = `varying vec2 vUv; uniform sampler2D tScene, tShade, tDepth; uniform float uShade, uNear, uFar; uniform vec2 uPx;
float away(vec2 uv) { float d = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
void main() {
  vec4 c = texture2D(tScene, vUv);
  // (a thin leaf is only a few pixels wide, too few to tell which way it faces, and its shade comes out speckled: each pixel
  // takes the mean of its neighbors at the same depth, and no shade goes darker than a deep corner really looks)
  float here = away(vUv), sum = 0.0, n = 0.0;
  for (int i = 0; i < 12; i++) {
    float r = i < 4 ? 1.0 : 2.6, t = float(i) * 0.785398 + (i < 4 ? 0.785398 * float(i) : 0.39);
    vec2 uv = vUv + vec2(cos(t), sin(t)) * r * uPx;
    float k = exp(-abs(away(uv) - here) * 9.0);
    sum += texture2D(tShade, uv).r * k;
    n += k;
  }
  float a = clamp((sum + texture2D(tShade, vUv).r * 0.5) / (n + 0.5), 0.0, 1.0);
  a = pow(max(a, 0.35 + 0.3 * smoothstep(1.5, 0.0, n / 4.0)), uShade);
  // (the brightest spots are lamps and glints: shade doesn't dull them)
  float top = max(max(c.r, c.g), c.b);
  a = mix(a, 1.0, smoothstep(0.85, 1.0, top) * 0.7);
  gl_FragColor = vec4(c.rgb * pow(a, 0.4545), c.a);
}`;

interface Inner {
  renderer: WebGLRenderer;
  target: WebGLRenderTarget | null;
  quadScene: Scene;
  mat: ShaderMaterial;
}

class Extras {
  private readonly env: Texture;
  private ao: GTAOPass | null = null;
  private out: WebGLRenderTarget | null = null;
  private made = "";
  private readonly mix = new ShaderMaterial({
    vertexShader: "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: SHADE,
    uniforms: { tScene: { value: null }, tShade: { value: null }, tDepth: { value: null }, uShade: { value: 1 }, uNear: { value: 0 }, uFar: { value: 0 }, uPx: { value: new Vector2() } },
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  private readonly quad = new Scene();
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private hemi: HemisphereLight | null = null;

  constructor(private readonly renderer: WebGLRenderer) {
    this.env = surroundings(renderer);
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const m = new Mesh(g, this.mix);
    m.frustumCulled = false;
    this.quad.add(m);
  }

  /** the surroundings take over part of the flat fill light; returns how to put it back */
  light(scene: Scene): () => void {
    this.hemi ??= scene.children.find((o) => (o as HemisphereLight).isHemisphereLight) as HemisphereLight;
    const hemi = this.hemi, was = hemi.intensity;
    if (!look.reflections) return () => {};
    scene.environment = this.env;
    // (it follows the fill light, so it dims and brightens with the day and the Tank Light)
    scene.environmentIntensity = 0.42 * look.reflect * (was / 1.6);
    hemi.intensity = was * (1 - 0.45 * Math.min(1, look.reflect));
    return () => {
      hemi.intensity = was;
      scene.environment = null;
    };
  }

  /** shade the drawn picture; returns the buffer that holds the result */
  shade(t: WebGLRenderTarget, scene: Scene, camera: PerspectiveCamera): Texture {
    const high = graphics.high, k = high ? 1 : 0.5, w = Math.max(1, Math.round(t.width * k)), h = Math.max(1, Math.round(t.height * k)), key = `${t.width}x${t.height}${high}`;
    if (key !== this.made) {
      this.made = key;
      this.ao?.dispose();
      this.out?.dispose();
      // (it reads the depth the lens already has, so nothing in the tank is drawn twice; High: full size, Low: half)
      this.ao = new GTAOPass(scene, camera, w, h, { depthTexture: t.depthTexture! });
      this.ao.updateGtaoMaterial({ radius: 0.4, distanceExponent: 1.2, thickness: 0.35, distanceFallOff: 1, scale: 1.25, samples: high ? 16 : 8, screenSpaceRadius: false });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: high ? 8 : 4, rings: 2, samples: high ? 16 : 8 });
      this.ao.output = GTAOPass.OUTPUT.Off;
      this.out = new WebGLRenderTarget(t.width, t.height, { depthBuffer: false });
    }
    const { renderer, ao, out } = this;
    ao!.render(renderer, out!, t, 0, false);
    const u = this.mix.uniforms;
    u.tScene.value = t.texture;
    u.tShade.value = ao!.gtaoMap;
    u.uShade.value = look.shade;
    u.tDepth.value = t.depthTexture;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uPx.value.set(1 / w, 1 / h);
    renderer.setRenderTarget(out);
    renderer.render(this.quad, this.cam);
    renderer.setRenderTarget(null);
    return out!.texture;
  }
}

/** put the new look between the game and its lens (it does nothing while `look.show` is "today") */
export function addLook() {
  const plain = Lens.prototype.render;
  let extras: Extras | null = null;
  const size = new Vector2();
  Lens.prototype.render = function (this: Lens, scene: Scene, camera: PerspectiveCamera, s: LensSettings, time: number) {
    const inner = this as unknown as Inner, r = inner.renderer;
    if (look.show !== "new") plain.call(this, scene, camera, s, time);
    if (look.show === "today") return;
    extras ??= new Extras(r);
    const back = extras.light(scene), draw = r.render, shader = inner.mat.uniforms.tScene;
    // the lens draws the tank, then its own full-screen sheet: the shading goes in between
    r.render = (what, cam) => {
      if (what === inner.quadScene) {
        if (look.shading && inner.target) shader.value = extras!.shade(inner.target, scene, camera);
        if (look.show === "split") {
          r.getSize(size);
          const x = Math.round(size.x * look.at);
          r.setScissor(x, 0, size.x - x, size.y);
          r.setScissorTest(true);
        }
      }
      draw.call(r, what, cam);
    };
    try {
      plain.call(this, scene, camera, s, time);
    } finally {
      r.render = draw;
      r.setScissorTest(false);
      if (inner.target) shader.value = inner.target.texture;
      back();
    }
  };
}
