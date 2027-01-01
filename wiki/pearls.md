# Pearls

The **Akoya Pearl Oyster** (salt water) and the **Swan Mussel** and **Triangle Sail Mussel** (fresh water) grow pearls.
Harvested pearls go into the **Pearl Collection** in Storage, where you keep them or sell them to the jeweler.

## Growing a pearl

- A grown shellfish starts a pearl by itself once it's settled in: its care (mostly happiness, then health and
  fullness) must be above 35% and it must not be sick. The pearl's color and shape are settled when it starts, and good
  care tips the shape toward round.
- It takes about **45 min** (oyster), **30 min** (swan mussel) or **35 min** (sail mussel) of play in a well-kept tank.
  Poor care slows it down (down to about a third of the speed), and it stops growing while the pet is sick or very unhappy.
  It keeps growing during time away, at the care it had when you left.
- **Luster** follows the care while the pearl grows, most of all the care near the end (the outer layers are what shine): Brilliant (85%+), Bright (65%+), Soft (40%+) or Dull.
- A ready pearl left inside keeps growing, up to a fifth bigger, so waiting pays a little.
- The pet profile shows a **pearl** box (progress bar, luster so far and how to harvest), and the pet card says
  "Pearl Ready" when one is ready.
- After a harvest the shellfish rests 4 min before it starts the next pearl.

## Harvesting

1. When a pearl is ready it shows in the open shell and **twinkles** now and then.
2. With no tool in hand, tap the shellfish (or long-press it) while its shell is **open**.
3. The shell gapes, the pearl rises out of it with a shimmer, and it goes straight to the Pearl Collection, with a toast
   showing its size, luster and value.

Shellfish **filter-feed**: they can't go after food, so they draw in flakes and pellets that drift or settle within about a
hand's width of the shell (no need to drop food right on top). A sick one doesn't feed. They also pick at the film in the
water, which keeps them fed in a clean tank, but dirty water (cleanliness 35 or below) stops that, so keep it clean.

Played in [Play mode](getting-started.md#play-mode), a mussel or oyster can clap shut itself (`Space` or the **Shut** button), which startles the pets close by.

Shellfish are wary, as in life:

- A tap while the shell is shut, or a knock on the glass nearby, makes it **clamp shut** for a few seconds. Wait for it
  to open again and tap gently.
- Now and then it claps shut by itself for a moment to clear its gills.
- A stressed shellfish keeps its shell half shut, and a sick one keeps it shut.
- Tapping one with no pearl ready makes the camera follow it. Its profile (Habitat → Inhabitants) says how the pearl is coming along, or why none has started.
- A shellfish on sale on the Market keeps its pearl: it goes with it.

If a shellfish dies with a ready pearl inside, the pearl is saved to the collection, and the empty shell is left to
clear up like a snail's (it opens out, nacre up).

## The Pearl Collection

Storage (Habitat → Storage) has a **Pearl Collection** section, shared by all your tanks. Each pearl shows its color,
shape, size, luster, which pet grew it and what it's worth. **Sell** one, or **Sell All** at once (it asks first). The
collection holds up to 200 pearls; past that, the oldest is sold for you.

A pearl's value is the species' base × (size / 7 mm)² × shape × luster × color:

| Shape | × | Luster | × | Color | × |
| --- | --- | --- | --- | --- | --- |
| Round | 2 | Brilliant | 2 | Blue | 3 |
| Near-round | 1.45 | Bright | 1.4 | Golden | 2.6 |
| Drop | 1.15 | Soft | 1 | Purple | 2.2 |
| Oval | 1 | Dull | 0.55 | Lavender | 1.6 |
| Button | 0.8 | | | Rosé | 1.3 |
| Baroque | 0.75 | | | Pink, Peach | 1.2 |
| Rice | 0.45 | | | Silver | 1.15 |
| | | | | White | 1 |
| | | | | Cream | 0.85 |

| Species | Base | Size | Colors | Shapes |
| --- | --- | --- | --- | --- |
| Akoya Pearl Oyster | $5 | 6–8.5 mm | White, cream, rosé, silver; rarely golden or blue | Mostly round and near-round |
| Swan Mussel | $4 | 3.5–7 mm | White, cream, peach, pink, lavender | Mostly baroque and rice |
| Triangle Sail Mussel | $3 | 6–11 mm | White, pink, peach, lavender, purple | Oval, drop, near-round, baroque |

A well-kept oyster's round, brilliant pearl fetches about $25–40; a big purple sail mussel pearl can fetch more.

## The shellfish

| Pet | Water | Price | Likes | Tank | What it does and wants |
| --- | --- | --- | --- | --- | --- |
| Akoya Pearl Oyster (*Pinctada fucata*) | Salt | $32 (+) | 20–27 °C | Small | A flattish brown or green shell with a long straight hinge and two little "ears", made of thin leaves that end in rows of flat scales, with dark rays, a worn beak and patches of pink crust and green film; mother of pearl inside, with a dark, pale-rayed border. Lies on its right valve, anchored by a tuft of byssus threads, its shell open a crack and its fringed mantle showing. Never moves. Wants live rock and clean water. Only an octopus, mantis shrimp or pufferfish can get into it. Rare. |
| Swan Mussel (*Anodonta cygnea*) | Fresh | $14 (+) | 14–24 °C | Small | A big, thin olive or amber shell with dark winter rings and a worn, pale beak, standing front end down in the gravel. At the raised back end its two siphons show: a long slit fringed with little feelers that draws water in, and a small smooth one above it that lets it out. Every few minutes it ploughs slowly through the gravel for a while (more at night) on its **foot**: a pale, blade-shaped tongue it pushes out between the valves at the front end. Each stroke the foot reaches forward into the gravel, swells its tip to anchor, then contracts and drags the shell after it in a lurch, front end dipping; a fright draws it straight back in as the shell snaps shut. |
| Triangle Sail Mussel (*Hyriopsis cumingii*) | Fresh | $22 (+) | 18–28 °C | Medium | The pearl farmer's mussel: a flat dark brown or jade shell, its beak worn chalk white, with a tall, folded wing (sail) along its back. Ploughs the gravel like the swan mussel. Rare. |

All three filter the water a little and are `kind: "snail"` pets: they don't breed in a home tank (their larvae need
fish hosts or open water), and no fresh water hunter can get into them.

## Code

- `src/config/pearls.ts`: pearl colors, shapes, luster, `startPearl`, size and value.
- `src/config/species/marine/akoya.ts`, `src/config/species/bivalves/`: the species, each with a `pearls` entry.
- `src/models/critters/bivalve.ts`: the oyster's shell (leafy valves, nacre, mantle, byssus, the empty shell) · `mussel.ts`: the two mussels
  (shell, siphons, foot) · `pearl.ts`: the pearl in the gape, the twinkle and the harvest pop, for all three.
- `src/entities/pets/species/bivalve.ts`: `Bivalve` (a `Snail`): opening and shutting, pearl growth and `harvest()`.
- `src/game/pearls.ts`: the collection (collect, price, sell). `main.ts` `tapShellfish` runs a harvest tap;
  `menus/storage.tsx` draws the Pearl Collection and `menus/pet.tsx` the profile's pearl box.
