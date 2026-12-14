# Pets: species, behavior and looks

[← Wiki index](README.md)

## Fish

Each fish has **hunger**, **happiness** and **health**.

- Hungry fish beg at the top of the tank. Fish race toward food.
- Happiness follows food, cleanliness, oxygen, temperature, crowding and the species' own needs.
- Neglected fish turn pale and list sideways when sick.

### Species

These are the freshwater fish. The saltwater pets (clownfish, tang, seahorse, lionfish and more) are on the
[Saltwater](saltwater.md#saltwater-pets) page.

| Fish | Scientific name | Price | Likes | Bioload |
| --- | --- | --- | --- | --- |
| Betta | *Betta splendens* | $12 | 24–29 °C | 1 |
| Fancy Guppy | *Poecilia reticulata* | $6 | 22–28 °C | 0.6 |
| Neon Tetra | *Paracheirodon innesi* | $4 | 21–27 °C | 0.4 |
| Fancy Goldfish | *Carassius auratus* | $15 | 18–24 °C | 2 |
| Kuhli Loach | *Pangio kuhlii* | $7 | 24–30 °C | 0.5 |
| Glow Tetra | *Gymnocorymbus ternetzi* | $6 | 21–27 °C | 0.5 |
| Tiger Barb | *Puntigrus tetrazona* | $6 | 22–27 °C | 0.6 |
| Axolotl | *Ambystoma mexicanum* | $35 | 14–21 °C | 1.4 |
| Silver Dollar | *Metynnis argenteus* | $9 | 22–28 °C | 1.2 |
| African Dwarf Frog | *Hymenochirus boettgeri* | $8 | 22–28 °C | 0.4 |
| Musk Turtle | *Sternotherus species* | $18 | 20–28 °C | 1.1 |
| Freshwater Angelfish | *Pterophyllum scalare* | $18 (+) | 24–29 °C | 1.3 |
| Silver Arowana | *Osteoglossum bicirrhosum* | $35 | 24–30 °C | 2.4 |
| Black Arowana | *Osteoglossum ferreirai* | $50 | 24–30 °C | 2.2 |
| Asian Arowana | *Scleropages formosus* | $45 (+) | 24–30 °C | 2.4 |
| Red Piranha | *Pygocentrus nattereri* | $22 | 24–28 °C | 1.4 |
| Flowerhorn | Cichlid hybrid | $30 (+) | 25–30 °C | 1.8 |
| Bala Shark | *Balantiocheilos melanopterus* | $11 | 22–28 °C | 1.1 |

**Sizes** are sensible rather than true to life (real goldfish and silver dollars would crowd these tanks), but they are
calibrated together: a pet's on-screen length follows its real adult length on a compressed curve (gentler below the betta so the
small fish stay small, stronger above it so the big ones fit a tank), anchored on the betta (`size` 0.9, about 6.5 cm). From the top: silver arowana 3.3 (the biggest pet, about 2.4× a goldfish's length), black arowana 3.1, Asian arowana 3, axolotl 1.6, bala shark 1.45, flowerhorn 1.45, piranha 1.4, angelfish 1.4 (no longer than a goldfish, but its
fins make it the tallest), kuhli loach 1.53, silver dollar 1.35, musk turtle 1.3, goldfish 1.25, tiger barb and glow tetra 1.14, betta 0.9,
dwarf frog 0.9, neon tetra 0.76 and guppy 0.75. (Sizes are per-model scale, so a fish with a long tail, like the goldfish or guppy, looks bigger than its number.) Shrimp run from 0.27 (crystal) to 0.72 (vampire),
crabs and crayfish from 0.2 (pom pom) to 0.42 (panther), and snails from 0.2 (pond) to 0.4 (mystery). Each pet also varies 0.85–1.15× from its seed. The sizes are the `size` values in `SPECIES`.

Each species is one fixed, hand-authored stylized 3D model: smooth-shaded, with soft vertex-color gradients (see
[Art style](../README.md#art-style)). Bettas and guppies are the
exception: every store betta and guppy has its own random look (see [Looks](pets.md)). Glow tetras glow in the dark, and
silver dollars and neon tetras shimmer under the Tank Light (see [Glow and shimmer](#glow-and-shimmer)).

### Tank size

Each species has a smallest tank it is sold for and a smallest tank it is happy in, from what keepers advise for an
adult (set by `minTank` and `happyTank` in its file in `src/config/species`). In a smaller tank than it's happy in a
pet is **cramped** (see [Tank sizes](supplies.md#tank-sizes-and-the-lid)).

| Sold for | Happy in | Species |
| --- | --- | --- |
| any tank | 5 gal Bowl | betta, fancy guppy, cherry, crystal and ghost shrimp, every snail |
| any tank | 15 gal | African dwarf frog, Amano shrimp, pom pom crab, dwarf crayfish |
| 15 gal | 15 gal | neon tetra, glow tetra, bamboo shrimp |
| 15 gal | 40 gal | tiger barb, fancy goldfish, kuhli loach, vampire shrimp, panther crab |
| 40 gal | 40 gal | axolotl, musk turtle, freshwater angelfish |
| 40 gal | 125 gal | silver dollar, red piranha, bala shark, flowerhorn |
| 125 gal | 125 gal | silver arowana, black arowana, Asian arowana |

---

## Species behavior and needs

All fish share a swim AI (wander, chase food, beg, gasp, school, avoid walls and decor). On top of that each species
behaves differently when nothing urgent is going on.

| Species | Behavior | Needs |
| --- | --- | --- |
| **Betta** | Territorial loner. Flares and chases other bettas first, and otherwise often goes after any tank mate that swims close; the victim bolts away, and each catch nips it (−7 health, −12 happiness). Swims up every 45–90 s to gulp air, over a plant when there is one, leaving a small bubble nest. | Plants to hide in, and no other betta. |
| **Fancy Guppy** | Playful: quick darts in random directions and games of tag with other guppies. Males court the females, swinging round in front of them with fins spread. Nervous around bettas. Breeds (see [Guppy breeding](#guppy-breeding)). | Plants for cover (and for fry to hide in), and a betta-free tank. |
| **Neon Tetra** | Swims in a tight school: matches headings, stays together, keeps a little space. Scatters when a betta flares nearby or a fast fish swoops past. | A school of 3 or more tetras. |
| **Glow Tetra** | Schools like the neon tetra and is startled the same way. Comes in six colors: red, blue, green, orange, purple and pink; any mix schools together. | A school of 3 or more glow tetras. Tiger barbs and bettas make it nervous. |
| **Tiger Barb** | Fast, striped shoaler. Unhappy kept in a small group. | A school of 5 or more tiger barbs. A betta in the tank makes it edgy. |
| **Axolotl** | Rare in the store (about 1 delivery in 4 brings one) and sold on the Rare & Unique shelf. Slow, gentle, loves cool water. **Only eats pellets**: it ignores flakes. Five colors: Wild Type, Leucistic, Golden Albino, Melanoid and Copper (the last three cost extra). | Cool water (14–21 °C, so a chiller helps), pellets, some plants. Tiger barbs stress it badly (they nip its gills); a betta stresses it too. |
| **Silver Dollar** | Peaceful shoaler: swims in a school like the tetras, cruising the middle of the tank. Every 25–50 s it swims to a plant and nibbles it for about 6 seconds (leaf bits drift off, now and then it leaves a little waste, and about 1 bite in 25 chews the plant loose; tap it to replant, like a goldfish dig). | A school of 3 or more silver dollars, and an uncrowded tank. |
| **Freshwater Angelfish** | Rare in the store (about 1 delivery in 2 brings one), sold on the Rare & Unique shelf. A tall, kite-shaped silver cichlid with black bars and long trailing fins. Six colors: Silver, Zebra (+$2), Gold (+$3), Blue (+$5), Marble (+$4) and the rare Koi (+$8). It glides slowly through the middle of the tank, never darting. | Warm water (24–29 °C), at least 2 plants to glide between and an uncrowded tank. Tiny fish (tetras, guppies, dwarf frogs) and small shrimp make poor tank mates: it stresses them. |
| **Silver Arowana** | Rare in the store (about 3 deliveries in 10), sold on the Rare & Unique shelf. A long, tapering surface cruiser from South America with big silver scales, an upturned mouth, two chin barbels and very long dorsal and anal fins running back into a small tail. It patrols the top of the tank. | Plenty of room: it is unhappy once the tank passes 70% full. Fish up to a goldfish in size and small shrimp are stressed by it. |
| **Black Arowana** | Rarer in the store (about 1 delivery in 5), sold on the Rare & Unique shelf. The silver arowana's close cousin from the Rio Negro, in the same genus and with the same long, tapering body and fins, a little smaller: steel blue-gray with a near-black back, faintly orange-rimmed scales and dark dorsal, anal and tail fins edged in yellow-orange. It patrols the top of the tank. | As the silver arowana: plenty of room (unhappy past 70% full); fish up to a goldfish in size and small shrimp are stressed by it. |
| **Asian Arowana** | Rarer in the store (about 1 delivery in 5), sold on the Rare & Unique shelf. A different species and genus from the silver arowana: the Southeast Asian "dragon fish", deeper-bodied, with five rows of huge colored-rimmed scales, shorter fins set far back and a big rounded tail. Comes in Green, Golden (+$15) and the rare Super Red (+$30). It patrols the top of the tank. | As the silver arowana: plenty of room (unhappy past 70% full); fish up to a goldfish in size and small shrimp are stressed by it. |
| **Red Piranha** | Rare in the store (about 1 delivery in 3), sold on the Rare & Unique shelf. A deep, silver shoaler glittering with fine speckles, with a red belly, red eyes, a golden cheek and a heavy, jutting underbite lined with small, sharp teeth. Cruises the middle of the tank in a pack, faster than most. **A fin nipper**: now and then it picks a tank mate it stresses and chases it, biting once (4 health, 10 happiness). | A school of 4 or more piranhas, warm water (24–28 °C) and an uncrowded tank (unhappy past 80% full). Stresses every other fish except the arowanas (small, slow and long-finned ones most), and shrimp and snails a little. |
| **Flowerhorn** | Rare in the store (about 3 deliveries in 10), sold on the Rare & Unique shelf. A bold, hump-headed cichlid hybrid with black flower-like blotches and blue-green spangles. Looks: Red Dragon, Golden (+$5) and the rare Pearl (+$12). **Territorial**: it chases and nips tank mates (4 health, 10 happiness a bite). | A roomy tank (unhappy past 65% full), warm water (25–30 °C) and no other flowerhorns. Stresses every other fish except the arowanas and piranha, and shrimp and snails a little. |
| **Bala Shark** | Fast, flashy shoaler that streaks through the middle and upper tank in a school, a silver torpedo with big eyes and black-edged fins. Not a real shark. | A school of 3 or more, and an uncrowded tank (unhappy past 80% full). Tiny fish (size 0.8 or less) are nervous around it. |
| **Musk Turtle** | Small, bottom-walking turtle (Sternotherus species) that plods along the gravel, rests for long spells and only rarely floats up to rest near the surface. **Land requirement:** it rarely leaves the water. A small haul-out spot or a submerged branch near the surface is recommended for resting and UV exposure, but many individuals go months without fully exiting the water, so the game never makes it leave the tank. **Basking Platform:** with one in the tank, the turtle often (about 4 in 10 wanders) swims to the foot of the ramp, walks up it and rests on the deck for 25 to 60 seconds, mostly out of the water. | Plants and cover to hide in; tiger barbs nip at it. |
| **African Dwarf Frog** | Gentle, fully aquatic frog that kick-glides around the bottom. Nocturnal: it dozes by day (resting on the gravel or floating at the surface) and is busier at night. Every minute or so it swims up to gulp air, and now and then it noses slowly along the gravel sniffing for food. | Plants to rest on, and 2 or more dwarf frogs. |
| **Kuhli Loach** | Shy, slinky bottom dweller that wriggles along the gravel and between plants. | Plants to hide in, and 3 or more kuhli loaches. |
| **Fancy Goldfish** | Messy bottom-feeder: pecks the gravel (kicks up sand), leaves extra waste, eats more, and sometimes digs up a plant. | An uncrowded tank, and cool water. |

### Body language

Pets show how they feel without any UI.

| Mood | When | What you see |
| --- | --- | --- |
| **Stressed** | Happiness below 50, full at 15 | Colors wash out to gray (every pet), and recover as it cheers up. |
| **Clamped / withdrawn** | Sick (partly when health is under 60, slightly when very stressed) | Fish fold their fins; the axolotl curls its gills forward; the dwarf frog hunches; the musk turtle draws into its shell; snails pull partly in. |
| **Excited** | A fight or game of tag; feeding time; a tap on the glass nearby | Bettas flare for about 3 s: face on with gill covers out and the dark beard showing, then side on beating the tail (another betta flares back), then a sprint charge and a bite while the victim darts away. Guppies spread their fins in tag. The musk turtle walks on the bottom and paddles with its webbed feet in open water. The axolotl flicks its gills, the frog's fingers work faster, the turtle stretches its neck, crabs and crayfish raise their claws and snails duck into their shells. |

Shrimp show stress by fading. The kuhli loach has very small fins, so its color is the main clue.

### Needs and happiness

Each species has a "needs score" from 0 to 1. Unmet needs reduce happiness by up to 30%:

- **Betta:** −0.4 with no plants, −0.4 if another betta is in the tank.
- **Guppy:** −0.3 with no plants, −0.35 if any betta is in the tank.
- **Tetra:** drops to 0.3 if alone, 0.65 with only two tetras, and −0.2 if any betta is in the tank.
- **Goldfish:** falls as the tank gets crowded past 85% of capacity, and −0.2 if any betta is in the tank.
- **Silver dollar:** drops to 0.35 if alone, 0.7 with only two, and falls as the tank gets crowded past 85% of capacity.
- **Kuhli loach:** −0.4 with fewer than 3 kuhli loaches, −0.25 with no plants.
- **Musk turtle:** −0.2 with no plants, −0.3 with a tiger barb.
- **African dwarf frog:** −0.35 without another dwarf frog, −0.25 with no plants.
- **Glow tetra:** drops to 0.3 if alone, 0.65 with only two glow tetras, −0.2 if any betta is in the tank, −0.15 if any tiger barb is.
- **Tiger barb:** drops to 0.35 with fewer than 3 barbs, 0.7 with 3 or 4 (it wants 5 or more), and −0.15 if any betta is in the tank.
- **Axolotl:** −0.4 if any tiger barb is in the tank, −0.2 for a betta, −0.15 with no plants.
- **Freshwater angelfish:** −0.35 with fewer than 2 plants, and falls as the tank gets crowded past 80% of capacity.
- **Red piranha:** drops to 0.35 if alone, 0.7 with 2 or 3 (it wants 4 or more), and falls as the tank gets crowded past 80% of capacity.
- **Flowerhorn:** drops to 0.4 if there is another flowerhorn, and falls as the tank gets crowded past 65% of capacity.
- **Bala shark:** drops to 0.35 if alone, 0.7 with only two (it wants 3 or more), and falls as the tank gets crowded past 80% of capacity.
- **Silver, black and Asian arowana:** falls as the tank gets crowded past 70% of capacity.
- **Crystal shrimp (red or black):** falls as cleanliness drops below 75% (up to −0.6).

The score never goes below 0.2. A pet's current complaint shows as the amber line on its card in Tank → Pets, for
example "Lonely! Neon tetras need a school of 3 or more".

## Shrimp, snails and crabs

#### Shrimp & snails

Shrimp, snails, crabs and crayfish are pets too. They share the fish stats (hunger, happiness, health, sickness) and the Pet Store, but
crawl on the gravel and the glass instead of swimming. Models are built in code (`src/models/critters/`; `crab.ts` builds the crabs and the crayfish) and their
behavior lives in `src/entities/pets/critter.ts` (with `shrimp.ts` and `snail.ts` for what differs; crabs and crayfish use the shrimp class).

**Models and animation.** Each critter is one merged, vertex-colored mesh. Moving parts are tagged with a joint kind (`joint()` in
`models/critters/kit.ts`) and animated in the vertex shader (`jointShader` in `models/critters/index.ts`): 1 walking legs, 2 swimmerets,
3 feelers, 4 a claw lifting and waving from the shoulder, 5 the movable pincer finger (snaps open now and then, then rides the claw),
6 the crayfish tail (lifts and flicks from its base). A builder sets the claw pivot, lift and speed with `claw` in its `CritterParts`:
the pom pom crab waves its pom-poms high and often, the panther crab and the crayfish just shift their claws.

- **Crabs** (`buildCrab`): a wide, flat carapace with a squared front, small teeth on the front corners, a groove on top and a pale rim;
  eyes in sockets on the front edge; three-segment legs (knee up, out, then the foot down) with dark joint bands, front legs reaching
  forward and back legs sweeping back. The panther crab is dark brown with small round yellow spots and a slightly bigger right claw;
  the pom pom crab holds a fluffy pom-pom (a cluster of soft balls) in each claw.
- **Dwarf crayfish** (`buildCrayfish`): built to read clearly apart from the shrimp: a low, broad carapace with a neck groove, a flat
  rostrum, a straight flat tail with side plates and a wide fan, big bumpy claws held forward, sturdy legs splayed out to the sides
  (the front two pairs with tiny pincers) and thick antennae sweeping out to the sides. Striped ones carry two dark stripes down the back.
- Finger tips, feet, rostrums and shell teeth end in rounded caps (`rod` / `bend` in `crab.ts`) so nothing looks needle-sharp.

| Pet | Scientific name | Price | Likes | Bioload | Looks |
| --- | --- | --- | --- | --- | --- |
| Cherry Shrimp | *Neocaridina davidi* | $2.50 (+) | 20–27 °C | 0.25 | Red, Orange Sunkist (+$0.50), Yellow (+$0.50), Blue Dream (+$1.50, rare) |
| Amano Shrimp | *Caridina multidentata* | $4 | 22–27 °C | 0.4 | Clear, speckled, dashed back stripe |
| Bamboo Shrimp | *Atyopsis moluccensis* | $11 | 22–27 °C | 0.8 | Big, tan, fan hands. **Controllable** |
| Vampire Shrimp | *Atya gabonensis* | $14 | 22–27 °C | 0.9 | Big, dark, speckled, fan hands. **Controllable** |
| Ghost Shrimp | *Palaemonetes paludosus* | $1.50 | 20–28 °C | 0.3 | Glass-clear |
| Crystal Shrimp | *Caridina cantonensis* | $6 (+) | 21–25 °C | 0.3 | Crystal Red (red and white bands) or the rarer Crystal Black (+$2, black and white bands). Fussy: its happiness drops when cleanliness is below 75%, and it only breeds above 75% |
| Nerite Snail | *Neritina spp.* | $3.50 (+) | 21–28 °C | 0.35 | Zebra or Tiger (+$0.50) |
| Mystery Snail | *Pomacea spp.* | $6 (+) | 20–27 °C | 0.7 | Gold, Ivory, Blue, Purple. Big. **Controllable** |
| Ramshorn Snail | *Planorbidae* | $1.50 (+) | 20–28 °C | 0.25 | Brown, Red, Pink, Blue |
| Malaysian Trumpet Snail | *Melanoides tuberculata* | $1 | 20–28 °C | 0.25 | Tall cone shell |
| Assassin Snail | *Anentome helena* | $4.50 | 22–28 °C | 0.3 | Yellow and brown spiral bands |
| Bladder & Pond Snail | *Physa & Lymnaea spp.* | $0.80 | 18–26 °C | 0.25 | Thin honey shell |
| Freshwater Pom Pom Crab | *Ptychognathus barbatus* | $7 | 22–28 °C | 0.25 | Fluffy pom-pom claws it waves about. Peaceful with fast fish; may grab slow fry or very small shrimp |
| Panther Crab | *Parathelphusa pantherina* | $14 | 22–28 °C | 0.6 | Big, dark brown with yellow spots, semi-aggressive. Eats snails, shrimp and slow or bottom-dwelling fish. **Controllable** |
| Dwarf Crayfish | *Cambarellus species* | $9 (+) | 18–26 °C | 0.35 | Orange (+$0.50), Brown / Tan, Chocolate (+$0.50), Blue (+$1.50, rare); striped or marbled. May nip slow long-finned fish or baby shrimp. Breeds in a clean tank |

- **Moving about:** they graze the gravel, climb the front and back glass (you see their feet from outside), and
  shrimp take short swims, or swim up to floating food. New pets plop in from the top and sink to the gravel.
- **Basking Platform:** pom pom and panther crabs, dwarf crayfish and mystery and nerite snails sometimes climb the end glass beside a platform, step onto its deck and wander there for 25 to 50 seconds before climbing back down. They only go by day and when not hungry.
- **Clean-up crew:** they scrape algae off the glass (cleanliness goes up), eat leftover food on the gravel, and give a
  little free cleaning by grazing (it counts for less the bigger the tank's capacity). Grazing also keeps their hunger from running out in a healthy tank.
- **Population:** they count toward bioload (babies count less), so a crowd of them can still overcrowd the tank.
- **Breeding:** ramshorn, trumpet and pond snails multiply when the tank is dirty (below 70% clean) or has lots of
  leftover food. Cherry, crystal and ghost shrimp and dwarf crayfish pair up when the tank is clean, warm enough and
  everyone is happy and fed: the female is then **berried**, carrying a clump of eggs under her tail (yellow on cherry
  shrimp, amber on crystals, green on ghost shrimp, brown on crayfish) and fanning them with fast swimmeret beats. The
  eggs darken as the babies develop, and hatch after 3 to 5 minutes into shrimplets that take one parent's look. The
  pet card shows each one's sex, and "Berried" while she carries eggs. Babies start at 40% size and grow up in about
  5 to 6 minutes. Each species has a cap (8 snails,
  10 cherry shrimp) and the tank still has the overall pet limit for its size. A check runs about every 25 seconds.
  Mystery, nerite and assassin snails lay eggs instead (see [Breeding](#breeding)); amano, bamboo and vampire shrimp and
  the crabs don't breed in fresh water.
- **Assassin snails:** about every 40 seconds an assassin snail may eat a pest snail (ramshorn, trumpet or pond),
  smallest first, unless it is full. Nerites and mystery snails are safe. The victim's empty shell sinks to the gravel.
- **Empty shells:** a snail that dies (of neglect, or eaten by an assassin snail) leaves no body. Its empty shell,
  in the snail's own colors, sinks and lies on the gravel. Each shell dirties the water like two poops until you
  scrub it up with the Clean tool for $0.20 (and a little cleanliness).
- **When a shrimp dies** it vanishes in a little puff of bubbles: nothing to remove. But its remains break down
  unseen: cleanliness drops 6 points at once, and for the next 2 minutes the water dirties as fast as with a
  floating dead fish, so algae spreads on the glass. Several dead shrimp stack. A dead shrimp in an older save
  is removed on load.
- **Crabs and crayfish hunt:** the crabs and the dwarf crayfish are `kind: "shrimp"` pets with a `predator` entry in their data.
  About every so often (`tryPredation` in `game/tankLife.ts`) each healthy, grown one that isn't full may go hunting, with its own
  `chance` per check (pom pom 25%, crayfish 20%, panther 50%). What it may catch depends on the species: the **pom pom crab**
  takes growing fry and baby or tiny shrimp; the **panther crab** takes snails (leaving their empty shell), any shrimp and slow or
  bottom-dwelling fish; the **dwarf crayfish** only grabs baby shrimp and *nips* slow long-finned fish (−15 health, −20 happiness, never fatal).
  A catch fills the hunter's hunger by 30 and shows a toast. Other crabs and crayfish are never prey, and the panther crab is a rare store delivery (70% chance).
  The saltwater **peacock mantis shrimp** hunts the same way (45%) and says it *smashed* its catch ([saltwater](saltwater.md)).
- **Mixed-tank rules:** which species bully or hunt which lives in one table, `config/species/interactions.ts`. Every pet's
  stress comes from it (`mixedTank`, applied for all species in `speciesNeeds` in `game/tankLife.ts`), so the info card says why a
  pet is unhappy. The rules: a **betta** stresses every other fish (guppies most) and small shrimp; **tiger barbs** stress
  slow and long-finned fish (axolotl, turtle, betta, guppy, goldfish, dwarf frog most; a gang under five is nastier); **goldfish,
  axolotl and musk turtle** make small shrimp nervous, and the turtle small snails; **angelfish** worry tiny fish (not bettas)
  and small shrimp; an **arowana** (silver, black or Asian) stresses any smaller fish and small shrimp; **bala sharks** make tiny fish a little nervous;
  a **flowerhorn** bullies every other fish (slow and long-finned ones most) except the arowanas and piranha, and unsettles
  shrimp and snails a little; **red piranhas** stress everything but the arowanas (small, slow and long-finned fish most;
  a pack under four is nastier); the **panther crab**, **pom pom crab** and **crayfish** worry the prey they hunt. A pet's
  stress from all of these adds up to at most 0.6 need points. Beyond stress, two behaviors are real: tiger barbs, red
  piranhas and flowerhorns **nip** (`nips` on the species: now and then one chases a fish it stresses and bites once;
  barbs −3 health, −9 happiness, piranhas and flowerhorns −4 health, −10 happiness), and the betta, goldfish, axolotl and musk
  turtle have `predator` data too (betta: baby shrimp; goldfish and axolotl: small shrimp and fry; turtle: snails, small shrimp
  and fry), run by the same `tryPredation` as the crabs. Crabs and crayfish still never eat each other.
- **Controlling them (3D cam):** only the big ones: bamboo shrimp, vampire shrimp, mystery snail and panther crab. Tapping a tiny pet
  shows a message instead. Walk with the joystick and turn with the view. Shrimp swim when you push forward while
  looking up, or boost with a tail flick; snails can't dash (the dash button is hidden). Controlling a pet on the glass drops it to the gravel.
- **Store:** each has its own tank. They are shown a touch bigger than at home so you can see them.

## Everyday behavior, night rest and duckweed

#### Everyday behaviors (all species)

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

#### Duckweed growth

Duckweed is the one plant that grows. Each raft swells from a small patch to full size in about 6 minutes in clean
water (up to about 2.5× slower in dirty water, and 25% faster under the Tank Light). At full size it **buds** a small
new raft nearby (up to 6 rafts, and only while there is a free item slot) and shrinks back a little. With no room to
bud it keeps swelling, up to 1.6× size. Bigger rafts make more oxygen, but when the rafts cover more than about 2
"rafts' worth" of the surface they smother the water's gas exchange (up to −60% surface oxygen), and a toast tells
you to skim it. Keep it in check by:

- **Skimming:** with the Clean tool, brush over a raft. Each pass shrinks it, and a raft that gets too small is removed. It pays a little (see [Money](economy.md#money-allowance)) but doesn't add cleanliness.
- **Fish:** silver dollars (and, less often, goldfish) swim up and nibble it. Each bite shrinks a raft, and one that is
  eaten up disappears.

Raft sizes are saved with the tank.

#### Uprooted plants

A goldfish digging near a plant can dig it up, and a silver dollar nibbling one can chew it loose. The plant lies on its side and makes no oxygen until you tap it with
look mode to replant it.

## Looks, glow and shimmer

### Bettas in depth

A betta is described by a tail type, a color pattern and a color. Variant ids look like `crowntail-koi` or
`halfmoon-butterfly-blue`.

- **Tails** (`bettaTails.ts`): Halfmoon (180° spread) · Crowntail (fringed rays) · Plakat (short-finned) ·
  Veiltail (long and flowing) · Delta (broad fan)
- **Patterns** (`bettaPatterns.ts`): Solid · Marble (irregular splotches) · Butterfly (contrasting band on the outer
  fins) · Koi (orange, black and white patches). Patterned fish are never fixed: each fish has its own random seed
  (saved with it) that decides where Marble and Koi patches fall and where a Butterfly's band starts, how wide it is
  and how wavy its edge is. Solid fish of one color look the same.
- **Solid colors** (15, grouped like real betta lines):
  - Reds: bright red, wine red, copper
  - Blues and greens: royal blue, steel blue, turquoise, green (copper and the steel/turquoise/green shades
    have an iridescent sheen)
  - Neutrals and lights: black (melano), opaque white, pastel
  - Warm and rare: mustard, super yellow, orange, purple, lavender
- **Butterfly:** a body / inner-fin color plus an outer fin band
  - Classic bodies: bright red, royal blue, steel blue, black · Fancy: turquoise, orange, purple, pink, and two-tone
    Mustard Gas (blue body, mustard fins)
  - Band: white, pale yellow, or clear (truly see-through: per-vertex opacity; only fish with a clear band use a
    transparent material)
- **Marble combinations:** blue and white (pale halos around deep blue), red, white and black, black and white
  (panda), iridescent mix (turquoise with green and copper, metallic sheen)

---

### Guppies in depth

A guppy is described by a tail shape, a color pattern and a color. Variant ids look like `lyre-cobra-blue` or
`delta-solid-red`; an unknown or old id (such as the pre-designer `sunset`) falls back to a Red Delta.

- **Tails** (`guppyTails.ts`): Delta (broad triangle) · Fan (wide fan) · Veil (long and flowing) · Double Sword (two
  elongated extensions) · Round (circular) · Lyre (two curved extensions)
- **Patterns** (`guppyPatterns.ts`): Solid · Cobra (reticulated snakeskin chains) · Grass (small fine spots on the tail) ·
  Mosaic (large irregular patches) · Tuxedo (dark coloration over much of the rear body) · Half-black (dark rear half
  contrasting with the front). Cobra, Grass and Mosaic are one of a kind: a per-fish seed (saved with the fish) picks the
  markings. The other patterns look the same for every fish of a color.
- **Colors:** red, blue, yellow/gold, green, purple, black, orange and multicolored (cyan to orange to magenta).
- **Sex:** a female's id ends in `-f` (`delta-solid-red-f`); ids without it, including every guppy saved before
  breeding, are males. Females are longer and deeper-bodied, olive-gray with a pale belly, and have a short, half-clear
  tail that shows only a trace of their line's color and pattern. About 3 in 10 store guppies are female, and they cost
  less ($3.50 plus a little for a rare line).

#### Guppy breeding

- **Mating:** about every 25 seconds, a grown, healthy female (health 60+) with a grown male may fall pregnant (30%
  chance) when the guppies are happy (65+) and fed (40+), the water is 60%+ clean and warm enough, and the tank isn't
  overcrowded. Males court females all the time, swinging round in front of them with fins spread.
- **Pregnancy:** about 4 minutes. Her belly rounds out and a dark gravid spot grows behind it; late on she swims slowly,
  low down near plants. It pauses while she is ill or starving. Saved as `brood` (`t` 0..1 and the father's look).
- **Birth:** 2 to 4 fry. If other grown fish are in the tank, each fry survives with a chance of 40% plus 15% per plant
  (floating duckweed counts by its cover), up to 95%; the toast says how many were eaten. After a brood she rests
  2½ minutes (saved as `rest`). Guppies are capped at 14 in a tank, and the tank's pet limit still applies.
- **Looks:** each of a fry's tail, pattern and color comes from one parent at random (6% chance each of a new one), and
  its sex is 50/50, so breeding turns up looks the store hasn't brought.
- **Fry:** born at 22% size, clear and colorless, hiding in plants (or under duckweed). Colors come in as they grow;
  they are grown in 7 minutes. Every young guppy has a plain, slim, big-eyed young look (a `-y` id, built for the model
  only, never saved) until 70% grown; then it fades over 2½ seconds into its grown look (a male's long tail and colors,
  or a female's deeper body). Thumbnails show a baby as it looks at its age.
- **Time away:** babies keep growing and pregnancies carry on (not while she's ill); a brood that came due is born as
  soon as the tank runs again. Fry count less toward bioload, and crabs and crayfish that eat fry can catch them. Bred guppies are
  marked `bred`, so rehoming them pays the small bred share.

#### Betta females and bubble nests

- **Sex:** a female betta's id ends in `-f` (`halfmoon-solid-red-f`); older ids are males. Whatever her line, a female
  has short rounded fins that thin to clear at the edge, softer colors, a slightly rounder belly and a small white egg
  spot under it. About 1 in 4 store bettas is female, and they cost less. The betta designer has a Sex choice.
- **Getting along:** two males still flare and fight (the "another male" stress note). A male only shows off to a
  female, and females flare at each other but rarely charge; any second betta is a mild stress.
- **Spawning:** a male and a female spawn under a bubble nest he blows at the surface, under floating plants or a
  plant's top leaves if there are any. He guards the 30 to 50 eggs and chases off every fish, the female too. The
  nest hides the eggs from raiders 40% of the time. 2 to 4 fry hatch after 2½ minutes; fry cross both parents' looks
  (tail from either, pattern and color together from one, 5% chance of something new).

### Breeding

Every pet either breeds or its Collection page says why it can't in a home tank. A check runs about every 25 seconds;
a species breeds only when its pets are grown, healthy, happy and fed, the water is clean enough (60%, or 75% for
fussy kinds) and warm enough, and the tank isn't overcrowded. Each species has a cap, the tank's pet limit applies,
and a parent rests afterwards. Config: `breeds` (or `noBreed`) on each species, `BreedDef` in `config/species/types.ts`.

| How | Pets |
| --- | --- |
| **Live young** (`livebearer`) | Fancy guppy (see [Guppy breeding](#guppy-breeding)); seahorse, where the **male** carries the young: his brood pouch swells over 5 minutes, then he gives birth |
| **Egg scatterers** (`plants`, `floaters`) | Neon and glow tetras, tiger barb, goldfish, silver dollar and axolotl scatter eggs among plants; kuhli loaches and dwarf frogs under floating plants. No parent cares for them |
| **Bubble nest** (`surface`) | Betta: the male builds it and guards the eggs |
| **Guarding pairs** (`flat`, `cave`, `gravel`, `anemone`) | Angelfish and flowerhorn (both parents, on a flat leaf, stone or the glass); royal gramma, blenny (in a cave), damselfish (on a flat surface) and red piranha (a pit in the gravel), guarded by the male; clownfish beside their anemone, guarded by both (any two clownfish can pair) |
| **Snail eggs** | Mystery snail: a pink clutch on the glass **above** the water; the babies drop in. Nerite: single white eggs on the glass and decor that never hatch in fresh water and wear away in about 15 minutes. Assassin snail: a few single eggs on the glass |
| **Turtle eggs** (`deck`) | Musk turtle: only on a Basking Platform (without one she drops the eggs in the water, where they can't hatch). They hatch after 10 minutes |
| **Berried females** (`berried`) | Cherry, crystal and ghost shrimp and dwarf crayfish: a pair mates, and she carries her eggs under her tail until they hatch (see [Shrimp & snails](#shrimp--snails)) |
| **Clones** | Ramshorn, trumpet and pond snails just add babies when the tank is dirty |
| **Doesn't breed** | Arowanas (mouthbrooders that need ponds), bala shark (farm-bred with hormones), amano, bamboo and vampire shrimp and the freshwater crabs (larvae need brackish water or the sea), and the open-water spawners: tangs, butterflyfish, wrasse, puffer, lionfish, peppermint shrimp, mantis shrimp and sea stars |

- **Sex:** guppies and bettas carry it in the look; every other species that pairs gets it from its seed (`seedSex`),
  shown on the pet card.
- **Spawning:** the pair circles the spot for a few seconds, then the eggs are there: small instanced eggs that darken
  as they develop (`models/eggs.ts`, `systems/eggs.ts`), saved in `env.eggs`.
- **Raiders:** grown tank mates swim over now and then to eat eggs (not their own). Eggs among plants are hidden by
  cover (as for guppy fry). Guarding parents hover by the clutch and chase off anything that comes close.
- **Clean tool:** scrubbing over a clutch removes it (for nerite eggs, or a clutch you don't want).
- **Hatching:** as many young as there is room for (the species' `brood`) come out at the clutch, or drop into the
  water from above it, at 20 to 35% size, and grow up over 5 to 15 minutes.
- **Young:** fish fry are see-through and colorless at first; dwarf frogs start as **tadpoles** (a round body and a
  rippling tail fin, built for the model only as a `~tadpole` look) and turn into frogs at 70% grown.
- **Time away:** eggs keep developing, pregnancies carry on and young keep growing; anything that came due happens as
  soon as the tank runs again.

### African dwarf frog looks

Each store frog is an individual: a **body color** (Olive, Brown, Gray, Light Tan, Olive-Gray, Dark Brown) × a **pattern** (Dark Spotted, Mottled, Light Mottled, Pale Ventral), plus a rare **Albino** (+$3). Color follows the body region: back (olive / dark brown / gray-brown), tan-brown-gray sides, head, cream / beige / pale-yellow belly, arms and legs, pale tan translucent webbed feet, and dark brown to black spots, with fine pale granules for the bumpy skin. Defined in `DWARF_COLORS` / `DWARF_PATTERNS` (`config/species/fish/dwarfFrog.ts`) and painted in `models/fish/rigs/dwarfFrog.ts`.

### Axolotl looks

Five colors, picked at random when the store restocks: Wild Type, Leucistic, Golden Albino (+$5), Melanoid (+$5) and Copper (+$15). Defined in `AXOLOTL_COLORS` (`config/species/fish/axolotl.ts`) and built as a hand rig in `models/fish/rigs/axolotl.ts`, whose tail, gills and little legs sway with how fast it swims.

### Glow tetra colors

Six colors (`GLOW_COLORS` in `config/species/fish/glowTetra.ts`): red, blue, green, orange, purple and pink. The design (`models/fish/designs/glowTetra.ts`) paints a saturated body with a light-hot belly and a glowing flank line.

### Glow and shimmer

Two optional effects on a `FishDesign` (`models/fish/kit.ts`), done in the fish fragment shader (`models/fish/swimMaterial.ts`). Both read `fishFx`, a pair of shared uniforms that `main.ts` updates every frame: how brightly the Tank Light shines (0 to 1, after duckweed shade), how strongly it shines blue and the clock.

- **`glow`** (glow tetras, 1): the body color lights itself. A little shows all the time and much more under the Tank Light, with a slow pulse along the body. **Under blue light they fluoresce:** with Lv 3 Moonlight, or a blue or violet Lv 2 color, the body gives off its own pure color whatever the lamp's color (a red fish burns red under blue). `blueLight()` in `systems/environment.ts` says how blue a color is: teal counts a little, white and warm colors not at all.
- **`shine`** (silver dollar 1, silver arowana 0.8, black arowana 0.6, Asian arowana 0.55, neon tetra 0.55, silver and zebra angelfish 0.5, other angelfish 0.2): drifting, mirror-like glints and brighter edges that sweep along the flank. They show **only under the Tank Light** (no light, no shimmer).

**Glow tetras glow in the dark.** The night tint is a multiply layer over the whole 3D view, so a fish can't get brighter than it allows from inside the scene. Instead `systems/fishGlow.ts` (`FishGlow`) draws the living glow tetras a second time on their own (flat colors on black, camera layer 1) and lays that picture, blurred a little, above the tint with `mix-blend-mode: screen` (`.fish-glow` in `styles.css`), so each glow has the shape of its fish. Its strength is the night amount times how little the Tank Light is shining, so it fades away when a white light comes on (the shader glow takes over) and by day; under a blue light a fainter glow stays at night. It is hidden in the Pet Store.
