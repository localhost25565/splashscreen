# Vivaria

A mobile-friendly pet care game, growing from fish tanks into vivariums, built with **Bun + Three.js only**. Every visual (fish, plants, decor,
bubbles, water, even the logo and app icon) is generated in code. There are **no image, texture or model files**. The sound
effects and the music are made in code too; the nature sounds are real recordings ([sources](wiki/graphics-sound-ui.md#sources)).

You're a kid looking after a fish tank: feed your fish, scrub the glass and keep the water healthy. At midnight
(in-game) you're paid for good care, and you spend it at the Shop on new fish, shrimp and snails, plants,
decor, tank backgrounds, substrates, gear, food and medicine.
Neglected pets get sick, and can die: a dead snail leaves its empty shell to scrub up, and a dead shrimp quietly fouls the water.
The tank has a 20-minute day/night cycle (10 minutes of day, 7 of night, with a dusk and a dawn between); at night pets rest among the plants, behind decor or tucked into a corner
(snails pull into their shells). You start with one
random fish (a betta or a guppy) in an empty round 5 gal Bowl, with no filter (the Lv 1 filter is your first gear to buy). Lose every fish and can't afford another, and it's game over.

**Everything about the game is in the [wiki](wiki/README.md)**: how to play, the simulation, species behavior,
the shop, the code layout and the roadmap.

## Art style

**Realistic 3D, built in code** with Three.js (procedural modeling). Pets are modeled on the real animal: its anatomy,
its proportions and its [real size](wiki/real-sizes.md), with scales, fin rays, skin and shell worked out pixel by pixel
in the shaders. Plants, driftwood and stone are made to look like the natural thing. So for references, use photos of the
real animal, plant or stone.

Done so far: every pet, freshwater and saltwater, all the freshwater
plants, the reef pieces, the stones and clay pot, the ornaments, the castle, the driftwood, the basking platform, the
breeder box, all the gear, the tank itself (glass, trim, water surface and bowl), and the small things: food,
eggs, waste and algae. Only the shop pictures
of the food jars and medicine bottles are still simple shapes.

The default **showcase look** adds darkness round the tank, sunlight with real shadows, fine surface detail on plants
and decor, and a camera lens; it can be switched off for the plain, evenly lit look. The pets are the same models either way.

## Quick start

```bash
bun install          # install three + dev types
bun run dev          # dev server with hot reload → open the printed URL
bun run build        # production build → ./dist
bun run preview      # serve ./dist at http://localhost:4173
bun run typecheck    # TypeScript check
bun run server       # multiplayer server (needs DATABASE_URL; see wiki/multiplayer.md)
```

## Play

- The game opens on your tank. **Tap a pet** to follow it close up, with a card that says what it is doing right now; drag to go all the way round the tank, scroll or pinch to zoom. A tap also puts back a snail that climbed out, takes out a pet that died, harvests a ready pearl and replants a dug-up plant.
- **Actions** has the tools (**Feed** tap or drag over the water · **Clean** drag to scrub · **Decorate** drag, turn, tilt, stack and sink decor and gear · **Landscape** raise, dig and smooth the ground with soil and substrates you own, and set the water from full to dry), Play mode, following a pet, and **View**: six camera angles, and a turntable, cinematic or tour motion.
- **Tank** has your pets (Inhabitants), the Water, the Equipment (a tile switches each piece of gear, the lid included), Storage (plants and decor put away, shared by all tanks), the Collection, My Tanks and, online, Friends. **Journal** has your messages and what your pets have been up to.
- The balance at the top opens the **Shop**: pets, food and care, decor and gear. Pause and Settings are beside it: paused, the tank stands still while you keep looking round. The buttons at the bottom right hide the controls and go full screen.
- Tanks come in real sizes, grown in order from Shop → Gear: the round **5 gal Bowl** you start with, then a 15, 40
  and 125 gal tank. Each pet, plant and decor piece has a smallest tank it's sold for and a size it's happy in (smaller
  and it's cramped). Own up to four tanks (Extra Tank), switch between them in Tank → **My Tanks**, and remove an empty one
  there by typing its name ([wiki](wiki/supplies.md#more-tanks)).
- Banners (toasts) are quick news; the important ones (a pet sick or lost, babies, sales and gifts) also land in the
  **Journal**, to read again later ([wiki](wiki/graphics-sound-ui.md#mobile-and-desktop-ui)).
- Keyboard: `1`–`4` tools, `←` `→` next pet, `A` actions, `E` tank menu, `J` journal, `B` shop, `P` pause, `S` settings, `H` hide the controls, `Space` front view, `F` full screen (hold it for wallpaper mode), `Esc` closes what is open ([wiki](wiki/graphics-sound-ui.md#view-mode)).
- Wallpaper mode: hold the full screen button (or `F`). A ripple rolls across the screen, the HUD hides, the camera locks to the front view and the page goes full screen; you can still scrub. Hold the tank (or `Esc`) to leave. Swipe the bottom of the screen or press `A`/`D` for your other tanks, tap to knock on the glass, and the screen stays awake. Pets that need you (escaped, sick, hungry, dead) or bad water pulse as markers at the top center: tap one to go fix it. iPhone Safari can't go full screen, so there it only hides the HUD (the installed app is full screen already).
- Picture-in-picture (desktop Chrome and Edge): press `/` and the tank floats in a small window above your other apps, still running. Click it to knock on the glass; `/`, `Esc` or the window's close button bring it back.
- Play mode: joystick on mobile (on the right with the left-handed option), `WASD` / arrows on desktop, an action button or `Space` to dash (hungry fish can't), arrows at the top or `Q` / `E` to switch to another inhabitant, `Esc` to exit. The HUD fades in during the swoop, thin fins fade softly edge-on, and through the glass there is only the dark round the tank.
- The tank floats in the dark over a faint pool of light. Drag to go all the way round it.

## Fish

Betta (males and females: a male builds a bubble nest and guards the eggs), Fancy Guppy (males and females that breed, with fry that mix both parents' looks), Neon Tetra, Glow Tetra (six glow colors), Tiger Barb, Fancy Goldfish, Kuhli Loach, Silver Dollar, Bala Shark, African Dwarf Frog, the Common Musk Turtle (a bottom-walker that rarely leaves the water) and the rare Axolotl, Freshwater Angelfish, Silver Arowana, Black Arowana, Asian Arowana, Red Piranha and Flowerhorn, each with its own look, behavior and needs (see the
[species table](wiki/pets-freshwater.md#species-behavior-and-needs)). The kuhli loach is a shy, eel-like bottom dweller that wants
friends and plants to hide in. Water surface ripples, food (crinkled flakes and rough pellets, no
two alike), see-through eggs with a growing embryo, and algae are generated in code like everything else.

They are as long as the real animals, from a 3.5 cm Neon Tetra to a 60 cm Silver Arowana (a young one: a grown one
couldn't turn round in the tank). The [Real sizes](wiki/real-sizes.md) page lists every pet and item.

Pets breed the way they do in life: guppies bear live fry, seahorse fathers carry the young in a pouch, tetras and barbs
scatter eggs that tank mates eat unless plants hide them, angelfish and clownfish guard their clutch, mystery snails lay
above the water and dwarf frogs start out as tadpoles. Baby Brine Shrimp makes the young grow faster, and a Breeder
Box keeps a pregnant fish and her fry safe from tank mates. Pets that can't breed in a home tank say why in the Collection
(see [Breeding](wiki/pets.md#breeding)).

## Shrimp & snails

Besides fish, the Shop sells freshwater shrimp (Cherry, Amano, Bamboo, Vampire, Ghost, Crystal in red or black) and snails (Nerite,
Mystery, Ramshorn, Malaysian Trumpet, Assassin, Bladder & Pond), plus the Pom Pom Crab, Panther Crab and Dwarf Crayfish, which hunt now and then, the tiny Thai Micro Crab and the Vampire Crab, which lives on land and goes into the water. The Swan Mussel and Triangle Sail Mussel plough the gravel and grow pearls ([pearls](wiki/pearls.md)). They crawl on the gravel and the glass, clean algae,
breed (or get hunted by assassin snails), and every one of them can be
played in Play mode. Full details are in [the wiki](wiki/pets.md).

## Land

Lower the water and shape the ground to make shores and dry land. Plant it with land plants and moss, and keep the air
humid. A **Poison Dart Frog** walks and hops on the land of a warm, very humid tank and hunts its springtails, the
Vampire Crab lives there too, springtails and isopods clean up, and an **ant colony** digs its nest behind the front
glass ([land and shore](wiki/tank-simulation.md#land-and-shore), [ants](wiki/tank-simulation.md#the-ant-colonies)).

## Saltwater

Pour reef salt mix into any tank to turn it into a saltwater reef: watch the salinity (hydrometer, refractometer), top
off what evaporates (or fit an auto top-off), and add a protein skimmer, live rock, Caulerpa, an anemone and corals.
The Shop's Saltwater page sells the Ocellaris Clownfish, Royal Gramma, Four-Stripe Damselfish, Bicolor Blenny,
Mandarinfish, Bluestreak Cleaner Wrasse, Skunk Cleaner Shrimp, Scarlet Reef Hermit Crab, Seahorse, Yellow Longnose
Butterflyfish, Japanese Angelfish, Blue Tang, Yellow Tang, Moorish Idol, Nardoa Sea Star, Blue Bat Star,
Porcupine Pufferfish, Red Lionfish, Peacock Flounder, Peacock Mantis Shrimp, Red Reef Lobster, Atlantic Pygmy Octopus and the Akoya Pearl Oyster ([pets](wiki/pets-saltwater.md), [salt water](wiki/saltwater.md)).

## Pearls

The Akoya Pearl Oyster and the freshwater mussels grow a pearl over time; the better they're kept, the brighter its
luster. A ready pearl glints in the open shell: tap the shell gently while it's open to harvest it
(a knock or a tap while it's shut makes it clamp up). Pearls go to the **Pearl Collection** in Storage, where each one
can be sold to the jeweler ([pearls](wiki/pearls.md)).

## Multiplayer

At the first start you pick a player name. While the game can reach its server, the **Friends** button (beside My
Tanks) lets you add friends by their player name and lists them with their tanks and pets: visit a tank to look around it and swim with its pets in 3D,
send a pet as a **gift**, **sell** one for a price you set, or offer one of yours in a **trade** for one of theirs. Only players you add can
see your tanks and send you pets, so someone who adds you sees nothing of yours until you add them back. The game still plays offline; your
save stays on your device and a copy of your tanks is uploaded every few minutes.

**Same Game on All Your Devices** (Settings → Online, on by default once you have a player name): your whole save is
also kept on the server, so every device signed in as you plays the same game. Sign a new device in once with a
**transfer code** (Settings → Transfer Code); after that it syncs by itself: when you open the game, come back to it or
every minute, it picks up newer progress from your other device, and it uploads yours soon after you do something and
when you leave. If both devices made progress the other hasn't seen, it asks which game to keep (**Use This Device** /
**Use the Other Device**) and never overwrites one without asking; nothing is merged, so money and pets can't be
doubled. Sound, graphics, haptics, motion, camera, left-handed and temperature unit settings stay per device. Offline play works as before.
The server (`server/`, Bun + Postgres) runs on Render from `render.yaml`. Details, the API and hosting steps: [wiki](wiki/multiplayer.md#cloud-save-the-same-game-on-all-your-devices).

## Install as an app

The built game is a PWA that runs full screen and works offline after the first visit (nature sounds once you have played them).
**Settings → Check for Updates** saves and reloads the game to pick up a new version.
iPhone: Safari → Share → **Add to Home Screen**. Android: Chrome ⋮ → **Install app**.
Desktop Chrome / Edge: the install icon in the address bar.

## Hosting

`.github/workflows/deploy.yml` builds with Bun and publishes `dist/` to GitHub Pages on every push to `main`.
One-time setup: **Settings → Pages → Source: GitHub Actions**.
`netlify.toml` is there to host the same build on Netlify.
The multiplayer server (the API, plus the [admin page](wiki/multiplayer.md#admin-page) at `/admin`) deploys to Render as a Blueprint (`render.yaml`: a Docker web service plus a Postgres
database), at `https://splashscreen-5tu0.onrender.com`; `netlify.toml` and the GitHub Pages workflow point their builds there with
`MP_SERVER_URL` (see [wiki](wiki/multiplayer.md#hosting-the-server-on-render)).

## Temporary code to remove

**After Mar 1 2027, remove the GloFish → glow tetra rename.** Saves from before it hold the species `"glofish"` and
color ids like `"cosmic"`; `src/save.ts` maps them to `"glow"` and plain colors (`OLD_SPECIES`, `OLD_GLOW`,
`renamed()` and their uses, marked `MIGRATION (remove after 2027-03-01)`). Once removed, any such fish still in an
old save is dropped on load.

**After Mar 1 2027, remove the Asian arowana split.** Green, Golden and Super Red used to be looks of the silver
arowana; saves from before hold them as species `"arowana"`. `src/save.ts` moves them to `"asianArowana"`
(`ASIAN_AROWANA`, `isAsianArowana()` and their uses, marked `MIGRATION (remove after 2027-03-01)`). Once removed, such
a fish in an old save loads as a silver arowana.

**After Apr 1 2027, remove the black arowana look rename.** Its only look used to be `"black"`; it is now Dark
Charcoal, `"charcoal"`, beside Blue, Purple and Silver-Grey. `src/save.ts` renames it in saved fish, store stock and the
Collection (`oldBlackArowana()`, its uses and the `journal` map, marked `MIGRATION (remove after 2027-04-01)`). Once
removed, such a fish in an old save still loads as Dark Charcoal (an unknown look falls back to the first).

**After Jan 1 2027, remove the Tiny Tank → Bowl migration.** When the Tiny Tank became the round 5 gal Bowl, saves
from before then got a free 15 gal Small Tank for each Tiny Tank, once. By 2027 every active player has loaded the game
since, so the code can go. Each piece is marked `MIGRATION (remove after 2027-01-01)`:

- `src/save.ts`: the block in `loadState` that turns `"tiny"` tanks into `"small"`, `grownOnLoad`, and `TINY_GROWN` in
  `defaultState`'s owned looks.
- `src/config/tank.ts`: `TINY_GROWN` and its check in `savedTankSize()`.
- `src/main.ts`: the one-time "now a 15 gal Small Tank" message after start-up.
- `wiki/supplies.md`: the paragraph on saves from before the Bowl.

Saves that still carry the `"tinyGrown"` entry in their owned looks are harmless once the code is gone (only
`includes()` checks read that list), so it needs no clean-up.

**At version 4.0.0, remove the automatic scenery migration.** Version 2.0.0 removed the automatic scenery and made
substrates something you buy by the bag. A save from before gets matching stones, wood and plants free in storage, and a
bag of each substrate it had bought, once. Each piece is marked `MIGRATION (remove at version 4.0.0)`:

- `src/save.ts`: `SCAPE_GIVEN`, `gaveScenery`, `giveScenery()` and its call, `SCAPE_GIVEN` in `defaultState`'s owned
  looks, and `scape` in a tank's `look`.
- `src/main.ts`: the one-time "automatic scenery is gone" message.
- `wiki/saving.md`: the paragraph on saves from before version 2.0.0.

## Project layout

```
index.html        app shell + HUD markup
server.ts         static server for ./dist (bun run preview)
server/           multiplayer server: names, tank copies, gifts and trades (Bun + Postgres)
admin/            the admin page at /admin, served by that server (can be deleted)
scripts/          production build (PWA manifest, icons, service worker) and the icon generator
src/
  main.ts         bootstrap: builds the scene, tank and UI, wires them together, runs the main loop
  game/           the rules: the tank on screen, pet life (needs, babies, hunts), the midnight payout, the feeder, escaped snails, the field journal
  config/         tank sizes, one data file per species (stats, looks, needs), real pet lengths, store, shop catalog, payouts
  save.ts         localStorage saves
  audio.ts        sound effects, generated in code, and the switch between soundscapes
  soundscapes/    the music and nature sounds to pick from: Calm (generated in code) and recordings of Ocean, Rain, Stream, Quiet Night and Fire
  graphics.ts     Auto / Low / High quality and the showcase look
  haptics.ts      vibration feedback on supported phones
  prefs.ts        reduce motion, camera (speed, glide, invert) and left-handed Play mode layout settings
  styles.css      HUD and panel styles
  scene/          renderer and tank, the showcase look (sun, surface detail, lens), the dark and the pool of light round the tank, backdrops and substrates, water look, light shafts and other effects, adaptive resolution
  controls/       2D / 3D camera rig, the View mode camera and player swim controller
  entities/pets/  the pet classes: Pet → Fish / Critter (Shrimp, Snail) → species with their own habits
  systems/        water simulation, day/night, food and bubbles, surface ripples, cleaning, snail shells, placed items
  models/         procedural fish (designs and rigs), shrimp and snails, plants, decor and gear
  store/          the Shop's random stock of pets
  net/            multiplayer: server calls, check-ins, gifts and trades, cloud save sync
  ui/             View mode (the game's screen), panels, the Shop, tools, tank input, wallpaper mode, SVG icons, Play mode controls, thumbnails, loader, Friends sheet
```

The full file-by-file layout and how to add a species or shop item are in the [wiki](wiki/code-layout.md).

## Graphics: Auto / Low / High

**⚙️ Settings → Graphics** switches quality live (saved on the device; phones start on Low, everything else on High).

- **Low**: light and smooth. Soft grounding shadows under pets, a gentle vignette, resolution capped at 1.25×, half-rate water ripples.
- **High**: everything in Low plus slow light shafts from the lid when the Tank Light is bought and on (dimmer at night and in dirty water), drifting motes, a finer second caustic layer on the gravel, rim-lit fish, a warm top glow and up to full device resolution.

The adaptive resolution still lowers the pixel ratio if the frame rate dips, on either setting. All effects are generated in code (`src/graphics.ts`, `src/scene/fx.ts`, `src/scene/adaptiveResolution.ts`).

**Showcase Look** (Settings, on by default) works on both: darkness round the tank, sunlight with real shadows and a camera
lens. Off brings back the plain, evenly lit tank, with the same pets in it.

### Auto graphics & haptics

Graphics defaults to **Auto**: phones start on Low, everything else on High, and if High can't hold the frame rate even at the lowest resolution the game drops to Low and remembers it (picking Auto again resets that). **Haptics** (Settings) gives a short vibration on feeding, buying and earning; Android vibrates, iPhone (iOS 18+) gets a light system tick, and elsewhere the switch is grayed out. Settings also has **Reduce Motion** (follows the device setting until changed) and, on touch screens, **Left-handed Play mode controls**.
