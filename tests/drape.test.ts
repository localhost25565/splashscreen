// Plants on uneven ground (systems/drape.ts): every root stands on the ground right under it.
import { expect, test } from "bun:test";
import { Matrix4, Quaternion, Vector3 } from "three";
import { plantGeometry } from "#models/items";
import { draped } from "#systems/drape";

const stands = new Matrix4().compose(new Vector3(0.4, 0.5, -0.2), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1.1), new Vector3(0.7, 0.7, 0.7));
const slope = (x: number) => 0.55 + (x - 0.4) * 0.6;

test("on level ground a plant keeps its model", () => {
  expect(draped(plantGeometry("hairgrass"), stands, () => 0.55, 0.35)).toBeNull();
});

for (const id of ["hairgrass", "moss", "rotala"])
  test(`on a slope ${id} stands as high over the ground as on the level, all over`, () => {
    const flat = plantGeometry(id), g = draped(flat, stands, slope, 1)!, a = new Vector3(), b = new Vector3();
    const was = flat.getAttribute("position"), now = g.getAttribute("position");
    let off = 0;
    for (let i = 0; i < was.count; i++) {
      a.fromBufferAttribute(was as never, i).applyMatrix4(stands);
      b.fromBufferAttribute(now as never, i).applyMatrix4(stands);
      if (Math.hypot(a.x - 0.4, a.z + 0.2) > 0.95) continue; // (past its roots)
      off = Math.max(off, Math.abs(b.y - slope(b.x) - (a.y - 0.55)), Math.hypot(a.x - b.x, a.z - b.z));
    }
    expect(off).toBeLessThan(0.002);
    // (its leaves bend from where they now grow, and the model itself is untouched)
    expect(g.userData.strands?.list.length).toBe(flat.userData.strands?.list.length);
    expect(flat.getAttribute("position")).toBe(was);
  });
