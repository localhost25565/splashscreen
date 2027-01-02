// The fins of every lifelike fish stand clear of each other: seen from the side, no fin on the midline lies over another
// (the betta's tail once cut right through its dorsal and anal fins).
import { expect, test } from "bun:test";
import { lookParts, normalizeVariant, withLookPart, type SpeciesId } from "#config";

// (graphics.ts marks the page with its quality as it loads: it gets a page for just that long)
const page = globalThis as { document?: unknown }, had = page.document;
page.document ??= { documentElement: { dataset: {}, classList: { toggle() {} } } };
const { LIFE_DESIGNS } = await import("#models/fish"), { buildLife } = await import("#models/fish/anatomy");
if (had === undefined) delete page.document;

/** how fine the side view is (the fish is 1 long), and how much of the smaller fin may touch another */
const CELL = 0.006, MOST = 0.01;

/** every look a species can have that changes its shape (colors and patterns don't) */
function shapes(id: SpeciesId): string[] {
  const seen = new Set<string>();
  const walk = (v: string) => {
    if (seen.has(v)) return;
    seen.add(v);
    for (const part of lookParts(id, v)) if (!/color|pattern/i.test(part.key + part.label)) for (const o of part.options) walk(withLookPart(id, v, part.key, o.id));
  };
  walk(normalizeVariant(id, undefined));
  return [...seen];
}

for (const id of Object.keys(LIFE_DESIGNS) as SpeciesId[])
  test(`the fins of ${id} don't lie over each other`, () => {
    for (const look of shapes(id)) {
      const b = buildLife(LIFE_DESIGNS[id]!(look, 1)), p = b.geo.getAttribute("position");
      // the cells of the side view each fin covers, outside the body
      const cells = b.sheets.map(({ base, rows, cols }) => {
        const on = new Set<string>();
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const q = [0, 1, cols + 1, cols + 2].map((k) => base + r * (cols + 1) + c + k);
          for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
            const a = i / 8, e = j / 8, at = (of: (k: number) => number) => (of(q[0]) * (1 - e) + of(q[1]) * e) * (1 - a) + (of(q[2]) * (1 - e) + of(q[3]) * e) * a;
            const y = at((k) => p.getY(k)), z = at((k) => p.getZ(k)), t = z + 0.5;
            if (t <= 0 || y >= b.top(t) || y <= b.bot(t)) on.add(`${Math.round(y / CELL)},${Math.round(z / CELL)}`);
          }
        }
        return on;
      });
      b.sheets.forEach((s, i) => b.sheets.slice(i + 1).forEach((o, k) => {
        if (s.twin && o.twin) return; // (a goldfish's double tail)
        const other = cells[i + 1 + k], both = [...cells[i]].filter((c) => other.has(c)).length;
        if (both / Math.min(cells[i].size, other.size) > MOST) throw new Error(`${look}: ${s.on} and ${o.on} overlap by ${((both / Math.min(cells[i].size, other.size)) * 100).toFixed(1)}%`);
      }));
      expect(b.sheets.length).toBeGreaterThan(0);
    }
  });

test("every lifelike fish can open its mouth: the lower lip drops clear of the upper one", () => {
  for (const id of Object.keys(LIFE_DESIGNS) as SpeciesId[]) {
    const d = LIFE_DESIGNS[id]!(undefined, 1), { geo } = buildLife(d), p = geo.getAttribute("position"), g = geo.getAttribute("aGape");
    let low = 0, high = 0, inside = 0;
    for (let i = 0; i < g.count; i++) {
      if (p.getZ(i) + 0.5 < (d.mouth.t + 1) / 2) expect(Math.abs(g.getY(i))).toBeLessThan(0.12);
      else { low = Math.min(low, g.getY(i)); high = Math.max(high, g.getY(i)); }
      inside += g.getW(i);
    }
    expect(-low).toBeGreaterThan((1 - d.mouth.t) * 0.2);
    expect(high).toBeLessThan(-low * 0.5);
    expect(inside).toBeGreaterThan(8);
    expect(Object.keys(geo.attributes).length).toBeLessThanOrEqual(16); // (as many as every device can take)
  }
});
