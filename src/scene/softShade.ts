// Soft shade where things meet: under a stone, between pebbles, deep in a plant, where a fin leaves the body. It is what
// makes things sit in a tank rather than hover in it. Worked out from the depth the lens already keeps, so nothing in the
// tank is drawn twice:
//   1. at half size: how much of the space round each point is filled (up to about 4 cm away)
//   2. two passes that smooth it, only between points at the same depth. (Thin leaves are a few pixels wide, too few to tell
//      which way they face: without this they come out speckled)
//   3. at full size: the shade is taken off the picture's light, less off what is bright, and tinted by the surface's own color,
//      as light that has bounced about in a corner is
// Both the shaded picture and the distances are kept for the next frame's mirrors (scene/tankMirror.ts).
import {
  BufferGeometry, Float32BufferAttribute, LinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, Scene, ShaderMaterial, Vector2,
  WebGLRenderTarget, type Fog, type PerspectiveCamera, type Texture, type WebGLRenderer,
} from "three";

/** a distance (0..1 of the farthest) kept in three of a picture's channels */
export const PACKED = /* glsl */ `
vec3 packFar(float v) { vec3 e = fract(clamp(v, 0.0, 0.99999) * vec3(1.0, 255.0, 65025.0)); return e - e.yzz * vec3(1.0 / 255.0, 1.0 / 255.0, 0.0); }
float unpackFar(vec3 e) { return dot(e, vec3(1.0, 1.0 / 255.0, 1.0 / 65025.0)); }`;

const VERT = /* glsl */ `varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FIND = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tDepth;
uniform vec2 uPx, uTan; // one pixel of the depth picture, in uv; how wide the view is at a distance of 1
uniform float uNear, uFar, uReach, uTall;
${PACKED}
float away(vec2 uv) { float d = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
vec3 at(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
void main() {
  float z = away(vUv);
  if (z > uFar * 0.98) { gl_FragColor = vec4(1.0, packFar(1.0)); return; }
  vec3 p = at(vUv, z);
  // which way the surface faces: from its neighbors, on whichever side carries on smoothly
  vec2 dx = vec2(uPx.x, 0.0), dy = vec2(0.0, uPx.y);
  float l = away(vUv - dx), r = away(vUv + dx), b = away(vUv - dy), t = away(vUv + dy);
  vec3 ex = abs(l - z) < abs(r - z) ? p - at(vUv - dx, l) : at(vUv + dx, r) - p;
  vec3 ey = abs(b - z) < abs(t - z) ? p - at(vUv - dy, b) : at(vUv + dy, t) - p;
  vec3 n = normalize(cross(ex, ey));
  // round it in a spiral, turned differently at each of 4 x 4 pixels (the smoothing takes 4 x 4 at a time, so no pattern is left)
  vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
  float turn = mod(cell.x * 5.0 + cell.y * 7.0 + floor(cell.y * 0.5) * 3.0, 16.0) / 16.0;
  float reach = min(uReach * uTall / z, uTall * 0.16), sum = 0.0; // (in pixels; close up not so far that it leaves the picture)
  float size = reach * z / uTall, r2 = size * size;
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + 0.3 + 0.7 * turn) / 14.0, a = (float(i) * 3.0 / 14.0 + turn) * 6.28318;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * max(k * k * reach, 1.2 + float(i) * 0.4) * uPx;
    vec3 v = at(uv, away(uv)) - p;
    float vv = dot(v, v), f = max(1.0 - vv / r2, 0.0);
    sum += f * f * max(0.0, dot(v, n) * inversesqrt(vv + 1e-6) - 0.12);
  }
  gl_FragColor = vec4(clamp(1.0 - sum * 4.4 / 14.0, 0.0, 1.0), packFar(z / uFar));
}`;

const SMOOTH = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tShade;
uniform vec2 uStep;
${PACKED}
void main() {
  vec4 c = texture2D(tShade, vUv);
  float z = unpackFar(c.gba), sum = c.r, n = 1.0;
  for (int i = -3; i <= 3; i++) {
    if (i == 0) continue;
    vec4 s = texture2D(tShade, vUv + uStep * float(i));
    float k = max(0.0, 1.0 - abs(unpackFar(s.gba) - z) / (z * 0.012 + 1e-5));
    sum += s.r * k;
    n += k;
  }
  gl_FragColor = vec4(sum / n, c.gba);
}`;

const LAY = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene, tShade, tDepth;
uniform vec2 uHalf; // one pixel of the shade's picture
uniform float uNear, uFar, uAmount, uFogNear, uFogFar;
${PACKED}
void main() {
  vec4 c = texture2D(tScene, vUv);
  float d = texture2D(tDepth, vUv).r, z = uNear * uFar / (uFar - d * (uFar - uNear));
  if (z > uFar * 0.98) { gl_FragColor = c; return; }
  // the four nearest of the half-size picture that belong to this surface
  vec2 g = vUv / uHalf - 0.5, f = fract(g), o = (floor(g) + 0.5) * uHalf;
  float sum = 0.0, n = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 q = vec2(float(i & 1), float(i >> 1));
    vec4 s = texture2D(tShade, o + q * uHalf);
    vec2 w = mix(1.0 - f, f, q);
    float k = (w.x * w.y + 0.01) / (1e-4 + abs(unpackFar(s.gba) * uFar - z) / z);
    sum += s.r * k;
    n += k;
  }
  float a = mix(1.0, sum / n, 1.0 - smoothstep(uFogNear, uFogFar, z)); // (murky water lies in front of it)
  a = pow(max(a, 0.12), uAmount * 1.4);
  vec3 light = c.rgb * c.rgb; // (the picture holds display colors)
  float top = max(max(light.r, light.g), light.b);
  a = mix(a, 1.0, smoothstep(0.45, 0.95, top) * 0.75); // lamps, glints and what stands in full light
  // light that bounces about in a corner takes on the corner's color, so the shade isn't gray
  vec3 own = clamp(light * 1.6, 0.0, 0.8);
  vec3 shade = max(vec3(a), ((a * (2.04 * own - 0.33) + (0.64 - 4.8 * own)) * a + (2.76 * own + 0.69)) * a);
  gl_FragColor = vec4(sqrt(light * min(shade, 1.0)), c.a);
}`;

/** last frame's picture and distances, for the mirrors: `ready` once there is one */
export const lastFrame = {
  ready: { value: 0 },
  picture: { value: null as Texture | null },
  far: { value: null as Texture | null },
  /** from the world to that picture, and how far its distances reach */
  view: { value: new Matrix4() },
  reach: { value: 200 },
};

export class SoftShade {
  private half: WebGLRenderTarget[] = [];
  private out: WebGLRenderTarget | null = null;
  private readonly quadScene = new Scene();
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly find = this.pass(FIND, { tDepth: null, uPx: new Vector2(), uTan: new Vector2(), uNear: 0, uFar: 0, uReach: 0.45, uTall: 1 });
  private readonly smooth = this.pass(SMOOTH, { tShade: null, uStep: new Vector2() });
  private readonly lay = this.pass(LAY, { tScene: null, tShade: null, tDepth: null, uHalf: new Vector2(), uNear: 0, uFar: 0, uAmount: 1, uFogNear: 60, uFogFar: 120 });

  constructor(private readonly renderer: WebGLRenderer) {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new Mesh(g, this.find);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  private pass(fragmentShader: string, values: Record<string, unknown>) {
    const uniforms = Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }]));
    return new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  }

  private run(mat: ShaderMaterial, to: WebGLRenderTarget) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quadScene, this.cam);
  }

  /** shade the picture in `t` (display colors, with its depth) and return it */
  render(t: WebGLRenderTarget, camera: PerspectiveCamera, fog: Fog | null, amount: number): Texture {
    const w = Math.max(1, t.width >> 1), h = Math.max(1, t.height >> 1);
    if (this.out?.width !== t.width || this.out.height !== t.height) {
      this.drop();
      this.out = new WebGLRenderTarget(t.width, t.height, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
      this.half = [0, 1].map(() => new WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter }));
    }
    const [a, b] = this.half, out = this.out!, tan = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
    const f = this.find.uniforms, s = this.smooth.uniforms, l = this.lay.uniforms;
    f.tDepth.value = l.tDepth.value = t.depthTexture;
    f.uPx.value.set(1 / t.width, 1 / t.height);
    f.uTan.value.set(tan * camera.aspect, tan);
    f.uTall.value = t.height / (2 * tan); // (pixels to one unit, at a distance of 1)
    f.uNear.value = l.uNear.value = camera.near;
    f.uFar.value = l.uFar.value = camera.far;
    this.run(this.find, a);
    s.tShade.value = a.texture;
    s.uStep.value.set(1 / w, 0);
    this.run(this.smooth, b);
    s.tShade.value = b.texture;
    s.uStep.value.set(0, 1 / h);
    this.run(this.smooth, a);
    l.tScene.value = t.texture;
    l.tShade.value = a.texture;
    l.uHalf.value.set(1 / w, 1 / h);
    l.uAmount.value = amount;
    l.uFogNear.value = fog?.near ?? 1e5;
    l.uFogFar.value = fog?.far ?? 1e6;
    this.run(this.lay, out);
    this.renderer.setRenderTarget(null);
    lastFrame.picture.value = out.texture;
    lastFrame.far.value = a.texture;
    lastFrame.view.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    lastFrame.reach.value = camera.far;
    lastFrame.ready.value = 1;
    return out.texture;
  }

  /** give the buffers back (Low graphics, or the showcase look switched off) */
  drop() {
    lastFrame.ready.value = 0;
    lastFrame.picture.value = lastFrame.far.value = null;
    this.out?.dispose();
    for (const t of this.half) t.dispose();
    this.out = null;
    this.half = [];
  }
}
