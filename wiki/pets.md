# Pets

[← Wiki index](README.md)

Every pet has **hunger**, **happiness** and **health**. Which pets can live in a tank depends on its water, so each
kind of water has its own page:

| Page | Who's on it |
| --- | --- |
| [Freshwater pets](pets-freshwater.md) | Fish, the axolotl, frogs and turtle, shrimp, snails, crabs, crayfish and pearl mussels |
| [Saltwater pets](pets-saltwater.md) | Reef fish, the cleaner shrimp, the hermit crab, the sea star, the mantis shrimp, the reef lobster, the octopus and the pearl oyster ([pearls](pearls.md)) |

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
| **Excited** | A fight or game of tag; feeding time; a tap on the glass nearby | Bettas flare for about 3 s: face on with gill covers out and the dark beard showing, then side on beating the tail (another betta flares back), then a sprint charge and a bite while the victim darts away. Guppies spread their fins in tag. The axolotl flicks its gills, the frog's fingers work faster, the turtle stretches its neck, crabs and crayfish raise their claws and snails duck into their shells. |

Shrimp show stress by fading. The kuhli loach has very small fins, so its color is the main clue.

## Happiness and needs

- Hungry fish beg at the top of the tank. Fish race toward food.
- Neglected fish turn pale and list sideways when sick.
- **Hunger** (called fullness on the cards) runs from 100 down to 0. A full pet lasts about 15 to 20 minutes. A flake gives 9 back (and 1 happiness),
  a pellet 35 (and 6 happiness) and a bite of baby brine shrimp 5. Shrimp, snails and crabs also graze it back while it is under 85 and
  the water is over 35% clean, so they never starve in a healthy tank. You are told once when a pet drops under 30.
- **Happiness** moves slowly toward a target: 30% food, 20% cleanliness, 20% oxygen (for a land pet, the freshness of the air), 20%
  temperature and 10% room. Water of the wrong salinity pulls the whole sum down, to about a third at worst.
- **Health** mends by itself while nothing hurts a pet. What wears it down: an empty stomach, oxygen under 10%, water under 25% clean, the wrong
  salinity, happiness under 30, and for land pets the wrong climate. Hunger and bad air hurt most, a gloomy mood only a little: a pet takes about
  15 minutes to wear down. What comes next is under [Sickness, medicine and death](tank-simulation.md#sickness-medicine-and-death).
- **Bites show:** a nip or a fight tears the fins, and they grow back slowly while the pet is well.

Each species has a "needs score" from 0 to 1. Unmet needs reduce happiness by up to 30%, and the score never goes below
0.2. A pet's current complaint shows as the amber line on its card in Habitat → Inhabitants, for example "Lonely! Neon tetras need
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
a pack under four is nastier); the **panther crab**, **pom pom crab** and **crayfish** worry the prey they hunt (the crayfish also slow long-finned fish). In salt water, **four-stripe
damsels** chase smaller, gentler reef fish, a **lionfish** or a **peacock flounder** worries small fish and shrimp, a **porcupine puffer** shrimp
and snails, a **mantis shrimp** or **reef lobster** the snails, shrimp and slow fish they hunt, an **octopus** the snails and shrimp it hunts (and lionfish, pufferfish, mantis shrimp and reef lobsters frighten the octopus), a **yellow tang** chases blue tangs, and seahorses and mandarins are unsettled by fast, pushy tank mates (tangs, damsels, puffers, lionfish, butterflyfish). A pet's
stress from all of these adds up to at most 0.6 need points. Beyond stress, two behaviors are real: tiger barbs, red
piranhas, flowerhorns and four-stripe damsels **nip** (`nips` on the species: now and then one chases a fish it stresses and bites once;
barbs −3 health, −9 happiness, damsels −3 and −8, piranhas and flowerhorns −4 and −10; with fewer than five of their kind they start twice as often). A bite tears the victim's fins, and schooling fish near it scatter. The betta bites too (−7 and −12). The betta, goldfish, axolotl, musk
turtle, porcupine puffer, lionfish, peacock flounder, mantis shrimp, reef lobster and octopus have `predator` data too (betta: baby shrimp; goldfish and axolotl: small shrimp and
fry; turtle: snails, small shrimp and fry; vampire crab: baby shrimp; puffer: snails and any shrimp; lionfish and flounder: any shrimp and small fish; mantis and reef lobster: snails, any shrimp and slow fish; octopus: snails and any shrimp), run by the same `tryPredation` as the crabs. Crabs and crayfish still never eat each other.
A hunt is tried about every 40 seconds for each healthy, grown hunter (less often when it is over 85% full). It takes the smallest prey first, and a catch
gives it 30 hunger back. Never caught: the pet you are playing, one on sale on the Market, and one on the other side of a Breeder Box's walls.

## Everyday behavior and night rest

- **Curious:** when you swim as a fish, nearby fish may circle yours for 4–9 seconds, then lose interest for a while.
  Guppies and goldfish are curious more often than bettas.
- **Big fish** (the arowanas in most tanks) patrol the length of the tank. They come at the glass on a slant, fold their long body to turn round, and
  swim past food that lies beside or under them to come back at it mouth first.
- **Hideouts:** fish use hollow decor they fit in (the clay pot, the pineapple house). A frightened one in there stays until the fright is over.
- **A knock on the glass** (a tap on the front glass): a fish close by bolts, more likely the closer it is (25 to 85%), or turns and looks for a second
  or two. Crawlers go on alert for a few seconds, and mussels and oysters shut for 4 to 12 seconds.
- **Nibbling algae:** a fish swims to the glass, or to a tuft of hair algae on the wood or stones, and eats it, which cleans
  the tank a little.
- **Feeding crowd:** when you drop food, fish within about 6 units may swim over to the spot and hover under it for
  a few seconds, even when they aren't hungry (guppies and goldfish more often than bettas). Sleeping and sick fish ignore it.
- **Surface ripples:** food landing, a fish snapping food or gulping air at the top, and bubbles popping all leave
  ripples on the water surface (`systems/ripples.ts`). Each splash is a soft wave packet drawn in a shader: a bright
  crest with a faint shadow just inside it, then a few wavelets ringing down behind, spreading fast at first and then
  slowing as it fades. The ripples ride the same rolling waves as the surface, stop at the glass and bounce back off it
  as fainter mirrored rings, and show from below too in Play mode. On High with the showcase look they are real waves
  instead (`systems/waveField.ts`): they run through each other, and round stones and wood that reach out of the water.
- **Food variety:** flakes are thin, crinkled scraps with torn edges, pellets are rough and speckled, and baby brine shrimp
  are tiny swimming nauplii. Every piece gets its own outline, size and shade (flakes vary more than pellets), picked from
  its random seed, so a pinch of food never looks like identical copies (`models/food.ts`, `scene/crumbSkin.ts`).
- **Bubbler play:** fish dart around the stream when the air bubbler is running.
- **Night rest:** between 9 PM and 7 AM on the [in-game clock](tank-simulation.md#day-and-night) pets settle down (the blue tint fades
  in from 6 PM and is full by 7:48 PM).
  - **Fish** swim at a quarter speed to a resting spot and drift around it: among the leaves of the nearest plant;
    with no rooted plants, under a raft of duckweed; with neither, inside the nearest hollow decor they fit in, or low down behind
    other decor (or beside it, when it's against the back glass); with none of these, just over the gravel near where they are.
  - **Shrimp and snails** climb down off the glass, stop swimming, and walk at half speed to a quiet spot on the
    gravel: at the foot of the nearest plant or snug against decor, else a back corner. There they sleep for 8–16
    seconds at a time, shuffling a little in between. At 7 AM they're up and about again. The **octopus** keeps the
    opposite hours: it rests by day, tucked into a den at the foot of the live rock, and is out at night.
  - **Sleep pose:** once a pet reaches its spot it slowly falls asleep. Fins and tail are held almost still (just a
    slow breathing ripple), shrimp legs and feelers barely stir, and colors fade to a duller, grayer
    shade, like real fish at night. **Snails withdraw into their shell:** the foot and head shrink inside, and the
    shell settles onto the gravel, tipped a little. They come back out when they wake. They wake up quicker than they fall asleep.
  - **What wakes them:** food (fish below 80% full; shrimp and snails only below 40% at night), low oxygen, being
    hungry enough to beg, or being chased. Sick pets don't sleep. The pet you're playing is always awake.

## Breeding

Every pet either breeds or its Collection page says why it can't in a home tank. A check runs about every 25 seconds;
a species breeds only when its pets are grown, healthy (60%), happy (65% on average) and fed (40%), the water is clean enough (60%, or 75% for
neon tetras and crystal shrimp, 70% for vampire crabs) and warm enough, and the tank isn't overcrowded. Each species has a cap, the tank's pet limit applies,
and a parent rests afterwards (2½ minutes after giving birth, 4 after laying eggs). A pet on sale on the Market doesn't breed. Grown young can be sold
(see [Breeding for money](economy.md#breeding-for-money)). Config: `breeds` (or `noBreed`) on each species, `BreedDef` in `config/species/types.ts`.

| How | Pets |
| --- | --- |
| **Live young** (`livebearer`) | Fancy guppy (see [Guppy breeding](pets-freshwater.md#guppy-breeding)); seahorse, where the **male** carries the young: his brood pouch swells over 5 minutes, then he gives birth |
| **Egg scatterers** (`plants`, `floaters`) | Neon and glow tetras, tiger barb, goldfish, silver dollar and axolotl scatter eggs among plants; kuhli loaches and dwarf frogs under floating plants. No parent cares for them |
| **Bubble nest** (`surface`) | Betta: the male builds it and guards the eggs (see [Betta females and bubble nests](pets-freshwater.md#betta-females-and-bubble-nests)) |
| **Guarding pairs** (`flat`, `cave`, `gravel`, `anemone`) | Angelfish and flowerhorn (both parents, on a flat leaf, stone or the glass); royal gramma, blenny (in a cave), damselfish (on a flat surface) and red piranha (a pit in the gravel), guarded by the male; clownfish beside their anemone, guarded by both (any two clownfish can pair) |
| **Snail eggs** | Mystery snail: a pink clutch on the glass **above** the water; the babies drop in. Nerite: single white eggs on the glass and decor that never hatch in fresh water and wear away in about 15 minutes. Assassin snail: a few single eggs on the glass |
| **Turtle eggs** (`deck`) | Musk turtle: only on a Basking Platform (without one she drops the eggs in the water, where they can't hatch). They hatch after 10 minutes |
| **Berried females** (`berried`) | Cherry, crystal and ghost shrimp, dwarf crayfish and the vampire crab: a pair mates, and she carries her eggs under her tail until they hatch (see [Shrimp & snails](pets-freshwater.md#shrimp--snails)) |
| **Clones** | Ramshorn, trumpet and pond snails just add babies when the water is under 70% clean or 6 or more leftovers lie about |
| **Doesn't breed** | Arowanas (mouthbrooders that need ponds), bala shark (farm-bred with hormones), amano, bamboo and vampire shrimp and the pom pom and panther crabs (see their Collection pages for why), the Thai micro crab (its tiny larvae hardly ever survive in a home tank), and the open-water spawners: tangs, butterflyfish, wrasse, Moorish idol, Japanese angelfish, mandarin, puffer, lionfish, flounder, cleaner shrimp, reef lobster, scarlet hermit crab, mantis shrimp and sea stars (the blue bat star too); the octopus (one clutch, then the mother dies), the pearl oyster and the freshwater mussels (their larvae need open water or a fish's gills), and the poison dart frog (it carries each tadpole to its own pool) |

- **Breeding card:** a pet's profile shows these rules as a live checklist (`TankLife.breedInfo`, the same checks
  `tryBreed` uses) with timings and tips from the species' config (`breedTips`).
- **Sex:** guppies and bettas carry it in the look; every other species that pairs gets it from its seed (`seedSex`),
  shown on the pet card.
- **Spawning:** the pair circles the spot for a few seconds, then the eggs are there, saved in `env.eggs`
  (`models/eggs.ts`, `systems/eggs.ts`).
- **Watching them develop:** fish eggs are see-through, with a yolk that shrinks while a dark embryo grows round it: first a
  streak, then eyes and a curled tail, twitching now and then before it hatches. Axolotl and frog eggs are balls of clear jelly round a
  dark larva. A mystery snail's chalky pink clutch and a turtle's leathery eggs hide theirs, and the snail's shells show
  through dark at the end. Shrimp and crayfish mothers' eggs get eye spots too (`scene/eggSkin.ts`).
- **Raiders:** grown tank mates swim over now and then to eat eggs (not their own). Eggs among plants are hidden by
  cover (as for guppy fry). Guarding parents hover by the clutch and chase off anything that comes close.
- **Sponge:** wiping over a clutch removes it (for nerite eggs, or a clutch you don't want).
- **Hatching:** as many young as there is room for (the species' `brood`) come out at the clutch, or drop into the
  water from above it, at 20 to 35% size, and grow up over 5 to 15 minutes.
- **Young:** fish fry are see-through and colorless at first; dwarf frogs start as **tadpoles** (a round body and a
  rippling tail fin, built for the model only as a `~tadpole` look) and turn into frogs at 70% grown.
- **Fry food:** Baby Brine Shrimp (Food & Care) is eaten only by young pets; each bite adds 20 seconds (up to 90) of
  growing at double speed (`Pet.fedFry`). Grown pets don't go for it.
- **Breeder Box:** a decor item (`models/decor/breederBox.ts`) that hangs on an end glass. A swimming fish small enough
  goes in or out from its pet card (`boxed`, saved as `box`): up to 3 grown fish and any number of fry. Grown
  pets fit if their kind is up to 8 cm long in real life: the betta, guppy, neon and glow tetras, tiger barb and dwarf
  frog, and in salt water the clownfish, damselfish, royal gramma and mandarinfish. The bigger ones only go in while
  they are young and up to about 11 cm long, and the musk turtle never does. The card has no button for a pet that
  doesn't fit. Pets inside stay inside and pets outside can't get in (`Pet.keepToBox`); hunters, egg raiders and chases ignore anything on the
  other side of its walls. Young born to a boxed parent are born boxed and none are eaten at birth; young swim out on their own once
  they are grown or too big for the box (a young axolotl outgrows it long before it is grown), and a grown fish left in with fry of its kind eats one now and then (`TankLife.tendBreederBox`).
- **Time away:** eggs keep developing, pregnancies carry on and young keep growing; anything that came due happens as
  soon as the tank runs again.
