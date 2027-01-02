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
                         db.ts (Postgres tables: players with their tank copies, friends, offers, cloud saves, transfer codes, pets already given away) · transfers.ts (making transfer codes, for the game and the admin page). See multiplayer.md
admin/                   the admin page at /admin: index.ts (sign-in, player list, gifts; table admin_gifts; bundles the page when it is first opened) · the page in React: app.tsx, player.tsx, gifts.tsx, ui.tsx (its small pieces), api.ts · index.html (styles) · README.md.
                         Served by the multiplayer server and kept apart so the folder can be deleted. See multiplayer.md
Dockerfile, render.yaml  the multiplayer server (and the admin page) as a Render Blueprint (web service + Postgres)
.dockerignore            keeps the Docker build context to server/, admin/, src/config, package.json and bun.lock
netlify.toml             Netlify build and cache settings, MP_SERVER_URL, and the /admin pass-through to the server (the service worker in `scripts/build.ts` skips `/admin` too)
scripts/build.ts         production build + PWA manifest, icons and service worker (which keeps a recorded soundscape once it has been played)
scripts/dev.ts           the dev server with the v3 tests at /device-test/ (`bun run dev`)
scripts/repeatTests.ts   runs all tests many times and compares how each run ended (`bun run test:repeat`)
tests/                   the automatic tests and, in kit/, the pretend world they run in ([Tests](testing.md))
scripts/icon.ts          the logo → PNG: app icon, iOS icon (no background of its own) and favicon
src/
  main.ts                bootstrap and main loop: builds the scene, the tank and the UI and wires them together; earning money, the
                         Shop / Tank / debug panel actions, saving, Play mode, picture-in-picture, switching tanks and moving
                         pets, multiplayer visits (someone else's tank on screen, your game set aside) and pets arriving or leaving
  game/                  the rules of the game, on the tank on screen
    tank.ts              Tank: the tank on screen: its state and water, the pets (and the dead), the systems in its water,
                         plant stats, what the water simulation is told each tick, dead snails' shells and shrimps' remains,
                         loading it from the save and packing it back
    layout.ts            Layout: undo and redo for the Landscape and Decorate tools: what each step changed in the ground, pieces
                         and stock (this visit only, not saved)
    tankLife.ts          TankLife: each tick of pet life: what a pet sees of the tank (PetWorld), needs, eating, health,
                         sickness and dying of neglect; babies, assassin snails, predators (crabs), cleaners; duckweed spreading
    escapees.ts          snails (and the octopus) that climb out of an open tank onto the ground beside it (and their "!" markers)
    feeder.ts            the auto feeder (timer, amount, hunger sensor)
    payout.ts            the midnight payout for a well-kept tank, or a little help
    mpHost.ts            what gifts, sales, trades and admin gifts do to your own game: finding, taking and giving pets in any
                         of your tanks, and money (used by net/multiplayer.ts)
    offline.ts           catching a tank up on the time it was away
    activity.ts          what a pet is doing, in words: the follow card's title and sentence, and the field journal's line
    fieldNotes.ts        FieldNotes: the field journal (View mode), kept on this device
    pearls.ts            the Pearl Collection: collecting a harvested pearl, its price, selling pearls
    names.ts             pet names: "A, B and C" in messages, a free name for a new pet
  dev/gallery/          the dev-only model gallery (`bun run gallery`, http://localhost:3001; never shipped): every pet with its looks, an
                         Age picker (newborn, young, grown), moods and animations (including the breeding ones: pregnant or berried,
                         spawning, guarding, eggs developing and hatching), plus every plant and decor piece. A search box and filters for the
                         list, camera views, play / pause / speed, scene switches, Save picture and keyboard shortcuts (/ [ ] 1-5 Space)
  dev/v3/               throwaway tests for the rework (in the build at /device-test/, outside the offline copy; or `bun run v3`, http://localhost:3005): speed before and after the move, look, touch and
                        React Three Fiber ([V3 plan](v3-plan.md#the-step-1-tests))
  audio.ts               sound effects (wallpaper mode's splash in and drain out too), generated in code, volumes and the chosen soundscape; recovers when the phone pauses audio (calls, lock screen, other apps)
  soundscapes/           what plays in the background (see graphics-sound-ui.md#soundscapes)
    index.ts             the SOUNDSCAPES list (name, icon, line, loudness) and SoundscapePlayer, which prepares one bit by bit and crossfades to it
    kit.ts               the Stage a soundscape plays on, and the tools Calm is made with
    calm.ts              the piano and strings piece, generated in code: its chords and melodies, the instruments and how it is put together
    recording.ts         plays a recording: fetches it, joins its best stretches into a loop without a seam, holds back sudden peaks
    recordings/          the sound files of Ocean, Rain, Stream, Quiet Night and Fire (where they come from: graphics-sound-ui.md#sources)
  config/                game data, split by topic; `import … from "./config"` gets all of it (index.ts re-exports)
    tank.ts              tank sizes and the water volume (the active tank's size; setTankSize changes it in place)
    water.ts             salinity: SG ranges for fresh / brackish / salt, salt mix and evaporation numbers, the active tank's water
    species/             types.ts (SpeciesDef, LookCodec, HabitatContext) · index.ts (the SPECIES registry + look helpers, incl. lookParts / withLookPart for the debug spawner) · util.ts ·
                         lengths.ts (how long each pet is in real life, and so on screen: `adultLength`; see real-sizes.md) ·
                         care.ts (the profile's Care guide: difficulty, temperament, diet and real-life availability, in words) ·
                         interactions.ts (the mixed-tank table: who stresses, nips or hunts whom; `mixedTank`, `stressFrom`)
      fish/              betta.ts (+ betta designer tables) · guppy.ts (+ guppy designer tables) · tetra.ts · glowTetra.ts (+ six glow colors) ·
                         tigerBarb.ts · goldfish.ts · kuhli.ts · silverDollar.ts · balaShark.ts · angelfish.ts · arowana.ts · blackArowana.ts · asianArowana.ts · piranha.ts · flowerhorn.ts · axolotl.ts (+ colors) · dwarfFrog.ts (+ color × pattern looks) · muskTurtle.ts
      marine/            the saltwater pets: clownfish.ts · royalGramma.ts · damselfish.ts · blenny.ts · cleanerWrasse.ts · cleanerShrimp.ts · seahorse.ts ·
                         butterflyfish.ts · blueTang.ts · seaStar.ts · porcupinePuffer.ts · lionfish.ts · flounder.ts · mantisShrimp.ts · reefLobster.ts · pygmyOctopus.ts ·
                         batStar.ts · yellowTang.ts · moorishIdol.ts · japaneseAngel.ts · mandarin.ts · scarletHermit.ts · akoya.ts (the pearl oyster)
      shrimp/            cherry · amano · bamboo · vampire · ghost · crystal
      snails/            nerite · mystery · ramshorn · trumpet · assassin · pond
      frogs/             dartFrog (kind "frog", with `climate` and `prey` data)
      crabs/             pompom · panther · vampireCrab · microCrab · crayfish (kind "shrimp", with `predator` data)
      bivalves/          swanMussel · triangleMussel (kind "snail", with `pearls` data)
    pearls.ts            pearls: colors, shapes, luster, starting one, its size and value
    store.ts             the Shop's pets: restocking, and how the animals are sorted (stock ranges come from each species)
    catalog.ts           the Shop's catalog, Tank Light levels and colors
    economy.ts           payouts, hunger pace, pet names
  graphics.ts            Auto / Low / High quality switch, and the showcase look's on/off
  haptics.ts             vibration feedback on supported phones (a system tick on iPhone)
  update.ts              seamless updates: registers the service worker; a new build waits, then switches on at start-up or when the app is backgrounded (saves first), never mid-play (also while paused or shopping)
  prefs.ts               comfort settings: reduce motion, the left-handed Play mode layout, the wallpaper clock, and the camera's speed, glide and direction
  styles.css             HUD and panel styles
  net/api.ts             multiplayer server calls (where the server is: ?server=, or MP_SERVER_URL at build time; neither = offline only)
  net/multiplayer.ts     player name, check-ins, tank uploads, gifts and trades applied once each (mpDone / mpOut in the save), admin gifts (`applyGifts` / `receiveGift`)
  net/market.ts          the Market: putting pets on sale, buying, and settling what went wrong on the way
  net/cloud.ts           cloud save: the whole save synced between devices of one player (revisions, asking which game to keep)
  save.ts                localStorage state: save version 2 keeps a list of tanks (TankSave); the active one is unpacked flat into GameState
  scene/stage.ts         renderer, camera fit, soft lights, the Tank Light spotlight (BEAM, movable from Lv 2), lid, back panel, gravel, fog;
                         puts the tank together and rebuilds it for another size
  scene/tankCase.ts      the tank itself: glass panes with thickness, silicone seams, molded trim, and the Bowl's blown glass
  scene/waterSurface.ts  the top of the water (its waves, the curve up at the glass) and the water line's marks on the glass
  scene/studio.ts        the soft lights that glass, water and trim reflect (shader code only)
  scene/fishDoodle.ts    the hand-drawn fish (its pen strokes), drawn on the picture frame's card
  scene/surround.ts      what is round the tank: the faint pool of light under it (escaped snails crawl there), its soft shadow and the
                         smoky darkness behind everything, all drawn in code
  models/decor/photoFrame.ts  the picture frame that stood beside the tank. Not used right now: kept to become a piece of decor
  scene/look.ts          tank backgrounds and substrate colors (the backdrops and substrates in the shop's Decor tab)
  scene/water.ts         how high the water stands: the level the player set, the least the pets can live in, keeping them in it
  scene/ground.ts        the shape and layers of the ground: floorHeight(), the Landscape tool's brush, and how it is saved; small gaps in it close up
  scene/fx.ts            light shafts (tinted by the Tank Light's color), motes and other High-quality effects
  scene/materials.ts     shared materials, plant sway + caustic shader patches
  scene/screenRipple.ts  the full-screen ripple for wallpaper mode (a post pass, only while it plays)
  scene/surfaceDetail.ts  the showcase look's per-pixel grain, bumps and moving light net (shader patches, no textures)
  scene/softShade.ts     High: soft shade where things meet, worked out from the picture's distances; keeps the last frame for the mirrors
  scene/surroundings.ts  High: what is round a surface, as a tiny blurred picture for it to reflect
  scene/tankMirror.ts    High: the end panes and the water's underside mirror the tank
  scene/leafVeins.ts      the veins, bumps and tiny moss leaves of the lifelike plants, drawn per pixel
  scene/reefSkin.ts       live rock's pores and crusts, coral cups, tentacle marks and disc ridges, drawn per pixel; it also sways the anemone
  scene/stoneSkin.ts      granite speckle, bands, quartz and calcite veins, sandstone beds and the clay pot's lime, drawn per pixel
  scene/craftSkin.ts      the ornaments' planks, chipped paint, rusty iron, coins, sailcloth, mossy blocks and pineapple rind, drawn per pixel
  scene/gearSkin.ts       the gear's molded plastic, rubber, brushed metal, sponge, foam, turf, displays and prints, and its clear parts, drawn per pixel
  scene/crumbSkin.ts      torn flakes, speckled pellets, brine shrimp and the fibers of droppings and mulm, drawn per pixel
  scene/eggSkin.ts        see-through eggs, traced per pixel: yolk, growing embryo, eyes, jelly; chalky, hard and leathery shells; a nest's bubbles
  scene/moltSkin.ts       a shrimp's shed shell: clear, milky at the edges, holes spreading in it as it is eaten
  scene/burrowSkin.ts     the shaft of a crab's burrow (traced per pixel on a flat disc) and the damp mud round it
  scene/billow.ts        clouds in the water (dust, ink): ragged puffs lit by the tank, in one draw call; they hide the sun's shafts behind them (lens.ts)
  scene/trailLook.ts      what the trails of systems/trails.ts look like: a furrow in the ground, grazed marks on the glass
  scene/algaeSkin.ts      green film, round spots and brown dust on the glass (bent to the Bowl's curve), and the threads of hair algae
  scene/lens.ts          the showcase look's camera lens: depth of field, vignette, film grade and the sun's shafts
  scene/waterLook.ts     the water's color and fog each frame (clean, green or brown murk), and the darkness round the tank,
                         also as seen from inside the water
  scene/tankOutline.ts   the tank's outline on screen, for the night tint
  scene/adaptiveResolution.ts  render resolution that steps down while frames are slow and back up while they're steady
  scene/drawCost.ts      how long this device takes to draw a frame, for Auto graphics
  scene/shown.ts         Shown: a list of what to show, which React puts in the scene
  config/autoGraphics.ts the numbers behind Auto graphics and the adaptive resolution (provisional)
  config/visibleLife.ts  how fast fins and leaves are torn and grow back, and the trails for High and for Low (only looks)
  config/touch.ts        how many leaves bend at once and how finely the waves are worked out, for High and for Low (provisional)
  config/finish.ts       how strong each part of the showcase look's finish is, for High and for Low (provisional)
  menus/settings.tsx     Settings: its four pages (Display, Controls, Sound, Game), in React
  menus/shop.tsx         the Shop's sheet: its departments and aisles, and what is for sale in Food & Care, Decor, Gear and Tools
  menus/petShop.tsx      the Shop's Inhabitants: one branch of the animals with its filters, and one species' own page with the very pets for sale
  menus/detail.tsx       the screen of one thing in the Shop, a pet or an item: picture, facts and the Buy button
  menus/turn.tsx         a picture on such a screen that is the model itself, to turn and zoom (pets so far)
  menus/storage.tsx      Storage: decor put away, spare substrates, decor this habitat has out, and the Pearl Collection
  menus/habitat.tsx      the Habitat sheet: Inhabitants, Water, My Habitats (every tank: go, rename, remove)
  menus/pet.tsx          a pet's card in Inhabitants and its profile (Overview, Care Guide, Breeding)
  menus/equipment.tsx    Habitat → Equipment: a tile for each piece of gear, and its settings folded away under them
  menus/collection.tsx   the Collection sheet: every species, and one species' page
  menus/market.tsx       the Market sheet's pages (what a press does is in ui/market.ts)
  menus/friends.tsx      the Friends sheet's pages (what a press does is in ui/players.ts)
  menus/kit.tsx          what the React menus are made of: rows, switches, choices, sliders, buttons, pictures, rolling numbers, facts
  menus/tailwind.css     Tailwind's setup for them; `bun run css` turns it into menus.css (made, never edited)
  world/canvas.tsx       the 3D canvas, run by React Three Fiber: size, sharpness, and the game's turn each frame
  world/vivarium.tsx     everything in the 3D scene as React components (lights, case, pets, what is in the water, effects, tools)
  models/geo.ts          vertex-color painting & merge helpers, roundBar (smooth rounded bars: the Tank Light)
  models/touch.ts        is a tap on this pet? (it must land on the pet itself; every tap on the tank asks)
  models/wet.ts          how wet, living surfaces take the light: shader code shared by the fish and critter materials
  models/eggs.ts         egg clutches as each kind lays them: scattered eggs, clutches, a betta's bubble nest
  models/food.ts         a flake, a pellet and a few baby brine shrimp
  models/waste.ts        droppings (four shapes) and mulm, the heap that rotted food leaves
  config/crew.ts         the springtails and isopods: size, price, humidity, appetite, breeding
  models/crew.ts         their bodies and the dead leaf, legs marked for walking (surface: scene/crewSkin.ts)
  systems/crew.ts        the cleanup crew: instanced animals on the land, eating, breeding, leaf fall
  config/ecosystem.ts    plant food, what plants take up, and how the Balance is made up and what it eases
  config/ants.ts         the two ant species: sizes, price, temper, humidity, growth, and who may share with them
  models/ants.ts         workers, majors and queens, brood, seeds, honey drops and dug grains (surface: scene/antSkin.ts,
                         which also draws the tunnels behind the front glass per pixel)
  systems/ants.ts        the colony: nest layout and digging, foraging, food, health and warnings
  config/burrows.ts      a crab's burrow: how many lumps it takes, its width and depth, where the mud goes, how long it stays empty
  models/burrow.ts       the mouth of the burrow, the ring of mud round it and a lump
  systems/burrows.ts     the burrows in the tank: where one may be dug, the heap, caving in, saving
  models/algae.ts        a patch of film for the glass and a tuft of hair algae
  models/fish/           index.ts (assembly, registries) · the lifelike fish: anatomy.ts (LifeDesign: outline, gill cover, mouth, eyes, fins held up by rays; `buildLife`) and
                         lifeMaterial.ts (scales, silver, fin rays, crisp marks and eyes per pixel, glow, shimmer) ·
                         swimMaterial.ts (the swim wave, bending and `fishFx` they share) · kit.ts (FishDesign: the earlier kind of model, with no fish left)
    designs/             one design per species. Lifelike (LifeDesign): betta.ts (+ bettaTails.ts, bettaPatterns.ts), guppy.ts (+ guppyTails.ts, guppyPatterns.ts), neonTetra.ts,
                         glowTetra.ts, tigerBarb.ts, fancyGoldfish.ts, kuhliLoach.ts, silverDollar.ts, balaShark.ts, angelfish.ts, arowana.ts (silver, black and Asian), piranha.ts, flowerhorn.ts (+ finPaint.ts: ways to paint fins), clownfish.ts,
                         damselfish.ts, royalGramma.ts, blenny.ts, cleanerWrasse.ts, mandarin.ts (male and female), yellowTang.ts, blueTang.ts,
                         butterflyfish.ts, moorishIdol.ts, japaneseAngel.ts, porcupinePuffer.ts (spines, and the ball it swells into), lionfish.ts (fins of free rays), flounder.ts (laid on its side by rigs/flounder.ts)
                         The saltwater fish add their spines, cirri and tentacles with marineParts.ts.
    rigs/                hand-built models with their own animation: dwarfFrog.ts, dartFrog.ts (posed by entities/pets/species/dartFrog.ts), axolotl.ts, muskTurtle.ts (each one skin over bones: hide.ts), seahorse.ts (the same, with a tail that follows a curve and winds round a stem), flounder.ts (a LifeDesign lying flat: fin fringe, camouflage, sand on its back) (+ kit.ts)
  models/critters/       shrimp, snail, crab & crayfish models: kit.ts (blobs, limbs, spiral shell loft) · loft.ts (their shapes: skins stretched over rings, claws, legs, hair fans, bristles, long feelers, fluff) ·
                         skin.ts (what each part is made of and its markings, per pixel; the frog, axolotl, turtle and seahorse use it too. An animal's shader holds only what it is made of (`skinKinds`, `skinKey`), so the first one drawn doesn't freeze the game for long) · freshwaterShrimp.ts (all six) · shrimp.ts (the saltwater cleaner shrimp) ·
                         nerite.ts · freshwaterSnail.ts (mystery, ramshorn, trumpet, assassin and bladder snails) · coil.ts (their coiled shells) · snail.ts (empty shells) · crab.ts (pom pom, panther, vampire and Thai micro) · crayfish.ts · lobster.ts · mantis.ts · hermit.ts (with its overgrown snail shell) · seaStar.ts (Nardoa, and the tube feet and mouth of both stars) · batStar.ts · octopus.ts (its own material: arms posed in the shader, skin moods) · ink.ts (its ink) · bivalve.ts (pearl oyster: leafy valves, nacre, mantle, byssus, empty shell) · mussel.ts (swan and sail mussel: shell, siphons, foot) · pearl.ts (the pearl in the gape, its twinkle and harvest) ·
                         index.ts (assembly + leg / feeler / claw / pincer / tail / eye / club-strike / star-arm animation)
  models/scape/          shapes behind the newer stones and wood: hardscape.ts (driftwood roots, boulders) · mesher.ts
  models/plants/         vallisneria.ts · javaFern.ts · swordPlant.ts · javaMoss.ts · anubias.ts · duckweed.ts · caulerpa.ts · luckyBamboo.ts · hairgrass.ts · rotala.ts · fittonia.ts · cushionMoss.ts · bromeliad.ts (+ blade.ts, the leaf builder)
  models/decor/          pebbleRocks.ts · stoneArch.ts · castle.ts · driftwood.ts · bendWood.ts (driftwood's branches bent to the player's wish) · treasureChest.ts ·
                         shipwreck.ts · clayPot.ts · sunkenStatue.ts · baskingPlatform.ts · pirateShip.ts · pineappleHouse.ts · blackSeiryu.ts · breederBox.ts (+ kit.ts, masonry.ts: the castle's stonework, stone by stone; stone.ts: the stones; scapeStone.ts: slate, dragon stone and spider wood; dragonStone.ts: how dragon stone is carved; craft.ts: beams, boards, spars, sails and coins; hull.ts: the lines of both ships)
  models/gear/           carePacks.ts (the food and care packs in the Shop's pictures) · bubbler.ts · waterPump.ts · waterfall.ts · fountain.ts · mister.ts · fogger.ts · heater.ts · chiller.ts · filter.ts · light.ts (Lv 1–3 looks) · bowlLamp.ts (the Bowl's desk lamp, Lv 1–3) · feeder.ts · lid.ts · saltMeter.ts · skimmer.ts · ato.ts (+ kit.ts: `GearMesher`, with molded boxes, turned parts, suction cups, coils, cords and clear acrylic; cords.ts: the way cords and hoses take out of the tank; tankPicture.ts: the tank sizes' pictures, in clear glass, saltBucket.ts: the Reef Salt Mix tub's picture)
  models/reef/           saltwater decor: kit.ts (`ReefMesher`, and `carve`: stone cut from a formula) · liveRock.ts · anemone.ts · mushroomCoral.ts · staghornCoral.ts
  models/items.ts        registry: catalog id → plant / decor / gear model
  models/grips.ts        where a seahorse can wind its tail round a coral's branches or a plant's blades
  models/particles.ts    the shared shape of a bubble
  entities/pets/         the pet classes (see "Pet classes" below)
    index.ts             createPet(): the one place pets are made (picks the class for the species, then places it)
    world.ts             PetWorld (what a pet can see and do in the tank: the floor's shape and look, stems to hold on to, stirring up sand …) · Obstacle + hollow-decor collision
    pet.ts               Pet: stats, saving, model, swimming physics, standing on the gravel, sleep, tint, death; traits the game asks about
    doing.ts             Doing: the list of things a pet can be up to (`Pet.doing`), which game/activity.ts puts into words
    fish.ts              Fish: swim AI (wander, food, school, beg, gasp, curiosity, idle play, chases, night rest)
    critter.ts           Critter: crawl on gravel and glass (crabs sideways), graze algae, hop-swim, tuck in at night, player control
    shrimp.ts · snail.ts what differs between shrimp and snails (remains, dash, withdrawing into the shell)
    species/             Betta · Guppy · Tetra (also glow tetras) · SilverDollar · Goldfish · DwarfFrog · walker.ts (Walker: swimmers that would rather walk) · Axolotl · MuskTurtle · Clownfish · RoyalGramma · Blenny · Mandarin · grazer.ts (BlueTang and Butterflyfish: they stop with the snout at a plant or the rock and peck) · PorcupinePuffer · Lionfish · Seahorse · CleanerWrasse · Flounder · SeaStar · PygmyOctopus · Bivalve (gaping, clamping shut, growing pearls, harvest): each species' own habits
  controls/player.ts     2D↔3D camera rig + player swim controller + the action button's dash (costs hunger; none for snails), switching to another inhabitant
  controls/playCamera.ts where the camera swims in Play mode: round what hides the pet, off the glass, into turns
  controls/viewMode.ts      View mode's camera: follows a pet or rests on a view, finds an angle past plants and stones, what is in focus
  controls/glide.ts      how a drag turns every camera: speed and direction (Settings → Controls), and the glide after a quick one; the speed also paces View mode's motions
  controls/noclip.ts     debug free-fly camera, switched on from the hidden Debug panel
  systems/environment.ts water simulation, plant food, fresh air and the Balance
  systems/freeShop.ts    the Debug panel's Infinite Money: what a purchase takes, and which of the Shop's locks it skips
  systems/daynight.ts    20-minute day/night cycle (day 10, dusk 1.5, night 7, dawn 1.5), night tint, in-game clock
  systems/particles.ts   food + bubble instanced pools (food is saved)
  systems/clippings.ts   the pieces of leaf that float up when a plant is cut
  systems/handTools.ts   the Sponge, the Vacuum and the Scissors in the tank: where they go under the pointer, the hose, dirt on its way up it
  models/gear/handTools.ts  their models (the net is models/gear/net.ts, moved by systems/net.ts)
  systems/cleaning.ts    algae (glass film and hair algae) + waste, scrubbing, nibbling
  systems/hardGround.ts  finds places on wood and stone for hair algae, and keeps a tuft on its piece as it moves
  systems/fishGlow.ts    night glow for glow tetras, GFP axolotls and Glow Pebbles: their own shapes drawn again, blurred, above the night tint (`soft` keeps a stone's outline; `ItemSystem.glowers()` lists the pebbles)
  systems/ripples.ts     surface ripples: food landing, gulps, bubble pops (instanced shader wave packets that ride the surface and bounce off the glass)
  systems/waveField.ts   the water surface as real waves (High with the showcase look)
  systems/leafBend.ts    leaves give way to what brushes past them; what does: game/pushers.ts
  systems/pressed.ts      leaves of a plant close to the glass bend along it, so its foot can stand right at the pane
  systems/drape.ts       a plant on a slope: each tuft and stem stands on the ground right under it
  systems/trails.ts      the trails snails, mussels and sea stars leave in the ground and the algae film (High with the showcase look; not saved)
  systems/listed.ts      which pets are on sale on the Market, and so locked
  systems/silt.ts         what is stirred off the ground: billows that settle, a thin veil that hangs on, and grains
  systems/resting.ts     how a piece comes to rest on the ground and on others; falling.ts: the fall you see
  systems/eggs.ts        egg clutches in the tank: where they were laid, how far along they are, how many are left
  systems/shells.ts      empty shells left by snails that died: sink, save, scrub for coins
  systems/molts.ts       the shells shrimp have crept out of: they sink, are eaten or fall to pieces (not saved)
  systems/net.ts         the Net tool: the 3D net follows the pointer, scoops duckweed and pets that died, and is emptied out of the water (model: models/gear/net.ts)
  systems/plants.ts      living plants: where each can live, growth, trouble and cuttings
  systems/pickSpots.ts   the points on a plant, stone or piece of wood where a shrimp can stand and graze
  systems/items.ts       placing plants/decor/gear, obstacles, drag-to-move (decor and gear), uprooting
  scene/substrateSkin.ts each substrate's grains, pebbles and beads, per pixel on the bed
  scene/substratePieces.ts  the pebbles, beads and chips as real instanced solids on the bed and at the glass
  systems/buried.ts      leaves out what a plant or decor has under the ground, so nothing shows below the tank and less is drawn
  systems/gearAway.ts    gear turned off from the Decorate tool (a bit for each piece, in the tank's env)
  systems/flow.ts        the pump's water: each stream a path worked out down the ground (fall, then downhill to the pool), drawn as ribbons with scrolling foam
  systems/mist.ts        the mister's spray and the fogger's fog: droplets and puffs whose whole path is worked out in the shader
  systems/heightField.ts the top surface of a model as a grid of heights, so a pet can sit on a live rock's real shape (`standAt` and `perch` in PetWorld)
  ui/veil.ts             loading screen (start, tank upgrades, switching tanks)
  ui/veilLooks.ts        its three looks as shaders: misted glass, leaves parting, lights on
  ui/logo.ts             the logo (the Glass V and the name) worked out as shapes, for the loading screen and the icons
  ui/veilBoot.ts         inlined boot script that puts the loading screen up before the game loads
  ui/dropdown.ts         the dropdown in the game's own look (grouped options, keyboard, type to find), used by the Debug panel
  ui/hud.ts              gauges (shown in the Habitat panel), gauge warnings, money, notification banners (tap or flick up to dismiss; notify() also keeps a copy in the journal), floating +$
  ui/rolling.ts          numbers that roll to their new value (`roll()`; the React menus use `Roll` in menus/kit.tsx)
  ui/text.ts             Title Case for words that also turn up inside sentences
  ui/temperature.ts      temperatures shown in Celsius or Fahrenheit, as picked in Settings
  ui/toolbar.ts          the Feed / Decorate / Landscape toggles, the Tools (Sponge, Vacuum, Net, Scissors) and the food
  ui/pickMenu.ts         the button over the bar that says what is picked (tool, food, Raise / Dig / Smooth), and its menu
  ui/landscapeTool.ts    the Landscape tool: the brush ring, raising, digging and smoothing, the Substrate & Water panel
  ui/bendTool.ts         Decorate, Bend: the handles on driftwood's branches
  ui/tankInput.ts        taps, drags, holds, pinches and the wheel on the tank for each tool; keyboard shortcuts
  ui/viewMode.ts            View mode: the top and bottom bars, the follow card, the actions menu (tools, Play mode, following a pet, the view's angles and motions), field journal panel, its keys
  ui/tabbing.ts          Tab goes into the open menu, panel or popup, and focus back to its button when it closes
  ui/tips.ts             The hover tips, all over the game, never the browser's own `title`: a button's name, key and what else it does (data-tip, data-hotkey, data-note)
  ui/wallpaper.ts        wallpaper mode: full screen, the clock, alerts, swiping between tanks, keeping the screen awake, 30 fps when idle
  ui/settingsButton.ts   the Settings buttons (the HUD's and View mode's), and the hidden debug mode behind them (hold 4 s, then double tap or press Ctrl)
  ui/icons.ts            SVG icon set, soft duotone (all UI icons; no emoji)
  ui/panels.ts           the sheets: open, close, pull; and what the pages in src/menus need from the game (PanelHost)
  ui/debugPanel.ts       the hidden Debug panel, live tabs: Game (performance, time, speed, money and Infinite Money, free-fly camera, snapshot), Water (every reading, with Hold), Pets (each pet's
                         needs, growth, young and look), Spawn (any pet and look) and Items (tank size, plants and decor, supplies, gear); main.ts `debugHost` does the work
  ui/balanceCard.ts      the Balance card on Habitat → Water, updated live
  ui/emptyState.ts       what an empty page or section shows: one heading and one message, in the middle
  ui/market.ts           the Market sheet: browsing, buying, your sales
  ui/pickPet.ts          popup to pick one of your pets (Friends, the Market)
  ui/popups.ts           in-game popup cards, used instead of the browser's confirm and prompt boxes
  ui/swipeTabs.ts        tab row with a sliding highlight + swipe between pages (the Shop, Settings, Friends, the debug panel)
  ui/joystick.ts         Play mode controls (joystick, buttons, keyboard, drag-look)
  ui/thumbs.ts           shop thumbnails rendered from the real models, and sand-colored silhouettes of them (Collection); lists get theirs a few each frame
  ui/turntable.ts        draws that model live, in a corner of the game's own canvas just before the tank is drawn; turning, zooming
  ui/thumbStore.ts       where those pictures are kept: in memory, and in the published game on the device (IndexedDB, per version)
  ui/inbox.ts            the inbox: important messages kept on the device, shown on the journal's Messages page (See {name} / Open Shop / Open Friends)
  ui/players.ts          multiplayer UI: first-start name prompt, Friends sheet (add friend, friends, offers, their tanks), visit bar, pet pickers
  ui/photo.ts            your own picture for the picture frame: picks, crops and shrinks it. Not used right now, like the frame
  ui/pip.ts              picture-in-picture (desktop Chrome / Edge): moves the tank's canvas into a floating window and back
  ui/noZoom.ts           blocks double-tap / pinch zoom on phones
  store/stock.ts         random limited stock, deliveries at 12 AM and 12 PM
```
