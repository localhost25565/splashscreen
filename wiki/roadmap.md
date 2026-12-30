# Roadmap

[← Wiki index](README.md)

## Roadmap

Ideas, in rough order. Nothing here is built yet unless marked.

### Breeding system (built)

Every pet now breeds the way it does in life or says why it can't (see [Breeding](pets.md#breeding)): live young
(guppies, seahorse fathers), egg scatterers, a betta bubble nest, guarding pairs and snail and turtle eggs. Berried
shrimp and crayfish carry their eggs under the tail, and pest snails just multiply. Baby Brine Shrimp makes the young
grow faster, and a Breeder Box keeps them safe from tank mates.

### Vivariums (in progress)

Tanks that hold a habitat, not only water, shaped and planted by the player (see the
[vivarium plan](vivarium-plan.md)):

Built so far (Phases 1 to 9, see [what changed](vivarium-changes.md)): shaping the ground, stones and wood, a water
level for each tank, flowing water, living plants, humidity and land pets, a cleanup crew, the poison dart frog and ant
colonies. The plan lists what is left, such as the ecosystem balance and more tank shapes.

### Following ants underground (future)

Today an [ant colony](tank-simulation.md#the-ant-colonies) digs its nest flat against the front glass. An ant out on the
ground can be tapped and followed, but one in a tunnel can't be picked, and when a followed ant goes down the hole the
camera still looks from above.

- **Follow ants at the glass** (a smaller first step): tap any ant, above ground or in a tunnel, to follow it.
- **Tunnels through the whole bed:** the nest branches to the middle and back of the tank too, with some tunnels still
  along the front glass. The nest is drawn as one flat sheet now, so this needs real depth, and has to stay light enough
  for phones.
- **Cutaway view:** when the followed ant goes underground, the camera swings to the side and the soil in front of it is
  sliced away, showing its tunnel in cross-section. The slice moves with the ant and closes when it comes back out.
- **Follow an Ant** in Habitat → Inhabitants picks one, or goes straight to the queen.
- **A card** says what the ant is doing ("Carrying a seed home", "Digging", "Visiting the queen"); a swipe goes to the
  next ant.

### Changing or splitting Messages and Pet Notes (future)

Today the **Journal** holds both, as two pages (see [View mode](graphics-sound-ui.md#view-mode)). They do different jobs:
**Messages** is an inbox of important news, sales and gifts, while **Pet Notes** is a record of what the pets were seen
doing in each tank. In the future they may be changed, or split so each has a place of its own instead of sharing one
panel. Still to decide: which of the two, where each one opens from, and what they are called.

### Other ideas

- **Fish that jump out of an open tank** (built once, then removed for now). With the lid off, a stressed or startled fish
  (happiness under 35%, or fleeing) was checked about every 14 seconds with a 35% chance to leap. Most of the time it splashed
  back in with a toast, bubbles and a ring on the surface. About 30% of leaps, only when there was more than one fish,
  lost the fish for good. The last fish always landed back in. It only had toasts and effects, no jump animation, so
  bring it back with a proper arc over the rim, and perhaps make the fish land beside the tank to be tapped back in like
  the escaping snails.
- **Goals and achievements:** for example "tank clean for 10 minutes", "5 happy fish", "first baby fish", with
  allowance bonuses or decor as rewards.
- **Account level:** the player earns experience for looking after the tanks (feeding, cleaning, healthy pets, breeding,
  finished goals) and levels up, with the level shown by their name, to friends too. Levels unlock features of the
  game: for example, level 10 allows more tanks (the limit is 4 for everyone now, `MAX_TANKS`). To decide: what the
  other levels unlock, and how players with an older save start out (they shouldn't lose anything they already have).
- **Daily goals:** a few small tasks each day, for example "adopt a fish", "play with your fish", "drop some food" or
  "clean the tank", for allowance money and account experience. They change every day, only ask for things the player's
  tanks can do, and missing a day costs nothing. Both must be part of the save, so a second device can't collect a
  day's reward twice.
- **Fish to adopt:** now and then, at random, a fish looking for a home turns up and the player can adopt it. Can count
  for the "adopt a fish" daily goal on days one is offered. To decide: whether it's free, and what happens when there's
  no tank that suits it.
- **Playing with your fish:** something to do together that cheers the fish up, for the "play with your fish" daily
  goal. To decide: what the play is (it should suit how the real animal behaves).
- **Random events:** a power cut makes the heater drop.
- **Screenshot mode:** a clean, UI-free camera with a photo button. Partly built: [View mode](graphics-sound-ui.md#view-mode)
  can hide its controls; the photo button is missing.
- **A fish journal:** each fish gets stats, a birthday and a favorite food, plus a memorial list for fish that have died.
  Partly built: a pet's profile shows its size and age ("Joined 3 Days Ago", "Born 4 min ago"), and the Collection lists
  every species and look you've had. Still missing: a favorite food, and a memorial for pets that died.
- **A first-time tutorial,** since death makes the game less forgiving.
- **A backdrop for the stage:** something to choose for the space around the tank, which floats in the dark now
  (`scene/surround.ts`), apart from the backdrops inside the tank. To decide: what there is to choose from (colors and
  soft light, or whole scenes) and whether it's bought in the Shop or a free setting. It has to look right from every
  side, since the camera goes all the way round.
- **App icon badge:** when the game is installed as an app (PWA), show the number of unread messages on its icon
  with the Badging API (`navigator.setAppBadge`, cleared once they're read). Works in Chrome and Edge on desktop, and on
  iPhone and iPad from iOS 16.4 when the game is on the Home Screen and notifications are allowed. Android has no number
  set by the app, only its own dot while a notification is waiting. Changing the badge while the game is closed would
  also need push notifications from the server.
