// The top surface of a model seen from above, as a grid of heights worked out once from its triangles, so a pet can sit
// on a rock's real shape instead of a rough column.
import type { BufferGeometry } from "three";

const CELL = 0.04;
/** no part of the model over this spot */
const NONE = -1e9;

export class HeightField {
  private readonly x0: number;
  private readonly z0: number;
  private readonly nx: number;
  private readonly nz: number;
  private readonly h: Float32Array;

  constructor(g: BufferGeometry) {
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox!, p = g.attributes.position, ix = g.index;
    this.x0 = b.min.x;
    this.z0 = b.min.z;
    this.nx = Math.ceil((b.max.x - b.min.x) / CELL) + 1;
    this.nz = Math.ceil((b.max.z - b.min.z) / CELL) + 1;
    this.h = new Float32Array(this.nx * this.nz).fill(NONE);
    const n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i);
    for (let i = 0; i < n; i += 3) {
      const a = at(i), c = at(i + 1), d = at(i + 2);
      const ax = (p.getX(a) - this.x0) / CELL, az = (p.getZ(a) - this.z0) / CELL, ay = p.getY(a);
      const bx = (p.getX(c) - this.x0) / CELL, bz = (p.getZ(c) - this.z0) / CELL, by = p.getY(c);
      const cx = (p.getX(d) - this.x0) / CELL, cz = (p.getZ(d) - this.z0) / CELL, cy = p.getY(d);
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 1e-9) continue; // (stands on edge: its neighbors cover it)
      for (let z = Math.ceil(Math.min(az, bz, cz)); z <= Math.max(az, bz, cz); z++)
        for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
          const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          const y = ay + (by - ay) * u + (cy - ay) * v, k = z * this.nx + x;
          if (y > this.h[k]) this.h[k] = y;
        }
    }
  }

  /** the height of the top at (x, z), in the model's own space, or `under` where the model isn't */
  at(x: number, z: number, under: number): number {
    const fx = (x - this.x0) / CELL, fz = (z - this.z0) / CELL, ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= this.nx - 1 || iz >= this.nz - 1) return under;
    const k = iz * this.nx + ix, tx = fx - ix, tz = fz - iz, y = (i: number) => Math.max(this.h[i], under);
    return (y(k) * (1 - tx) + y(k + 1) * tx) * (1 - tz) + (y(k + this.nx) * (1 - tx) + y(k + this.nx + 1) * tx) * tz;
  }
}
