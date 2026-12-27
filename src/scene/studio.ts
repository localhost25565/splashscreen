// The soft lights standing round the tank in the dark, as the glass, the water and the plastic trim reflect them: tall,
// slightly slanted panels of light, worked out in the shaders (they light nothing themselves).

/** how bright the reflections are: 1 by day, dimmer at night */
export const studioLight = { value: 1 };

/** studio(p, r): how much light a ray from `p` in the direction `r` meets, 0..1 */
export const STUDIO = /* glsl */ `
float studioPanel(float az, float h, float at, float wide, float low, float high) {
  float d = abs(mod(az - at + h * 0.012 + 3.14159, 6.28318) - 3.14159);
  return (1.0 - smoothstep(wide * 0.72, wide, d)) * smoothstep(low, low + 5.0, h) * (1.0 - smoothstep(high - 5.0, high, h));
}
float studio(vec3 p, vec3 r) {
  // where the ray meets a wide drum round the tank
  float a = max(dot(r.xz, r.xz), 1e-4), b = dot(p.xz, r.xz), c = dot(p.xz, p.xz) - 900.0;
  vec3 q = p + r * ((-b + sqrt(max(b * b - a * c, 0.0))) / a);
  float az = atan(q.x, q.z);
  return min(1.0, studioPanel(az, q.y, -0.5, 0.13, -7.0, 26.0) + 0.5 * studioPanel(az, q.y, -0.3, 0.025, -5.0, 24.0)
    + 0.8 * studioPanel(az, q.y, 1.32, 0.16, -5.0, 24.0) + 0.8 * studioPanel(az, q.y, 2.75, 0.13, -7.0, 26.0) + 0.7 * studioPanel(az, q.y, -1.85, 0.15, -5.0, 24.0));
}`;
