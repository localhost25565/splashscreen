// What wet and smooth surfaces in the tank reflect: the bright rippling surface and the lamp overhead, the painted back,
// the dim ends and front, and the bed below. A small blurred picture of all that is made once, and again only when one of
// them changes (another background or substrate, another color of light). Rough things take it as soft light from all round,
// colored as it would be in the tank; smooth ones show it.
// It is on in the showcase look on High (config/finish.ts); how bright it is follows the tank's light (scene/stage.ts).
import { BackSide, Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, type Texture, type WebGLRenderTarget, type WebGLRenderer } from "three";

/** the tank's colors, as the light in it is made of */
export interface TankColors {
  back: Color;
  bed: Color;
  light: Color;
}

export class Surroundings {
  private made: WebGLRenderTarget | null = null;
  private readonly now: TankColors = { back: new Color(), bed: new Color(), light: new Color() };
  private at = -1e9;

  constructor(private readonly renderer: WebGLRenderer) {}

  /** the picture for these colors. While the light fades from one color to another it is made anew at most twice a second */
  get(c: TankColors): Texture {
    const off = (a: Color, b: Color) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
    const now = performance.now(), changed = off(c.back, this.now.back) + off(c.bed, this.now.bed) + off(c.light, this.now.light) > 0.06;
    if (!this.made || (changed && now - this.at > 500)) {
      this.at = now;
      this.now.back.copy(c.back);
      this.now.bed.copy(c.bed);
      this.now.light.copy(c.light);
      const old = this.made;
      this.made = this.draw();
      old?.dispose();
    }
    return this.made.texture;
  }
  drop() {
    this.made?.dispose();
    this.made = null;
  }

  private draw() {
    const { back, bed, light } = this.now, s = new Scene();
    s.add(new Mesh(new SphereGeometry(20, 32, 24), new ShaderMaterial({
      side: BackSide,
      uniforms: { uBack: { value: back }, uBed: { value: bed }, uLight: { value: light } },
      vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `varying vec3 vP;
uniform vec3 uBack, uBed, uLight;
void main() {
  vec3 d = normalize(vP);
  // the painted back is lit, the front and the ends look out into the dark; the water dims and cools what is far off
  vec3 side = mix(vec3(0.05, 0.08, 0.09), uBack * 1.1 + 0.02, smoothstep(0.35, -0.75, d.z));
  vec3 c = mix(uBed * 0.42 * (0.35 + 0.65 * uLight), side * (0.4 + 0.6 * uLight), smoothstep(-0.42, 0.02, d.y));
  // the underside of the surface: silver, brighter straight up where the light comes in
  c = mix(c, uLight * vec3(0.72, 0.92, 0.98) * (0.55 + 1.1 * smoothstep(0.55, 1.0, d.y)), smoothstep(0.12, 0.5, d.y));
  gl_FragColor = vec4(c, 1.0);
}`,
    })));
    /** a soft lamp, facing the middle */
    const lamp = (w: number, h: number, power: number, x: number, y: number, z: number, color: Color) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: color.clone().multiplyScalar(power) }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    // the bar over the tank, and the tall panels standing in the dark in front (where the glass shows them: scene/studio.ts)
    lamp(17, 2.6, 7, 0, 11, 1.5, light);
    const warm = new Color(1, 0.96, 0.9);
    lamp(2.4, 11, 2.2, -5.5, 4, 10, warm);
    lamp(2, 10, 1.4, 9, 4, 6, warm);
    const pm = new PMREMGenerator(this.renderer), out = pm.fromScene(s, 0.03, 0.1, 50, { size: 128 });
    s.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (m.material as ShaderMaterial | undefined)?.dispose();
    });
    pm.dispose();
    return out;
  }
}
