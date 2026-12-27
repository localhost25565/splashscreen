// How living, wet surfaces take the light (GLSL shared by the fish and critter materials): there is no picture of the room
// to mirror, so silver skin, glassy shells and wet eyes reflect the scene's own sky and ground light instead.
export interface WetNames {
  /** GLSL names or expressions: how silvery (0..1), how wet (0..1), and how thin it is, so light comes through it (0..1) */
  gloss: string;
  wet: string;
  thin: string;
  /** how far light soaks into the flesh and comes out in the shade beside it (0..1, default none) */
  flesh?: string;
  /** the point in the world, and the clock of the light net */
  world: string;
  time: string;
}

/** Goes after #include <lights_fragment_end>. Needs sdNet() (LIGHT_NET) and the uniforms uNet and uWaterLine. */
export const wetLight = (n: WetNames) => /* glsl */ `
#if NUM_HEMI_LIGHTS > 0
{
  vec3 wR = reflect(-geometryViewDir, normal);
  float wUp = dot(wR, hemisphereLights[0].direction);
  vec3 wEnv = mix(hemisphereLights[0].groundColor * 1.1 + hemisphereLights[0].skyColor * 0.3, hemisphereLights[0].skyColor * 1.5, smoothstep(-0.5, 0.75, wUp)) * RECIPROCAL_PI;
  reflectedLight.indirectSpecular += wEnv * diffuseColor.rgb * (${n.gloss}) * 0.95;
  float wFres = pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0);
  reflectedLight.indirectSpecular += wEnv * (${n.wet}) * (0.03 + 0.4 * wFres + 0.22 * smoothstep(0.55, 0.9, wUp));
}
#endif
#if NUM_DIR_LIGHTS > 0
{
  vec3 wL = directionalLights[0].direction;
  // sunlight coming through thin parts from behind
  reflectedLight.directDiffuse += (${n.thin}) * (saturate(-dot(normal, wL)) * 0.7 + 0.22) * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb;
  // it soaks into flesh and comes out a little way into the shade, so the edge of the light is soft and doesn't break up
  // into light and dark scales
  float wSoft = saturate((dot(nonPerturbedNormal, wL) + 0.7) / 1.7);
  reflectedLight.directDiffuse += (${n.flesh ?? "0.0"}) * max(0.0, wSoft * wSoft * 0.75 - saturate(dot(normal, wL))) * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb;
  // the net of light under a rippling surface plays over the back
  float wNet = sdNet(${n.world}.xz + ${n.world}.y * vec2(0.35, -0.2), ${n.time}) * smoothstep(uWaterLine + 0.05, uWaterLine - 0.25, ${n.world}.y);
  reflectedLight.directDiffuse *= 1.0 + wNet * uNet * 0.8 * smoothstep(-0.1, 0.6, dot(normal, wL));
}
#endif`;
