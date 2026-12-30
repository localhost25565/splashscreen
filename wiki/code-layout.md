# Project layout

[← Wiki index](README.md)

## Adding or reshaping a pet

Follow the [pet model guide](../CLAUDE.md#pet-model-guide) (photos first, no floating parts or sharp joints, how pets
move and show mood) and the [art style](../README.md#art-style).

## Imports

Code outside a file's own folder is imported through the subpath imports in `package.json` (`"imports"`), never with
`../`: `#config`, `#save`, `#ui/hud`, `#scene/stage`, `#models/fish` and so on (one entry per top-level `src/` folder, plus
the files at the top of `src/` and the folders imported through their `index.ts`). A file in the same folder is still
imported with `./`. A new top-level folder under `src/` needs its own `"#name/*"` entry.

## Project layout

```
index.html               app shell + HUD markup
server.ts                static server for ./dist (bun run preview)
server/                  multiplayer server (bun run server): index.ts (API routes, auth, rate limits, CORS) ·
                         db.ts (Postgres tables: players with their tank copies, friends, offers, cloud saves, transfer codes, pets already given away). See multiplayer.md
admin/                   the admin page at /admin: index.ts (sign-in, player list, gifts; table admin_gifts) · index.html · README.md.
                         Served by the multiplayer server and kept apart so the folder can be deleted. See multiplayer.md
Dockerfile, render.yaml  the multiplayer server (and the admin page) as a Render Blueprint (web service + Postgres)
.dockerignore            keeps the Docker build context to server/, admin/, src/config, package.json and bun.lock
netlify.toml             Netlify build and cache settings, MP_SERVER_URL, and the /admin pass-through to the server (the service worker in `scripts/build.ts` skips `/admin` too)
scripts/build.ts         production build + PWA manifest, icons and service worker
scripts/icon.ts          procedural app icon → PNG: a fish bowl with the picture frame's fish doodle in it
src/
  main.ts                bootstrap and main loop: builds the scene, the tank and the UI and wires them together; earning money, the
                         Supplies / Tank / debug panel actions, saving, POV mode, picture-in-picture, switching tanks and moving
                         pets, multiplayer visits (someone else's tank on screen, your game set aside) and pets arriving or leaving
  game/                  the rules of the game, on the tank on screen
    tank.ts              Tank: the tank on screen: its state and water, the pets (and the dead), the systems in its water,
                         plant stats, what the water simulation is told each tick, dead snails' shells and shrimps' remains,
                         loading it from the save and packing it back
    tankLife.ts          TankLife: each tick of pet life: what a pet sees of the tank (PetWorld), needs, eating, health,
                         sickness and dying of neglect; babies, assassin snails, predators (crabs), cleaners; duckweed spreading
    escapees.ts          snails (and the octopus) that climb out of an open tank onto the sideboard (and their "!" markers)
    feeder.ts            the auto feeder (timer, amount, hunger sensor)
    checkin.ts           the parents' check-in: allowance for a well-kept tank, or a little help
    offline.ts           catching a tank up on the time it was away
    pearls.ts            the Pearl Collection: collecting a harvested pearl, its price, selling pearls
    names.ts             pet names: "A, B and C" in messages, a free name for a new pet
  dev/gallery/          the dev-only model gallery (`bun run gallery`, http://localhost:3001; never shipped): every pet with its looks, an
                         Age picker (newborn, young, grown), moods and animations (including the breeding ones: pregnant or berried,
                         spawning, guarding, eggs developing and hatching), plus every plant and decor piece
  audio.ts               music and sound effects (wallpaper mode's splash in and drain out too), generated in code; recovers when the phone pauses audio (calls, lock screen, other apps)
  config/                game data, split by topic; `import … from "./config"` gets all of it (index.ts re-exports)
    tank.ts              tank sizes and the water volume (the active tank's size; setTankSize changes it in place)
    water.ts             salinity: SG ranges for fresh / brackish / salt, salt mix and evaporation numbers, the active tank's water
    species/             types.ts (SpeciesDef, LookCodec, HabitatContext) · index.ts (the SPECIES registry + look helpers, incl. lookParts / withLookPart for the debug spawner) · util.ts ·
                         interactions.ts (the mixed-tank table: who stresses, nips or hunts whom; `mixedTank`, `stressFrom`)
      fish/              betta.ts (+ betta designer tables) · guppy.ts (+ guppy designer tables) · tetra.ts · glowTetra.ts (+ six glow colors) ·
                         tigerBarb.ts · goldfish.ts · kuhli.ts · silverDollar.ts · balaShark.ts · angelfish.ts · arowana.ts · blackArowana.ts · asianArowana.ts · piranha.ts · flowerhorn.ts · axolotl.ts (+ colors) · dwarfFrog.ts (+ color × pattern looks) · muskTurtle.ts
      marine/            the saltwater pets: clownfish.ts · royalGramma.ts · damselfish.ts · blenny.ts · cleanerWrasse.ts · cleanerShrimp.ts · seahorse.ts ·
                         butterflyfish.ts · blueTang.ts · seaStar.ts · porcupinePuffer.ts · lionfish.ts · flounder.ts · mantisShrimp.ts · reefLobster.ts · pygmyOctopus.ts ·
                         batStar.ts · yellowTang.ts · moorishIdol.ts · japaneseAngel.ts · mandarin.ts · scarletHermit.ts · akoya.ts (the pearl oyster)
      shrimp/            cherry · amano · bamboo · vampire · ghost · crystal
      snails/            nerite · mystery · ramshorn · trumpet · assassin · pond
      crabs/             pompom · panther · crayfish (kind "shrimp", with `predator` data)
      bivalves/          swanMussel · triangleMussel (kind "snail", with `pearls` data)
    pearls.ts            pearls: colors, shapes, luster, starting one, its size and value
    store.ts             pet store restocking (stock ranges come from each species)
    catalog.ts           Supplies catalog, Tank Light levels and colors
    economy.ts           payouts, hunger pace, pet names
  graphics.ts            Auto / Low / High quality switch
  haptics.ts             vibration feedback on supported phones (a system tick on iPhone)
  update.ts              seamless updates: registers the service worker; a new build waits, then switches on at start-up or when the app is backgrounded (saves first), never mid-play (also while paused or shopping)
  prefs.ts               comfort settings: reduce motion and the left-handed 3D layout
  styles.css             HUD and panel styles
  net/api.ts             multiplayer server calls (where the server is: ?server=, or MP_SERVER_URL at build time; neither = offline only)
  net/multiplayer.ts     player name, check-ins, tank uploads, gifts and trades applied once each (mpDone / mpOut in the save), admin gifts (`applyGifts` / `receiveGift`)
  net/cloud.ts           cloud save: the whole save synced between devices of one player (revisions, asking which game to keep)
  save.ts                localStorage state: save version 2 keeps a list of tanks (TankSave); the active one is unpacked flat into GameState
  scene/stage.ts         renderer, camera fit, soft lights, the Tank Light spotlight (BEAM, movable from Lv 2), tank frame or rimless
                         glass edges, glass sheen, lid, back panel, gravel, water surface, fog
  scene/fishDoodle.ts    the hand-drawn fish (its pen strokes), drawn on the photo stand's card and on the app icon
  scene/room.ts          the bedroom, laid out from the owner's floor plan, widened to 5 × 3 m (1 unit = 10 cm): ivory white walls,
                         light oak floor, a 2.5 m ceiling, the drawer-and-door stand the tank sits on under the window
                         (photo stand and plant, sized to the tank) with a trash can beside it, a wall clock over the bed, the flush round
                         ceiling light, the cutaway that hides furniture standing between the camera and the tank, and
                         setTime: the sky, sun, moon and clouds outside the window and the lamp and screens (off 11 PM to
                         6:30 AM) following the clock, their light faked with soft additive pools
  scene/sky.ts           the view out of the window as a shader: sky gradient, sun, moon, stars and a cloud layer drawn from
                         the view direction, so they sit infinitely far away and the window frame slides over them
  scene/furniture.ts     the bedroom's furniture: messy bed (pillows propped on the headboard, penguin plush at the foot), desk with
                         monitor, keyboard, mouse, laptop and phone, office chair, bookshelf, wardrobe, closed door and casement window
  scene/penguinToy.ts    the penguin plush: a sculpted shell (penguinToyData.ts, ~7k triangles packed as base64) painted with vertex
                         colors in code, with eyes and cheeks set on its surface
  scene/look.ts          tank backgrounds and substrate colors (the Backdrops and Substrates sections of the shop's Decor tab)
  scene/fx.ts            light shafts (tinted by the Tank Light's color), motes and other High-quality effects
  scene/materials.ts     shared materials, plant sway + caustic shader patches
  scene/screenRipple.ts  the full-screen ripple for wallpaper mode (a post pass, only while it plays)
  scene/waterLook.ts     the water's color and fog each frame (clean, green or brown murk), the room seen through it, and
                         what shows in the 2D, 3D and free-fly views
  scene/tankOutline.ts   the tank's outline on screen, for the night tint
  scene/adaptiveResolution.ts  render resolution that steps down while frames are slow and back up while they're steady
  models/geo.ts          vertex-color painting & merge helpers, roundBar (smooth rounded bars: the Tank Light)
  models/fish/           index.ts (assembly, registries) · kit.ts (incl. the `glow` / `shine` design options) · swimMaterial.ts (fish shader: swim wave, rim light, glow, shimmer; `fishFx`)
    designs/             one FishDesign per species: betta.ts (+ bettaTails.ts, bettaPatterns.ts), guppy.ts (+ guppyTails.ts, guppyPatterns.ts), neonTetra.ts,
                         glowTetra.ts, tigerBarb.ts, fancyGoldfish.ts, kuhliLoach.ts, silverDollar.ts, balaShark.ts, angelfish.ts, arowana.ts (silver, black and Asian), piranha.ts, flowerhorn.ts; saltwater: clownfish.ts,
                         royalGramma.ts, damselfish.ts, blenny.ts, cleanerWrasse.ts, butterflyfish.ts, blueTang.ts,
                         porcupinePuffer.ts, lionfish.ts, yellowTang.ts, moorishIdol.ts, japaneseAngel.ts, mandarin.ts (male and female) (+ marineParts.ts)
    rigs/                hand-built models with their own parts and animation: dwarfFrog.ts, axolotl.ts, muskTurtle.ts, seahorse.ts, flounder.ts (+ kit.ts)
  models/critters/       shrimp, snail, crab & crayfish models: kit.ts (blobs, limbs, spiral shell loft) · shrimp.ts · snail.ts · crab.ts · lobster.ts · seaStar.ts · mantis.ts · hermit.ts · octopus.ts (its own material: arms posed in the shader, skin moods, ink) · bivalve.ts (pearl oyster and mussels: valves, nacre, mantle, siphons, the pearl, its twinkle and harvest) ·
                         index.ts (assembly + leg / feeler / claw / pincer / tail / eye / club-strike animation)
  models/plants/         vallisneria.ts · javaFern.ts · swordPlant.ts · javaMoss.ts · anubias.ts · duckweed.ts · caulerpa.ts · luckyBamboo.ts (+ kit.ts)
  models/decor/          pebbleRocks.ts · stoneArch.ts · castle.ts · driftwood.ts · treasureChest.ts ·
                         shipwreck.ts · clayPot.ts · sunkenStatue.ts · baskingPlatform.ts · pirateShip.ts · pineappleHouse.ts · blackSeiryu.ts · breederBox.ts (+ kit.ts)
  models/gear/           bubbler.ts · heater.ts · chiller.ts · filter.ts · light.ts (Lv 1–3 looks) · bowlLamp.ts (the Bowl's desk lamp, Lv 1–3) · feeder.ts · lid.ts · saltMeter.ts · skimmer.ts · ato.ts (+ kit.ts, tankKit.ts: the box tank pictures, fishbowl.ts: the Bowl's picture, saltBucket.ts: the Reef Salt Mix tub's picture)
  models/reef/           saltwater decor: kit.ts (sweep: soft tubes) · liveRock.ts · anemone.ts · mushroomCoral.ts · staghornCoral.ts
  models/items.ts        registry: catalog id → plant / decor / gear model
  models/particles.ts    tiny shared shapes for bubbles, food, algae, waste
  entities/pets/         the pet classes (see "Pet classes" below)
    index.ts             createPet(): the one place pets are made (picks the class for the species, then places it)
    world.ts             PetWorld (what a pet can see and do in the tank) · Obstacle + hollow-decor collision
    pet.ts               Pet: stats, saving, model, swimming physics, sleep, tint, death; traits the game asks about
    fish.ts              Fish: swim AI (wander, food, school, beg, gasp, curiosity, idle play, chases, night rest)
    critter.ts           Critter: crawl on gravel and glass, graze algae, hop-swim, tuck in at night, player control
    shrimp.ts · snail.ts what differs between shrimp and snails (remains, dash, withdrawing into the shell)
    species/             Betta · Guppy · Tetra (also glow tetras) · SilverDollar · Goldfish · DwarfFrog · Axolotl · MuskTurtle · Clownfish · RoyalGramma · Blenny · grazer.ts (BlueTang, Butterflyfish) · PorcupinePuffer · Seahorse · CleanerWrasse · Flounder · SeaStar · PygmyOctopus · Bivalve (gaping, clamping shut, growing pearls, harvest): each species' own habits
  controls/player.ts     2D↔3D camera rig + player swim controller + dash (costs hunger; none for snails)
  controls/noclip.ts     debug free-fly camera, switched on from the hidden Debug panel
  systems/environment.ts water simulation
  systems/daynight.ts    6-minute day / 6-minute night cycle, night tint, in-game clock, parents' visit schedule
                         (the night tint turns lamp-warm and lighter while the room's ceiling light is on)
  systems/particles.ts   food + bubble instanced pools (food is saved)
  systems/cleaning.ts    algae + waste, scrubbing, nibbling
  systems/fishGlow.ts    night glow for glow tetras and Glow Pebbles: their own shapes drawn again, blurred, above the night tint (`soft` keeps a stone's outline; `ItemSystem.glowers()` lists the pebbles)
  systems/ripples.ts     surface ripples: food landing, gulps, bubble pops (instanced shader wave packets that ride the surface and bounce off the glass)
  systems/shells.ts      empty shells left by snails that died: sink, save, scrub for coins
  systems/items.ts       placing plants/decor/gear, obstacles, drag-to-move (decor and gear), uprooting
  systems/net.ts         the Net tool: the 3D net follows the pointer, scoops duckweed and is emptied out of the water (model: models/gear/net.ts)
  ui/bubbleWipe.ts       bubble loading screen (start, Pet Store doors, switching tanks)
  ui/bubbleBoot.ts       inlined boot script that puts the bubble screen up before the game loads
  ui/hud.ts              gauges (shown in the Tank panel), gauge warnings, money, notification banners (tap or flick up to dismiss; notify() also keeps a copy in the Inbox), floating +$
  ui/toolbar.ts          the Feed / Clean / Move / Net toggles and the food chooser
  ui/tankInput.ts        taps, drags, holds, pinches and the wheel on the tank for each tool; keyboard shortcuts; the photo frame
  ui/wallpaper.ts        wallpaper mode: full screen, the clock, alerts, swiping between tanks, keeping the screen awake, 30 fps when idle
  ui/settingsButton.ts   the Settings button, and the hidden debug mode behind it (hold 4 s)
  ui/icons.ts            SVG icon set, soft duotone (all UI icons; no emoji)
  ui/panels.ts           Supplies, Tank (Pets cards, Water gauges, Equipment), My Aquariums (a page of the Tank sheet, from the tank's name in its header: every tank, go, rename, remove) + Settings (graphics, sound, updates, start over); Storage's Pearl Collection
                         + the hidden Debug panel (money, time, water, game speed, pet spawner with look pickers)
  ui/popups.ts           in-game popup cards, used instead of the browser's confirm and prompt boxes
  ui/swipeTabs.ts        tab row with a sliding highlight + swipe between pages (Supplies, Tank)
  ui/joystick.ts         3D controls (joystick, buttons, keyboard, drag-look)
  ui/thumbs.ts           shop thumbnails rendered from the real models, and sand-colored silhouettes of them (Collection)
  ui/thumbStore.ts       where those pictures are kept: in memory, and in the published game on the device (IndexedDB, per version)
  ui/journal.ts          Collection (from the button floating at the bottom of Tank → Pets): every species, found (its picture) or not (a silhouette), by store shelf, with a page
                         per species (about it; every look found, or how many of each look part for bettas, guppies, crayfish)
  ui/inbox.ts            the Inbox: important messages kept on the device to read again (bell + unread count, the sheet, See pet / Open Supplies / Open Friends)
  ui/players.ts          multiplayer UI: first-start name prompt, Friends sheet (add friend, friends, offers, their tanks), visit bar, pet pickers
  ui/photo.ts            your own picture for the sideboard frame: shrinks it to a small JPEG, and its popup
  ui/pip.ts              picture-in-picture (desktop Chrome / Edge): moves the tank's canvas into a floating window and back
  ui/noZoom.ts           blocks double-tap / pinch zoom on phones
  store/petStore.ts      Pet Store: 3D shop tanks on shelves, swipe between them, tap a fish, Buy / Back
  store/stock.ts         random limited stock, deliveries, out of stock
```
