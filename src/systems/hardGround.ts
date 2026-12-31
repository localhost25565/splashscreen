// The hard things in the tank that hair algae can take hold of: placed wood, stone and ornaments.
// Finds spots on their real surface, and finds a spot again that a saved game only knows by its place in the tank.
import { MathUtils, Matrix4, Vector3, type BufferAttribute, type BufferGeometry } from "three";
import { TANK, bowlRadius } from "#config";
import { floorHeight } from "#scene/ground";

/** one hard thing: its model, and where it stands (`matrix` is its live one, so what grows on it moves with it) */
export interface HardPiece {
  /** the same thing keeps its key from one layout to the next */
  key: string;
  geo: BufferGeometry;
  matrix: Matrix4;
}
/** a spot on a piece, in the piece's own space, and the way out of its surface there */
export interface Hold {
  piece: HardPiece;
  at: Vector3;
  out: Vector3;
}

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _n = new Vector3(), _w = new Vector3(), _u = new Vector3();
const _inv = new Matrix4();

/** algae needs light: a spot this far from facing up is as good as shaded */
const FACING = 0.1;

/** is this spot (in the tank's space) lit, clear of the gravel, and inside the glass with room for a tuft? */
function fits(p: Vector3, up: number) {
  if (up < FACING || p.y > TANK.level - 0.12 || p.y < floorHeight(p.x, p.z) + 0.07) return false;
  return TANK.round ? Math.hypot(p.x, p.z) < bowlRadius(p.y) - 0.1 : Math.abs(p.x) < TANK.w / 2 - 0.08 && Math.abs(p.z) < TANK.d / 2 - 0.08;
}

/** A random lit spot on one of the pieces, or null when none was found (nothing hard in the tank, or all of it buried). */
export function findHold(pieces: readonly HardPiece[], rnd: () => number = Math.random): Hold | null {
  if (!pieces.length) return null;
  for (let tries = 0; tries < 5; tries++) {
    const piece = pieces[Math.floor(rnd() * pieces.length)];
    const { geo, matrix } = piece;
    const pos = geo.getAttribute("position") as BufferAttribute, nor = geo.getAttribute("normal") as BufferAttribute | undefined, ix = geo.index;
    if (!nor) continue;
    const faces = Math.floor((ix ? ix.count : pos.count) / 3);
    let found: Hold | null = null, total = 0;
    for (let k = 0; k < 40; k++) {
      const f = Math.floor(rnd() * faces) * 3, i = ix ? ix.getX(f) : f, j = ix ? ix.getX(f + 1) : f + 1, l = ix ? ix.getX(f + 2) : f + 2;
      let u = rnd(), v = rnd();
      if (u + v > 1) (u = 1 - u), (v = 1 - v);
      const mix = (from: BufferAttribute, out: Vector3) => {
        _a.fromBufferAttribute(from, i);
        _b.fromBufferAttribute(from, j);
        _c.fromBufferAttribute(from, l);
        return out.copy(_a).multiplyScalar(1 - u - v).addScaledVector(_b, u).addScaledVector(_c, v);
      };
      mix(nor, _n).normalize();
      mix(pos, _w);
      const area = _u.subVectors(_b, _a).cross(_c.sub(_a)).length();
      if (!fits(_a.copy(_w).applyMatrix4(matrix), _b.copy(_n).transformDirection(matrix).y)) continue;
      // (big faces are found as rarely as small ones: each counts for its size)
      total += area;
      if (rnd() * total <= area) found = { piece, at: _w.clone(), out: _n.clone() };
    }
    if (found) return found;
  }
  return null;
}

/** The piece whose surface is at `p` (in the tank's space), or null if there is none there now. */
export function holdAt(pieces: readonly HardPiece[], p: Vector3): Hold | null {
  let best: Hold | null = null, bd = 0.1 ** 2;
  for (const piece of pieces) {
    const { geo, matrix } = piece;
    const pos = geo.getAttribute("position") as BufferAttribute, nor = geo.getAttribute("normal") as BufferAttribute | undefined;
    if (!nor) continue;
    if (!geo.boundingBox) geo.computeBoundingBox();
    _w.copy(p).applyMatrix4(_inv.copy(matrix).invert());
    if (geo.boundingBox!.distanceToPoint(_w) > 0.1) continue;
    // (pieces are drawn at about their own size, so distances are the same in both spaces)
    const k = matrix.getMaxScaleOnAxis() ** 2;
    let at = -1;
    for (let i = 0; i < pos.count; i++) {
      const d = ((pos.getX(i) - _w.x) ** 2 + (pos.getY(i) - _w.y) ** 2 + (pos.getZ(i) - _w.z) ** 2) * k;
      if (d < bd) (bd = d), (at = i);
    }
    if (at >= 0) best = { piece, at: _w.clone(), out: new Vector3().fromBufferAttribute(nor, at) };
  }
  return best;
}

/** The same hold on its piece in a new shape (driftwood that was bent): it goes where its bit of the surface went. */
export function holdBent(h: Hold, piece: HardPiece): Hold | null {
  const was = h.piece.geo.getAttribute("position"), now = piece.geo.getAttribute("position"), nor = piece.geo.getAttribute("normal") as BufferAttribute | undefined;
  if (!nor || was.count !== now.count) return null;
  let bd = Infinity, at = 0;
  for (let i = 0; i < was.count; i++) {
    const d = (was.getX(i) - h.at.x) ** 2 + (was.getY(i) - h.at.y) ** 2 + (was.getZ(i) - h.at.z) ** 2;
    if (d < bd) (bd = d), (at = i);
  }
  return { piece, at: h.at.clone().add(_a.fromBufferAttribute(now, at)).sub(_b.fromBufferAttribute(was, at)), out: new Vector3().fromBufferAttribute(nor, at) };
}

/** the way out of a hold's surface, in the tank's space, drawn a little toward the light */
export function holdOut(h: Hold, out: Vector3) {
  out.copy(h.out).transformDirection(h.piece.matrix);
  out.y += 0.45;
  return out.normalize();
}

/** a direction as two angles, and back (for the save) */
export const toAngles = (v: Vector3): [number, number] => [Math.atan2(v.x, v.z), Math.acos(MathUtils.clamp(v.y, -1, 1))];
