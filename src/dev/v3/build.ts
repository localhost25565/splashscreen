// Builds the step 1 tests of the v3 plan (wiki/v3-plan.md) as plain files: `bun run build` puts them in the game's own build, at
// /device-test/, and `bun run v3` serves them from memory (serve.ts). Throwaway: no game file is changed.
//
// It bundles the game as the real build does (small and in production mode, so the speed is the real one) with two changes
// made on the way through, never in the files: the game hands out its insides (`__game`, as the dev server does), and it asks
// the test for each frame. The recorded sounds are left out: they are big, and the tests are silent.
//
// Step 3 moves the game into React Three Fiber, so the game as it was before that is taken out of git (BEFORE) and built
// beside today's, in before/: "today", "look" and "fiber" run on the old one, as they were made to, and "moved" is the game as it is now.
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const HERE = import.meta.dir, ROOT = join(HERE, "../../..");
/** the last version before the move (step 2's last commit), and where it is unpacked: inside the project, so it finds its libraries */
const BEFORE = "03e4120dc9c4ad45c9be273b68e472ba3ba50fc2", OLD = join(ROOT, ".scratch/v3-before");

function swap(text: string, from: string, to: string) {
  if (text.split(from).length !== 2) throw new Error(`The game changed: expected exactly one "${from}". Update src/dev/v3/build.ts.`);
  return text.replace(from, () => to);
}

/** Take the version before the move out of git, or from GitHub where there is no git (or only the newest version of it, as on
 *  a build server). Only plain tools: hosts build with older Buns too. */
async function unpackBefore() {
  await rm(OLD, { recursive: true, force: true });
  await mkdir(OLD, { recursive: true });
  const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: ROOT });
  const file = join(OLD, "before.tar"), parts = ["src", "index.html", "package.json", "tsconfig.json"];
  let strip = 0;
  const packed = () => {
    try {
      return git("archive", "--format=tar", "-o", file, BEFORE, ...parts).success;
    } catch {
      return false; // (no git here)
    }
  };
  if (!packed()) {
    const res = await fetch(`https://codeload.github.com/localhost25565/splashscreen/tar.gz/${BEFORE}`);
    if (!res.ok) throw new Error(`Couldn't get the version before the move: GitHub answered ${res.status}`);
    await Bun.write(file, await res.arrayBuffer());
    strip = 1; // (GitHub puts everything in one folder)
  }
  const out = Bun.spawnSync(["tar", "-xf", file, "-C", OLD, `--strip-components=${strip}`]);
  if (!out.success) throw new Error(`Couldn't unpack the version before the move. (${out.stderr})`);
}

/** the game in `root` with its test pages' code, as files in the folder `at`. `home`: the way back from there to the start page */
async function build(root: string, at: string, home: string, entries: string[]) {
  const built = await Bun.build({
    entrypoints: entries.map((f) => join(root, f)),
    minify: true,
    // (each page is one file: fewer ways for a host's older Bun to get it wrong)
    splitting: false,
    target: "browser",
    naming: { entry: "[name].[ext]", chunk: "chunk-[hash].[ext]", asset: "asset-[hash].[ext]" },
    define: { "process.env.NODE_ENV": '"production"', __MP_SERVER__: '""' },
    plugins: [{
      name: "v3",
      setup(b) {
        b.onLoad({ filter: /[\\/]src[\\/]main\.tsx?$/ }, async ({ path }) => {
          let text = await Bun.file(path).text();
          text = swap(text, 'if (process.env.NODE_ENV !== "production") {', "{");
          text = swap(text, "loopId = loopWin.requestAnimationFrame(frame);", "loopId = (window as any).__v3next(frame, loopWin);");
          return { contents: text, loader: "ts" };
        });
        // the test's own way round: from page to page with relative addresses, so it works in any folder of any site
        b.onLoad({ filter: /[\\/]dev[\\/]v3[\\/]game\.ts$/ }, async ({ path }) => {
          let text = await Bun.file(path).text();
          text = swap(text, 'back.href = "/";', `back.href = "${home}";`);
          text = swap(text, 'location.href = "/game?" +', 'location.href = "game.html?" +');
          text = swap(text, 'location.href = "/#results"', `location.href = "${home}#results"`);
          return { contents: text, loader: "ts" };
        });
        b.onLoad({ filter: /\.mp3$/ }, () => ({ contents: 'export default "";', loader: "js" }));
      },
    }],
  });
  if (!built.success) {
    throw new Error(built.logs.join("\n"));
  }
  return built.outputs.map((o) => [at + o.path.replace(/^\.?\/*/, ""), o] as const);
}
const V3 = "src/dev/v3/";

// ---- pages
const guard = `<script>${(await Bun.file(join(HERE, "guard.js")).text()).replaceAll("</script", "<\\/script")}</script>`;
const read = (f: string) => Bun.file(join(HERE, f)).text();
const page = (body: string, cls: string, title: string, script: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8">${guard}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#0e1819">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Vivaria tests">
<title>${title}</title><link rel="stylesheet" href="./v3.css"></head><body class="${cls}">${body}<script type="module" src="${script}"></script></body></html>`;
// the game's own page, with the guard ahead of everything in it
async function gamePage(root: string, v3css: string) {
  let game = await Bun.file(join(root, "index.html")).text();
  game = swap(game, '<meta charset="UTF-8" />', `<meta charset="UTF-8" /><meta name="robots" content="noindex">${guard}`);
  game = swap(game, '<link rel="stylesheet" href="./src/styles.css" />', `<link rel="stylesheet" href="./styles.css"><link rel="stylesheet" href="${v3css}">`);
  if (root === ROOT) game = swap(game, '<link rel="stylesheet" href="./src/menus/menus.css" />', '<link rel="stylesheet" href="./menus.css">');
  return swap(game, "./src/main.ts", "./game.js");
}

/** every file of the tests, by its path from the folder they are put in */
export async function buildTests(): Promise<Map<string, string | Blob>> {
  const files = new Map<string, string | Blob>([
    ...(await build(ROOT, "", "./index.html", [V3 + "game.ts", V3 + "touch.ts", V3 + "menu.tsx", "src/styles.css", "src/menus/menus.css", V3 + "v3.css"])),
    ["index.html", page('<div id="root"></div>', "v3menu", "Vivaria device tests", "./menu.js")],
    ["touch.html", page(await read("touch.html"), "v3touch", "Touch test", "./touch.js")],
    ["game.html", await gamePage(ROOT, "./v3.css")],
  ]);
  try {
    await unpackBefore();
    for (const [path, f] of await build(OLD, "before/", "../index.html", [V3 + "game.ts", "src/styles.css"])) files.set(path, f);
    files.set("before/game.html", await gamePage(OLD, "../v3.css"));
  } catch (e) {
    // (the tests of the game as it is now still work)
    console.warn("The tests of the version before the move were left out:", e);
    files.set("before/game.html", '<!doctype html><meta name="viewport" content="width=device-width"><p>The version before the move isn\'t in this build. <a href="../index.html">Back to the tests</a></p>');
  }
  return files;
}
