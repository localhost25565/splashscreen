# Money, selling pets and game over

[← Wiki index](README.md)

## Money

Your balance is in the line at the top of the screen; tap it to open the Shop. Ways to earn:

| Source | Pay |
| --- | --- |
| Feeding a **hungry** fish (per flake piece eaten) | $0.01 (a pinch of four costs $0.06) |
| Feeding a hungry fish a pellet | $0.20 (a pellet costs $0.25) |
| Scrubbing an algae spot | $0.02–$0.08 (about $0.05 for an average spot; bigger spots pay more) |
| A pet eating an algae spot by itself (fish nibbling, snails and shrimp grazing the glass) | $0.01 (paid quietly as a +$0.05 above the pet every fifth spot, without the coin sound) |
| Vacuuming a poop | about $0.06–$0.17 (about $0.10 average; bigger fish leave bigger poop that pays more) |
| Netting duckweed | $0.08 per full raft's worth, paid when the net is lifted out and emptied |
| Scrubbing up an empty snail shell | $0.20 |
| Selling a **pearl** from the Pearl Collection in Storage ([pearls](pearls.md)) | about $1–$5 for a small mussel pearl, $25–$40 for a fine round oyster pearl; big, rare-colored ones more |
| Selling a **pet** to the Shop ([selling pets](#selling-pets)) | up to 80% of its store price, by its health and happiness; one you bred, up to 50% ([breeding for money](#breeding-for-money)) |
| **Midnight payout**, once a day as the in-game clock passes 12 AM | up to $25, plus $0.75–$4.50 for each healthy pet you bought (bigger pets count more), $100 at most |

Poop follows the pet: how much it dirties the water goes by the species' `size` times its own 0.85–1.15× variation, and
how big it looks by the pet's real length, so an arowana leaves a big one and a tetra a tiny one. Uneaten rotted food leaves small poop. Bigger poop and bigger algae spots also give
back more cleanliness when scrubbed.

Algae your pets eat pays far less than scrubbing it yourself, and it can't be farmed: new algae only grows as the
tank gets dirtier, and every spot eaten makes it a little cleaner.

A bigger, healthy tank earns more: a perfect tank is paid $25 plus an amount for each pet in it that you
bought and that isn't sick (babies bred at home don't count), up to $100. Each pet adds $1.50 for every 0.5 of
bioload it has, at least $0.75 and at most $4.50: a snail or a cherry shrimp adds $0.75, a guppy about $1.80, a
goldfish or an arowana $4.50. A tank only holds so much bioload, so a tank full of cheap snails earns far less than one
stocked with fish, and a bigger tank earns more. Feeding pays back less than the food costs, so it can't be farmed.

How much of that you get depends on the score: cleanliness, pet happiness and pet health, a third each. Below 45%
nothing is paid, but you're left a little help: a dose of medicine if a pet is sick and you have none, otherwise a water
conditioner if you have none. Overcrowding cuts the payout. Only living pets count, and an empty tank earns nothing.

The payout comes **once per in-game day**, while you're playing, as the clock passes 12 AM, for the tank you're looking
at. Switching tanks or reloading never pays the same day twice. A day is 20 minutes of play, and nothing passes while
the game is closed or paused.

## Selling pets

**Sell** at the end of a pet's profile sells it to the Shop. The button shows the price, and a popup asks before
the pet goes:

**price = store price × 0.8 × health × mood** (for a pet bred in your own tank: **store price × 0.5 × health × mood ×
how grown it is**)

- The **store price** is what the Shop asks for that pet, with the extra for a rare look.
- **Health** counts in full: a pet at 60% health fetches 60% of the price, so a sick one is worth little.
- **Mood** goes from 0.5 for a miserable pet (0% happiness) to 1 for a happy one (100%). Health stays at 100% in any
  decent tank, so happiness is what tells a well-kept pet from one that merely gets by.
- Fullness isn't counted by itself: a hungry pet's happiness drops already.
- **Young pets** sell by their size: a guppy fry born at 22% size fetches 22% of what it will bring grown.
- Prices go in steps of $0.05, and are never under $0.05.

| A $12 betta | Sells for |
| --- | --- |
| Healthy and happy | $9.60 |
| Just bought (70% happy) | $8.15 |
| Bred at home, grown, healthy and happy | $6.00 |
| Bred at home, newborn | about $1.30 |

You can sell to a friend, or to any player on the [Market](multiplayer.md#the-market), for a price of your own instead: see
[Multiplayer](multiplayer.md). A pet on sale on the Market earns nothing at midnight. The shares are in
`config/economy.ts` (`sellShare`, `sellBredShare`), and `petSellPrice()` there works out the price.

### Breeding for money

Raising young to sell is a real way to earn. With ideal care, one species kept to breed, and every young pet sold once
it is grown, the best earners bring about this much (the midnight payout works out to roughly $1–$5 a minute of play, by how full the tank is):

| Species | A grown one sells for | Per minute, at best |
| --- | --- | --- |
| Seahorse | $13.00 | $4.30 |
| Red piranha, angelfish | $11.00, $9.00 | $2.90 |
| Fancy guppy | $3.00 | $2.60 |
| Axolotl, goldfish | $17.50, $7.50 | $2.50 |
| Dwarf crayfish, flowerhorn | $4.50, $15.00 | $2.10–$2.20 |
| Betta | $6.00 | $2.00 |
| Cherry shrimp | $1.25 | $1.10 |

Selling them newborn brings only a fifth to a half of that. What keeps it in check: each species has a cap on how many live in
one tank, parents rest between broods, tank mates eat eggs and fry without plants to hide in, and young take 5 to 15
minutes to grow. Bred pets don't add to the midnight payout.

### Game over

If there are **no living pets, no dead ones left in the tank** (you have to say goodbye to them first), no snail waiting beside it, no ant colony in
it, no living or escaped pets in any of your other tanks, and you have
**less money than the cheapest pet** (a $0.80 pond snail), a *Game over* screen appears with a **Start Over** button.
