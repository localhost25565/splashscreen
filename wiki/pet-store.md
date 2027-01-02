# The Shop

[← Wiki index](README.md)

## Stock

What the Shop has for sale comes from `store/stock.ts`.

- **Every species, every day:** all of them are always listed, each under its class.
- **Limited, random stock:** each species has a few pets. Rare species (`rare` in the data, the chance a delivery brings more: axolotl 1 in 4, silver arowana and flowerhorn 3 in 10, black and Asian arowanas 1 in 5, red piranha about 1 in 3, musk turtle 4 in 10, angelfish 1 in 2, panther crab, seahorse, cleaner wrasse and Nardoa sea star 7 in 10, blue bat star 6 in 10, triangle sail mussel 8 in 10, Akoya pearl oyster 3 in 4, butterflyfish and blue tang 8 in 10, yellow tang 9 in 10, mandarinfish 7 in 10, Moorish idol 4 in 10, Japanese angelfish about 1 in 3, porcupine puffer 6 in 10, lionfish, peacock flounder, peacock mantis shrimp and red reef lobster 1 in 2, Atlantic pygmy octopus 4 in 10) often have just one, but never none. Bettas arrive with a random tail, pattern, color and band, guppies with a random tail, pattern and color.
  Rarer looks cost more (betta: Koi, Marble, Crowntail, clear band, Mustard Gas; guppy: Cobra, Mosaic, Double Sword, Lyre, Multicolored).
- **Deliveries:** at **12 AM and 12 PM** on the in-game clock (every 10 real minutes) each unsold pet has a 40% chance of having "sold" while the truck was away; the
  rest stay and every tank is topped up. That clock stands still while the game is paused or closed, so
  coming back after 10 real minutes or more brings a delivery too. Every species starts stocked on your first visit.
- **Sold out:** only you can empty a tank, by buying every pet in it. Its card stays in the list, dimmed, and says when it is back: at the next 12.

Stock is saved, so the same fish are still there when you come back before the next delivery.

## The Shop page

The **Poison Dart Frog** is sold with the amphibians, a few at a time, when the tank is 15 gal or more. It
needs dry land before it can be bought.

The cleanup crew stands among the arthropods, tagged **Cleanup Crew**: three springtails, and isopods in three colors on one card, by the culture (see
[the tank simulation](tank-simulation.md#the-cleanup-crew)).

An ant colony (under Insects) is a queen with her first workers ([ant colonies](tank-simulation.md#the-ant-colonies)).

The balance in the top line opens the Shop (`menus/petShop.tsx`, on the sheet of `menus/shop.tsx`) over the tank. It has **Inhabitants** (the pets), then
**Food & Care**, **Decor**, **Gear** and **Tools** ([what they sell](supplies.md)).

- Each department has **aisles**, and one aisle shows at a time. Where there is room (900 px wide, or a phone on its side) departments and
  aisles are one list down the left side, which stays while you look at a species. On a narrow screen the departments are tabs and the
  aisles a row under them that scrolls sideways.
- **Inhabitants** is sorted as science does (`config/store.ts`). Its aisles are branches of the animal kingdom (`BRANCHES`): **Vertebrates**,
  **Arthropods**, **Mollusks** and **Echinoderms**, each with a line saying what is in it. Over the list, **filters** show one class (`CLASSES`:
  Fish, Amphibians, Reptiles; Crustaceans, Insects, Springtails; Snails, Bivalves, Cephalopods) or all of them, and a choice of **water**: All,
  Freshwater or Saltwater. The Shop opens on the vertebrates of the water of the tank you are in. The numbers follow the water, and a class
  with nothing in it is left out.
- A list of several classes has them as headings; one class has its groups (`GROUPS`: Cichlids, Shrimp, Isopods…). A new species needs a group
  in `GROUP_OF`. Species that can't live in this tank come last, under **Not for This Tank**.
- Every aisle can be ordered by price, low to high or high to low.
- A species you are looking at gets no delivery until you go back.
- Saltwater pets are sold only for a salty tank.
- It fills the screen: more and bigger cards the wider it is. On a wide screen or a phone on its side a species has its picture beside the facts and
  the Buy button; upright, the picture is on top. Messages land at the bottom, clear of the tabs and the Buy button. The rules are the "Shop page" block
  at the end of `styles.css`.
- Everything opens on a screen of its own (`menus/detail.tsx`). A species opens on the very pets in stock, each with its own look, sex and price. Beside them: what it needs, whether it suits this tank, and
  its tank size, water, full size, care difficulty, temperament and diet.
- On its own screen a pet is the model itself, alive (`menus/turn.tsx`, `ui/turntable.ts`; the cards stay pictures). Drag to turn it, pinch or scroll to
  zoom, double tap to put it back; with the keyboard, the arrows, plus, minus and Home. It starts exactly as its picture shows it, and the picture stays until the
  graphics card is ready to draw it, which can take a few seconds the first time. On a touch screen, up and down still scrolls the page. While it stands
  there by itself, it and the covered tank are drawn 30 times a second. Items still have a picture only.
- Everything is sold at any hour, day or night.
