# V3 plan

[← Wiki index](README.md)

Status: **agreed with the owner** (version 4 of the plan, December 2026). The work happens on the branch `v3`.

**The stable version to go back to:** commit `b0b42cd9` on `vivarium` ("Money earned: a quiet glass label that counts up
while you clean"). `v3` starts from it. It already has the 3D sponge, vacuum and net.

"(?)" marks things heard on a voice call that the owner hasn't confirmed.

## Goal

Keep the current look and features, but less plasticky and more alive (?). High shows the game at its best; Low keeps it
smooth on the target laptop and phone.

## Decisions

- In the game: only Three.js, React (with React DOM) and React Three Fiber. three-mesh-bvh is the only backup, added only
  if our own touch code proves too slow or inaccurate.
- Tools: Bun (including all testing, no Playwright test suite), TypeScript, and Tailwind through its own command-line tool.
- Stay on three 0.187 for now.
- A gradual move, not a rewrite from scratch; the game works after every step.
- Decor settles and stays put.

## Graphics settings

- Design for High first, then make a lighter version for Low. An effect may be simpler or off on Low; that is never a
  reason to drop it from High.
- The game itself is the same on every setting: animals, tank sizes, pet numbers, health, money, final sand shape, where
  decor settles, saves and selling.
- Auto does a quick speed check instead of guessing from the device type (today phones start on Low and everything else on
  High), and doesn't lower graphics for good because of iPhone Low Power Mode.
- Players can always choose High. Ultra may come later.

## Low targets

Suggested numbers, not yet measured. Both devices must stay smooth for 20 minutes.

| Device | Full 40 gal tank | Full 125 gal tank |
| --- | --- | --- |
| Laptop: Intel Core 5 220U, integrated graphics, 16 GB, 1920x1080, Chrome or Edge | 60 frames per second | above 40 |
| iPhone 15: Safari and the installed app | 60 (a steady 30 in Low Power Mode) | above 40 |

## Order of work

| Step | What | Done when | Status |
| --- | --- | --- | --- |
| 0 | Get ready: a stable version to go back to | It is recorded here | Done |
| 1 | Measure and try: a speed test, a look test, a touch test and a React Three Fiber test ([how to run them](#the-step-1-tests)) | We have speed numbers and know how to move | Tests built; [numbers](#numbers-so-far) in from a faster laptop and from the target laptop, where Low is now fast enough for the owner; still waiting for the iPhone and the choices |
| 2 | Repeatable tests: control randomness (seeds), time (set clock, equal steps) and internet, with a fresh save and database per test; then test saving, offline play, gifts, sales and trades. Start with what affects saves, pets and sales. Bun.WebView is experimental, so only a few browser tests | Every test gives the same result 100 times in a row | Done: 130 tests, 100 identical runs ([Tests](testing.md)) |
| 3 | The move: 3D parts one at a time into React Three Fiber; menus redesigned one screen at a time for touch and laptop, starting with Settings; the new Auto check | Everything works as before, just as smoothly, and old saves open | Started, at the owner's request, before step 1's numbers and choices are in. [How far it is](#step-3-so-far) |
| 4 | Less plastic: better reflections, soft shading, more natural surfaces | The owner prefers it side by side | Built, for High. The owner compared the pictures and keeps the new look; its speed waits for the device tests. [How far it is](#step-4-so-far) |
| 5 | Touch, water and sand (?): bending leaves, settling decor, mixing ripples, sliding sand, adjustable driftwood, better Play mode camera; a web worker if needed | | Built, waiting for the owner to look at it and for the device tests. [How far it is](#step-5-so-far) |
| 6 | Visible life (?): healing fins, chewed leaves, snail trails, clearer illness, for the existing animals | | Built, waiting for the owner to look at it and for the device tests. [How far it is](#step-6-so-far) |
| 7 | Marketplace: the server holds a listed fish while it stays visible but locked in the seller's tank (it can't get sick, die or breed). Listing, buying and taking off sale need internet; offline sales finish on reconnect | Tests with two buyers, two devices and offline play show no lost or duplicated fish | Built, with the tests passing. Waiting for the owner to look at it, for the device tests and for the live server's update. [How far it is](#step-7-so-far) |
| 8 | Codebase rework: the rest of the interface moves to React. What `index.html` still holds as hand-written HTML goes, one part at a time, and `src/main.ts` is split up. [The parts](#step-8-codebase-rework) | `index.html` holds only the page settings, the startup scripts and one root element; everything looks and plays as before, by touch, mouse and keyboard | Not started: waits until the owner has finished testing |

From step 3 on, a step is finished only when High looks the way the owner wants and Low meets its targets on both devices.

**The owner's device tests wait until steps 1 to 7 are built, and come before step 8** (the owner can't test for now). Until then a step can be built but not finished,
Auto's limits stay provisional, and v3 stays on its own branch, away from the published game. Speed is measured and tuned at the end,
so each step keeps its heavier effects easy to turn down or off, and Low as light as it is now.

## Step 3 so far

| Part | State |
| --- | --- |
| The 3D scene | Moved: React Three Fiber runs the canvas, and everything in the scene is put there by React components. Pictures before and after are the same to the dot, or within 5 dots of 921,600 (High and Low, showcase look on and off, 40 and 125 gal, laptop and phone sizes) |
| Auto check | Built: it draws the tank a few times behind the loading screen and measures it. A Low result is checked again the next time the game opens. Its limits (`src/config/autoGraphics.ts`) are **provisional** until step 1's numbers are in |
| Settings | Redesigned in React and Tailwind: four short pages instead of one long list. The other screens follow it |
| Storage | Redesigned: a short row for each thing instead of cards |
| Shop | Redesigned: one row of filters instead of two, a description opens with a tap, gear you own is a short list |
| Habitat | Redesigned: shorter pet cards, a pet's profile in three pages (Overview, Care Guide, Breeding), Equipment's settings folded away, compact My Habitats |
| Collection | Redesigned: a species' facts in tiles, its name in the title, bigger tabs |
| Friends | Redesigned: a friend's page slides in and has a back arrow, like the other sheets |
| Popups | Same code, bigger buttons for a finger (44 px or more), and screen readers hear them as popups |
| The bars round the tank, the field journal, the debug panel | Left as they were: they already look like the new screens, and work by touch. Their code moves to React in [step 8](#step-8-codebase-rework) |

Still to check by the owner, on the laptop and the iPhone: that it is as smooth as before (test 5 below, against test 1), that a real
saved game opens, and that the new menus feel right by touch and by mouse. Only then is a part finished.

The game's code went from 2.2 MB to 2.6 MB (before compression) with React, React Three Fiber, React DOM and the new menus.

## Step 4 so far

Only High with the showcase look has it. Low is as light as it was, and with the showcase look off the tank is drawn as before.

| Part | State |
| --- | --- |
| Reflections | Built: wet leaves, shells, scales and stones show the colors of the tank round them (`src/scene/surroundings.ts`) |
| Mirrors | Built: seen from the front, the end panes and the underside of the water mirror the tank, as real glass and water do. Close by they are sharp, farther off soft (`src/scene/tankMirror.ts`). The panes are kept faint: at full strength they looked like mirrors. Not in the Bowl, whose glass is curved |
| Soft shading | Built: soft shade between stones, in the folds of plants and where things stand on the ground (`src/scene/softShade.ts`) |
| Natural surfaces | Built: gravel is worn round, mottled and a little see-through; leaves differ, are less bright and have specks of age; rough stone and wood are dull and gritty instead of shiny |
| Dragon stone | Made again after photos of real Ohko stone: a slanted slab of tan clay with long hollows and thin rims (`src/models/decor/dragonStone.ts`). On every setting, since it is the model itself |

`src/config/finish.ts` holds how strong each part is, for High and for Low; 0 switches it off. The numbers are **provisional**: chosen by eye
on a computer without a graphics chip, and kept by the owner from side-by-side pictures. Their speed hasn't been checked. Reflections cost little.
Soft shading and the mirrors draw or search the whole picture again, so they are the first to turn down if High is too slow.

## Step 5 so far

The game itself is the same on every setting: where decor comes to rest, the final shape of the ground and bent wood don't depend on Low or High.

| Part | State |
| --- | --- |
| Bending leaves | Built: leaves give way to pets, hands and tools and spring back (`src/systems/leafBend.ts`). High only |
| Settling decor | Built: what you put down sinks to the ground and lies the way it would rest, then stays put (`src/systems/resting.ts`; the fall you see is `falling.ts`). Pieces of an older save stay as they were until they are moved |
| Mixing ripples | Built: waves run through each other, round what stands in the water, and off the glass (`src/systems/waveField.ts`). High with the showcase look; otherwise the rings of before |
| Sliding sand | Built: ground the Landscape tool leaves too steep slides to its natural slope, sand flatter than gravel, gravel flatter than soil. Stones and wood hold it back (`slide()` in `src/scene/ground.ts`) |
| Adjustable driftwood | Built: **Bend** in Decorate puts a handle on each main branch of Driftwood and Spider Wood (`src/models/decor/bendWood.ts`, `src/ui/bendTool.ts`) |
| Play mode camera | Built: it rises over or swings round what would hide the pet, keeps it in the picture against the glass, leans into turns, and moves the same at any frame rate (`src/controls/playCamera.ts`) |
| Web worker | Not needed so far: the water is the dearest part, and takes little time on an ordinary processor. To be looked at again with the device tests |

`src/config/touch.ts` holds how much of it High and Low have. The numbers are **provisional**, like those of step 4: chosen without a graphics chip.

Found on the way: closing the game lost the shaped ground of a tank with new plants, and could bring it back as plants. Fixed, with tests.

## Step 6 so far

Only what you see: health, mood, growth and prices don't read any of it. Torn fins, bitten leaves and illness look the same on High and Low. A healthy tank looks as it did before, on every setting.

| Part | State |
| --- | --- |
| Healing fins | Built: a bite from another fish or a nip from a crayfish tears a fish's fins. In good care they grow back in minutes, clear at first, and then take on their color. Untreated illness frays them; medicine speeds up the healing (`tearFins()` and `mendFins()` in `src/entities/pets/pet.ts`, drawn by `src/models/fish/lifeMaterial.ts`) |
| Chewed leaves | Built: plant-eating fish leave bites in the plant they nibble, moss and lawns get shorter, and it grows back while the plant is doing well. Trimming takes the bitten leaves off (`addBites()` in `src/scene/leafVeins.ts`). Duckweed still only shrinks, as before |
| Snail trails | Built: snails, mussels and sea stars leave a furrow in sand (hardly any in gravel), and winding clean marks where they ate the algae film on the front and back glass (clean glass shows nothing). They fade in three minutes and aren't saved (`src/systems/trails.ts`, `src/scene/trailLook.ts`). High with the showcase look only |
| Clearer illness | Built for every kind of pet: white spots and a cloudy film on fish, cottony tufts on soft-skinned pets, shrimp and snails, dark pits in hard shells. The first signs show a little before a pet is sick (`symptoms` in `src/entities/pets/pet.ts`) |

Fins and leaves are saved, and grow back while you are away. `src/config/visibleLife.ts` holds how fast it all goes. How much of the trails High has is **provisional**, like the numbers of step 5.

The owner found the first trails unnatural (a drawn band on clean glass, a groove like a scratch), and the new part of a healing fin looked like a mistake: both were redone.

White spot, fungus, torn fins, snails' tongue marks and furrows were compared with photos. No good photos turned up of leaves bitten by fish, of fins growing back or of snail tracks on aquarium glass: those follow what is known about them.

## Step 7 so far

The **Market** is in the Habitat menu, under Friends. How it plays and works: [Multiplayer](multiplayer.md#the-market).

| Part | State |
| --- | --- |
| The server holds a listing | Built: a new table, `listings`, and the `/api/market` calls (`server/index.ts`, `server/db.ts`). The server decides who bought a pet; two buyers at the same moment can't both get it |
| Locked but visible | Built: a listed pet swims on in its tank, but its health, fullness and happiness stand still, it can't get sick, die, breed, be hunted, escape, be moved, renamed or sold to the Shop, and it earns nothing at midnight (`src/entities/pets/pet.ts`, `src/game/tankLife.ts`, `src/game/offline.ts`, `src/game/payout.ts`) |
| Buying, selling, taking off sale | Built, online only (`src/net/market.ts`). A sale made while the seller was away is paid at the next check-in |
| Screens | Built: Browse, a pet up close, My Sales, and Sell on the Market in a pet's profile (`src/ui/market.ts`, `src/menus/market.tsx`) |
| Tests | `tests/market.test.ts`: two and three buyers, two devices, offline play, every request failing in six ways, a lost database, and random days of all of it. One more in `tests/browser.test.ts` goes through the screens |

Chosen where the plan left it open, all easy to change (`MARKET` in `src/net/market.ts`, and the same limits in `server/index.ts`): healthy means 70% health or more, well-fed 70% fullness or more, and a pet expecting young can't be sold; prices go from $0.01 to $9,999.99; buyers see the seller's player name and the pet's name; the seller isn't told who bought.

Not built, as planned: a wait before reselling and a price range. They come only if sales are abused. The server can't check a pet's health or a buyer's money itself: it believes the game, as it does for gifts and friend sales. Names are free text that strangers now see, and there is no way yet to report or remove one. The lock is kept by the game, so a player's second device still running a game from before the Market doesn't know a pet is on sale.

**To do on the live server, when v3 goes out:** deploy the server again. It makes the `listings` table by itself and changes no existing table or row. Until then the new game finds no Market and hides it. Games from before the Market keep working with the new server.

## Step 8: codebase rework

Step 3 moved the 3D scene and the insides of the sheets. About 300 of the 353 lines of `index.html` are still the interface, run by
plain TypeScript in `src/ui/`. Nothing should look or play differently: the gain is simpler code. It starts only
after the owner has finished testing steps 1 to 7, and when the owner says so. Afterwards a short check on both devices is enough to see that nothing changed.

| Part | What moves | State |
| --- | --- | --- |
| 1 | The frames of the sheets (title, back, close), Game Over, the containers for tips and messages, the wallpaper clock | Not started |
| 2 | The Play mode and visiting screens | Not started |
| 3 | The main screen: top bar, the card of the pet you follow, Journal, and the Actions, Tools, View and Habitat menus; the debug panel | Not started |
| 4 | The Decorate and Landscape controls | Not started |
| 5 | Clearing up: the leftover HTML goes, and `src/main.ts` (about 2,100 lines) is split into smaller files | Not started |

**The interface is composable** (the owner's rule): screens are put together from small shared pieces that fit inside each other, never written as one big block.

- The shared pieces are in `src/menus/kit.tsx` (Button, Card, Row, Tag and so on). It is split into a file per family as it grows, with new pieces for
  what part 1 to 4 need, such as `Sheet` with `SheetHead` and `SheetBody`, `Toolbar` with `ToolButton`, `MenuPanel`, `Tabs`, `Stat` and `Dialog`.
- A piece takes its content as children, so a new screen combines pieces instead of adding switches (`isShop`, `withBack`) to an old one.
- Each piece does one thing, and brings its own touch size, focus, keyboard use and screen reader label, so every screen gets them right.
- A look or behavior used twice becomes a piece. Screens hold no copies of it.
- Pieces don't know the game: screens read the game's state and hand it down. Shared state (which sheet is open, the tool in hand) lives in one small store.
- One React root for the whole interface, `<App />`, in place of the seven separate ones the sheets have now. The 3D scene keeps its own.

After each part the game works, all tests pass, and pictures before and after match on laptop and phone sizes. The main risk is breaking
controls that work today: touch, keyboard shortcuts, focus and screen reader labels. So each part first gets tests for the controls it moves, where there are none yet.

One `index.html` stays in the source: the build starts from it. Its startup scripts stay too, as they run before the game's code loads (old
save names, the picture shown during a reload, the restart if the game doesn't start). The admin page (`admin/index.html`) is separate and isn't part of this.

## The step 1 tests

Throwaway, in `src/dev/v3/`: no game file is changed. `bun run build` puts them in the game's own build, at **/device-test/** beside the
game (such as `https://localhost25565.github.io/splashscreen/device-test/`, once a build with them is live), so any laptop or phone can open them with nothing to
download. They aren't in the game's offline copy, so players never fetch them, and if they can't be built the game goes out without them.

Tests 1 to 4 run the version from just before step 3 (taken out of git), test 5 the game as it is now. They
run the real game (built as for players) in a page of its own with pretend storage, so they can't read or change a saved
game, even on the game's own site. Numbers from a cloud container mean nothing (no graphics card): only the laptop's and the iPhone's count.

**On the laptop**: open the page in Chrome or Edge. Plug the charger in, make the window full screen (F11), close other programs, press
**Run all four** (about 13 minutes) and leave it alone. Do the same with **Measure it** under test 5. Then choose 20 minutes and run
**125 gal, Low**: it shows whether heat slows it down.

**On the iPhone 15**: set Auto-Lock to Never (Settings, Display & Brightness). Open the page in Safari and run the same tests. For
the installed app: Share, Add to Home Screen, and open it from there. Run **40 gal, Low** once more with Low Power Mode on.

Each device keeps its own last 40 results, in the table on the start page: **Copy all as text** on each of them.

**From the code instead**: `bun install`, then one of these. Opening the built files straight from the folder doesn't work: a browser needs a server for them.

- `bun run dev`, then http://localhost:3000/device-test/
- `bun run build` and `bun run preview`, then http://localhost:4173/device-test/
- `bun run v3`, then http://localhost:3005 (on a phone on the same Wi-Fi, the address it prints)

| Test | What to do | What to decide |
| --- | --- | --- |
| Speed | Run all four, then a long one | How far today's game is from the targets |
| Look | Drag the line between today's look and the new one; the ticks and sliders set reflections and soft shading | Keep both, one or neither, and how strong |
| Touch | Drag a fish through the plant; "Show the simple shapes" draws what the leaves really feel | Does it look natural enough to build |
| React Three Fiber | Compare "Look at it" with "Look at today's", then measure it | Is it as fast, so the move can start |
| After the move | Measure it, and compare it with the speed test; "Look at it" also shows the new Settings (gear) | Is the moved game as smooth as before |
| What each part costs | Press **40 gal, Low** and leave it for about 10 minutes. It measures the tank 13 times, each time with one thing left out or done the old way (`src/dev/v3/parts.ts`), always at sharpness 1.00 | What to make lighter on Low |

### Numbers so far

**The target laptop** (Core 5 220U, integrated graphics, 16 GB), Edge, window 1528x794, 3 minutes each. Sharpness was at its lowest, 1.00, at the end of every minute.

| Tank | Target | Before the move: average fps | After (steps 3 to 7) | Hitches before, after | Game's work before, after |
| --- | --- | --- | --- | --- | --- |
| 40 gal, Low | 60 | 34.5 | 32.3 | 707, 61 | 3.2, 4.5 ms |
| 40 gal, High | | 27.1 | 19.3 | 316, 1107 | 3.0, 18.3 ms |
| 125 gal, Low | above 40 | 26.4 | 25.9 | 849, 309 | 5.7, 3.9 ms |
| 125 gal, High | | 21.0 | 17.7 | 1152, 2083 | 4.5, 14.0 ms |

- Low missed its targets by far at this point, and did before the move too. Most of a frame isn't the game's own work, so it is probably the drawing. The cost test is there to find out which part.
- High lost about a fifth. It now has the reflections, mirrors, soft shading, bending leaves and waves of steps 4 and 5.
- High froze once for 15.4 seconds, in the first minute of the 40 gal run after the move. Cause unknown.

**What each part costs there** (40 gal, Low, half a minute each, sharpness held at 1.00; a frame took 29.9 ms with everything on):

| Left out | Fps | Saves a frame |
| --- | --- | --- |
| Half as sharp | 60.0 (probably the screen's limit) | 13.3 ms or more |
| All edge smoothing | 50.1 | 10.0 ms |
| Camera lens | 46.0 | 8.2 ms |
| Ground, glass and water | 41.9 | 6.1 ms |
| Plants, decor and gear | 40.9 | 5.4 ms |
| Pets | 38.8 | 4.2 ms |
| Fine surface detail | 36.3 | 2.4 ms |
| Menus | 34.5 | 1.0 ms |
| The canvas's own smoothing, under the lens | 33.5 | 0.1 ms |

The savings overlap, so they don't add up. "No shadows" came out at 11 fps, probably because the browser was still rewriting the
drawing code: that run is made differently now, and every run waits until the pictures come steadily.

**Changed since** (`src/config/lens.ts`): Low draws edges once and smooths them in the finished picture (FXAA)
instead of drawing them 4 times; and on both settings the lens no longer looks for blur farther away than anything in the picture can be
blurred (the front view on High is the same to within 28 of 660,000 dots). Measured again in the same window, 3 minutes each, sharpness as in play:

| Tank | Target | Average fps, before this change | Now | Hitches, before and now |
| --- | --- | --- | --- | --- |
| 40 gal, Low | 60 | 32.3 | 56.0 (51 in the first minute at sharpness 1.25, 60 in the last at 1.00) | 61, 4 |
| 125 gal, Low | above 40 | 25.9 | 46.9 | 309, 2 |
| 40 gal, High | | 19.3 (with the freeze) | 27.2 | 1107, 324 |
| 125 gal, High | | 17.7 | 19.6 | 2083, 1511 |

In the cost test, at sharpness 1.00, the 40 gal tank on Low ran at 60 with everything on, and at 39.5 with the old smoothing. What the other
parts cost can't be seen there any more: 60 is the screen's limit. "No shadows" had been held up once for 20 seconds; that is gone.

Since then the game draws softer below 55 frames a second instead of 50 (`src/config/autoGraphics.ts`), so the 40 gal tank doesn't stay at
51. The owner finds Low fine on the laptop and ended its speed tests there. Not measured: the new limit, and 20 minutes of 125 gal on Low
(worth running if the game ever slows down in a long session). **Next: the iPhone 15.**

**A faster laptop**: one with an NVIDIA RTX 3060, Edge, sharpness 1.25 throughout. These don't say whether Low meets its targets.

| Version | Tank | Minutes | Window | Average fps | Slowest 10 s | Slowest 1% of frames | Game's work |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Before the move | 125 gal, Low | 20 | 1536x864 | 115 | 107 | 74 | 2.8 ms |
| React Three Fiber test (4) | 40 gal, Low | 3 | 1296x708 | 164 | 160 | 115 | 2.2 ms |
| React Three Fiber test (4) | 40 gal, High | 3 | 1296x708 | 131 | 129 | 75 | 2.2 ms |
| React Three Fiber test (4) | 125 gal, Low | 3 | 1296x708 | 134 | 133 | 78 | 2.9 ms |
| React Three Fiber test (4) | 125 gal, High | 3 | 1296x708 | 108 | 107 | 78 | 3.2 ms |

- The long run fell from 146 to about 108 in the first 10 minutes, then held: probably heat. It had one 660 ms freeze, cause unknown.
- They can't show whether the move cost speed: the window was 45% bigger (in dots) in the run before the move, and the lengths differ.
  The target laptop's numbers above, in one window size, do show it.

What to know when reading the numbers:

- Sharpness is reported too, because the game draws a softer picture when it runs slowly: the same frame rate at a lower
  sharpness is a slower result.
- A screen shows at most its own number of frames a second (often 60), so two versions that both reach it can still differ:
  compare "Game's work".
- The full tanks count stones, wood and ornaments among the 16 and 28 items. Births, hunting and plant growth are held, so
  a tank is as full at the end as at the start. Time of day still passes.

What building them showed:

- The game runs inside React Three Fiber with the same picture. Its automatic sharpness sets the renderer's pixel ratio
  itself, which React Three Fiber also wants to do: the move must hand that over.
- Three.js's soft shading speckles on thin leaves, so the look test smooths it by depth afterwards.
- Leaves bend as chains of 10 points against rounded bars standing for the animals. They don't feel each other or the
  animal's exact outline, and they rest at no cost when nothing is near.

## Selling limits

Only healthy, well-fed adults, never the last fish; up to 3 public listings, 7 days each; no midnight payout while listed,
and the fish still takes up space; one in-game day before relisting the same fish; the buyer needs a suitable tank. A resale
wait and a price range only if sales are abused.

## Not in this plan

New animals, the missing vivarium phases, full water simulation, tunnels through the whole ground, live shared tanks.

## Risks

Building big features on the old version during the move; two versions of each effect to make and check (share one design
with adjustable detail); iPhone heat and memory; lost saves or fish; Bun's browser feature changing.
