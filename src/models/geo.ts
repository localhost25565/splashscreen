// Small helpers for building vertex-colored low-poly geometry: flat facets by default, smooth on request.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type ColorFn = (x: number, y: number, z: number, out: Color) => void;

const _c = new Color();

/** Converts to non-indexed (flat facets) and writes a `color` attribute from a function of position. */
export function paint(geo: BufferGeometry, fn: ColorFn, smooth = false): BufferGeometry {
  if (smooth) geo.computeVertexNormals();
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.getAttribute("position") as BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    fn(pos.getX(i), pos.getY(i), pos.getZ(i), _c);
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  // strip uv so all merged pieces share the same attribute set
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  if (!smooth) g.computeVertexNormals();
  return g;
}

export function solid(geo: BufferGeometry, hex: number) {
  const c = new Color(hex);
  return paint(geo, (_x, _y, _z, o) => o.copy(c));
}

/** Merge painted geometries (all must have position/normal/color only). */
export function merge(list: BufferGeometry[]) {
  for (const g of list) {
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "color") g.deleteAttribute(k);
  }
  const m = mergeGeometries(list, false)!;
  for (const g of list) g.dispose();
  return m;
}

/**
 * Let a mesh whose vertices move after it is built (a swim wave or joints in the shader, a bent tail) keep its frustum
 * culling: grow the bounding sphere once, from the rest shape, to cover the movement (`scale` times the radius, plus
 * `extra`). Too big only costs a draw now and then; too small would make a pet blink out at the edge of the screen.
 * Safe to call again on a shared geometry: it grows it only the first time.
 */
export function padBounds(g: BufferGeometry, scale: number, extra = 0) {
  if (g.userData.padded) return;
  g.computeBoundingSphere();
  g.boundingSphere!.radius = g.boundingSphere!.radius * scale + extra;
  g.userData.padded = true;
}

/**
 * A bar along x (length `len`, height `h`, depth `d`) with every edge and corner rounded to radius `r`, smooth-shaded.
 * Like a rounded box, but cut into rings about `step` apart along its length, so colors painted along it (a rainbow
 * strip) stay smooth. `arc` steps round each rounded edge. Centered on the origin; indexed, with its own normals.
 */
export function roundBar(len: number, h: number, d: number, r: number, step = 0.35, arc = 4): BufferGeometry {
  r = Math.min(r, h / 2, d / 2, len / 2);
  const hx = len / 2 - r, hy = h / 2 - r, hz = d / 2 - r; // the core box the surface stays r away from
  // the cross-section: round the core rectangle, a quarter circle at each corner (normal angle a: 0 = up, π/2 = +z)
  const ring: number[][] = []; // [core y, core z, normal y, normal z]
  const corners = [[hy, hz], [-hy, hz], [-hy, -hz], [hy, -hz]];
  corners.forEach(([cy, cz], k) => {
    for (let i = 0; i <= arc; i++) {
      const a = ((k + i / arc) * Math.PI) / 2;
      ring.push([cy, cz, Math.cos(a), Math.sin(a)]);
    }
  });
  // stations along the bar: rounding over the left end, rings along the middle, rounding over the right end
  // (f: how far round the end, 0 = on the side, 1 = facing straight out of the end)
  const stations: { x: number; f: number; side: number }[] = [];
  for (let i = arc; i > 0; i--) stations.push({ x: -hx, f: i / arc, side: -1 });
  const mid = Math.max(1, Math.ceil((2 * hx) / step));
  for (let i = 0; i <= mid; i++) stations.push({ x: -hx + (2 * hx * i) / mid, f: 0, side: 0 });
  for (let i = 1; i <= arc; i++) stations.push({ x: hx, f: i / arc, side: 1 });
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const n = ring.length;
  for (const st of stations) {
    const phi = (st.f * Math.PI) / 2, out = Math.cos(phi), along = Math.sin(phi) * st.side;
    for (const [cy, cz, ny, nz] of ring) {
      pos.push(st.x + r * along, cy + r * out * ny, cz + r * out * nz);
      nor.push(along, out * ny, out * nz);
    }
  }
  for (let s = 0; s + 1 < stations.length; s++) {
    for (let i = 0; i < n; i++) {
      const a = s * n + i, b = s * n + ((i + 1) % n), c = a + n, e = b + n;
      idx.push(a, b, c, b, e, c);
    }
  }
  // the two ends: a flat cap over the core rectangle each end has shrunk to
  const cap = (s: number, side: number) => {
    const c = pos.length / 3;
    pos.push(side * (hx + r), 0, 0);
    nor.push(side, 0, 0);
    for (let i = 0; i < n; i++) {
      const a = s * n + i, b = s * n + ((i + 1) % n);
      if (side > 0) idx.push(c, a, b);
      else idx.push(c, b, a);
    }
  };
  cap(0, -1);
  cap(stations.length - 1, 1);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Build a triangle soup geometry from an array of [x,y,z] triangles. */
export function tris(points: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

/** Seeded RNG so procedural models are stable. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function lerpHex(a: number, b: number, t: number, out: Color) {
  const ca = _tmpA.setHex(a);
  const cb = _tmpB.setHex(b);
  return out.copy(ca).lerp(cb, MathUtils.clamp(t, 0, 1));
}
const _tmpA = new Color();
const _tmpB = new Color();

/** Jitter vertices (keeps shared positions consistent by hashing the position). */
export function jitter(geo: BufferGeometry, amt: number, seed = 1) {
  const pos = geo.getAttribute("position") as BufferAttribute;
  const map = new Map<string, [number, number, number]>();
  const r = rng(seed);
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let d = map.get(key);
    if (!d) {
      d = [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt];
      map.set(key, d);
    }
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  pos.needsUpdate = true;
  return geo;
}
