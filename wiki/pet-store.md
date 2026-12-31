# The Shop

[← Wiki index](README.md)

## Stock

What the Shop has for sale comes from `store/stock.ts`.

- **A lineup that changes:** the species are in sections: the freshwater **Fish**, **Invertebrates** and **Rare** (`section` in a species' data file,
  `STORE_SECTIONS` in `config/store.ts`) and three for salt water (`saltRow`: common fish, every other pet, rare fish). At most **8 species** of each
  (`STORE.maxPerShelf`) are for sale at once: a window that slides along a fixed shuffled order every **20 real minutes** (`STORE.rotateMinutes`), so
  every species keeps coming back. The lineup follows from the clock (`shelfLineup`), so it needs no saving and survives a reload. It is read when the
  Shop opens, never under you while you browse, and species that are away keep their stock and deliveries.
- **Limited, random stock:** each species has a few pets. Rare species (`rare` in the data, the chance a delivery brings any: axolotl 1 in 4, silver arowana and flowerhorn 3 in 10, black and Asian arowanas 1 in 5, red piranha about 1 in 3, musk turtle 4 in 10, angelfish 1 in 2, panther crab, seahorse, cleaner wrasse and Nardoa sea star 7 in 10, blue bat star 6 in 10, triangle sail mussel 8 in 10, Akoya pearl oyster 3 in 4, butterflyfish and blue tang 8 in 10, yellow tang 9 in 10, mandarinfish 7 in 10, Moorish idol 4 in 10, Japanese angelfish about 1 in 3, porcupine puffer 6 in 10, lionfish, peacock flounder, peacock mantis shrimp and red reef lobster 1 in 2, Atlantic pygmy octopus 4 in 10) often skip a delivery. Bettas arrive with a random tail, pattern, color and band, guppies with a random tail, pattern and color.
  Rarer looks cost more (betta: Koi, Marble, Crowntail, clear band, Mustard Gas; guppy: Cobra, Mosaic, Double Sword, Lyre, Multicolored).
- **Deliveries:** every 8 minutes each unsold pet has a 40% chance of having "sold" while the truck was away; the
  rest stay and the tank is topped up. If every pet sold, there is a 20% chance the delivery brings none. Every species
  starts stocked on your first visit.
- **Out of stock:** a sold-out species isn't listed, and its next delivery comes sooner (3 minutes; a rare pet whose delivery brought none waits the usual 8).

Stock is saved, so the same fish are still there when you come back before the next delivery.

## The Shop page

The **Poison Dart Frog** is sold with the turtles and amphibians, a few at a time, when the tank is 15 gal or more. It
needs dry land before it can be bought.

Under the pets, **Cleanup Crew** sells three springtails and three colors of isopod by the culture (see
[the tank simulation](tank-simulation.md#the-cleanup-crew)).

Below them, **Ant Colonies** sells a queen with her first workers ([ant colonies](tank-simulation.md#the-ant-colonies)).

The balance in the top line opens the Shop (`menus/petShop.tsx`, on the sheet of `menus/shop.tsx`) over the tank. It has **Inhabitants** (the pets), then
**Food & Care**, **Decor** and **Gear** ([what they sell](supplies.md)).

- **Inhabitants** are split into **Freshwater** and **Saltwater**, each one list ordered by price, low to high or high to low. The groups of
  a real aquarium shop (`AISLES` and `AISLE_OF` in `config/store.ts`; a new species needs one) say which water a species is in.
- **Food & Care** shows **Food** or **Care** and **Decor** shows one type at a time; both, and **Gear**, can be ordered by price.
- Only species in the lineup with a pet in stock are listed. A species you are looking at gets no
  delivery until you go back.
- Saltwater pets are sold only for a salty tank.
- It fills the screen: more and bigger cards the wider it is. On a wide screen or a phone on its side a species has its picture beside the facts and
  the Buy button; upright, the picture is on top. Messages land at the bottom, clear of the tabs and the Buy button. The rules are the "Shop page" block
  at the end of `styles.css`.
- A species opens on the very pets in stock, each with its own look, sex and price. Beside them: what it needs, whether it suits this tank, and
  its tank size, water, full size, care difficulty, temperament and diet.
- You can look around at any hour; pets are sold from 8 AM to 8 PM. **Food & Care**, **Decor** and **Gear** are always open here.
