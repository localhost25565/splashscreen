// The tools held in the tank: the vacuum's hose goes out of the top without cutting through anything, and the net takes out
// the dead.
import "./kit/quick";
import { afterAll, expect, test } from "bun:test";
import { Box3, type Mesh, PerspectiveCamera, Ray, Triangle, Vector2, Vector3 } from "three";
import { setTankSize, TANK, tankSize, type TankSize } from "#config";
import { createTrim } from "#scene/tankCase";
import { fillWater } from "#scene/water";

// (graphics.ts marks the page with its quality as it loads: it gets a page for just that long)
const page = globalThis as { document?: unknown }, had = page.document;
page.document ??= { documentElement: { dataset: {}, classList: { toggle() {} } } };
const { HandTools } = await import("#systems/handTools"), { NetSystem } = await import("#systems/net");
if (had === undefined) delete page.document;

const was = tankSize();
afterAll(() => setTankSize(was));

function camera() {
  const c = new PerspectiveCamera(40, 1.6, 0.1, 100);
  c.position.set(0, TANK.h * 0.9, TANK.d / 2 + 14);
  c.lookAt(0, TANK.h / 2, 0);
  c.updateMatrixWorld();
  return c;
}

for (const size of ["small", "medium", "large"] as TankSize[])
  test(`the vacuum's hose clears the frame and the light in a ${size} tank`, () => {
    setTankSize(size);
    const g = createTrim().geometry, p = g.getAttribute("position"), idx = g.index, tris: [Triangle, Box3][] = [];
    for (let i = 0; i < (idx?.count ?? p.count); i += 3) {
      const t = new Triangle(...([0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p as never, idx ? idx.getX(i + k) : i + k)) as [Vector3, Vector3, Vector3]));
      if (Math.max(t.a.y, t.b.y, t.c.y) > TANK.h) tris.push([t, new Box3().setFromPoints([t.a, t.b, t.c])]);
    }
    for (const bar of [null, 0, 0.9, -0.9]) {
      const tools = new HandTools({ items: { surfaceAt: () => 0.35, lightBarZ: () => bar } } as never), cam = camera();
      const hose = tools.parts[0].children;
      tools.use("vac");
      for (const x of [-1, -0.5, 0, 0.03, 0.34, 0.7, 1]) for (const y of [-0.5, -0.3, -0.1]) {
        tools.pointTo(new Vector2(x * 0.9, y), null);
        for (let i = 0; i < 90; i++) tools.update(1 / 30, i / 30, cam);
        const at = hose[3] as Mesh, v = at.geometry.getAttribute("position"), a = new Vector3(), ray = new Ray();
        // no line along the hose's skin goes through the frame
        for (let j = 0; j < 10; j++) for (let i = 0; i < v.count / 10 - 1; i++) {
          a.fromBufferAttribute(v as never, i * 10 + j);
          ray.origin.copy(a);
          ray.direction.fromBufferAttribute(v as never, (i + 1) * 10 + j).sub(a);
          const len = ray.direction.length(), seg = new Box3().setFromPoints([a, a.clone().add(ray.direction)]);
          ray.direction.divideScalar(len);
          for (const [t, box] of tris) if (box.intersectsBox(seg)) {
            const hit = ray.intersectTriangle(t.a, t.b, t.c, false, new Vector3());
            if (hit) expect(hit.distanceTo(a)).toBeGreaterThan(len);
          }
          if (bar !== null && a.y > TANK.h + 0.45 && a.y < TANK.h + 0.7) expect(Math.abs(a.z - bar)).toBeGreaterThan(0.25);
          expect(a.y > TANK.h + TANK.head + 0.4 || (Math.abs(a.x) < TANK.w / 2 && Math.abs(a.z) < TANK.d / 2)).toBe(true);
        }
      }
    }
  });

for (const [where, size, level, y] of [["floating", "medium", 1, 3.5], ["in the Bowl", "tiny", 1, 2.25], ["on dry land", "medium", 0.2, 0.6]] as [string, TankSize, number, number][])
  test(`the net picks up a dead pet ${where}, and lifting it out takes it out`, () => {
    setTankSize(size);
    fillWater({ level } as never, []);
    const dead = { netted: false, pos: new Vector3(0.4, y, -0.5), model: { radius: 0.2, noseZ: 0.2, root: { quaternion: new PerspectiveCamera().quaternion } } };
    const corpses = [dead], gone: unknown[] = [], nothing = { emit() {} };
    const net = new NetSystem({ corpses, fish: [], ripples: nothing, bubbles: nothing, items: { floaters: () => [], obstacles: [], lightBarZ: () => null } } as never, {
      emptied() {}, cleared() {}, full() {}, scooping() {}, dipped() {}, tookOut: (f) => void (gone.push(f), corpses.splice(corpses.indexOf(f as never), 1)),
    });
    const cam = camera(), go = (at: Vector3, s: number) => {
      const v = at.clone().project(cam);
      net.pointTo(new Vector2(v.x, v.y));
      for (let i = 0; i < s * 30; i++) net.update(1 / 30, i / 30, cam);
    };
    net.use(true);
    go(dead.pos.clone(), 3);
    expect(dead.netted).toBe(true);
    expect(gone).toHaveLength(0);
    go(new Vector3(0, TANK.h + 2.5, 0), 3);
    expect(gone).toEqual([dead]);
    expect(dead.netted).toBe(false);
  });
