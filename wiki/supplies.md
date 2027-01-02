# Supplies

[← Wiki index](README.md)

## Supplies

Beside [Inhabitants](pet-store.md) (the pets), the Shop has four tabs, in this order: **Food & Care** (food, medicine, water conditioner and salt mix), **Decor** (plants,
decorations, substrates and backdrops), **Gear** and **Tools** (things you hold in your hand, shared by all your habitats). With Inhabitants they are
the Shop's departments, each with its aisles: a list down the left side, or on a narrow screen a row of tabs with the aisles under it. There, tap a tab or **swipe the items left or right** to move to the next one: the highlight follows your
finger and the new page slides in from that side. The first time the Shop opens on such a device, the items nudge
sideways with a "Swipe to Switch Tabs" tip.

Each card shows the item's picture, name and price, a "You Have N" tag on food and care, an "Owned" / "In Use" tag on things you have, and
what keeps you from buying it. A card opens the item on **a screen of its own**, laid out like a pet's (`menus/detail.tsx`): a big picture,
the description (plants with their scientific name), its facts (tank size, water, oxygen, what a pack holds and so on) and the **Buy** button. If you can't afford it, the
button grays out and says how much more you need. Buying pops the picture and dips the balance, and the screen stays open to buy more. Food & Care has the aisles **Food** and **Care**, Decor has **Plants**, **Decorations**, **Substrates** and **Backdrops**, and Gear has **Equipment** and **Tanks**; each can be
sorted by price, low to high or high to low. Plants and Decorations start with a "Room Here" bar
(plants + decor used of the tank's limit, with stone and wood counted apart); Gear lists what's for sale first and shrinks gear you already own to
slim rows under **Already Yours**. **Tools** is laid out the same way.

Gear with levels (Tank Light, Auto Feeder and Filter Lv 1–3, and the Small → Medium → Large tank sizes) is **one card**
per line, not one per level. Its screen shows the next level you can buy, with a pip per level (bought ones filled, the next
one ringed) and "Lv 1 of 3" / "Lv 1 → 2". Once you own a level, the button reads **Upgrade** and the card turns into
the next level as soon as you buy it; with every level bought it moves to **Already Yours** ("Max Level"). The tank
sizes say Upgrade from the start, since they grow the tank you already have. The chains come from each item's
`requires` in the catalog, so a new leveled item gets the same card automatically.

| Tab | Item | Price | Effect |
| --- | --- | --- | --- |
| Decor | Vallisneria (*Vallisneria spiralis*) | $3 | Tall swaying ribbons: a mother plant with three young ones on runners, and a flower stalk coiled like a spring, +O₂. In a low tank the long leaves trail along under the surface |
| | Java Fern (*Leptochilus pteropus*) | $4 | Long wavy leaves, quilted between their veins, from a creeping stem held by dark, hairy roots, +O₂. A tiny new plant grows on the tip of its oldest leaf |
| | Sword Plant (*Echinodorus bleheri*) | $5 | Big broad leaves, ++O₂ (fish can't swim through it) |
| | Java Moss Carpet (*Taxiphyllum barbieri*) | $3.50 | A soft green mat of fine, feathery strands for the floor, +O₂. Crawlers walk over it |
| | Anubias (*Anubias barteri*) | $4.50 | Thick, dark, heart-shaped leaves on a creeping stem, the new ones bright green, +O₂. Crawlers climb about on its low leaves |
| | Lucky Bamboo (*Dracaena sanderiana*) | $4.50 | Three stiff, jointed canes cut to stepped heights, with leafy side shoots and red-orange water roots, +O₂. **Keep its leaves above the water**. The canes stand still in the current; only the leaves stir. Pets swim around the canes, not through them |
| | Duckweed (*Lemna minor*) | $2.50 | A raft of tiny leaves, each with a hair-thin root, floating on the surface, +O₂. It floats at the water line (drag it sideways with the Decorate tool), so fish can't dig it up. It **grows and spreads** (see below). Silver dollars love to nibble it (it never gets chewed loose), and with no standing plant in the tank fish sleep under it at night and bettas blow their bubble nest beneath it |
| | Dwarf Hairgrass (*Eleocharis acicularis*) | $3.50 | Tufts of hair-thin grass joined by runners, +O₂. Water or land; it spreads into a lawn |
| | Rotala (*Rotala rotundifolia*) | $4 | Slim stems with small round leaves, rosy at the tips, +O₂. Water or land; cut it for cuttings |
| | Nerve Plant (*Fittonia albivenis*) | $4.50 | A low plant with a net of pink veins, +O₂. **Land only** |
| | Cushion Moss (*Leucobryum glaucum*) | $3 | A plump pale green mound for dry ground and stone, +O₂. **Land only**; it spreads |
| | Bromeliad (*Neoregelia*) | $6 | A rosette of glossy leaves round a water-holding cup, red at the heart, +O₂. **Land only**; a grown one puts out pups |
| | Pebble Rocks | $2 | A cozy rock pile |
| | White Pebbles | $2.50 | Smooth white stones |
| | Glow Pebbles | $6 | Pale green stones that glow in the dark (brightest with the Tank Light off; drawn above the night tint like glow tetras) |
| | Stone Arch | $7 | Fish swim through it |
| | Castle | $10 | A little stone castle with a slate spire, battlements and an oak door |
| | Driftwood | $5 | A gnarled root of bogwood, worn into furrows |
| | Treasure Chest | $8 | A small oak sea chest bound in iron, its barrel lid open on a heap of gold coins, a ruby and an emerald |
| | Shipwreck | $12 | A small wooden ship long on the bottom: heeled over, a side stove in so her ribs show, a snapped mast, a ragged sail and a rusty gun beside her |
| | Clay Pot | $4 | A cozy hideout on its side. It is hollow: small pets swim in through the mouth, and rest inside at night |
| | Sunken Statue | $9 | An ancient stone head in courses of sandstone, eyes lowered under a lotus crown, mossy at the base |
| | Basking Platform | $7 | A turtle ramp of plastic turf on a clear acrylic plate, held by clear brackets on the **left or right end glass** with four suction cups. A long flat deck juts out just under the water line (a turtle on it is mostly out of the water) and a short, gentle ramp (about 22°) slopes down from its end into the water. Drag it to slide it along the glass, or to the other half of the tank to move it to the other glass; it can't be turned. **Needs a Medium or Large Tank** (too big for the small ones). Musk turtles swim to the foot of the ramp, walk up it and rest on the deck, one at a time; African dwarf frogs live entirely in water, so they rest in the shelter just under the deck; pom pom and panther crabs, dwarf crayfish and mystery and nerite snails climb the end glass beside it and wander on the deck for a while (by day, when fed). See [Pets](pets.md) |
| | Pirate Ship | $15 | A painted wooden ship model: planked hull with gun ports, a carved sheep's head with ridged horns for a figurehead, a pale-green sail with a skull and crossbones, striped back sail, crow's nests, rigging and an anchor at each bow |
| | Pineapple House | $11 | A hut made of a whole pineapple: ripe rind with its eyes in spirals, a crown of stiff leaves, an arched doorway and round windows in navy studded frames, a blue pipe. It is hollow: small pets swim in through the doorway, and rest inside at night |
| | Slate Stone | $3.50 | A stack of flat slabs |
| | Small Slate Stone | $1.50 | A few small flat stones |
| | Dragon Stone | $4.50 | A pitted tan rock |
| | Small Dragon Stone | $2 | A small pitted tan rock |
| | Spider Wood | $6 | A branching root with thin arms |
| | Black Seiryu Stone | $6 | A craggy cluster of charcoal stones with thin white calcite veins |
| | Breeder Box | $6 | A clear acrylic box with slotted walls and floor that hangs inside the tank on the **left or right end glass**, just under the rim (it slides along the glass like the Basking Platform). Water flows through, but nothing gets in or out: move a pregnant fish (or fry) in from its pet card, and young born inside are safe from tank mates. It holds 3 grown fish and any number of fry; the young let themselves out once they are grown or too big for it. Of the grown pets only the small ones fit, up to 8 cm (betta, guppy, neon and glow tetras, tiger barb, dwarf frog, clownfish, damselfish, royal gramma, mandarinfish). A parent left in with its fry eats one now and then, so take it out after the birth. **Needs a Small Tank or bigger**. See [Breeding](pets.md#breeding) |
| Gear | Air Bubbler | $8 | Big O₂ boost, fish play in its bubbles. Its air line runs up and over the back rim and down behind the tank (in the Bowl, out through the opening, so the stone stays under it) |
| | Water Pump | $6 | A small submersible pump that sits in the pool and drives the Waterfall and the Fountain (its hose to them is buried in the bed). It runs only while it stands in at least 1 cm of water; switch it in Habitat → Equipment. See [Flowing water](getting-started.md#the-tank) |
| | Waterfall | $9 | A slate spillway (needs the Water Pump). Water pours off its lip and runs down your shaped land, over stones and wood, until it meets the pool; in a hollow above the water it collects in a puddle. Put it on ground or stones above the water: under water it pours nothing. It faces the way down until you turn it with Decorate. A little more O₂ |
| | Fountain | $7 | A spray head (needs the Water Pump) throwing thin arcs of water, in shallows or on land. Deep under water it shows nothing. A little more O₂ |
| | Mister | $10 | Brass nozzles on a thin tube high on the back glass (one in the Bowl, 2 in most tanks, 3 in the 125 gal). Sprays for 3 seconds every 24 and makes the air [more humid](tank-simulation.md#land-and-shore). Works in dry tanks, the Bowl and salt water; over a full tank it only wets the surface. It has its own fresh water, so the level and the salt don't change. Slide it along the back in Decorate; switch it in Habitat → Equipment |
| | Fogger | $12 | A ribbed hose down the back glass that pours low fog over land and water. Its spout follows the ground and the water level. Makes the air more humid, and works in the same tanks as the Mister. In a full tank the fog is only for looks |
| | Heater | $10 | Warms water toward your target |
| | Chiller | $12 | Cools water toward your target |
| | Tank Light Lv 1 | $9 | LED bar hanging in the air gap under the lid, clear of the water: a finned aluminum housing with a soft diffuser under it, resting on the tank's end rims by bent wire legs (built to the length of each tank, end to end; the Bowl has no lid to hang from, so it gets a desk lamp instead: a gooseneck on a bamboo board the bowl sits on, ending in a round LED head over the opening; Lv 2 adds an RGB ring round the head and Lv 3 a little day/night sensor dome). **3 brightness levels** (Low / Medium / High, set in Habitat → Equipment): plants make +30% / +50% / +70% O₂, the night tint is softer, and the light shafts and the water's glow get stronger. The glow is a soft wash over the water only, so a brighter light lights the tank without brightening the whole room. **Too much light for your plants lets algae bloom**: the light "wants" about 1.5 / 2.5 / 3.5 plants (Low / Medium / High; duckweed rafts count), and each plant it is short of makes the water get dirty a little faster. A note in Habitat → Equipment tells you when it is too bright. Without it the tank has no light at all: no lit lid strip and no light shafts. It also makes **silver dollars and neon tetras shimmer** and brightens **glow tetras** (see [Glow and shimmer](pets-freshwater.md#glow-and-shimmer)) |
| | Tank Light Lv 2 | $15 | Adds **RGB**: pick one of 8 preset colors or any color with the picker. The bar's face, the lid strip, the light shafts and the tank's glow take the color. **Plants use some colors better than others**: red boosts the plant oxygen most (up to ×1.2), white is ×1, and blue and green are about equal, a little below white (×0.9); mixes fall in between (magenta and yellow ×1.05). As in real life, red light drives photosynthesis best, and green is used about as well as blue, not wasted. Also adds **Position**: drag the dot on a top-down map of the tank (Habitat → Equipment) to move where the beam shines from, left/right along the bar and the bar itself back/front; the spotlight, shadows and light shafts follow (not on the Bowl, whose desk lamp stays put). And **Beam Width**: a slider from a narrow, focused spotlight to a wide cone that also reaches the top corners |
| | Tank Light Lv 3 | $25 | Adds **Auto Day / Night**: the light turns itself on and off so you never have to switch it. **Shine During** picks **Day** (fully on 6 AM to 6 PM, off at night) or **Night** (the other way round); either way it fades over dusk and dawn. A **Moonlight** option makes it glow a dim blue whenever auto mode has it off, fading in exactly as the light fades out; pick its brightness (**Faint**, **Soft** or **Bright**). Moonlight is just for looks (no oxygen or algae effect), and makes glow tetras fluoresce, as does a blue or violet light color |
| | Tank Lid | $6 | Holds heat and humidity in. Starts the game without one. Tap the top of the tank to put it on or take it off, or use Habitat → Equipment (see [Tank sizes and the lid](#tank-sizes-and-the-lid)) |
| | Small Tank · 15 gal | $25 | Moves the Bowl into a 15 gallon tank: 15 pets, 8 plants and decor, 0.7× capacity. It grows in place behind the bubbles |
| | Medium Tank · 40 gal | $75 | 30 pets, 16 plants and decor, 1× capacity. Needs the Small Tank |
| | Large Tank · 125 gal | $250 | Biggest tank, six feet long: 50 pets, 28 plants and decor, 2.6× capacity. Needs the Medium Tank |
| | Extra Habitat (last in Gear) | $10 | A whole new 5 gal **Bowl** with its own pets, gear and look (see [More tanks](#more-tanks)); its picture, here and in My Habitats, is a round fishbowl. The same price every time; shows *N of 4 Habitats* |
| | Auto Feeder Lv 1 | $15 | Sits on the rim (drag it sideways with the Decorate tool). Drops pinches from your stock every 1–8 in-game hours (default 4, set in Habitat → Equipment) and waits for morning rather than feeding at night. It drops one pinch for every 3 fish that will eat it (up to 10): fish hungry enough to swim over to food, and not pellet eaters such as the axolotl when it holds flakes. When nobody is hungry it skips that feeding, and it never drops more than the water has room for (90 flakes or 40 pellets at once), so you only pay for food that lands. **Pick the food**: flakes or pellets |
| | Auto Feeder Lv 2 | $20 | Adds **portion control**: choose 1–10 pinches per feeding instead of Auto (needs Lv 1) |
| | Auto Feeder Lv 3 | $30 | Adds a **hunger sensor**: when a fish begs at the top of the tank (see below) it dispenses right away, day or night, then rests 45 seconds so the food can be eaten. It only answers a fish that can eat the food it holds (an axolotl begging by a flake feeder needs pellets from you). Switch it on or off in Habitat → Equipment (needs Lv 2) |
| | Filter Lv 1 | $4 | Cleaner water, more capacity (you start without one) |
| | Filter Lv 2 | $10 | Cleaner water, more capacity (needs Lv 1) |
| | Filter Lv 3 | $20 | Best filter (needs Lv 2) |
| Tools | Aquarium Net | $2.50 | Adds the **Net** tool: scoops [duckweed](pets-freshwater.md#duckweed-growth) off the surface and takes out pets that died. Bought once, works in every habitat |
| Tools | Aquascaping Scissors | $4.00 | Adds the **Scissors** tool: [cuts plants back](tank-simulation.md#living-plants) at the height you tap. Bought once, works in every habitat |
| Food & Care | Flakes ×25 | $1.50 | Floats, then drifts down slowly |
| | Pellets ×10 | $2.50 | Sinks fast, extra filling and happy |
| | Baby Brine Shrimp ×10 | $3 | Fine pink specks that drift down slowly. Only young pets (fry, shrimplets, tadpoles) eat them, and a young pet that has eaten them grows **twice as fast** for up to 90 seconds. Grown pets ignore them, and specks nobody eats rot after about 12 seconds and dirty the water faster than flakes. Its chip on the Feed bar appears once you own some |
| | Water Conditioner ×3 | $3 | Use in Habitat → Water: +20% cleanliness at once and dirt builds up at about a third of the speed for 3 minutes |
| | Fish Medicine ×2 | $4 | Cures a sick fish |

The saltwater items (salt mix, Caulerpa, live rock, the reef pieces and the salt gear) are listed under
[Reef supplies](saltwater.md#reef-supplies).

Gear is one per kind **in each tank** (owned gear shows *Owned* with a tick); the size upgrades are per tank too. Plants and decor can be bought repeatedly until the tank is full. Stones and wood have their own, roomier limit (four times the plant and decor limit).

### Storage

Open **Storage** from the **Habitat** menu. It is one cupboard shared by all your habitats. It holds
plants, decor and spare [substrates](#substrates) (not gear), with no limit on how much.

- **Put away:** press **Store** under *In This Habitat*, or pick a piece with the Decorate tool and press **Store**.
- **Take out:** press **Put in Habitat** under *In Storage*. The piece goes into the tank you're looking at, on the same
  rules as buying it: the tank needs a free spot, must be big enough, and reef pieces need salt water.
- **Substrates:** each one you have spare, in liters. Press **Lay** to take up the Landscape tool with it picked. Digging
  puts it back.

Storing is free and keeps the piece.

### More tanks

You can own up to **four tanks**. Buy them with the **Extra Habitat** item in Shop → Gear ($10 each). Each new tank
starts as a **Bowl, empty: no substrate, water or gear** (lay a substrate and add water with Landscape), and grows with the same size upgrades as any tank. It keeps its own:

- pets (including dead ones and snails waiting beside the tank), plants and decor
- gear (filter, heater, light, feeder, lid, …), with their positions and settings, and its own Small / Medium / Large upgrades
- water (cleanliness, oxygen, temperature, poop, algae, shells, food in the water)
- background and frame (backgrounds you have bought can be used in any tank)
- the shape and layers of its ground

Money, food, medicine, conditioner, spare [soil and substrates](#substrates), [stored decor](#storage), stats, the Shop's stock and the day/night clock are shared by all tanks.

**My Habitats** is in the Habitat menu. It
lists a card for every tank: its size, when you created it ("Created 12 Days Ago"), inhabitants and plants & decor against
the size's limits, and when you last visited it. (The date is the tank's `since` in the save. A tank from before it was
kept goes by the pet in it you've had longest, or says "Yours from Early On" if there is none to go by.) Tap a tank's card to go to it, or its pencil to **rename** it
(up to 16 characters; new ones are called Habitat 2, Habitat 3, …). The loading screen covers the switch while the scene is
rebuilt for that tank (no page reload; in wallpaper mode a ripple covers it instead). Switching doesn't work inside
Play mode.

**Removing a tank.** With more than one tank, each card has a red trash can. A tank that still has pets (in the water, or a
snail escaped from the tank) can't be removed: move them to another tank or sell them first. Otherwise a popup
asks you to **type the tank's name** (any capitals) before Remove works; the tank goes for good with its gear. Its living plants, its decor and the substrate heaped in it go back
into [Storage](#storage) and your stock. There is no refund (a free slot can be filled again with another Extra Habitat, at the usual $10). Removing the tank you're looking at first moves you to the one beside it, behind the bubbles. Friends stop
seeing a removed tank right away.

**Only the tank you're looking at runs.** The others wait on the shelf and count **time away** from when you left them,
exactly as if the game had been closed (see [Saving and time away](saving.md)): capped at an hour, and no pet dies.
Pets bought in the Shop go into the tank you're looking at, and the midnight payout judges only that
tank (an empty tank earns nothing, even if another one is full).

**Moving pets:** in **Habitat → Inhabitants**, open a pet's **profile** and press **Move {name}**, then pick the tank. A tank that is
full (its size's pet limit) can't be picked. The pet turns up in the middle of the other tank the next time you go there.

### Living plants

See [Living plants](tank-simulation.md#living-plants) for how they grow and what they need. Each card says where the plant lives: **Under Water**, **On Land**, **Water or Land** or **Leaves Above Water**.

## Tank sizes and the lid

Each size is a real tank, built to scale (one world unit is 10 cm), and holds its real gallons of water:

| Size | Gallons | Like a real… | Inside (w × d, water depth) | Pets | Plants + decor | Capacity |
| --- | --- | --- | --- | --- | --- | --- |
| **Bowl** | 5 gal (20 L) | round fishbowl, a glass ball with a flat foot and an open top | 35 cm across, 25 cm of water | 5 | 3 | 0.5× |
| **Small Tank** | 15 gal (57 L) | standard 24 × 12 × 12 in | 61 × 30 cm, 31 cm | 15 | 8 | 0.7× |
| **Medium Tank** | 40 gal (151 L) | 40 gal breeder, 36 × 18 × 16 in | 91 × 46 cm, 36 cm | 30 | 16 | 1× |
| **Large Tank** | 125 gal (471 L) | six-footer, 72 × 18 × 21 in | 183 × 46 cm, 56 cm | 50 | 28 | 2.6× |

A new game starts with the **Bowl** and **no lid**. The sizes are bought in order in Shop → Gear, as one-time
upgrades for the tank you're looking at: **Small $25 → Medium $75 → Large $250**. Upgrading is the game's long-term
goal: the midnight payout and chores bring in roughly $1.50 a minute in the Bowl and more as you keep more pets, so
Small takes about 20 minutes, then Medium under an hour and Large about an hour and a half more, not counting what you
spend on pets.

**What fits where.** Pets, plants and decor each have a smallest tank they're sold for, and a (sometimes bigger) tank
they're happy or roomy in; the Shop's cards show both ("15 gal+, happiest in 40 gal+").

- **Pets** below their smallest size aren't sold (the Buy button says which size it needs), and can't be moved there
  from My Habitats; a gift from a friend goes to one of your tanks big enough for it when there is one. In a tank smaller
  than the one they're happy in they're **cramped**: −30% happiness need for each size short (−60% at most), shown on
  their card. See [Tank size](pets.md#tank-size) for how to find each species' sizes.
- **Plants and decor** too tall or big for the Bowl (vallisneria, java fern, sword plant, lucky bamboo, shipwreck, pirate ship, the Breeder Box) need
  the Small Tank; the Basking Platform needs the Medium. A piece in a tank smaller than its roomy size still fits, but
  each one takes about 15% of the swimming room (the tank's capacity; half at most).
- **Gear that doesn't suit a bowl** isn't sold for it: the **chiller, lid, auto feeder** and **Lv 2 filter** need the Small
  Tank, and the **Lv 3 filter** (a canister) the Medium. A Bowl that owns one anyway (a gift, say) keeps it packed
  away: it doesn't show or work until the tank grows. The air bubbler, water pump, waterfall, fountain, heater, Lv 1 filter and every Tank Light level
  work in the Bowl.

**The Bowl is round.** Its glass is part of a ball: pets swim and crawl inside the circle at each height (shrimp and
snails climb the curved glass, front and back), plants and decor stay on the round bed (a tall piece can't go as near
the glass, since the bowl narrows toward the top), algae grows on the curve, and ripples stop at the round water line.
The filter hooks over the back of the lip and the heater stands at the back left. A bowl is clear all round, so it
takes no backdrop: backdrops can still be bought there, and go up in a Small Tank or bigger.

Saves from before sizes existed keep the original tank, which is called **Medium**. Buying a bigger size saves the game and rebuilds the tank at its new size in place, behind the bubbles (no
restart), with the Shop still open. Your pets, plants and gear stay where they are and the tank grows
around them.

- **Looking round the tank:** drag to go all the way round it, and up to look in from above, lid or not. The view stays where you leave it, and **Front View** brings
  it back. A quick swipe glides on for a moment (speed, glide and direction are in [Settings](getting-started.md#settings) → Controls). The tools always start
  from the front. On a visit a light drag is only a peek, which springs back when you let go.
- **Zoom:** scroll the mouse wheel (or pinch the trackpad) over the tank, or pinch with two fingers on a phone, to zoom in and out. It works with every tool except Decorate over an item, where the wheel turns the item (hold Ctrl to zoom there). Play mode has its own fixed view.
- **The Tank lid** is a $6 gear item. Once bought, **tap the top of the tank** to put it on or take it off, or use its tile in **Habitat → Equipment**. (With the lid off, looking down, tap the rim: a tap on the water is for what is in it.) With the lid on, the
  dark hood is on the tank and hides the water from above; with it off (or before you buy it) you can look down into the tank. It is off by itself while you use Landscape.
- **Escaping snails:** with the lid off, nerite and mystery snails (the ones that really climb out of open tanks) may go over
  the top, about 6% per 20 seconds each, or 12% when the water is under 50% clean, and the octopus twice as often (babies, sick snails and the one you're
  controlling stay put). The snail turns up on the ground beside the tank with a red "!" over it. **Tap it**
  (no tool switched on) to drop it back in; when it's off-screen the "!" waits at the edge of the screen and can be tapped instead. It crawls slowly meanwhile, and dries out
  after about 2½ minutes if nobody puts it back. It stays outside through a reload, and it still counts as your pet, so the
  game isn't over while one is waiting there.
- **An open tank also loses heat:** it swaps heat with the room about twice as fast as a lidded one.

### Substrates

A new game starts with a plain sand bed; an [Extra Habitat](#more-tanks) starts with bare glass. Shape and layer it with the [Landscape tool](getting-started.md#the-tank).
Soil and substrates are sold in 5 L bags in Shop → Decor:

| Substrate | Bag |
| --- | --- |
| Sand | $2 |
| Soil | $3 |
| Black Sand | $3 |
| White Sand | $3 |
| Gravel | $3 |
| River Pebbles | $3.50 |
| Volcanic Red | $3.50 |
| Ocean Blue | $3.50 |
| Aqua Soil | $4 |
| Neon Beads | $4 |

Aqua Soil is dark baked soil in small round granules, as used in planted tanks. For now it is only a look: plants grow
the same in every substrate. Ants can't nest in it; they need Soil or Sand.

The stock is shared by all tanks. The ground can be heaped to 60% of the tank's height and dug right down to the glass.
Each spot keeps up to three layers over the starting bed, seen through the glass as stripes; digging takes the top one first. Under water sand slides once it
is steeper than about 33°, gravel and pebbles 38°, lava 40° and soil 42°. Every substrate but the sands shows real loose pieces on top. A size upgrade keeps the shape and spreads the same amounts over the bigger floor. Removing a tank returns what
you had heaped up in it.

### Backgrounds

Buy a background once, then switch between the ones you own with **Use**. Classic Blue is free and always owned. The
choice is saved with the tank.

| Backgrounds | Price |
| --- | --- |
| Classic Blue | owned |
| Deep Ocean | $4 |
| Coral Reef | $6 |
| Lava Cave | $6 |
| Sunset | $5 |
| Night Sky | $5 |
