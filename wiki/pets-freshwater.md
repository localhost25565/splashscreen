# Freshwater pets

[← Wiki index](README.md) · [All pets](pets.md) · [Saltwater pets](pets-saltwater.md)

## Fish

| Fish | Scientific name | Price | Likes | Bioload |
| --- | --- | --- | --- | --- |
| Betta | *Betta splendens* | $12 | 24–29 °C | 1 |
| Fancy Guppy | *Poecilia reticulata* | $6 | 22–28 °C | 0.6 |
| Neon Tetra | *Paracheirodon innesi* | $4 | 21–27 °C | 0.4 |
| Fancy Goldfish | *Carassius auratus* | $15 | 18–24 °C | 2 |
| Kuhli Loach | *Pangio kuhlii* | $7 | 24–30 °C | 0.5 |
| Glow Tetra | *Gymnocorymbus ternetzi* | $6 | 21–27 °C | 0.5 |
| Tiger Barb | *Puntigrus tetrazona* | $6 | 22–27 °C | 0.6 |
| Axolotl | *Ambystoma mexicanum* | $35 (+) | 14–21 °C | 1.4 |
| Silver Dollar | *Metynnis argenteus* | $9 | 22–28 °C | 1.2 |
| African Dwarf Frog | *Hymenochirus boettgeri* | $8 (+) | 22–28 °C | 0.4 |
| Common Musk Turtle | *Sternotherus odoratus* | $18 | 20–28 °C | 1.1 |
| Freshwater Angelfish | *Pterophyllum scalare* | $18 (+) | 24–29 °C | 1.3 |
| Silver Arowana | *Osteoglossum bicirrhosum* | $35 (+) | 24–30 °C | 2.4 |
| Black Arowana | *Osteoglossum ferreirai* | $50 (+) | 24–30 °C | 2.2 |
| Asian Arowana | *Scleropages formosus* | $45 (+) | 24–30 °C | 2.4 |
| Red Piranha | *Pygocentrus nattereri* | $22 | 24–28 °C | 1.4 |
| Flowerhorn | Cichlid hybrid | $30 (+) | 25–30 °C | 1.8 |
| Bala Shark | *Balantiocheilos melanopterus* | $11 | 22–28 °C | 1.1 |

**Sizes** are the real ones, in the same scale as the tank (10 cm is one world unit). Typical grown lengths, nose to tail
tip: silver arowana 60 cm, black arowana 55 cm and Asian arowana 50 cm (young ones: a grown arowana couldn't turn round in
these tanks); red piranha, bala shark and flowerhorn 30 cm; axolotl 23 cm; fancy goldfish, silver dollar and angelfish 15 cm;
musk turtle 11 cm (its shell); kuhli loach 9 cm; betta 6.5 cm; tiger barb and dwarf frog 6 cm (the frog from snout to rump);
glow tetra 5.5 cm; fancy guppy and neon tetra 3.5 cm. Shrimp run from 3 cm (cherry, crystal) to 13 cm (vampire), the dwarf
crayfish is 4 cm, and the pom pom and panther crabs 2 and 5 cm across the shell. The swan mussel is 12 cm long and the
triangle sail mussel 15 cm. Each pet is drawn 15% smaller to 15%
bigger than its kind's typical length, and the pet's profile shows its size in centimeters. The
[Real sizes](real-sizes.md) page has the full table. The lengths live in `config/species/lengths.ts`; the `size` value in a
species' own file is only its weight in the rules (who can eat whom, waste).

**Models** are realistic and built in code from the real animal: its outline and anatomy, scales, fin rays, skin and shell
(see [Art style](../README.md#art-style)). Most species come in a few fixed looks. In bettas and guppies the tail, pattern
and color mix freely, and many of them are one of a kind (see [Looks](#looks-glow-and-shimmer)). Glow tetras glow in the dark, and most fish glint
under the Tank Light, silver dollars, bala sharks and silver arowanas most (see [Glow and shimmer](#glow-and-shimmer)).

## Tank size

The smallest tank each species is sold for and happy in (see [Tank size](pets.md#tank-size)).

| Sold for | Happy in | Species |
| --- | --- | --- |
| any tank | 5 gal Bowl | betta, fancy guppy, cherry, crystal and ghost shrimp, Thai micro crab, every freshwater snail |
| any tank | 15 gal | African dwarf frog, Amano shrimp, pom pom crab, dwarf crayfish |
| 15 gal | 15 gal | neon tetra, glow tetra, bamboo shrimp, swan mussel, vampire crab, poison dart frog |
| 15 gal | 40 gal | tiger barb, fancy goldfish, kuhli loach, vampire shrimp, panther crab |
| 40 gal | 40 gal | axolotl, musk turtle, freshwater angelfish, triangle sail mussel |
| 40 gal | 125 gal | silver dollar, red piranha, bala shark, flowerhorn |
| 125 gal | 125 gal | silver arowana, black arowana, Asian arowana |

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
| **Axolotl** | Rare in the store. Slow, gentle, loves cool water. It would rather walk than swim: most of the time it strolls along the bottom on its little legs and then lies still for a while, sometimes it glides through the middle of the tank, and every minute or two it swims up on a slant for a gulp of air. **Only eats pellets**: it ignores flakes. Seven color morphs: Wild Type, Leucistic, Albino, Golden Albino, Melanoid, Copper and GFP (the last five cost extra; see [Axolotl looks](#axolotl-looks)). | Cool water (14–21 °C, so a chiller helps), pellets, some plants. Tiger barbs stress it badly (they nip its gills); a betta stresses it too. |
| **Silver Dollar** | Peaceful shoaler: swims in a school like the tetras, cruising the middle of the tank. Every 25–50 s it swims to a plant and nibbles it for about 6 seconds (leaf bits drift off, now and then it leaves a little waste, and about 1 bite in 25 chews the plant loose; tap it to replant, like a goldfish dig). | A school of 3 or more silver dollars, and an uncrowded tank. |
| **Freshwater Angelfish** | Rare in the store. A tall, kite-shaped silver cichlid with black bars and long trailing fins. Six colors: Silver, Zebra (+$2), Gold (+$3), Blue (+$5), Marble (+$4) and the rare Koi (+$8). It glides slowly through the middle of the tank, never darting. | Warm water (24–29 °C), at least 2 plants to glide between and an uncrowded tank. Tiny fish (tetras, guppies, dwarf frogs) and small shrimp make poor tank mates: it stresses them. |
| **Silver Arowana** | Rare in the store. A long, tapering surface cruiser from South America with big metallic silver scales (darker olive-gray along the back, pale below), an upturned mouth, two chin barbels and very long dorsal and anal fins running back into a small tail. Its gray fins warm to red-orange toward the tail, and under the Tank Light the scales and long fins shimmer pink, green and pale blue. It patrols the top of the tank. Looks: Silver, Albino (+$20, cream with pink-red eyes), Snow White (+$30, leucistic: nearly white with dark eyes) and the rare Platinum (+$65, bright metallic white with the strongest shimmer). | Plenty of room: it is unhappy once the tank passes 70% full. Fish smaller than a goldfish and small shrimp are stressed by it. |
| **Black Arowana** | Rarer in the store. The silver arowana's close cousin from the Rio Negro, in the same genus and with the same long, tapering body and fins, a little smaller: deep charcoal with dark fins and a more even color than the silver, its scales catching metallic highlights. Each fish is a little darker or lighter than the next. Looks: Dark Charcoal (silver highlights), Blue Iridescent (+$10), Purple Iridescent (+$15) and the lighter, more metallic Silver-Grey. It patrols the top of the tank. | As the silver arowana: plenty of room (unhappy past 70% full); fish smaller than a goldfish and small shrimp are stressed by it. |
| **Asian Arowana** | Rarer in the store. A different species and genus from the silver arowana: the Southeast Asian "dragon fish", deeper-bodied, with five rows of huge colored-rimmed scales, shorter fins set far back and a big rounded tail. Comes in Green (greenish silver, scales rimmed in dark olive), Red Tail Golden (+$10: gold below the top rows, red-orange fins and tail), Highback Golden (+$15: gold up to the top row, the ridge and lowest rows darker), Crossback Golden (+$25: bright gold right across the back) and the rare Super Red (+$30: deep red scales, fins, tail and gill covers). It patrols the top of the tank. | As the silver arowana: plenty of room (unhappy past 70% full); fish smaller than a goldfish and small shrimp are stressed by it. |
| **Red Piranha** | Rare in the store. A deep, heavy-headed silver shoaler glittering with fine scales, with a red throat and belly, red-tinged eyes, a brassy cheek and a strong lower jaw that juts out, the tips of its teeth showing. Cruises the middle of the tank in a pack, faster than most. **A fin nipper**: now and then it picks a tank mate it stresses and chases it, biting once (4 health, 10 happiness). | A school of 4 or more piranhas, warm water (24–28 °C) and an uncrowded tank (unhappy past 80% full). Stresses every other fish except the arowanas (small, slow and long-finned ones most), and shrimp and snails a little. |
| **Flowerhorn** | Rare in the store. A bold, hump-headed cichlid hybrid with black flower-like blotches and blue-green spangles. Looks: Red Dragon, Golden (+$5) and the rare Pearl (+$12). **Territorial**: it chases and nips tank mates (4 health, 10 happiness a bite). | A roomy tank (unhappy past 65% full), warm water (25–30 °C) and no other flowerhorns. Stresses every other fish except the arowanas and piranha, and shrimp and snails a little. |
| **Bala Shark** | Fast, flashy shoaler that streaks through the middle and upper tank in a school, a silver torpedo with big eyes and black-edged fins. Not a real shark. | A school of 3 or more, and an uncrowded tank (unhappy past 80% full). Tiny fish (size 0.8 or less) are nervous around it. |
| **Common Musk Turtle** | Small, bottom-walking turtle (Sternotherus species) that plods along the gravel on its feet, pushes off now and then to paddle through open water, rests for long spells and only rarely floats up to rest near the surface. **Land requirement:** it rarely leaves the water. A small haul-out spot or a submerged branch near the surface is recommended for resting and UV exposure, but many individuals go months without fully exiting the water, so the game never makes it leave the tank. **Basking Platform:** with one in the tank, the turtle often (about 4 in 10 wanders) swims to the foot of the ramp, walks up it and rests on the deck for 25 to 60 seconds, mostly out of the water, before it walks back down. By day only, though one already on its way up at dusk stays the night on the deck. There is room for one at a time, so several turtles take turns, and a turtle that has just basked waits a minute or two before it climbs up again. | Plants and cover to hide in; tiger barbs nip at it. |
| **African Dwarf Frog** | Gentle, fully aquatic frog that kick-glides around the bottom. Nocturnal: it dozes by day (lying right on the gravel, floating at the surface or sheltering under a Basking Platform; two rests in three by day, about one in seven at night) and is busier at night. It swims in kicks, with a glide after each. Every minute or so it swims up to gulp air, and now and then it noses slowly along the gravel sniffing for food. | Plants to rest on, and 2 or more dwarf frogs. |
| **Kuhli Loach** | Shy, slinky bottom dweller that wriggles along the gravel and between plants. | Plants to hide in, and 3 or more kuhli loaches. |
| **Fancy Goldfish** | Messy bottom-feeder: pecks the gravel (kicks up sand), leaves extra waste, eats more, and sometimes digs up a plant. | An uncrowded tank, and cool water. |

### Needs and happiness

What each freshwater species takes off its [needs score](pets.md#happiness-and-needs). The amounts for bullies and
hunters come from the [mixed-tank rules](pets.md#mixed-tank-rules), and a tank smaller than a pet is happy in
[cramps it](#tank-size).

- **Betta:** −0.4 with no plants, −0.4 if another male betta is in the tank (females don't count), −0.15 with any other betta.
- **Guppy:** −0.3 with no plants, −0.35 if any betta is in the tank.
- **Tetra:** drops to 0.3 if alone, 0.65 with only two tetras, and −0.2 if any betta is in the tank.
- **Goldfish:** falls as the tank gets crowded past 85% of capacity, and −0.2 if any betta is in the tank.
- **Silver dollar:** drops to 0.35 if alone, 0.7 with only two, and falls as the tank gets crowded past 85% of capacity.
- **Kuhli loach:** −0.4 with fewer than 3 kuhli loaches, −0.25 with no plants.
- **Common musk turtle:** −0.2 with no plants, about −0.3 with tiger barbs (more if there are fewer than 5).
- **African dwarf frog:** −0.35 without another dwarf frog, −0.25 with no plants.
- **Glow tetra:** drops to 0.3 if alone, 0.65 with only two glow tetras, −0.2 if any betta is in the tank, −0.15 if any tiger barb is.
- **Tiger barb:** drops to 0.35 with fewer than 3 barbs, 0.7 with 3 or 4 (it wants 5 or more), and −0.2 if any betta is in the tank.
- **Axolotl:** about −0.4 if any tiger barb is in the tank (more if there are fewer than 5), −0.2 for a betta, −0.15 with no plants.
- **Freshwater angelfish:** −0.35 with fewer than 2 plants, and falls as the tank gets crowded past 80% of capacity.
- **Red piranha:** drops to 0.35 if alone, 0.7 with 2 or 3 (it wants 4 or more), and falls as the tank gets crowded past 80% of capacity.
- **Flowerhorn:** drops to 0.4 if there is another flowerhorn, and falls as the tank gets crowded past 65% of capacity.
- **Bala shark:** drops to 0.35 if alone, 0.7 with only two (it wants 3 or more), and falls as the tank gets crowded past 80% of capacity.
- **Silver, black and Asian arowana:** falls as the tank gets crowded past 70% of capacity.
- **Crystal shrimp (red or black):** falls as cleanliness drops below 75% (up to −0.6).
- **Swan and triangle sail mussels:** drop to 0.5 when the water is under 50% clean.
- **Thai micro crab:** drops to 0.65 with no plants, 0.85 with only one.
- **Vampire crab:** drops to 0.3 with no dry land, 0.4 with no water to dip into, 0.6 in air under 75%, 0.8 with little land (under a
  fifth of the floor) and 0.85 with no plants.
- **Poison dart frog:** drops to 0.3 with no dry land, 0.4 in air under 70%, 0.75 in air under 80%, 0.7 with land on under 30% of the floor and
  0.8 with no plants.

## Shrimp, snails and crabs

#### Shrimp & snails

Shrimp, snails, crabs and crayfish are pets too. They share the fish stats (hunger, happiness, health, sickness) and the Shop, but
crawl on the gravel and the glass instead of swimming. Models are built in code (`src/models/critters/`: `freshwaterShrimp.ts` all six shrimp,
`crab.ts` the four crabs, `crayfish.ts`, `nerite.ts` the nerite, `freshwaterSnail.ts` the other snails on the coiled shells of `coil.ts`, and `snail.ts` the empty shells) and their
behavior lives in `src/entities/pets/critter.ts` (with `shrimp.ts` and `snail.ts` for what differs; crabs and crayfish use the shrimp class).

**Shrimp on plants, wood and stone.** Grazing on the film that grows on everything is most of what small shrimp do in life, so by day
cherry, crystal, ghost and Amano shrimp keep swimming over to a plant, a stone, wood or an ornament (mode `on` in `critter.ts`). They hold on to
its real surface (`systems/pickSpots.ts`), sway with the leaf, pick at one point and shuffle to the next. They go for hair algae first, like to
graze near each other, and babies keep to the plants. On the bottom they often head for droppings and old food. Bamboo and vampire shrimp
(`perch: "fans"`) look for a high seat on wood or stone and sit there for a minute or two with their fans open. Food, nightfall or a knock on the glass brings them down.

**No two alike.** Every shrimp's markings come from its own seed (`ownMarks()` in `models/critters/index.ts`, drawn by `crMarks()` in `skin.ts`),
so they are different on each and never change on the same one. Crystal shrimp run from broad color with thin white to nearly all white, with whole,
broken or round middle bands; an Amano's dots, a bamboo shrimp's stripes, a vampire shrimp's marbling and a cherry shrimp's depth of color vary too.

**Molting.** All six shrimp outgrow their shell: a grown one every 15 to 25 minutes, a young one every 4 to 7. It arches and strains for a few
seconds, flicks backward out of the old shell, then hides for over a minute while the new one hardens. It waits with this while it is ill, hungry,
frightened or carrying eggs, and at night. The empty shell (`systems/molts.ts`) lies there clear and split behind the head; cherry, crystal, ghost
and Amano shrimp come and eat it, as they do in life for the minerals in it. What they leave falls to pieces in about four minutes, and the
vacuum takes it up. It never fouls the water, isn't saved and pays nothing.

**Models and animation.** A shrimp, crab or crayfish is one merged mesh (a berried female's eggs are a second); a snail is a few, so its soft body can
pull into the shell. Shells, legs and claws are skins stretched over rings (`models/critters/loft.ts`), and each part is tagged with what it
is made of (`made()` in `models/critters/skin.ts`: shell, clear shell, crust, hair, fluff and so on), which the shader finishes pixel by pixel, markings too.
Moving parts are tagged with a joint kind (`joint()` in
`models/critters/kit.ts`) and animated in the vertex shader (`jointShader` in `models/critters/index.ts`): 1 walking legs, 2 swimmerets,
3 feelers, 4 a claw lifting and waving from the shoulder, 5 the movable pincer finger (snaps open now and then, then rides the claw),
6 the crayfish tail (lifts and flicks from its base), 9 a small shrimp's feeding claws (dabbing at the ground in turn), 10 a filter feeder's hand
(holds its fan of hairs open in the current, then folds it and wipes it at the mouth), 12 a crab's legs (stepping sideways). 7 and 8 are the
[mantis shrimp's](pets-saltwater.md) eyes and clubs. A builder sets the claw pivot, lift and speed with `claw` in its `CritterParts`:
the pom pom crab waves its tufts high and often, the panther crab and the crayfish just shift their claws.

- **Shrimp** (`buildFreshwaterShrimp`): one builder, shaped by each kind's own measurements: a smooth carapace with a toothed beak,
  a humped tail of six overlapping plates with a fan of five blades, stalked eyes, two pairs of claws, three pairs of walking legs,
  a row of swimming paddles and feelers. The ghost shrimp is glass-clear with its insides showing; the bamboo and vampire shrimp hold
  fans of hair into the current instead of claws.
- **Crabs** (`buildCrab`): a wide, flat carapace with a squared front, small teeth on the front corners and furrows on top; eyes on short
  stalks in sockets on the front edge; long jointed legs that rise to a high knee and come down to a point. The panther crab is a sandy
  cream with dark brown leopard spots, long legs and a bigger right claw; the pom pom crab is small, mottled olive-brown, with a tuft of fluff on each claw.
- **Dwarf crayfish** (`buildCrayfish`): a long shell with a neck furrow and a flat, spined beak, a broad tail of six pointed plates with a
  wide fan, slim claws held out in front, four pairs of walking legs (the first two with tiny pincers) and feelers that sweep out and
  back. Striped ones carry two dark lines down each side; marbled ones are mottled all over.
- **Nerite snail** (`buildNerite`): a glazed half-dome of a shell with its worn spire low at the back and stripes that fan out from it
  to the lip, on a broad gray foot with two hair-thin feelers.

| Pet | Scientific name | Price | Likes | Bioload | Looks |
| --- | --- | --- | --- | --- | --- |
| Cherry Shrimp | *Neocaridina davidi* | $2.50 (+) | 20–27 °C | 0.25 | Red, Orange Sunkist (+$0.50), Yellow (+$0.50), Blue Dream (+$1.50, rare) |
| Amano Shrimp | *Caridina multidentata* | $4 | 22–27 °C | 0.4 | Half-clear, with rows of red-brown dots along its sides and a pale line down the back |
| Bamboo Shrimp | *Atyopsis moluccensis* | $11 | 22–27 °C | 0.8 | Big, brown with darker stripes and a pale line down the back, fan hands. |
| Vampire Shrimp | *Atya gabonensis* | $14 | 22–27 °C | 0.9 | The biggest shrimp: gray with pale marbling, a ridged, pitted shell and thick legs, fan hands. |
| Ghost Shrimp | *Palaemonetes paludosus* | $1.50 | 20–28 °C | 0.3 | Glass-clear, its insides showing, with an orange spot on the tail fan |
| Crystal Shrimp | *Caridina cantonensis* | $6 (+) | 21–25 °C | 0.3 | Crystal Red (red and white bands) or the rarer Crystal Black (+$2, black and white bands). Fussy: its happiness drops when cleanliness is below 75%, and it only breeds above 75% |
| Nerite Snail | *Neritina spp.* | $3.50 (+) | 21–28 °C | 0.35 | Zebra or Tiger (+$0.50) |
| Mystery Snail | *Pomacea spp.* | $6 (+) | 20–27 °C | 0.7 | Gold, Ivory, Blue, Purple. Big. |
| Ramshorn Snail | *Planorbidae* | $1.50 (+) | 20–28 °C | 0.25 | Brown, Red, Pink, Blue |
| Malaysian Trumpet Snail | *Melanoides tuberculata* | $1 | 20–28 °C | 0.25 | Tall cone shell |
| Assassin Snail | *Anentome helena* | $4.50 | 22–28 °C | 0.3 | Yellow and brown spiral bands |
| Bladder & Pond Snail | *Physa & Lymnaea spp.* | $0.80 | 18–26 °C | 0.25 | Thin honey shell |
| Freshwater Pom Pom Crab | *Ptychognathus barbatus* | $7 | 22–28 °C | 0.25 | Small, mottled olive-brown, with a tuft of fluff on each claw that it waves about. Peaceful with fast fish; may grab slow fry or very small shrimp |
| Panther Crab | *Parathelphusa pantherina* | $14 | 22–28 °C | 0.6 | Big, cream with dark leopard spots, semi-aggressive. Eats snails, shrimp and slow or bottom-dwelling fish. |
| Vampire Crab | *Geosesarma dennerle* | $9 | 22–28 °C | 0.25 | A land crab: violet in front, cream behind, yellow eyes, 1.6 cm. Needs land, water and damp air. Sold for the Small Tank up. See [Land and shore](tank-simulation.md#land-and-shore) |
| Thai Micro Crab | *Limnopilos naiyanetri* | $3.50 | 22–28 °C | 0.1 | Fully aquatic, 1 cm, sandy, on long hairy legs. Shy (wants 2 plants), peaceful, easily eaten. Doesn't breed |
| Dwarf Crayfish | *Cambarellus species* | $9 (+) | 18–26 °C | 0.35 | Orange (+$0.50), Brown / Tan, Chocolate (+$0.50), Blue (+$1.50, rare); striped or marbled. May nip slow long-finned fish or baby shrimp. Breeds in a clean tank |
| Poison Dart Frog | *Dendrobates tinctorius* | $25 (+) | 22–27 °C | 0.5 | Azure, Cobalt (+$3) or Citronella (+$5). Lives on land and hunts springtails and ants; not a shrimp or snail, but listed here with the land pets. Doesn't breed. See [Land and shore](tank-simulation.md#land-and-shore) |
| Swan Mussel | *Anodonta cygnea* | $14 (+) | 14–24 °C | 0.6 | Olive or Amber (+$1.50). A big pond mussel standing front end down in the gravel, siphons showing; now and then ploughs slowly about on its pale foot (reach, anchor, pull). Grows small baroque pearls ([pearls](pearls.md)) |
| Triangle Sail Mussel | *Hyriopsis cumingii* | $22 (+) | 18–28 °C | 0.8 | Brown or Jade (+$2), a tall sail along its back. Medium tank. Rare. Grows big pink, peach and lavender pearls ([pearls](pearls.md)) |

- **Moving about:** they graze the gravel, climb the front and back glass (you see their feet from outside), and
  shrimp take short swims, or swim up to floating food. New pets plop in from the top and sink to the gravel.
- **Crabs walk sideways:** the pom pom and panther crabs lead with whichever side is nearer to where they are going, change
  course without turning round and come up beside their food (`sideways` in their `crawl` data). The crayfish walks forward.
- **The dart frog:** the Poison Dart Frog walks, hops and hunts springtails and ants on the land (see
  [Land and shore](tank-simulation.md#land-and-shore)). It is on the Shop's amphibian shelf in three looks: Azure $25,
  Cobalt $28, Citronella $30; 15 gal or more, 22–27 °C.
- **The land crab:** the vampire crab walks over the shaped ground, stones and wood, mostly above the water, and
  goes into the shallows to wet its gills; one under deep water heads for land. It is about by day and night, and doesn't
  climb the glass or swim. A grown one digs a **burrow** in bare soil or sand above the water (not in gravel, under items or by the glass): it goes
  down, comes up with one lump of mud held in front of it, carries it a little way off on the side toward the water and sets it down, 36 times over,
  with breaks. Lumps make a heap, and a ring of mud grows round the hole. Afterwards it rests in there, looks out of the door and bolts
  down it when frightened. The burrow is only looks and a place to hide: the shape of the ground never changes, and no soil is used up. (The loose crumbs on top are moved aside, and come back with the burrow gone.) It is saved with the tank
  (`env.burrows`), and is gone when you reshape the ground there, flood it or put something on it, or after the crab has been away for 15 minutes
  (`config/burrows.ts`, `systems/burrows.ts`). Females carry their eggs under the folded tail; the young are tiny crabs.
- **Basking Platform:** pom pom and panther crabs, dwarf crayfish and mystery and nerite snails sometimes climb the end glass beside a platform, step onto its deck and wander there for 25 to 50 seconds before climbing back down. They only go by day and when not hungry (over 60% full). The vampire crab uses it too, by night as well, and heads for it far more often when it is under deep water.
- **Clean-up crew:** they scrape algae off the glass (cleanliness goes up), eat leftover food on the gravel, and give a
  little free cleaning by grazing (it counts for less the bigger the tank's capacity). Grazing also keeps their hunger from running out in a healthy tank.
- **Population:** they count toward bioload (babies count less), so a crowd of them can still overcrowd the tank.
- **Breeding:** ramshorn, trumpet and pond snails multiply when the tank is dirty (below 70% clean) or has lots of
  leftover food. Cherry, crystal and ghost shrimp and dwarf crayfish pair up when the tank is clean, warm enough and
  everyone is happy and fed: the female is then **berried**, carrying a clump of eggs under her tail (yellow on cherry
  shrimp, amber on crystals, green on ghost shrimp, brown on crayfish) and fanning them with fast swimmeret beats. The
  eggs darken as the babies develop, and hatch after 3 to 5 minutes into shrimplets that take one parent's look. The
  pet card shows each one's sex, and "Berried" while she carries eggs. Babies start at 40% size and grow up in about
  5 to 6 minutes. The vampire crab does the same on its shore, more slowly: its eggs take
  about 7 minutes to hatch and the young 10 to grow up, and it wants the water 70% clean. Each species has a cap (8 of each pest snail, 10 cherry or crystal shrimp, 8 ghost shrimp, 8 crayfish, 8 vampire crabs) and the tank still has
  the overall pet limit for its size. A check runs about every 25 seconds. Mystery, nerite and assassin snails lay eggs
  instead (see [Breeding](pets.md#breeding)); amano, bamboo and vampire shrimp and the pom pom, panther and Thai micro crabs don't breed here.
- **Assassin snails:** about every 40 seconds an assassin snail may eat a pest snail (ramshorn, trumpet or pond),
  smallest first, unless it is full. Nerites and mystery snails are safe. The victim's empty shell sinks to the gravel.
- **Empty shells:** a snail that dies (of neglect, or eaten by an assassin snail) leaves no body. Its empty shell,
  in the snail's own colors, sinks and lies on the gravel. Each shell dirties the water like two poops until you
  pick it up with the Vacuum for $0.20 (and a little cleanliness).
- **When a shrimp dies** it vanishes in a little puff of bubbles: nothing to remove. But its remains break down
  unseen: cleanliness drops 6 points at once, and for the next 2 minutes the water dirties as fast as with a
  floating dead fish, so algae spreads on the glass. Several dead shrimp stack. A dead shrimp in an older save
  is removed on load.
- **Crabs and crayfish hunt:** the crabs (but not the peaceful Thai micro crab) and the dwarf crayfish are `kind: "shrimp"` pets with a `predator` entry in their data.
  About every 40 seconds (`tryPredation` in `game/tankLife.ts`) each healthy, grown one that isn't full may go hunting, with its own
  `chance` per check (pom pom 25%, crayfish 20%, panther 50%, vampire crab 12%). What it may catch depends on the species: the **pom pom crab**
  takes growing fry and baby or tiny shrimp; the **panther crab** takes snails (leaving their empty shell), any shrimp and slow or
  bottom-dwelling fish; the **vampire crab** takes baby shrimp; the **dwarf crayfish** only grabs baby shrimp and *nips* slow long-finned fish (−15 health, −20 happiness, never fatal).
  A catch fills the hunter's hunger by 30 and shows a toast. Other crabs and crayfish are never prey, and the panther crab is rare in the store.
- **Playing them (Play mode):** every one can be played. Walk with the joystick or keys and turn with the view. Shrimp swim when you push forward while
  looking up, or boost with a tail flick; snails can't dash (the action button is hidden). A mussel ploughs along on its foot, very slowly; the pearl
  oyster stays where it is anchored. Both can **Shut** (`Space` or the action button): the shell claps to and gapes again after a few seconds,
  at no cost in hunger, and startles pets close by: fish dart off, crawlers go on their guard and other shellfish clap shut too. Pets that can climb keep to the front or back glass when you take them over there: turning steers them sideways, and
  turning round or looking up and down takes them down or up. Walking on into that glass climbs it from the gravel. A dash peels a shrimp off. One on a
  Basking Platform drops to the gravel, one on a plant lets go and one in its burrow comes out. The dart frog hops instead of dashing, and snaps up prey right in front of it.

## Duckweed growth

[Other plants](tank-simulation.md#living-plants) grow bigger. Duckweed spreads leaf by leaf: a raft gains or loses little plants at its edge, and every leaf keeps its
real size (`raft()` in `models/plants/duckweed.ts`). Each raft swells from a small patch to full size in about 6 minutes in clean
water (up to about 2.5× slower in dirty water, and 25% faster under the Tank Light). At full size it **buds** a small
new raft nearby (up to 6 rafts, and only while there is a free item slot) and shrinks back a little. With no room to
bud it keeps swelling, up to 1.6× size. Bigger rafts make more oxygen, but when the rafts cover more than about 2
"rafts' worth" of the surface they smother the water's gas exchange (up to −60% surface oxygen), and a toast tells
you to scoop some out. Keep it in check by:

- **The net:** buy the Aquarium Net (Shop → Tools) and sweep it through a raft. The raft shrinks as you scoop, and one
  that gets too small is gone. It pays a little (see [Money](economy.md#money)) but doesn't add cleanliness. The Sponge and Vacuum
  leave duckweed alone.
- **Decorate:** pick a raft and **Store** it.
- **Fish:** silver dollars (and, less often, goldfish) swim up and nibble it. Each bite shrinks a raft, and one that is
  eaten up disappears.

Raft sizes are saved with the tank.

## Uprooted plants

A goldfish digging near a plant can dig it up, and a silver dollar nibbling one can chew it loose. The plant lies on its side and makes no oxygen until you tap it
to replant it.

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
  - Band: white, pale yellow, or clear (truly see-through)
- **Marble combinations:** blue and white (pale halos around deep blue), red, white and black, black and white
  (panda), iridescent mix (turquoise with green and copper, metallic sheen)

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
- **Birth:** 2 to 4 fry. If other grown fish are in the tank, each fry survives with a chance of 40% plus 12% per plant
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
  marked `bred`: they sell for up to half the store price once grown (see [Breeding for money](economy.md#breeding-for-money)).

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

### African dwarf frog looks

Each store frog is an individual: a **body color** (Olive, Brown, Gray, Light Tan, Olive-Gray, Dark Brown) × a **pattern** (Dark Spotted, Mottled, Light Mottled, Pale Ventral), plus a rare **Albino** (+$3). Color follows the body region: the back, paler sides, limbs, webbed feet and a pale belly. The spots and blotches and the grainy skin are drawn per pixel. The frog itself has a flat, pear-shaped body with a pointed snout, small gold-ringed eyes on the upper corners of its head, thin arms with four webbed fingers, plump thighs, and long webbed feet with small black claws on the three inner toes. Defined in `DWARF_COLORS` / `DWARF_PATTERNS` (`config/species/fish/dwarfFrog.ts`) and built in `models/fish/rigs/dwarfFrog.ts`.

### Axolotl looks

A color morph and a pattern, each picked at random when the store restocks (variant id `wild-speckled`). Morphs: Wild Type, Leucistic, Albino (+$5), Golden Albino (+$5), Melanoid (+$5), Copper (+$15) and GFP (+$10, glows green under blue light or moonlight, and in the night glow like a glow tetra). Patterns: Solid, Speckled, Mottled, Freckled, Marbled, Piebald (+$8), Reticulated (+$3) and Banded (+$3). A solid one is named by its morph alone ("Melanoid Axolotl"); babies take each part from one parent, now and then a new one. Looks saved before patterns existed keep their old look (Wild Type and Copper speckled, the rest solid). Defined in `AXOLOTL_COLORS` and `AXOLOTL_PATTERNS` (`config/species/fish/axolotl.ts`) and built in `models/fish/rigs/axolotl.ts`: a broad, flat head with a wide mouth, three feathery gills on each side, long fingers (four in front, five behind) and a fin that runs from behind the head round the tail, under one skin over bones, with the pattern drawn per pixel. It wriggles from the neck to the tail tip as it swims, steps with diagonal pairs of legs on the bottom, and folds its legs and gills back when it swims fast.

### Glow tetra colors

Six colors (`GLOW_COLORS` in `config/species/fish/glowTetra.ts`): red, blue, green, orange, purple and pink. The design (`models/fish/designs/glowTetra.ts`) paints saturated flesh that is brightest where the body is thin and light comes through, over a pale belly.

### Glow and shimmer

Two optional effects on a fish's design, done in the fish fragment shader (`models/fish/lifeMaterial.ts`). Both read `fishFx` (`models/fish/swimMaterial.ts`), a pair of shared uniforms that `main.ts` updates every frame: how brightly the Tank Light shines (0 to 1, after duckweed shade), how strongly it shines blue and the clock.

- **`glow`** (glow tetras, 1): the body color lights itself. A little shows all the time and much more under the Tank Light, with a slow pulse along the body. **Under blue light they fluoresce:** with Lv 3 Moonlight, or a blue or violet Lv 2 color, the body gives off its own pure color whatever the lamp's color (a red fish burns red under blue). `blueLight()` in `systems/environment.ts` says how blue a color is: teal counts a little, white and warm colors not at all.
- **`shine`** (silver dollar 1, bala shark 0.9, silver arowana 0.8 (Platinum 1, Albino 0.6, Snow White 0.55), black arowana 0.6 (Blue and Purple Iridescent 0.7, Silver-Grey 0.75), Asian arowana 0.5 to 0.65 (Green least, Crossback Golden most), neon tetra 0.55, silver and zebra angelfish 0.5, red piranha 0.45, tiger barb and flowerhorn 0.35, goldfish 0.3, guppy, glow tetra and the other angelfish 0.25, kuhli loach 0.1): glints that sweep along the flank as the fish moves. They show **only under the Tank Light** (no light, no shimmer).

**Glow tetras, GFP axolotls and Glow Pebbles glow in the dark.** The night tint is a multiply layer over the whole 3D view, so a fish can't get brighter than it allows from inside the scene. Instead `systems/fishGlow.ts` (`FishGlow`) draws the living glow tetras and GFP axolotls (and the Glow Pebbles decor, with a softer, tighter glow that keeps the stones' shading) a second time on their own (flat colors on black, camera layer 1) and lays that picture, blurred a little, above the tint with `mix-blend-mode: screen` (`.fish-glow` in `styles.css`), so each glow has the shape of its fish. Its strength is the night amount times how little the Tank Light is shining, so it fades away when a white light comes on (the shader glow takes over) and by day; under a blue light a fainter glow stays at night. It is hidden in the Shop.
