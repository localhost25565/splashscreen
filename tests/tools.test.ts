// The tools held in the tank: the vacuum's hose goes out of the top without cutting through anything, and the net takes out
// the dead, and the scissors cut where they are let go.
import "./kit/quick";
import { afterAll, expect, test } from "bun:test";
import { Box3, type Mesh, PerspectiveCamera, Ray, Triangle, Vector2, Vector3 } from "three";
import { setTankSize, TANK, tankSize, type TankSize } from "#config";
import { createTrim } from "#scene/tankCase";
import { fillWater } from "#scene/water";
import { cuttingsFrom, cuttingsOf, PLANT_CUT, SNIP_LEAST } from "#systems/plants";

// (graphics.ts marks the page with its quality as it loads: it gets a page for just that long)
const page = globalThis as { document?: unknown }, had = page.document;
page.document ??= { documentElement: { dataset: {}, classList: { toggle() {} } } };
const { HandTools } = await import("#systems/handTools"), { NetSystem } = await import("#systems/net"), { Layout } = await import("#game/layout");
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

test("the scissors go to the plant and then cut it, once, at the spot pointed at", () => {
  setTankSize("medium");
  const it = { id: "sword", uid: 1, x: 1, z: 0, rot: 0, size: 1.2 }, point = new Vector3(1, 1.2, 0.1);
  let under: unknown = { it, point };
  const tools = new HandTools({ items: { surfaceAt: () => 0.35, lightBarZ: () => 0, pickPlant: () => under } } as never), cam = camera(), cuts: [unknown, Vector3][] = [];
  tools.onSnip = (it, at) => void cuts.push([it, at.clone()]);
  const run = (s: number) => {
    for (let i = 0; i < s * 30; i++) tools.update(1 / 30, i / 30, cam);
  };
  tools.use("cut");
  tools.pointTo(new Vector2(0.1, 0), null);
  run(1);
  expect(cuts).toHaveLength(0); // (only pointing cuts nothing)
  tools.snip(new Vector2(0.1, 0));
  run(1);
  expect(cuts).toHaveLength(1);
  expect(cuts[0][0]).toBe(it);
  expect(cuts[0][1].distanceTo(point)).toBeLessThan(1e-6);
  // two quick ones are both made, and one over nothing says so
  tools.snip(new Vector2(0.1, 0));
  run(0.05);
  under = null;
  tools.snip(new Vector2(-0.5, 0));
  run(1);
  expect(cuts.map((c) => c[0])).toEqual([it, it, null]);
  // put away on its way to a plant: nothing is cut
  under = { it, point };
  tools.snip(new Vector2(0.1, 0));
  tools.use(null);
  run(2);
  expect(cuts).toHaveLength(3);
  expect(tools.showing).toBe(false);
});

test("cutting a plant bit by bit gives no more cuttings than cutting it back at once", () => {
  for (const from of [0.8, 1, 1.05, 1.2, 1.3, 1.35]) {
    expect(cuttingsFrom(from, PLANT_CUT)).toBe(cuttingsOf(from));
    for (const snip of [SNIP_LEAST, 0.2, 0.33, 0.5]) {
      let size = from, n = 0;
      while (size > PLANT_CUT + 0.1) {
        const to = Math.max(PLANT_CUT, size - snip);
        n += cuttingsFrom(size, to);
        size = to;
      }
      expect(n).toBeLessThanOrEqual(cuttingsOf(from));
    }
  }
});

test("a cut with the scissors is undone and redone to the same size", () => {
  const it = { id: "rotala", uid: 1, x: 0, z: 0, rot: 0, size: 1.35 } as { size: number }, state = { items: [it], storage: undefined as Record<string, number> | undefined };
  const items = { trim: (o: { size: number }, to = PLANT_CUT) => { const n = cuttingsFrom(o.size, to); o.size = to; return n; }, resize: (o: { size: number }, s: number) => void (o.size = s) };
  const layout = new Layout({ state, items, placeBlock: () => null, refit() {}, changed() {} } as never);
  expect(layout.trim(it as never, 0.9)).toBe(1);
  expect([it.size, state.storage]).toEqual([0.9, { rotala: 1 }]);
  layout.step(true);
  expect([it.size, state.storage]).toEqual([1.35, {}]);
  layout.step(false);
  expect([it.size, state.storage]).toEqual([0.9, { rotala: 1 }]);
});
