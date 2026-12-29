# Vivarium plan

[← Wiki index](README.md)

Status: **approved by the owner** on 2026-12-28.

## The goal

Start with one fish in a Bowl. Earn money, buy more bowls and tanks, and shape each one: soil, stone, wood, water level,
plants, animals. A tank set up well looks after itself, like a real ecosystem.

A tank's kind is not picked from a list. It follows from the water level and the land: full water is an aquarium, no water
a terrarium, land and water a paludarium or riparium.

The Bowl start, earning money, Extra Tanks and size upgrades already exist and stay.

## Phases

One phase per session. Each ends with a game that works, is shown in the preview, is checked and is committed and pushed to
origin.
Phases 1 to 6 were each a child of the planning session; later phases may be top-level sessions of their own. A phase
session never starts the next one.
Size is relative: S, M or L.

| # | Phase | What you get | Size | Done |
|---|---|---|---|---|
| 1 | Sculpt the Soil | Raise, dig and smooth the ground in any tank with the soil and sand you own. Pets, plants and food follow it. | L | Yes |
| 2 | Hardscape | Soil, sand and gravel layers; stones and wood you buy and own, that turn, tilt, stack and sink into the ground. The untouchable scenery goes. | M | Yes |
| 3 | Water Level | Set each tank's water from full to dry. A dug hollow stays dry until the water level reaches it. Fish stay in the water. | L | Yes |
| 4 | Flowing Water | Pump, waterfall and fountain: water runs down the land and back into the pool. | M | Yes |
| 5 | Living Plants | Plants grow and spread; trim grass, cut stems, move and replant. Land plants and moss. | L | Yes |
| 6 | Land and Shore | Humidity, walking on land, the vampire crab; the Thai micro crab in the water. | M | Yes |
| 7 | Cleanup Crew | Springtails and isopods that breed and eat waste and dead leaves. | M | Yes |
| 8 | Poison Dart Frog | The frog, which hunts springtails and needs warmth and humidity. | M | Yes |
| 9 | Ant Colony | Queen, workers, tunnels in the soil. Alone, or sharing a bigger tank. | L | Yes |
| 10 | Ecosystem | Waste feeds plants, plants clean water and air. A Balance reading; a balanced tank needs little care. | M | Yes |
| 11 | More Tanks | New shapes and sizes (tall terrarium, cube, shallow riparium), prices and unlocks. | M | |
| 12 | Ready-Made Pictures | Shop and list pictures of pets and items are made ahead of time and come with the game, so they no longer stutter the first time they show. | S | |
| 13 | Hose and Ponds | A hose that pours and siphons where you point; each hollow keeps its own water. | L | |
| 14 | Drag Handles | Arrows on a tank to change its height and width; rings to turn a decoration and a handle to resize it. | M | |

Phases 1 to 4 are the landscaping and water and come first, since everything after stands on them.

## The start

A new game is a plain Bowl: water, one fish, and simple sand or soil. Nothing else. The player changes the ground, the
water level and the rest afterwards.

## Owner's choices

- Ponds work as in real life: ground above the water level is dry, and a hollow fills once the level reaches it.
- Water gets the right amount of physics for this game, no more.
- Plants and animals follow real life (where they live, on land or in water, what they need) until the owner says
  otherwise.
- Ants are not strictly kept apart.
- The owner mainly plays on a computer, and every phase must also be responsive and work well by touch on a phone.
- Animals can die in a badly set up tank, never instantly: clear warnings come first, with time to fix it.
- Everything for decorating costs money: soil, sand, stones, wood and plants. The player keeps a stock of what they own
  (an amount of sand or soil, a number of stones, wood pieces and plants). Reshaping, moving and reusing it is free.
- Everything in a tank can be changed. The automatic decorative scenery is removed; nothing untouchable is left.
- No animal dies while the game is closed. The player comes back to warnings and time to fix things.
- There are no freshwater and saltwater kinds of tank, only tanks. The water and landscape the player makes decide what
  can live there.

## Things to know

- **Real size.** A springtail is about 2 mm, so 0.02 units. Phase 7 needs a close zoom, and springtails and ants are drawn
  as instances.
- **Water stays simple.** No full fluid simulation: water finds its level and fills low ground, with ripples, and flows
  along set paths for waterfalls.
- **Ants can share.** A small, peaceful kind can live with other animals in a big enough tank; aggressive kinds live
  alone.
- **Salt is part of the water.** Tanks already turn salty only when salt is added. What goes is the wording and the
  split that treat fresh and salt as separate kinds. Reef animals still need salt water; land life needs fresh.
- **Old tanks.** Their pets and items are kept. In phase 2 an old tank goes bare and the player gets the matching stones,
  wood and plants free in their stock. That is a one-time migration: mark it `MIGRATION (remove at version 4.0.0)`, the game is 2.0.0 from Phase 2, and list it under README: Temporary code to remove.
- **The Thai micro crab is fully aquatic.** The vampire crab needs land and water.
- **Old saves and old copies.** A game still open on an older version drops save fields it doesn't know (see `TINY_GROWN`
  in `config/tank.ts`). Phase 1 must keep sculpted ground from being lost that way, and cloud save and friends' visits
  must carry it.

## Notes for each phase's session

Read `CLAUDE.md` and this file first. Mark the phase in the Done column when it is committed.

- **1:** floor height is `floorHeight` / `floorSlope` in `scene/stage.ts`, but much code reads the flat `TANK.sand`
  (about 100 uses in 28 files). Move those to the floor functions. Store the ground per tank in `TankSave` (`save.ts`).
  Keep the stock of soil and sand in the save and sell it in
  the Shop. Add a Landscape tool beside Feed / Clean / Decorate (`ui/toolbar.ts`, `ui/tankInput.ts`). The scenery (`scene/scape.ts`)
  must follow the ground.
- **2:** `systems/items.ts` (placing, dragging), `systems/heightField.ts` (standing on shapes), `scene/look.ts` (substrates).
  Remove the automatic scenery (`scene/scape.ts`, the Landscape setting `look.scape`) and update the art style notes in
  `CLAUDE.md` and `README.md` that describe it. Old tanks: see **Old tanks** above.
- **3:** `TANK.h` is used as the water line (about 130 uses in 32 files). Split it into tank height and a per-tank water
  level: stage, water surface, gear and cords, pet movement, the Bowl. Water shows only where the ground is below the
  level, so the surface is cut to the ground's shape.
- **4:** `scene/waterSurface.ts`, `systems/ripples.ts`, `models/gear/` (pump, cords).
- **5:** `models/plants/`, `systems/items.ts`; follow the art style (`models/plants/blade.ts`, `scene/leafVeins.ts`).
- **6 to 9:** follow the pet model guide in `CLAUDE.md` and `wiki/adding-content.md`.
- **10:** `systems/environment.ts`, `game/tankLife.ts`, `game/offline.ts`.
- **12:** `ui/thumbs.ts` draws each picture from its model, `ui/thumbStore.ts` keeps it, `scripts/build.ts` builds the game.
  A build step draws the pictures and saves them as small image files, redone whenever a model changes (the download gets
  a little bigger). Pictures of one-of-a-kind pets (their own seed) can't all be made ahead and stay drawn in the game.
- **13:** see **Hose and ponds** below before building. Not to be built until the owner asks.

## Hose and ponds (Phase 13)

**What the owner asked for, and why:** instead of only setting a whole water level (Landscape → Water, fill and drain),
have a hose that adds water and siphons it away, to control which areas get water.

**The two ways offered**, to choose from when the phase starts:

1. **Hose with one water level:** water pours where you aim, runs downhill and collects in the lowest ground. Siphoning
   lowers the level. A moderate change, but one hollow can't be filled while a lower one stays dry.
2. **Hose with separate ponds:** each hollow keeps the water put in it. This gives the area control asked for, but it is
   a large change to the water surface, fish movement and saving (and flowing water). In life a raised pond needs a
   liner, or the water soaks down through the soil. It changes the earlier pond rule under **Owner's choices**.

## Drag handles (Phase 14)

**What the owner asked for (December 2026):** as in 3D modeling tools. Changing how tanks upgrade: white arrows on the tank
that you drag to change its size. For decorations: tap one, and rings turn it and a handle resizes it. The owner saw a
sketch of each and said "something like that". Not to be built until this phase.

**Still to ask:**

- Tank: the owner named height and width; the sketch also showed a depth arrow.
- What a bigger tank costs, since this changes how tanks upgrade.
- How far a decoration may be resized, as everything else is as big as in life.
