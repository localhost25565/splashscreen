// The React menus' styles are made by Tailwind and kept in the project, so that everything that opens the page finds them.
import { expect, test } from "bun:test";
import { join } from "node:path";

test("the menus' styles are up to date (if not: bun run css)", async () => {
  const root = join(import.meta.dir, "..");
  const made = Bun.spawn([process.execPath, "x", "tailwindcss", "-i", "src/menus/tailwind.css"], { cwd: root, stdout: "pipe", stderr: "ignore" });
  const css = await new Response(made.stdout).text();
  expect(css.trim()).toBe((await Bun.file(join(root, "src/menus/menus.css")).text()).trim());
});
