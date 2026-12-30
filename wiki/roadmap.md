# Roadmap

[← Wiki index](README.md)

## Roadmap

Ideas, in rough order. Nothing here is built yet unless marked.

### Breeding system (built)

Every pet now breeds the way it does in life or says why it can't (see [Breeding](pets.md#breeding)): live young
(guppies, seahorse fathers), egg scatterers, a betta bubble nest, guarding pairs and snail and turtle eggs. Berried
shrimp and crayfish carry their eggs under the tail, and pest snails just multiply. Baby Brine Shrimp makes the young
grow faster, and a Breeder Box keeps them safe from tank mates.

### Other ideas

- **Fish that jump out of an open tank** (built once, then removed for now). With the lid off, a stressed or startled fish
  (happiness under 35%, or fleeing) was checked about every 14 seconds with a 35% chance to leap. Most of the time it splashed
  back in with a toast, bubbles and a ring on the surface. About 30% of leaps, only when there was more than one fish,
  lost the fish for good. The last fish always landed back in. It only had toasts and effects, no jump animation, so
  bring it back with a proper arc over the rim, and perhaps make the fish land on the sideboard to be tapped back in like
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
- **Screenshot mode:** a clean, UI-free camera with a photo button.
- **A fish journal:** each fish gets stats, a birthday and a favorite food, plus a memorial list for fish that have died.
  Partly built: a pet's profile shows its size and age ("Joined 3 days ago", "Born 4 min ago"), and the Collection lists
  every species and look you've had. Still missing: a favorite food, and a memorial for pets that died.
- **A first-time tutorial,** since death makes the game less forgiving.
- **Supplies on the store shelves:** show Supplies as another shelf on the Pet Store wall, below the tank shelves,
  instead of a separate Supplies button. Cheapest version: keep the 2D shop grid and make the shelf a tappable sign or
  crate that opens it. Full version: 3D jars, medicine, plants and gear on the shelf with stock cards. That takes
  more bespoke 3D work for every item, so it's parked for now.
- **App icon badge:** when the game is installed as an app (PWA), show the number of unread inbox messages on its icon
  with the Badging API (`navigator.setAppBadge`, cleared once they're read). Works in Chrome and Edge on desktop, and on
  iPhone and iPad from iOS 16.4 when the game is on the Home Screen and notifications are allowed. Android has no number
  set by the app, only its own dot while a notification is waiting. Changing the badge while the game is closed would
  also need push notifications from the server.
