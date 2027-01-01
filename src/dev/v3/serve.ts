// The step 1 tests of the v3 plan on this computer and its own network: `bun run v3`, then open the address it prints
// (wiki/v3-plan.md). The same files are in the game's build, at /device-test/ (build.ts).
import { networkInterfaces } from "node:os";
import { buildTests } from "./build";

console.log("Building the tests…");
const files = await buildTests();
const server = Bun.serve({
  port: Number(process.env.PORT) || 3005,
  hostname: "0.0.0.0",
  fetch(req) {
    const path = new URL(req.url).pathname.slice(1) || "index.html", f = files.get(path);
    if (f === undefined) return new Response("Not found", { status: 404 });
    return new Response(f, { headers: { "Cache-Control": "no-store", ...(path.endsWith(".html") ? { "Content-Type": "text/html; charset=utf-8" } : {}) } });
  },
});

console.log(`\nOn this computer:            http://localhost:${server.port}`);
for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) if (a.family === "IPv4" && !a.internal) console.log(`On a phone on the same Wi-Fi: http://${a.address}:${server.port}`);
console.log("Press Ctrl+C to stop.");
