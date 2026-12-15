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
│   ├─ DwarfFrog        kick-and-glide, nocturnal, sniffs the gravel, gulps air
│   ├─ Axolotl          tail, gills and legs sway with its swimming
│   ├─ MuskTurtle       bottom plodder, long rests, rare surface rest
│   └─ saltwater        Clownfish · RoyalGramma · Blenny · BlueTang and Butterflyfish (grazer.ts) ·
│                       PorcupinePuffer · Seahorse · CleanerWrasse · Flounder
│                       (Yellow Tang uses BlueTang, Moorish Idol and Japanese Angelfish Butterflyfish, Mandarinfish Blenny)
│   (Kuhli Loach, Tiger Barb, Bala Shark, Angelfish, Silver, Black and Asian Arowana, Red Piranha, Flowerhorn, Damselfish and Lionfish use plain Fish)
└─ Critter              crawling on gravel and glass, hop-swims
    ├─ Shrimp           kind "shrimp": dissolves when it dies (crabs and crayfish too)
    │   └─ PygmyOctopus nocturnal, dens under live rock, jets and inks when startled, skin moods
    └─ Snail            kind "snail": leaves a shell, no dash, withdraws to sleep (SeaStar extends it)
        └─ Bivalve      pearl oyster and mussels: gapes and clamps shut, grows pearls (`pearls` in its data)
```

Where the game used to ask "is this a snail?" it now asks the pet: `swims`, `canBoost`, `remains`
(`"corpse"` / `"shell"` / `"dissolve"`), `breathesBubbles`, `surface` (pets only bump into others on the same one) and
`rideable`. A `Fish` subclass customizes the shared AI through protected hooks: `speciesLife` (its own habits),
`cool` (its cooldowns), `interrupt` (what a fright cancels), `stroke` (speed rhythm), `sleepsAtNight`, `pickWander`,
`pose` (extra animation) and `finAmp`. Helpers for those hooks live on `Fish`: `startChase`, `nearestOther`,
`nearestRival`, `startledBy`, `nibbleRoutine` and `keepTargetInside`.

Always make pets with `createPet(save)`, never `new`: it picks the species' class (or its kind's), then calls
`init()`, which places it once every subclass field exists.

### Adding a new pet

1. **Data:** a file in `src/config/species/<kind>/` exporting a `SpeciesDef`: stats, `lore`, `needs`, `variants`,
   `stock` (store range), `section` (its Pet Store shelf, if not the default for its kind), `minTank` and `happyTank` (the smallest tank it is sold for and the smallest it is happy in, from real keeping advice; both default to the Bowl), and optionally `habitat()` (what makes it happy: gets plant count, species counts,
   crowding and cleanliness), `finBeat`, `messy`, `curiosity`, `crawl` / `breeds` / `rideable` / `hunts` / `predator` (who it eats), `nips` (fin nipping: rate, damage, mood), `facts` (short card lines), `rare` (store delivery chance), `diet` (`"pellet"` for the axolotl), `water` (`"salt"` for a saltwater pet: put its file in `marine/`; it goes on the Saltwater shelf by itself), `cleaner` (a cleaner shrimp or wrasse). Looks built
   from parts (like bettas) supply a `look` codec instead of relying on the variant list.
   If it bullies, hunts or unsettles other species (or is bothered by one), add a rule to `RULES` in
   `config/species/interactions.ts`, and keep its `needs` / `lore` text in step with it.
2. **Register:** add the id to `SpeciesId` (`species/types.ts`) and list it in `SPECIES` (`species/index.ts`).
   TypeScript then flags anything still missing.
3. **Model:** a `FishDesign` in `src/models/fish/designs/` registered in `FISH_DESIGNS`, a hand-built rig in
   `src/models/fish/rigs/` registered in `CUSTOM_MODELS`, or a shrimp / snail / crab look in `src/models/critters/`.
4. **Behavior (optional):** if it acts differently from the rest of its kind, a class in
   `src/entities/pets/species/` extending `Fish` (or `Shrimp` / `Snail`), listed in `SPECIES_CLASSES`
   (`entities/pets/index.ts`).
5. **Docs:** the species tables in [Freshwater pets](pets-freshwater.md) or [Saltwater pets](pets-saltwater.md), the mixed-tank rules and store rarities ([Pet Store](pet-store.md)) if it has them, the needs list, and the species list in the root `README.md`.

Store, saves, counts, prices, titles and info cards all read the registry, so no other lists need editing.

**A whole new kind of pet** (a crab, a turtle): add it to `PetKind`, write a class extending `Pet` (or `Critter` /
`Fish` if it moves like one), and map it in `KIND_CLASSES`; TypeScript asks for that entry. Override the traits
above so the game handles its death, dash and collisions correctly.

### Other content

- **A new shop item:** add an entry to `CATALOG` in `src/config/catalog.ts` and a model in `src/models/`.
- **A new betta tail or color:** `bettaTails.ts` / `BETTA_COLORS` in `config/species/fish/betta.ts`.
- **A new guppy tail, pattern or color:** `guppyTails.ts` / `guppyPatterns.ts` / `GUPPY_*` lists in `config/species/fish/guppy.ts`.
