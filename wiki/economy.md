# Money, selling pets and game over

[← Wiki index](README.md)

## Money (allowance)

Money is shown in the pill in the top-right, which also opens the Shop. Ways to earn:

| Source | Pay |
| --- | --- |
| Feeding a **hungry** fish (per flake piece eaten) | $0.01 (a pinch of four costs $0.06) |
| Feeding a hungry fish a pellet | $0.20 (a pellet costs $0.25) |
| Scrubbing an algae spot | $0.02–$0.08 (about $0.05 for an average spot; bigger spots pay more) |
| A pet eating an algae spot by itself (fish nibbling, snails and shrimp grazing the glass) | $0.01 (paid quietly as a +$0.05 above the pet every fifth spot, without the coin sound) |
| Vacuuming a poop | about $0.06–$0.17 (about $0.10 average; bigger fish leave bigger poop that pays more) |
| Scrubbing up an empty snail shell | $0.20 |
| Skimming duckweed | $0.08 per full raft's worth skimmed off (paid in small steps as you brush) |
| Selling a **pearl** from the Pearl Collection in Storage ([pearls](pearls.md)) | about $1–$5 for a small mussel pearl, $25–$40 for a fine round oyster pearl; big, rare-colored ones more |
| Selling a **pet** to the Pet Store ([selling pets](#selling-pets)) | up to 80% of its store price, by its health and happiness; one you bred, up to 50% ([breeding for money](#breeding-for-money)) |
| **Parent check-in** at random times between 8 AM and 8 PM in-game | up to $1.80, plus $0.05–$0.30 for each healthy pet you bought (bigger pets count more), $8.00 at most |

Poop follows the pet: how much it dirties the water goes by the species' `size` times its own 0.85–1.15× variation, and
how big it looks by the pet's real length, so an arowana leaves a big one and a tetra a tiny one. Uneaten rotted food leaves small poop. Bigger poop and bigger algae spots also give
back more cleanliness when scrubbed.

Algae your pets eat pays far less than scrubbing it yourself, and it can't be farmed: new algae only grows as the
tank gets dirtier, and every spot eaten makes it a little cleaner.

A bigger, healthy tank earns more: the most a visit can pay is $1.80 plus an amount for each pet in the tank that you
bought and that isn't sick (babies bred at home don't count), up to $8.00. Each pet adds $0.10 for every 0.5 of
bioload it has, at least $0.05 and at most $0.30: a snail or a cherry shrimp adds $0.05, a guppy $0.12, a goldfish or an
arowana $0.30. Since a tank only holds so much bioload, a tank full of cheap snails earns far less than one stocked with
fish, and a bigger tank (which holds more) earns more. A full Medium Tank brings about $3.50–$4 a visit and a full
Large Tank about $6–$7. The score then decides how much of that you get. Feeding pays back less than the food costs, so it can't be farmed.

The check-in score combines cleanliness, oxygen, temperature comfort, fish happiness and hunger. Below roughly 45%
the parent says the tank "needs some love" and pays nothing, but
leaves a little help: a dose of medicine if a pet is sick and you have none, otherwise a water conditioner if you have
none. Overcrowding cuts the payout. Only living fish count
toward the check-in, and an empty tank earns no allowance. With several tanks, only the tank you're looking at is judged.

Mom or Dad drop by at random times, but only while they're up: **8 AM to 8 PM** on the in-game clock. Each visit
comes 1 to 3½ in-game hours (30 to 105 seconds) after the last, so about 5 to 6 visits a day, never at night. A
visit that would land after 8 PM moves to between 8 and 9:30 the next morning. There is no countdown:
a visit comes as a surprise. Pausing stops the wait, like the clock.

### Selling pets

**Sell** at the end of a pet's profile sells it to the Pet Store. The button shows the price, and a popup asks before
the pet goes:

**price = store price × 0.8 × health × mood** (for a pet bred in your own tank: **store price × 0.5 × health × mood ×
how grown it is**)

- The **store price** is what the Pet Store asks for that pet, with the extra for a rare look.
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

You can sell to a friend for a price of your own instead: see [Multiplayer](multiplayer.md). The shares are in
`config/economy.ts` (`sellShare`, `sellBredShare`), and `petSellPrice()` there works out the price.

### Breeding for money

Raising young to sell is a real way to earn. With ideal care, one species kept to breed, and every young pet sold once
it is grown, the best earners bring about this much (the allowance is roughly $1–$3 a minute, by the tank's size):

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
minutes to grow. Bred pets don't add to the parents' allowance.

### Game over

If there are **no living pets, no dead ones left in the tank** (you have to say goodbye to them first), no living pets
in any of your other tanks, and you have
**less money than the cheapest pet** (a $0.80 pond snail), a *Game over* screen appears with a **Start Over** button.
