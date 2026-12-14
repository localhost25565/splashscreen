// Reef Salt Mix: a small tub of sea salt, as reef salt is sold. A tapered white plastic bucket with a rolled rim, a
// sea-blue snap-on lid with a pull tab, a carry handle tipped back over the lid, a blue label band with two white
// waves around the front, and a few salt crystals spilled at its foot. About 1 tall; the origin is on the ground under
// its middle, the label faces +Z.
import { BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, IcosahedronGeometry, LatheGeometry, MathUtils, SphereGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { lerpHex, merge, paint, rng } from "#models/geo";

const sm = MathUtils.smoothstep;
const WHITE = 0xf3f5f2;
const SHADE = 0xd6dcd8;
const BAND = 0x1f6fc2;
const LID = 0x2a8ad8;
const LID_TOP = 0x5cb0ee;

/** a lathe profile with extra rings along each straight run, so painted bands stay crisp */
function profile(pts: [number, number][], step: number) {
  const out: Vector2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 0; k < n; k++) out.push(new Vector2(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n));
  }
  const last = pts[pts.length - 1];
  out.push(new Vector2(last[0], last[1]));
  return out;
}

export function saltBucket(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // ---- the tub: closed at the bottom, rounded bottom edge, a rolled rim (hidden under the lid's skirt)
  const tub = new LatheGeometry(
    profile([[0, 0], [0.37, 0], [0.405, 0.012], [0.42, 0.045], [0.47, 0.8], [0.495, 0.815], [0.5, 0.84]], 0.015),
    72,
  );
  parts.push(
    paint(tub, (x, y, z, o) => {
      lerpHex(SHADE, WHITE, sm(y, 0, 0.3), o); // a little shadow low down
      // the label band, with soft edges
      const band = sm(y, 0.26, 0.28) * (1 - sm(y, 0.62, 0.64));
      if (band <= 0) return;
      lerpHex(o.getHex(), BAND, band, o);
    }, true),
  );
  // two waves rolling round the front of the label: thin strips set into the wall like raised print (as geometry,
  // so their edges stay crisp; painted on, a thin sloping line stair-steps)
  const wall = (y: number) => 0.42 + ((y - 0.045) / 0.755) * 0.05; // the tub's radius at height y
  const wave = (y0: number, amp: number, ph: number, rad: number, hex: number) => {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = -1.35 + (i / 40) * 2.7;
      const y = y0 + amp * Math.sin(a * 4 + ph);
      const w = wall(y) - rad * 0.3; // mostly sunk into the wall
      pts.push(new Vector3(Math.sin(a) * w, y, Math.cos(a) * w));
    }
    const fill = (_x: number, _y: number, _z: number, o: Color) => o.setHex(hex);
    parts.push(paint(new TubeGeometry(new CatmullRomCurve3(pts), 120, rad, 8, false), fill, true));
    for (const p of [pts[0], pts[pts.length - 1]]) parts.push(paint(new SphereGeometry(rad, 8, 6).translate(p.x, p.y, p.z), fill, true));
  };
  wave(0.47, 0.04, 0, 0.017, 0xffffff);
  wave(0.375, 0.03, 1.2, 0.012, 0x9ad8f6);

  // ---- the lid: a low dome on top, a skirt that snaps over the rim, a pull tab at the front
  const lid = new LatheGeometry(
    // (listed from the inside of the skirt up to the middle of the top, like the tub, so the faces point out)
    profile([[0.49, 0.84], [0.49, 0.815], [0.53, 0.815], [0.538, 0.83], [0.535, 0.87], [0.515, 0.89], [0.47, 0.9], [0.3, 0.912], [0, 0.915]], 0.02),
    96,
  );
  parts.push(paint(lid, (x, y, z, o) => {
    lerpHex(LID, LID_TOP, sm(y, 0.88, 0.915) * (1 - Math.hypot(x, z) * 0.9), o);
    if (y > 0.905 && Math.abs(Math.hypot(x, z) - 0.36) < 0.012) lerpHex(o.getHex(), LID, 0.8, o); // a molded ring
  }, true));
  const tab = new SphereGeometry(1, 16, 10);
  tab.scale(0.07, 0.025, 0.05).translate(0, 0.83, 0.535);
  parts.push(paint(tab, (_x, _y, _z, o) => o.setHex(LID), true));

  // ---- carry handle: a lug each side, a wire arc tipped back over the lid and a grip in the middle
  for (const s of [1, -1]) {
    const lug = new SphereGeometry(1, 14, 10);
    lug.scale(0.03, 0.05, 0.05).translate(s * 0.478, 0.74, 0);
    parts.push(paint(lug, (_x, _y, _z, o) => o.setHex(SHADE), true));
  }
  const tilt = 0.95;
  const arc: Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = (i / 16) * Math.PI;
    arc.push(new Vector3(0.505 * Math.cos(t), 0.74 + 0.4 * Math.sin(t) * Math.cos(tilt), -0.4 * Math.sin(t) * Math.sin(tilt)));
  }
  parts.push(paint(new TubeGeometry(new CatmullRomCurve3(arc), 48, 0.014, 10, false), (_x, _y, _z, o) => o.setHex(0xb8c4cc), true));
  const grip = new CylinderGeometry(0.032, 0.032, 0.26, 16, 1, false);
  grip.rotateZ(Math.PI / 2).translate(0, 0.74 + 0.4 * Math.cos(tilt), -0.4 * Math.sin(tilt));
  parts.push(paint(grip, (_x, y, _z, o) => lerpHex(LID, LID_TOP, sm(y, 0.97, 1.02), o), true));

  // ---- a few salt crystals spilled on the ground at the front: hard little facets, white with a hint of blue
  const r = rng(7);
  for (let i = 0; i < 11; i++) {
    const a = 0.25 + r() * 1.1, d = 0.52 + r() * 0.22, s = 0.022 + r() * 0.03;
    const c = new IcosahedronGeometry(s, 0);
    c.rotateX(r() * 3).rotateY(r() * 3).translate(Math.sin(a) * d, s * 0.6, Math.cos(a) * d);
    parts.push(paint(c, (_x, y, _z, o) => lerpHex(0xe6f2f8, 0xffffff, sm(y, 0, 0.05), o)));
  }
  return merge(parts);
}
