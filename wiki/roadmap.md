# Roadmap

[← Wiki index](README.md)

## Roadmap

Ideas, in rough order. Nothing here is built yet unless marked.

### Breeding system (built)

Every pet now breeds the way it does in life or says why it can't (see [Breeding](pets.md#breeding)): live young
(guppies, seahorse fathers), egg scatterers, a betta bubble nest, guarding pairs and snail and turtle eggs. Berried
shrimp and crayfish carry their eggs under the tail, and pest snails just multiply. Baby Brine Shrimp makes the young
grow faster, and a Breeder Box keeps them safe from tank mates.

### Vivariums (planned)

Tanks that hold a habitat, not only water. The showcase look's **Landscape** setting is stored per tank (`look.scape`), so
it can grow from Planted / Open into kinds of habitat:

- **Aquascape:** all water, with chosen layouts (riverbed, forest, rock garden) instead of one.
- **Paludarium:** part land, part water, with a shoreline for turtles, frogs and crabs.
- **Terrarium:** dry, with humidity and heat in place of water care, and land pets.

What it needs beyond scenery: a water level per tank (many systems assume a full one), land movement for pets, and care
rules for humidity.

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
- **Screenshot mode:** a clean, UI-free camera with a photo button. Partly built: [Watch mode](graphics-sound-ui.md#watch-mode)
  can hide its controls; the photo button is missing.
- **A fish journal:** each fish gets stats, a birthday and a favorite food, plus a memorial list for fish that have died.
  Partly built: a pet's profile shows its size and age ("Joined 3 days ago", "Born 4 min ago"), and the Collection lists
  every species and look you've had. Still missing: a favorite food, and a memorial for pets that died.
- **A first-time tutorial,** since death makes the game less forgiving.
- **Supplies on the store shelves:** show Supplies as another shelf on the Pet Store wall, below the tank shelves,
  instead of a separate Supplies button. Cheapest version: keep the 2D shop grid and make the shelf a tappable sign or
  crate that opens it. Full version: 3D jars, medicine, plants and gear on the shelf with stock cards. That takes
  more bespoke 3D work for every item, so it's parked for now.
