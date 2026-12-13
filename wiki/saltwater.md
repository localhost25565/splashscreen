# Saltwater

Any tank can become a reef. There is no switch: a tank is salt water once it is salty enough, and the saltwater pets,
plants, corals and gear all follow from that. Code: `config/water.ts` (the numbers), `systems/environment.ts` (the
simulation), the Water tab in `ui/panels.ts`, and the species in `config/species/marine/`.

## Salinity

Salinity is measured as **specific gravity (SG)**, as reef keepers do: fresh water is 1.000, sea water about 1.025.

| Water | SG | Who lives in it |
| --- | --- | --- |
| Fresh | up to 1.004 (happy at 1.000–1.003) | every freshwater pet and plant |
| Brackish | 1.004–1.017 (1.005–1.015) | nobody yet: too salty for fresh, not salty enough for salt |
| Salt | from 1.017 (happy at 1.020–1.026) | the saltwater pets, Caulerpa, live rock and the reef pieces |

- **Making salt water:** buy **Reef Salt Mix ×6** in Supplies → Care and pour it in from **Tank → Water**. Each dose
  raises the SG by 0.004, so six doses turn fresh water into a reef at 1.024. A toast says when the tank turns
  brackish and then salty, and freshwater plants wilt (they stop making oxygen) once it does.
- **Evaporation:** water evaporates from a salt tank but the salt stays behind, so the SG creeps up as the level drops
  (`SG = 1 + salt / (1 − evaporated)`). An open tank at 24 °C loses about 0.5% of its water per in-game hour; a lid
  halves that and warm water speeds it up. **Top off** (Tank → Water) refills with fresh water and puts the SG back.
  The **Auto Top-Off** does it for you. Time away evaporates too (see [saving](saving.md)).
- **Going back to fresh:** each **Fresh water change** swaps half the water and takes out half the salt; a trace that
  small counts as fresh.
- **Reading it:** without a meter the Water tab only shows "?". The **Hydrometer** adds a Salinity gauge (the SG and
  whether it's fresh, brackish or salt); the **Refractometer** reads it exactly, adds parts per thousand and the reef
  target.

## What salt does to pets

Every species has a water (`water` on its `SpeciesDef`, default fresh). Away from its range a pet is unhappy (its
happiness target is scaled by how well the SG suits it) and, more than halfway off, it loses health too. Its info card
says why ("Suffering: the water is salty, it needs fresh water"). The store sells a pet only for a tank of its own water,
moving a pet to a tank of the wrong water is blocked, and a gift goes to a tank with matching water when there is one.

## Saltwater pets

They have their own **Saltwater** block in the [Pet Store](pet-store.md), to the right of the freshwater shelves (a
species goes there because of its water: `sectionOf` in `config/store.ts`). Salt fish stand beside the Fish shelf,
invertebrates beside Invertebrates, and the rarer ones (those with a `rare` delivery chance) beside Rare & Unique. All like 23–28 °C.

| Pet | Tank (sold / happy) | What it does and wants |
| --- | --- | --- |
| Ocellaris Clownfish (orange, black, snowflake) | Small | Lives in a **Bubble-tip Anemone**: with one in the tank it spends most of its time nestled in it or hovering over it. Wants one. |
| Royal Gramma | Small | Keeps to **live rock**, hovering at a ledge, often rolled over upside down under it. Wants rock. |
| Four-Stripe Damselfish | Small / Medium | Hardy and bold. Nips smaller, gentler reef fish (clowns, grammas, blennies, seahorses, wrasses) and gets scrappy when crowded. |
| Bicolor Blenny | Small | No swim bladder: hops from perch to perch (rock tops, else the gravel), props itself up and looks about. Wants rock. |
| Bluestreak Cleaner Wrasse | Small / Medium | Swims up to one fish after another and cleans it. Wants at least 3 fish to clean. |
| Skunk Cleaner Shrimp (*Lysmata amboinensis*) | Small | A crawler with long white feelers. Fish that pass its station get cleaned. |
| Seahorse (yellow, black, red) | Small / Medium | A poor swimmer that stays upright and spends most of its day hitched to **coral** (or a plant). Fast, pushy tank mates unsettle it. Cooler water (23–26 °C). |
| Yellow Longnose Butterflyfish | Medium / Large | Picks at the live rock with its long snout. Wants rock. |
| Blue Tang | Medium / Large | Swims laps and grazes **Caulerpa**. Wants a plant to graze, rock to dive into and open water. |
| Nardoa Sea Star | Medium | Glides slowly, grazing film off rock and glass. Hates dirty water. Wants rock. Breaks down when it dies (no shell). |
| Porcupine Pufferfish | Medium / Large | Watches you with big eyes and crunches shrimp and snails now and then. A real fright makes it **puff up into a spiky ball** for a few seconds. Eats pellets. |
| Peacock Mantis Shrimp (*Odontodactylus scyllarus*) | Medium | A green smasher with leopard-spotted shoulders and eyes that swivel on their own. Walks the sand and makes short swims (it never climbs the glass), punching its clubs out now and then (more often when alarmed). A hunter like the panther crab: smashes snails and shrimp and grabs slow or bottom-dwelling fish (45% per check), but leaves the sea star alone. Wants live rock to dig in under, and no other mantis shrimp. Rare (1 in 2 deliveries). |
| Red Lionfish | Medium / Large | Drifts with its fans spread and swallows any fish under about half its length, and shrimp. Wants rock to hang under. Eats pellets. |

**Cleaners** (`cleaner: true`): any fish close to a cleaner shrimp or a cleaner wrasse slowly gains health and
happiness while it's there (`cleanStations` in `game/tankLife.ts`).

## Reef supplies

| Item | Kind | Notes |
| --- | --- | --- |
| Caulerpa | Plant (salt) | A macroalga: makes oxygen like a plant; blue tangs graze it |
| Live Rock | Decor (salt) | Porous rock that filters the water: each piece adds capacity (up to three count). Caves and ledges for grammas, blennies, butterflyfish, sea stars, mantis shrimp and lionfish |
| Bubble-tip Anemone | Reef (salt) | A clownfish's home. Makes a little oxygen under the Tank Light |
| Mushroom Coral, Staghorn Coral | Reef (salt) | Make oxygen under the Tank Light. Seahorses hitch to coral |
| Hydrometer, Refractometer | Gear | Read the salinity (see above) |
| Auto Top-Off | Gear (salt, Small+) | Keeps the water level, and so the salinity, steady |
| Protein Skimmer | Gear (salt, Small+) | More capacity, cleaner water and a little more oxygen |

Reef pieces need light: they make their oxygen only under the Tank Light, more the brighter it is. Salt-only
plants, decor and gear can't be bought for a freshwater tank (the card says "Needs a saltwater tank"), and salt gear
does nothing in a tank that has gone fresh again.
