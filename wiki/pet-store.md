# Pet Store

[← Wiki index](README.md)

## Pet Store

The Shop button opens the Pet Store: real tanks standing on wooden shelves, one tank per species, one shelf per section:
**Fish** on top, **Invertebrates** (shrimp, snails, crabs and the freshwater mussels) in the middle and **Rare & Unique** (the freshwater angelfish, the
silver, black and Asian arowanas, the red piranha, the flowerhorn, the African dwarf frog, the axolotl and the common musk turtle) at the bottom. The **Saltwater** pets ([saltwater pets](pets-saltwater.md)) have a block of their own to the right of those shelves, past an empty space and in front of a sea-blue wall: salt fish beside Fish, the cleaner shrimp, hermit crab, sea stars, mantis shrimp, octopus and pearl oyster beside Invertebrates, and the rarer salt fish beside Rare & Unique (`saltRow` in `store/stock.ts`: common fish on the first row, every other pet on the second, rare fish on the third). Swiping right along a shelf carries on into the saltwater block (`storeLayout` and `shelfLineup` in `store/stock.ts`). Saltwater pets are sold only for a salty tank (the card says "Needs a Saltwater Tank" otherwise), and their display tanks are dressed as a reef: bluer water, white sand, live rock and coral. A tag on the shelf edge under each tank names the pet in it, and the header shows which shelf you're on. A species' shelf comes
from `section` in its data file (default: fish for fish, invertebrates for shrimp, snails, crabs and mussels; `STORE_SECTIONS` in
`config/store.ts` lists the shelves). It is open 8 AM to 8 PM in-game; when it is closed the Shop button shows a message instead.

- **Shuffled and cycled shelves:** a shelf holds at most **8 tanks** (`STORE.maxPerShelf`). Every **20 real minutes**
  (`STORE.rotateMinutes`) each shelf is reshuffled into a new order. A shelf with more than 8 species (all three freshwater ones:
  9 fish, 17 invertebrates and 9 rare pets) shows 8 at a time: a window that slides along a fixed shuffled order, so every species keeps coming back
  (with 17 invertebrates, including the crabs and mussels, each one is on the shelf for about 8 rotations in every 17). The lineup follows from the clock
  (`shelfLineup` in `store/stock.ts`), so it needs no saving and survives a reload; the shelves change when you next
  walk in, never under you while you browse. Species off the shelves keep their stock and deliveries.

- **Going in and out:** the loading screen plays when you enter and leave the store, covering the switch.
- **Browse:** swipe left/right to move along a shelf and up/down to change shelf (or use the arrow keys). Pinch, scroll or `-` / `+` to switch between one tank and a block of four.
- **Pick:** tap a pet (the tap must land on the pet itself). It comes up to the front glass and turns side-on (a crab faces you), a soft glow ring marks the selected fish, and a card shows its look, scientific name,
  price and what it needs, with **Buy** or **Back**. What you see is exactly what you buy, except for its size: a shrimp's tank is seen from close up and an arowana's from further back, so the small pets are shown bigger and the big ones smaller than at home (see [Real sizes](real-sizes.md)).
- **Limited, random stock:** each tank holds a few fish. Rare species (`rare` in the data, the chance a delivery brings any: axolotl 1 in 4, silver arowana and flowerhorn 3 in 10, black and Asian arowanas 1 in 5, red piranha about 1 in 3, musk turtle 4 in 10, angelfish 1 in 2, panther crab, seahorse, cleaner wrasse and Nardoa sea star 7 in 10, blue bat star 6 in 10, butterflyfish and blue tang 8 in 10, yellow tang 9 in 10, mandarinfish 7 in 10, Moorish idol 4 in 10, Japanese angelfish about 1 in 3, porcupine puffer 6 in 10, lionfish, peacock flounder, peacock mantis shrimp and red reef lobster 1 in 2, Atlantic pygmy octopus 4 in 10) often skip a delivery. Bettas arrive with a random tail, pattern, color and band, guppies with a random tail, pattern and color.
  Rarer looks cost more (betta: Koi, Marble, Crowntail, clear band, Mustard Gas; guppy: Cobra, Mosaic, Double Sword, Lyre, Multicolored).
- **Deliveries:** every 8 minutes each unsold pet has a 40% chance of having "sold" while the truck was away; the
  rest stay and the tank is topped up. If every pet sold, there is a 20% chance the delivery brings none. Every tank
  starts stocked on your first visit.
- **Out of Stock:** an empty or sold-out tank has a big *OUT OF STOCK* tag across its glass, and its next delivery comes sooner (3 minutes; a rare pet whose delivery brought none waits the usual 8).
  A delivery waits while you're looking at a pet in that tank.
- **Supplies:** the button in the top-right opens the Supplies shop.

Stock is saved, so the same fish are still there when you come back before the next delivery.

## The Shop page

Watch mode has a Shop of its own (`ui/petShop.ts`, on the Supplies sheet): the balance in the top line opens it over the tank, with no loading
screen. It sells the same stock as the 3D store above, which is still reached from the normal screen.

- **Pets** are split into **Freshwater** and **Saltwater**, then into the groups of a real aquarium shop (`AISLES` and `AISLE_OF` in
  `config/store.ts`; a new species needs a group there).
- Only species on the shelves with a pet in stock are listed. The shelves are read when the Shop opens, and a species you are looking at gets no
  delivery until you go back.
- It fills the screen: more and bigger cards the wider it is. On a wide screen or a phone on its side a species has its picture beside the facts and
  the Buy button; upright, the picture is on top. Messages land at the bottom, clear of the tabs and the Buy button. The rules are the "Shop page" block
  at the end of `styles.css`.
- A species opens on the very pets in stock, each with its own look, price, needs and whether it suits this tank.
- You can look around at any hour; pets are sold from 8 AM to 8 PM. **Food & Care**, **Decor** and **Gear** are always open here.
