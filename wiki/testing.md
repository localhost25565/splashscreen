# Tests

[← Wiki index](README.md)

`bun install` once, then:

| Command | What it does |
| --- | --- |
| `bun run test` | Every test once (about 2 minutes) |
| `bun test ./tests/offers.test.ts` | One file |
| `bun run test -t "a sale"` | Only the tests with these words in their name |
| `bun run test:repeat` | Every test 100 times, comparing how each run ended. An hour or more; `bun run test:repeat 10` is a quick check |

Nothing else has to be installed, and no server or database has to run. The browser tests use the Chrome or Edge already on
the computer, unseen and with an empty profile of its own; without either they are skipped (`BUN_CHROME_PATH` points to one
in an unusual place).

**They can't touch anything real.** Each test has its own pretend storage, internet and database, in memory. The server's
address is one that can't exist, and `DATABASE_URL` is ignored.

## What is tested

| File in `tests/` | What |
| --- | --- |
| `saves.test.ts` | Saving and reopening (every kind of pet, items, gear, stock), backup files, full storage, version 1 saves, older copies of the game, damaged or edited saves |
| `offline.test.ts` | What time away does to a tank and its limits, pause, several tanks, playing without internet |
| `offers.test.ts` | Gifts, sales and trades between players when all goes well |
| `trouble.test.ts` | The same when requests get lost, answers never come, the server breaks or a game closes in the middle; and whole random days of it |
| `market.test.ts` | The Market: two buyers, two devices, offline play, failing requests, the lock on a listed pet. `VIVARIA_DAYS=100` plays more random days |
| `devices.test.ts` | One player on two devices: cloud save, transfer codes, choosing which game to keep, trading on both |
| `server.test.ts` | The server's rules: names, who sees what, limits, what runs out, cleaning up, admin gifts |
| `life.test.ts` | Pets and water in equal steps: a cared-for day, neglect, limits, shrimp molting and eating the shells, a vampire crab digging its burrow, the same start giving the same tank |
| `graphics.test.ts` | Auto graphics: when the picture gets softer, sharper or drops to Low, on pretend fast, slow and Low Power Mode devices |
| `finish.test.ts` | The finish of the showcase look: Low has none of its heavier parts and smooths edges the cheap way, and nothing is on before the look asks for it |
| `touch.test.ts` | Leaves giving way, decor coming to rest, waves dying down, ground sliding, bent driftwood, and the Play mode camera's way round things |
| `shop.test.ts` | The Shop's pets: deliveries at 12 AM and 12 PM, every species sorted into its branch and class, what stays sold out |
| `crew.test.ts` | The isopods: what becomes of colors kept together |
| `drape.test.ts` | Plants on a slope: every root stands on the ground right under it |
| `ground.test.ts` | Small gaps in the sand close up instead of showing as holes; glass left bare stays bare; a buried layer never shows on top |
| `pressed.test.ts` | Plants close to the glass: the leaves bend along it, stay inside and keep their length |
| `clouds.test.ts` | Stirred-up dust settles and stays in the tank; the octopus's ink stays where it was squirted, then fades |
| `visibleLife.test.ts` | Torn fins and bitten leaves: how far they go, growing back, saving, time away; illness shows on every kind of pet; snails' trails fade, and Low has none |
| `tools.test.ts` | The vacuum's hose goes out of the top clear of the frame and the light, the net takes out the dead, and the scissors cut once, where you let go, with no extra cuttings |
| `fins.test.ts` | No fin of a lifelike fish lies over another, in any shape it comes in; every one can open its mouth |
| `browser.test.ts` | The real page (`main.ts`) in a real browser: opens, draws, saves, buys and sends pets; the 3D scene and canvas follow the game; Settings, the Shop, Storage, the Habitat pages, the Collection, Friends and the Market do what their buttons say |
| `menus.test.ts` | The menus' styles were made again after a change (`bun run css`) |

**Not tested:** how things look, touch and mouse input on the tank, sound, the service worker, speed, Safari, and two requests
that overlap inside the server (they are taken one at a time, in either order).

## Known bugs

Tests named "known bug" say what should happen and are expected to fail. When the bug is fixed, Bun reports them: turn
`knownBug` into `vivaria` then. There are none at the moment.

## How it works

`vivaria("name", async (w) => { … })` is a test in a pretend world `w` (`tests/kit/world.ts`):

- **The code is real**: the game's save, tank, pets, multiplayer and cloud save, and the whole server, bundled and started
  as a new copy for each page load or server start (`bundles.ts`). Only what is around it is pretend. `kit/game.ts` does what
  `main.ts` does at start-up and on each frame, without the drawing: **keep it in step with `main.ts`**.
- **Time** stands still until the test says `w.pass(MINUTE)`; `device.play(60)` runs the game for a minute in steps of 1/60 s. A week takes no time.
- **Randomness** comes from the test's name, so it is always the same.
- **The internet**: `device.setOnline(false)`, or `device.next(/accept/, "answer lost")` to spoil the next request that matches (the kinds are listed at `Fault`).
- **The database** is PGlite, which is Postgres running inside the test program, emptied before every test (`database.ts`). It is a development-only package: neither the game nor the server ships it.

At its end each test leaves a **print**: a short code made from the saved games, the database, every request and every
message. `test:repeat` compares the prints, so "the same" means the same outcome, not only "passed". It also starts each run
as a new program and shuffles the tests. A test also fails when the game or the server reports an error nobody expected.

`VIVARIA_SHOW=1` prints a test's requests; `VIVARIA_DAYS=200 bun run test -t "anything at all"` tries more random days.
