# The tank simulation

[← Wiki index](README.md)

## The tank simulation

The gauges are in the **Habitat** menu: cleanliness, oxygen and temperature (plus salinity in a salt tank or with
saltwater pets, and humidity and fresh air for life on land) on the **Water** page, above the [Balance](#the-ecosystem), and population, fullness and happiness on the **Inhabitants** page. The line at the
top of the screen shows only the temperature and cleanliness. A **warning notification** appears when a gauge slips into
trouble ("Your fish are getting hungry. Time to feed them!"), at most once every 90 seconds per gauge.

| Gauge | Amber | Red |
| --- | --- | --- |
| Cleanliness | under 65% | under 40% |
| Oxygen | under 55% | under 30% |
| Fullness | under 45% | under 25% |
| Happiness | under 55% | under 35% |
| Population | over 100% | over 125% |

- **Cleanliness** drains from fish waste (bioload), poop on the gravel and rotting food, and faster when overcrowded
  or when a dead fish is still in the tank. What the animals and leftovers put in is diluted by the tank's capacity
  (see Population below), so a full Large Tank dirties at about the pace of a full Bowl. Below **25% clean** the water
  is filthy and wears pets' health down (the pest snails that breed in dirty water don't mind). A filter slows it (with none, or with it switched off in **Habitat → Equipment**, the water gets dirty noticeably faster). Algae on the glass, the wood and the stones, and a green water tint,
  follow it (algae only starts below 90%; a starter tank takes about an hour to get really dirty). Scrubbing
  restores it, and so does a fish nibbling algae.
  **Two kinds of algae** need different care. **Green algae** comes from too much light for your plants (add
  plants or turn the light down). It grows anywhere on the glass as film and round spots, which fish, snails and shrimp all
  graze, and about two in five new spots are soft tufts of **hair algae** on driftwood, stones and ornaments instead. Fish nibble those, cherry, crystal, ghost and Amano shrimp pull them up (snails keep to the glass), and scrubbing takes them off; each
  counts as one algae spot. A tuft moves with the piece it grows on and leaves with it (`systems/hardGround.ts`). **Brown
  diatoms** come from overfeeding (food rotting on the gravel): a dusty tan film low on the glass that spreads fast, and
  only snails and shrimp eat it, so feed less and clean up leftovers. Which kind a new spot is depends on which
  problem is bigger. Each spot carries a little of the other color, and the murky water and the film over the glass drift
  toward tea-brown when overfeeding is the bigger problem and toward green when too much light is.
- **Oxygen** is used by fish (more when hot or crowded). It returns from surface exchange (better with a stronger
  filter), live plants (×1.3 / ×1.5 / ×1.7 with the Tank Light on at Low / Medium / High), the air bubbler, and a little from a running waterfall or fountain. The
  Large Tank has more surface, a bigger air pump and room for bigger plants and corals, so surface exchange, the air
  bubbler, plants and corals all make 2.6× as much oxygen there. When oxygen is low, fish gasp at the surface and move sluggishly.
- **Temperature** drifts with the room's day cycle. The heater and chiller pull it toward your target. A lid halves how fast it follows the room, and
  it never leaves 14 to 34 °C. Cold makes
  fish slow. Hot makes them jittery and stressed, and uses more oxygen. Each species has its own comfort range.
- **Population** is total fish bioload against capacity. Capacity is `4 + 2.5 × (filter level − 1) + 0.5 × plants`, or `3 + 0.5 × plants` with no filter running
  (up to 8 plants count), times the tank size's capacity (Bowl 0.5×, Small 0.7×, Medium 1×, Large 2.6×), less about
  15% for each plant or decor piece too big to sit comfortably in the tank (half at most). Overcrowding speeds up dirt, drains oxygen, lowers happiness and cuts the midnight payout.
- **The air and the damp** (for life on land): see [Land and shore](#land-and-shore).
- **Salinity** (salt water only): see [Saltwater](saltwater.md). Live rock and a protein skimmer add capacity there.
- **Food** that isn't eaten sinks, rots on the gravel and turns into waste: a small heap of mulm, where a pet leaves a
  curled dropping. Flakes float 1.5 to 4 seconds first. What lies on the ground rots after 30 seconds, brine shrimp after 12.

Limits depend on the [tank size](supplies.md#tank-sizes-and-the-lid): 5 gal Bowl **5 pets / 3 plants + decor**, 15 gal Small **15 / 8**, 40 gal Medium **30 / 16**, 125 gal Large **50 / 28** (pets are fish, shrimp and snails together; gear is separate).

## The ecosystem

A tank set up well keeps itself going, as a real planted tank does.

1. **Waste turns into plant food.** What the animals, droppings and leftovers put into the water becomes *plant food*
   (nitrate, in life). A filter slows the dirt, but takes no plant food out.
2. **Plants take it up.** That cleans the water, up to 97%, and makes them grow: about half as fast with none, a little
   faster with plenty. Fast growers take up the most (Duckweed, Caulerpa, Rotala, Vallisneria), slow ones and land plants the least (Anubias, Java Fern, Cushion Moss). The Tank Light
   helps them, a wilting plant takes up nothing. In a reef, live rock and the skimmer do part of the work.
3. **Droppings rot away** under water, among plant roots and wherever snails, shrimp or crabs pick them over. On dry land the
   [cleanup crew](#the-cleanup-crew) does it, and what it eats feeds the plants too.
4. **Algae starve.** With plenty of plants and little plant food left over, algae spots that the clean water no longer
   explains shrink away by themselves.
5. **Plants freshen the air.** Under a lid the air above the water goes stale as land pets breathe it. Below 45% they are less
   happy (never sick from it). An open tank always has fresh air.

A tank without plants gets dirty at the pace it always did. About a third of the tank's plant and decor places filled with
plants is well planted.

**Balance** (Habitat → Water) says how well all this works, 0 to 100%. It is half the average of its five parts and half the weakest
one, and a line under it says what would help most. Another line says how much plant food there is (**hardly any**, **enough** or **building up**). It follows changes over about a minute.

| Part | Full when |
|---|---|
| Plants (counts most) | they can take up all the waste that is made |
| Clean-Up | few droppings and leftovers lie about, and something lives here that eats them |
| Water | it is 80% clean or more |
| Oxygen & Air | oxygen is 65% or more, and so is the air for land pets |
| Room | the tank is not overcrowded |

From 55% up, and fully at 85%, the tank **looks after itself**: small pets find up to 45% of their food (none for the big
eaters, and a dart frog still needs its springtails or ants), and while the game is closed the water gets up to 85% less dirty and pets lose
up to 80% less health. At 80% you get a message that the tank is in balance, and again only after it has properly slipped. The numbers are in `config/ecosystem.ts`.

## Living plants

A plant bought or grown from a cutting starts young (0.7 of its usual size) and grows to 1.35 in about
25 minutes of play, faster in clean water under the Tank Light. A bigger plant makes more oxygen (up to 1.3×). While you're
away it grows at a quarter of the pace, up to an hour.

A plant you store keeps its size when you plant it again.

**Where it lives**

| Lives | Plants | In trouble when |
|---|---|---|
| Under water | Vallisneria, Duckweed, Caulerpa | the water is under 3 cm deep over its foot (duckweed: 1.5 cm) |
| On land | Nerve Plant, Cushion Moss, Bromeliad | its foot is more than 1.2 cm under water |
| Water or land | Java Fern, Sword Plant, Java Moss, Anubias, Dwarf Hairgrass, Rotala | never |
| Leaves above water | Lucky Bamboo | its foot is more than 10 cm under water (less while it is young) |

The wrong kind of water (salt for a freshwater plant, fresh for Caulerpa) is trouble too. Stones and wood count: a land
plant on a stone that stands out of the water is dry.

A plant in trouble turns yellow, then brown, and dies after **15 minutes of play**. You are warned after 20 seconds and
again after 10 minutes, and at once when you buy or place one where it can't live. Trouble wears off four times as fast as
it built up. **No plant dies while the game is closed.** A dead plant stays until you clear it away (Decorate → Clear Away).

**Cutting back:** select a plant with Decorate and press **Trim** or **Cut** (key `C`). It shrinks back; a plant of 1.05 or
more gives 1 cutting, 1.3 or more gives 2. Cuttings go into storage (Habitat → Storage → Put in Habitat).

The **Scissors** (Actions → Tools, key `8`) cut it at the height you tap instead, down to the same smallest size (0.65) and
by at least 0.1. Each cutting takes 0.325 of growth off, so many small cuts never give more than one big one. Plants lower
than 4.5 cm, such as a moss mat, are always cut all the way back. The pieces of leaf that float up are only for show.

**Spreading:** a full-grown Vallisneria, Java Moss, Dwarf Hairgrass, Cushion Moss, Bromeliad or Caulerpa puts out a young one beside
it now and then, only where it can live, while the tank has room, and up to 6 of a kind. Move, cut or store it like any other.

## Land and shore

**Humidity** is how damp the air above the water is (Habitat → Water; shown when the water is below full or something lives
on land). It drifts toward what the tank gives in about a minute. With the lid on: 74%, up to 18 more for open water, 4
for plants and 4 for a running waterfall or fountain. Open: 50%, plus up to 12 for water, 5 for plants and 10 for falling
water. The Bowl takes no lid.

The **Mister** and the **Fogger** (Shop → Gear) add to it too: 16 and 13 in an open tank, 10 and 8 under a lid. Of falling
water, mist and fog, the strongest counts in full and the others half. An open tank stops at 88% and a closed one at 98%, so
the lid still does most: a planted dry tank gets 55% open, about 71% with the Mister, 78% with both, and 78% with the lid
alone. Open, a Poison Dart Frog is content (80%) only with both and some water; under the lid either one is enough. The
Bowl can only get damp this way. Neither changes the water, its level or its salt, and they work in any tank; in a full
aquarium there is no land to dampen, so they are just for looks.

**Land pets** (the vampire crab) need dry ground, stone or wood above the water, water to dip into, and air of at least
75% to be content. With no land, no water or air under 65%, a warning comes first and after a minute health starts to
drop (about 10 minutes or more until it is sick). They never force the water to stay up. **Nothing dies while the game is
closed.**

**The Poison Dart Frog** (*Dendrobates tinctorius*) lives on the land too and needs no pool. It wants dry ground, air of
at least 70% (80% to be content) and 22 to 27 °C: with no land, air under 70%, or more than a degree outside that range,
the same warning comes first, then after a minute its health slowly drops. It can only be bought or moved in when there
is dry land. It is a poor swimmer: in deep water it paddles for the nearest dry spot.

- **Hunting:** it eats nothing from the Shop, only the [white springtails](#the-cleanup-crew) and the workers of an
  [ant colony](#the-ant-colonies) that are out on the ground. It walks up to one, taps a toe, and flicks out its tongue.
  An ant fills it more than twice as much as a springtail. It leaves the big-headed majors alone, and always the last 5
  springtails and 10 ants, hidden in the soil, so the colony can grow back. When there
  aren't enough and it is hungry, a message says to add a culture.
- **Its day:** it sits and watches, walks, hops up onto stones and wood, and sleeps at night by a plant.
- **Breeding:** it doesn't breed yet.

**Dry air:** the Nerve Plant and Cushion Moss wilt above water in air under 55%, on the same clock as other plant trouble.

## Day and night

The tank has its own day/night cycle: 20 minutes in all.

| Part | Lasts | On the clock |
| --- | --- | --- |
| Day | 10 minutes | 6 AM to 6 PM |
| Dusk | 1.5 minutes | 6 PM to 7:48 PM |
| Night | 7 minutes | 7:48 PM to 4:12 AM |
| Dawn | 1.5 minutes | 4:12 AM to 6 AM |

Dusk fades the blue night tint in and dawn fades it out. At night the tint covers the 3D view (the
buttons and gauges stay bright; glow tetras [glow through it](pets-freshwater.md#glow-and-shimmer)), and a notification announces dusk and dawn. The **clock** in the top line shows the in-game time: the 20-minute cycle is a 24-hour day, so
an in-game hour takes 50 seconds. The cycle runs off the saved play time, so it continues where you
left off, a new game starts in daytime, and it stops while paused.

What is round the tank is always dark, by day and by night: only the light on the tank follows the clock.

## Sickness, medicine and death

1. **Getting sick.** When a fish's health falls below 30 it turns sick: pale, listing and slower. Health drops when a
   fish is suffering (very unhappy, starving, low oxygen, filthy water or water of the wrong salinity).
2. **Medicine.** In good care, with nothing hurting it, a sick fish gets better by itself, but only slowly (8 minutes or more).
   Medicine heals it 16 times as fast. Buy **Fish Medicine ×2** ($4) in Shop → Food & Care, then press **Give Medicine** on the fish's card in Habitat → Inhabitants.
   Treatment lasts 45 seconds and heals fast while the water is good. At 55% health the fish is well again. Bad
   water still hurts a medicated fish.
3. **Very weak.** If health stays at zero for 90 seconds you get a warning.
4. **Death.** If health stays at zero for 240 seconds (4 minutes), the fish dies. It turns gray, flips belly-up and drifts to the
   surface. The fish you're swimming as can't die, and no predator catches it. A snail instead leaves its
   [empty shell](pets-freshwater.md#shrimp--snails) on the gravel to scrub up, and a shrimp simply vanishes (see below).
5. **Goodbye.** Tap the dead fish to remove it, or scoop it up with the [Net](getting-started.md#the-tank) and lift it out. Dead fish are saved with the tank.
6. **Neglect has a price.** A dead fish makes the cleanliness drain much faster (algae blooms) and, after about
   90 seconds, drops waste. Dead fish don't count toward population or the midnight payout.

### Decor collision and crawling surfaces

Decor and the sword plant are blocked by several tight circles that follow the model's shape (`parts` in `config/catalog.ts`), not one big circle, so pets swim between an arch's legs and round a castle's towers. Parts marked `walk` (rock piles, arch feet, driftwood's low end, the chest, the wreck's hull, the pirate ship's hull, moss, anubias) are crawled over: `ItemSystem.surfaceAt` raises the floor under them, so snails and shrimp climb on top and lean with the slope instead of being pushed away.

### Duckweed rides the waves and shades the tank

Floating rafts bob, tilt and drift with the rippling water surface (`surfaceWave` in `scene/waterSurface.ts`, applied by `ItemSystem.updateFloaters`). Once they cover more than about one raft's worth of the surface they also **shade the tank** (`matShade` in `systems/environment.ts`, up to 60% at about 4 rafts): the Tank Light's beam, glow and light shafts weaken, the light's oxygen bonus for plants shrinks, and plants make up to about 20% less oxygen. More than two rafts' worth also covers the water the air gets in by, so up to 60% less oxygen comes in from the surface. Skim the surface with the Net to bring the light back.

## The cleanup crew

Springtails and isopods live on the dry land as colonies. Buy them in the Shop, under the pets. They need dry land and
fresh water. A Poison Dart Frog hunts the white springtails; it leaves the plump orange and blue ones alone.

| | Species | Length | Price | Fills a tank | Driest air |
|---|---|---|---|---|---|
| White Springtails | *Folsomia candida* | 2 mm | 20 for $3 | 150 | 70% |
| Orange Springtails | *Bilobella braunerae* | 3 mm | 8 for $5 | 60 | 75% |
| Blue Springtails | *Neanura muscorum* | 3 mm | 8 for $5 | 60 | 75% |
| Powder Orange Isopods | *Porcellionides pruinosus* | 11 mm | 6 for $5 | 30 | 60% |
| Powder Blue Isopods | the same species, its wild color | 11 mm | 6 for $5 | 30 | 60% |
| Piebald Isopods | the same species, each patched differently | 11 mm | 6 for $7 | 30 | 60% |

The isopods share one tank's room between them, and so do the springtails: 15 orange isopods leave room for 15 others. The
plump orange and blue springtails are slow and can't jump, and as species of their own they never mix.

- **What they eat:** droppings and rotted food on the land, dead leaves and dead land plants (a message says when one is gone). What they eat becomes plant food. Living plants out of the
  water drop an old leaf now and then (about one in 7 minutes each); the Vacuum takes leaves up too.
- **Breeding:** they multiply while their air is damp, more with more to eat and more land. With little to eat or little land a colony stays small.
- **Mixing isopod colors:** a color on its own stays pure. Kept together, the colors breed with each other and those young are
  Powder Blue, the wild color, so over a few hours of play the tank turns blue, sooner the more evenly it is mixed. **3** of each
  color always breed true, so none is ever lost. A message tells you the first time, and the Shop's card warns you
  (`MIXING` in `config/crew.ts`).
- **Trouble:** in air drier than they need, with no dry land or with salt water, a colony dies
  slowly, over many minutes, with a warning first. Nothing happens to them while the game is closed.
- **Seeing them:** tap one, or use **Look Closer** in Habitat → Inhabitants, then zoom. **Front View** goes back.

## The ant colonies

A queen and her workers, bought in the Shop under the pets. One colony to a tank; it starts with 8 workers.

| | Harvester Ants | Black Garden Ants |
|---|---|---|
| Species | *Messor barbarus* | *Lasius niger* |
| Price | $15 | $10 |
| Length | queen 15 mm, workers 6 mm, majors 12 mm | queen 9 mm, workers 4 mm |
| Grows to | 110 workers | 140 workers |
| With other animals | only in a 40 gal tank or bigger | never |
| Driest air | 35% | 55% |
| Food | seeds | honey |

- **The nest:** dug in soil or sand on dry ground, against the front glass as in an ant farm, at least 1.8 cm deep.
  Heaped ground gives a deeper nest. A shaft, galleries and chambers are dug as the colony grows: the queen in the
  deepest, the brood beside her, a harvester's seeds near the top. Workers bring the dug grains up to a rim round the
  hole. Flooding or digging up the nest makes them start again somewhere else.
- **Feeding:** **Feed** in Habitat → Inhabitants puts seeds or honey on the ground and they carry it home. They also take
  flakes and pellets lying on dry ground near the nest. While they have plenty, **Feed** says so and puts nothing down; a warning comes when the larder runs low.
  They grow only while healthy and fed, and are slow in the cold. A full larder lasts a small colony about half an hour.
- **A frog in the tank:** a Poison Dart Frog eats harvester workers it finds outside, never the queen, the majors or the
  last 10 workers. A well fed colony grows back.
- **Trouble:** no dry ground, nothing to dig, salt water, air too dry, no food, or neighbors they shouldn't have. Health
  falls slowly, with a warning at once; workers start to die after 10 minutes and the whole colony a few minutes later.
  Nothing happens to them while the game is closed.
- **Seeing them:** tap the nest or an ant, or use **Look Closer** in Habitat → Inhabitants. **Rehome** (two taps) gives the
  colony away, with no money back.
