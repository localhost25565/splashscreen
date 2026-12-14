# Pets

[← Wiki index](README.md)

Every pet has **hunger**, **happiness** and **health**. Which pets can live in a tank depends on its water, so each
kind of water has its own page:

| Page | Who's on it |
| --- | --- |
| [Freshwater pets](pets-freshwater.md) | Fish, the axolotl, frog and turtle, shrimp, snails, crabs and crayfish |
| [Saltwater pets](pets-saltwater.md) | Reef fish, the cleaner shrimp, the sea star and the mantis shrimp |

This page covers what they all share. For the water itself, see [Saltwater](saltwater.md).

## Tank size

Each species has a smallest tank it is sold for and a smallest tank it is happy in, from what keepers advise for an
adult (set by `minTank` and `happyTank` in its file in `src/config/species`). In a smaller tank than it's happy in a
pet is **cramped** (see [Tank sizes](supplies.md#tank-sizes-and-the-lid)).

Every species' sizes are listed for [freshwater](pets-freshwater.md#tank-size) and [saltwater](pets-saltwater.md#species) pets.

## Body language

Pets show how they feel without any UI.

| Mood | When | What you see |
| --- | --- | --- |
| **Stressed** | Happiness below 50, full at 15 | Colors wash out to gray (every pet), and recover as it cheers up. |
| **Clamped / withdrawn** | Sick (partly when health is under 60, slightly when very stressed) | Fish fold their fins; the axolotl curls its gills forward; the dwarf frog hunches; the musk turtle draws into its shell; snails pull partly in. |
| **Excited** | A fight or game of tag; feeding time; a tap on the glass nearby | Bettas flare for about 3 s: face on with gill covers out and the dark beard showing, then side on beating the tail (another betta flares back), then a sprint charge and a bite while the victim darts away. Guppies spread their fins in tag. The musk turtle walks on the bottom and paddles with its webbed feet in open water. The axolotl flicks its gills, the frog's fingers work faster, the turtle stretches its neck, crabs and crayfish raise their claws and snails duck into their shells. |

Shrimp show stress by fading. The kuhli loach has very small fins, so its color is the main clue.

## Happiness and needs

- Hungry fish beg at the top of the tank. Fish race toward food.
- Happiness follows food, cleanliness, oxygen, temperature, salinity, crowding and the species' own needs.
- Neglected fish turn pale and list sideways when sick.

Each species has a "needs score" from 0 to 1. Unmet needs reduce happiness by up to 30%, and the score never goes below
0.2. A pet's current complaint shows as the amber line on its card in Tank → Pets, for example "Lonely! Neon tetras need
a school of 3 or more".

## Mixed-tank rules

Which species bully or hunt which lives in one table, `config/species/interactions.ts`. Every pet's
stress comes from it (`mixedTank`, applied for all species in `speciesNeeds` in `game/tankLife.ts`), so the info card says why a
pet is unhappy. The rules: a **betta** stresses every other fish (guppies most) and small shrimp; **tiger barbs** stress
slow and long-finned fish (axolotl, turtle, betta, guppy, goldfish, dwarf frog most; a gang under five is nastier); **goldfish,
axolotl and musk turtle** make small shrimp nervous, and the turtle small snails; **angelfish** worry tiny fish (not bettas)
and small shrimp; an **arowana** (silver, black or Asian) stresses fish smaller than a goldfish and small shrimp; **bala sharks** make tiny fish a little nervous;
a **flowerhorn** bullies every other fish (slow and long-finned ones most) except the arowanas and piranha, and unsettles
shrimp and snails a little; **red piranhas** stress everything but the arowanas (small, slow and long-finned fish most;
a pack under four is nastier); the **panther crab**, **pom pom crab** and **crayfish** worry the prey they hunt. In salt water, **four-stripe
damsels** chase smaller, gentler reef fish, a **lionfish** worries small fish and shrimp, a **porcupine puffer** shrimp
and snails, a **mantis shrimp** the snails, shrimp and slow fish it hunts, and seahorses are unsettled by fast, pushy tank mates. A pet's
stress from all of these adds up to at most 0.6 need points. Beyond stress, two behaviors are real: tiger barbs, red
piranhas, flowerhorns and four-stripe damsels **nip** (`nips` on the species: now and then one chases a fish it stresses and bites once;
barbs −3 health, −9 happiness, damsels −3 and −8, piranhas and flowerhorns −4 and −10), and the betta, goldfish, axolotl, musk
turtle, porcupine puffer, lionfish and mantis shrimp have `predator` data too (betta: baby shrimp; goldfish and axolotl: small shrimp and
fry; turtle: snails, small shrimp and fry; puffer: snails and any shrimp; lionfish: any shrimp and small fish; mantis: snails, any shrimp and slow fish), run by the same `tryPredation` as the crabs. Crabs and crayfish still never eat each other.

## Everyday behavior and night rest

- **Curious:** when you swim as a fish, nearby fish may circle yours for 4–9 seconds, then lose interest for a while.
  Guppies and goldfish are curious more often than bettas.
- **Nibbling algae:** a fish swims to the glass and eats an algae spot, which cleans the tank a little.
- **Feeding crowd:** when you drop food, fish within about 6 units may swim over to the spot and hover under it for
  a few seconds, even when they aren't hungry (guppies and goldfish more often than bettas). Sleeping and sick fish ignore it.
- **Surface ripples:** food landing, a fish snapping food or gulping air at the top, and bubbles popping all leave
  ripples on the water surface (`systems/ripples.ts`). Each splash is a soft wave packet drawn in a shader: a bright
  crest with a faint shadow just inside it, then a few wavelets ringing down behind, spreading fast at first and then
  slowing as it fades. The ripples ride the same rolling waves as the surface, stop at the glass and bounce back off it
  as fainter mirrored rings, and show from below too in the fish cam.
- **Food variety:** every flake and pellet gets its own size and shade (flakes vary more than pellets), picked from its
  random seed, so a pinch of food never looks like identical copies (`systems/particles.ts`).
- **Bubbler play:** fish dart around the stream when the air bubbler is running.
- **Night rest:** between 9 PM and 7 AM on the [in-game clock](tank-simulation.md#day-and-night) pets settle down (the blue tint fades
  in from 4 PM and is full by 6 PM).
  - **Fish** swim at a quarter speed to a resting spot and drift around it: among the leaves of the nearest plant;
    with no plants, low down behind the nearest decor (or beside it, when it's against the back glass); with no
    plants or decor, just over the gravel near where they are.
  - **Shrimp and snails** climb down off the glass, stop swimming, and walk at half speed to a quiet spot on the
    gravel: at the foot of the nearest plant or snug against decor, else a back corner. There they sleep for 8–16
    seconds at a time, shuffling a little in between. At 7 AM they're up and about again.
  - **Sleep pose:** once a pet reaches its spot it slowly falls asleep. Fins and tail are held almost still (just a
    slow breathing ripple), shrimp legs and feelers barely stir, and colors fade to a duller, grayer
    shade, like real fish at night. **Snails withdraw into their shell:** the foot and head shrink inside, and the
    shell settles onto the gravel, tipped a little. They come back out when they wake. They wake up quicker than they fall asleep.
  - **What wakes them:** food (fish below 80% full; shrimp and snails only below 40% at night), low oxygen, being
    hungry enough to beg, or being chased. Sick pets don't sleep. The pet you're playing is always awake.
