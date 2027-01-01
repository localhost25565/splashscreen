# Saltwater

Any tank can become a reef. There is no switch: a tank is salt water once it is salty enough, and the saltwater pets,
plants, corals and gear all follow from that. Code: `config/water.ts` (the numbers), `systems/environment.ts` (the
simulation), the Water page in `menus/habitat.tsx`, and the species in `config/species/marine/`.

## Salinity

Salinity is measured as **specific gravity (SG)**, as reef keepers do: fresh water is 1.000, sea water about 1.025.

| Water | SG | Who lives in it |
| --- | --- | --- |
| Fresh | up to 1.004 (happy at 1.000–1.003) | every freshwater pet and plant |
| Brackish | 1.004–1.017 (1.005–1.015) | nobody yet: too salty for fresh, not salty enough for salt |
| Salt | from 1.017 (happy at 1.020–1.026) | the saltwater pets, Caulerpa, live rock and the reef pieces |

- **Making salt water:** buy **Reef Salt Mix ×6** in Shop → Food & Care and pour it in from **Habitat → Water**. Each dose
  raises the SG by 0.004, so six doses turn fresh water into a reef at 1.024. A toast says when the tank turns
  brackish and then salty, and freshwater plants wilt (they stop making oxygen) once it does.
- **Evaporation:** water evaporates from a salt tank but the salt stays behind, so the SG creeps up as the level drops
  (`SG = 1 + salt / (1 − evaporated)`). An open tank at 24 °C loses about 0.4% of its water per in-game hour; a lid
  halves that and warm water speeds it up. **Top Off** (Habitat → Water) refills with fresh water and puts the SG back.
  The **Auto Top-Off** does it for you. Time away evaporates too (see [saving](saving.md)).
- **Going back to fresh:** each **Fresh Water Change** swaps half the water and takes out half the salt; a trace that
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

See [Saltwater pets](pets-saltwater.md) for the species, their prices and needs.

## Reef supplies

| Item | Kind | Price | Notes |
| --- | --- | --- | --- |
| Reef Salt Mix ×6 | Care | $6 | Turns a tank salty (see [Salinity](#salinity)) |
| Caulerpa | Plant (salt) | $5 | A macroalga: makes oxygen like a plant; blue tangs graze it |
| Live Rock | Decor (salt) | $9 | Porous rock that filters the water: each piece adds capacity (up to three count). Caves and ledges for grammas, blennies, butterflyfish, sea stars, mantis shrimp, reef lobsters, lionfish and the octopus (its den) |
| Bubble-Tip Anemone | Reef (salt) | $18 | A clownfish's home. Makes a little oxygen under the Tank Light |
| Mushroom Coral, Staghorn Coral | Reef (salt) | $12, $22 | Make oxygen under the Tank Light. Seahorses hitch to coral |
| Hydrometer, Refractometer | Gear | $5, $15 | Read the salinity (see above); the Refractometer needs the Hydrometer |
| Auto Top-Off | Gear (salt, Small+) | $25 | Keeps the water level, and so the salinity, steady |
| Protein Skimmer | Gear (salt, Small+) | $30 | More capacity, cleaner water and a little more oxygen |

Reef pieces need light: they make their oxygen only under the Tank Light, more the brighter it is. Salt-only
plants, decor and gear can't be bought for a freshwater tank (the card says "Needs a Saltwater Tank"), and salt gear
does nothing in a tank that has gone fresh again.
