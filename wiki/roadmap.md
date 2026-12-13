# Roadmap

[← Wiki index](README.md)

## Roadmap

Ideas, in rough order. Nothing here is built yet unless marked.

### Breeding system (fish: guppies built, the rest planned)

Shrimp and snails already breed (see [Shrimp & snails](pets.md#shrimp--snails)). This plan is for fish. **Guppies are
built** (see [Guppy breeding](pets.md#guppy-breeding)): sex, courtship, pregnancy, live fry, growth and mixed looks.
Next: egg scatterers (eggs on plants, eaten without cover), then bettas' bubble nests and cave spawners.

The plan builds on pieces that already exist: the chase system, the betta bubble nest, per-fish seeds, species needs
and the pet store's price tiers.

1. **Eligibility.** A pair breeds only when conditions are good:
   - two fish of the same species and opposite sex
   - both healthy, fed and happy (the species-needs score counts)
   - the tank not crowded
   - a cooldown after each spawn

   Fish need a `sex` field in `FishSave`, defaulted for existing saves.
2. **Courtship.** The existing chase behavior is reused. A male guppy circles and displays his tail near a female.
   A betta pair does a brief, gentler version of the flare, then builds a bubble nest under a plant (the
   surface-gulp behavior already points this way).
3. **Eggs and fry.** The pair produces a clutch. Guppies bear live fry; other species lay eggs hidden near plants.
   Fry are a smaller `Fish` with a `growth` value from 0 to 1: scaled down, hiding in plants, and growing up over a
   few play-hours.
4. **Genetics.** Betta looks already come from a seed plus tail and pattern, so a baby can inherit one parent's tail
   and color with a small chance of mutation. Koi and marble bettas could pass on rare patterns.
5. **Cost and balance.** Fry count toward population, so a tank can get overcrowded. Extras can be rehomed for
   money, with a small payout for good-looking fish.

**First step (done):** guppies, since they're live-bearing and simple. Their sex lives in the look (`-f` on a
female's variant), so the store, thumbnails, Collection and visits all show it without a new field; `brood` in
`FishSave` holds a pregnancy, and `LookCodec.cross` mixes the parents' looks.

### Other ideas

- **Fish that jump out of an open tank** (built once, then removed for now). With the lid off, a stressed or startled fish
  (happiness under 35%, or fleeing) was checked about every 14 seconds with a 35% chance to leap. Most of the time it splashed
  back in with a toast, bubbles and a ring on the surface. About 30% of leaps, only when there was more than one fish,
  lost the fish for good. The last fish always landed back in. It only had toasts and effects, no jump animation, so
  bring it back with a proper arc over the rim, and perhaps make the fish land on the sideboard to be tapped back in like
  the escaping snails.
- **Goals and achievements:** for example "tank clean for 10 minutes", "5 happy fish", "first baby fish", with
  allowance bonuses or decor as rewards.
- **Random events:** a power cut makes the heater drop.
- **Screenshot mode:** a clean, UI-free camera with a photo button.
- **A fish journal:** each fish gets stats, a birthday and a favorite food, plus a memorial list for fish that have died.
- **A first-time tutorial,** since death makes the game less forgiving.
- **Supplies on the store shelves:** show Supplies as another shelf on the Pet Store wall, below the tank shelves,
  instead of a separate Supplies button. Cheapest version: keep the 2D shop grid and make the shelf a tappable sign or
  crate that opens it. Full version: 3D jars, medicine, plants and gear on the shelf with stock cards. That takes
  more bespoke 3D work for every item, so it's parked for now.
