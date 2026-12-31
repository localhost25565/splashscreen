// Runs all tests many times and checks that every run ends the same: `bun run test:repeat` (100 times), or
// `bun run test:repeat 20` for 20. "The same" is more than "all passed": each test leaves a print of everything it ended
// with (saved games, database, every request and message), and those must be equal too. Every run is a new program and
// takes the tests in another order, so a test that leans on an earlier one shows up. See wiki/testing.md.
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";

const RUNS = Math.max(2, Math.floor(Number(process.argv[2])) || 100);
const AT_ONCE = Math.max(1, Math.floor(Number(process.argv[3])) || Math.max(1, Math.floor(cpus().length / 2)));
const dir = await mkdtemp(join(tmpdir(), "vivaria-tests-"));
const began = performance.now();

let first: { prints: string[]; counts: string } | null = null, next = 1, same = 0;
const odd: string[] = [];

async function run(n: number) {
  const file = join(dir, `${n}.txt`);
  const p = Bun.spawn([process.execPath, "test", "./tests", "--randomize", `--seed=${n}`], { cwd: join(import.meta.dir, ".."), env: { ...process.env, VIVARIA_PRINTS: file }, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  const prints = (await readFile(file, "utf8").catch(() => "")).split("\n").filter(Boolean).sort();
  const counts = ["pass", "skip", "fail"].map((k) => `${new RegExp(`^\\s*(\\d+) ${k}$`, "m").exec(err)?.[1] ?? 0} ${k}`).join(", ");
  first ??= { prints, counts };
  const differs = [...new Set([...prints.filter((x) => !first!.prints.includes(x)), ...first.prints.filter((x) => !prints.includes(x))].map((x) => x.split("\t")[0]))];
  if (code === 0 && prints.length && !differs.length && counts === first.counts) same++;
  else odd.push(`Run ${n} (bun test ./tests --randomize --seed=${n}): ${counts}${differs.length ? `; ended differently: ${differs.join(" | ")}` : ""}${code ? `\n${(out + err).split("\n").filter((l) => /^\(fail\)|^error|Expected|Received/.test(l)).slice(0, 20).join("\n")}` : ""}`);
  console.log(`${same + odd.length} of ${RUNS} runs done, ${same} the same (${Math.round((performance.now() - began) / 1000)} s)`);
}
await Promise.all(Array.from({ length: Math.min(AT_ONCE, RUNS) }, async () => {
  while (next <= RUNS) await run(next++);
}));
await rm(dir, { recursive: true, force: true });

console.log(`\nEach run: ${first!.counts}; ${first!.prints.length} prints compared.`);
if (odd.length) {
  console.log(`${odd.length} of ${RUNS} runs were different:\n${odd.join("\n")}`);
  process.exit(1);
}
console.log(`All ${RUNS} runs ended exactly the same.`);
