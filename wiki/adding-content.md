# Adding content

[← Wiki index](README.md)

## Adding content

### Pet classes

Every animal in the tank is a `Pet` object. The game loop only talks to `Pet`, so it never needs to know which
species it is holding:

```
Pet                     stats, saving, model, swimming physics, death        (entities/pets/pet.ts)
├─ Fish                 free-swimming AI                                      kind "fish"
│   ├─ Betta            territory, gulping air at a bubble nest
│   ├─ Guppy            darting, playing tag
│   ├─ Tetra            startles when a fast fish swoops past (also used by glow tetras)
│   ├─ SilverDollar     nibbles plants, startles
│   ├─ Goldfish         pecks the gravel, eats duckweed
│   ├─ DwarfFrog        kick-and-glide, rests on the gravel, nocturnal, sniffs the gravel, gulps air
│   ├─ Walker           swimmers that would rather walk: they stand on their feet, step along the gravel, rest (walker.ts)
│   │   ├─ Axolotl      strolls and lies about, glides, swims up for a gulp of air
│   │   └─ MuskTurtle   bottom plodder, long rests, rare surface rest, basks on a platform (one at a time)
│   └─ saltwater        Clownfish · RoyalGramma · Blenny · Mandarin (a Blenny) · BlueTang and Butterflyfish (grazer.ts) ·
│                       PorcupinePuffer · Lionfish · Seahorse · CleanerWrasse · Flounder
│                       (Yellow Tang uses BlueTang, Moorish Idol and Japanese Angelfish Butterflyfish)
│   (Kuhli Loach, Tiger Barb, Bala Shark, Angelfish, Silver, Black and Asian Arowana, Red Piranha, Flowerhorn and Damselfish use plain Fish)
├─ DartFrog             kind "frog": walks and hops on land, hunts the cleanup crew
└─ Critter              crawling on gravel and glass (crabs sideways), hop-swims
    ├─ Shrimp           kind "shrimp": dissolves when it dies (crabs and crayfish too)
    │   └─ PygmyOctopus nocturnal, dens under live rock, jets and inks when startled, skin moods
    └─ Snail            kind "snail": leaves a shell, no dash, withdraws to sleep (SeaStar extends it)
        └─ Bivalve      pearl oyster and mussels: gapes and clamps shut, grows pearls (`pearls` in its data)
```

Where the game used to ask "is this a snail?" it now asks the pet: `swims`, `canBoost`, `remains`
(`"corpse"` / `"shell"` / `"dissolve"`), `breathesBubbles`, and `surface` (pets only bump into others on the same one).
A `Fish` subclass customizes the shared AI through protected hooks: `speciesLife` (its own habits),
`cool` (its cooldowns), `interrupt` (what a fright cancels), `stroke` (speed rhythm), `sleepsAtNight`, `pickWander`,
`pose` (extra animation), `grounded` (it wants to stand on the gravel), `habit` (what to call its own habit: see
`doing.ts`) and `finAmp`. Helpers for those hooks live on `Fish`: `startChase`, `nearestOther`,
`nearestRival`, `startledBy`, `nibbleRoutine` and `keepTargetInside`. For a swimmer that walks, extend `Walker` instead: it
adds `walkPace`, long rests (`restPending`, `resting`) and leaning along the slope of the gravel (`tip`).

Always make pets with `createPet(save)`, never `new`: it picks the species' class (or its kind's), then calls
`init()`, which places it once every subclass field exists.

### Photos first

For **anything with a model**, new or changed (a pet, a plant, a coral, a stone, an ornament, gear), research photos of the
real thing before writing code. A written description is not enough: the first ants and isopods were made from descriptions,
and both ant species came out with the same body.

1. **Find several photos** of the exact species or product: from above, the side and the front, the face close up, and young,
   female or color forms if they are to be sold. Check the name on each: lookalikes are common.
2. **Look at them** and note the outline and proportions, the parts that tell it from its relatives, then color and
   surface. Only add a color or form you have seen in a photo.
3. **Use text for numbers only:** real size, habits, food, climate.
4. **Compare** renders of the model with the photos side by side (above, side, front, below), and fix what differs.

Good sources: iNaturalist, museum collections and keepers' or shops' own photos. If a site can't be reached from where you
work, iNaturalist's open data can: `https://inaturalist-open-data.s3.amazonaws.com/photos/<photo id>/medium.jpg` (its
`taxa`, `observations` and `photos` tables, in the same place, list the ids). Photos are for looking at: never commit them or use them in the game.

### Adding a new pet

1. **Data:** a file in `src/config/species/<kind>/` exporting a `SpeciesDef`: stats, `size` (only how much it counts in the rules: who can eat whom, waste; how long it is comes in step 3), `lore`, `needs`, `variants`,
   `stock` (store range), `section` (its section of the Shop's stock, if not the default for its kind), `minTank` and `happyTank` (the smallest tank it is sold for and the smallest it is happy in, from real keeping advice; both default to the Bowl), for a land pet `land` and `climate` (the humidity, pool and warmth it must have, with a warning before harm) and `prey` (it hunts the cleanup crew and takes no food from the Shop), and optionally `habitat()` (what makes it happy: gets plant count, species counts,
   crowding and cleanliness), `finBeat`, `messy`, `curiosity`, `walks` (a swimmer that would rather walk along the bottom, like the axolotl and the musk turtle; its class extends `Walker`), `crawl` (with `sideways` for a crab) / `breeds` / `hunts` / `predator` (who it eats), `nips` (fin nipping: rate, damage, mood), `facts` (short card lines), `rare` (store delivery chance), `diet` (`"pellet"` for the axolotl), `water` (`"salt"` for a saltwater pet: put its file in `marine/`; it is listed under Saltwater in the Shop by itself), `cleaner` (a cleaner shrimp or wrasse). Looks built
   from parts (like bettas) supply a `look` codec instead of relying on the variant list.
   If it bullies, hunts or unsettles other species (or is bothered by one), add a rule to `RULES` in
   `config/species/interactions.ts`, and keep its `needs` / `lore` text in step with it.
2. **Register:** add the id to `SpeciesId` (`species/types.ts`) and list it in `SPECIES` (`species/index.ts`). Give it a group (Shop and Collection) in `GROUP_OF` (`config/store.ts`).
   TypeScript then flags anything still missing.
3. **Size:** its real adult length in centimeters in `ADULT_CM` (`species/lengths.ts`; TypeScript asks for it too), and in
   `FEMALE_X` if the females are clearly bigger or smaller (their design passes it on as `long`: see `designs/guppy.ts`). The model is scaled to it: 10 cm is one world unit. Measure a
   fish from nose to tail tip, a shrimp or crayfish without its feelers, and a snail, mussel, turtle or crab by its shell.
   Then its **care guide** row in `CARE` (`species/care.ts`, asked for too): difficulty, temperament, diet and how easy it is
   to buy in real life (`trade`), each with a few words that agree with its `needs`, `predator`, `nips` and the mixed-tank rules.
4. **Model:** realistic, from [photos of the real animal](#photos-first) (see the [art style](../README.md#art-style)):
   - **A fish:** a `LifeDesign` (`src/models/fish/anatomy.ts`) in `src/models/fish/designs/`, registered in `LIFE_DESIGNS`
     (`src/models/fish/index.ts`). It describes the animal and `buildLife()` builds it: the outline of the body in body lengths
     (`shape`), its `scales`, `gill` cover, `mouth` and `eye`, the color of the `skin` point by point, and the `fins` with
     their rays. Optional: `jaw`, `teeth`, `beard`, `nostril`, an `adipose` fin, `threads`, a `streamer`, `spurs` (a tang's tail spine),
     `marks` (bold bands and patches with crisp edges, traced as outlines: see `designs/moorishIdol.ts`), how solid the fins are (`web`), the
     swim `wave`, `glow`, `shine` and `sheen`, long `spines` and the ball it can `swell` into (`designs/porcupinePuffer.ts`), fins of
     free rays (`plumes`: `designs/lionfish.ts`), both eyes on one side (`flat`: `designs/flounder.ts`), and `long` for a look shorter or longer than the species. `designs/neonTetra.ts` is a short example.
   - **Any other swimmer:** a hand-built rig in `src/models/fish/rigs/`, registered in `CUSTOM_MODELS`: one skin over bones
     (`rigs/hide.ts`), with `real` in its `RigSize` saying how long the animal's real length is in the rig's own units.
   - **A shrimp, crab or snail:** a builder in `src/models/critters/`, picked in `cached()` (`critters/index.ts`), made of
     `loft.ts` shapes. Tag every part with what it is made of (`made()`, `critters/skin.ts`): that is also what makes it real size.
     Set `span` in its `CritterParts` if its length isn't nose to tail (a crab's shell is measured side to side), and
     `varied` if its markings differ from one to the next (the bat star's patches).

5. **Behavior (optional):** if it acts differently from the rest of its kind, a class in
   `src/entities/pets/species/` extending `Fish` (or `Walker` / `Shrimp` / `Snail`), listed in `SPECIES_CLASSES`
   (`entities/pets/index.ts`).
6. **Docs:** a row in [Real sizes](real-sizes.md), the species tables in [Freshwater pets](pets-freshwater.md) or [Saltwater pets](pets-saltwater.md), the mixed-tank rules and store rarities ([the Shop](pet-store.md)) if it has them, the needs list, and the species list in the root `README.md`.

Store, saves, counts, prices, titles and info cards all read the registry, so no other lists need editing.

**A whole new kind of pet** (a crab, a turtle): add it to `PetKind`, write a class extending `Pet` (or `Critter` /
`Fish` if it moves like one), and map it in `KIND_CLASSES`; TypeScript asks for that entry. Override the traits
above so the game handles its death, dash and collisions correctly.

### Other content

Its model starts from [photos](#photos-first) too.

- **A cleanup crew animal:** an entry in `config/colonies.ts` (the Collection) and in `config/crew.ts` (add its id to the **end** of `CREW_IDS`: saves count on the order), a body in
  `models/crew.ts` and a surface in `scene/crewSkin.ts`. Its `group` decides how it moves and whom it shares its room with.
- **A new shop item:** add an entry to `CATALOG` in `src/config/catalog.ts` and a model in `src/models/`. A coral or a plant with
  branches or blades a seahorse could hold on to lists them as `Stem`s (`models/grips.ts`; see `models/reef/staghornCoral.ts`) and goes in `GRIPS`
  in `src/systems/items.ts`.
- **A new betta tail or color:** `bettaTails.ts` / `BETTA_COLORS` in `config/species/fish/betta.ts`.
- **A new guppy tail, pattern or color:** `guppyTails.ts` / `guppyPatterns.ts` / `GUPPY_*` lists in `config/species/fish/guppy.ts`.
