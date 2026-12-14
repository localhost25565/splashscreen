# Saltwater pets

[← Wiki index](README.md) · [All pets](pets.md) · [Freshwater pets](pets-freshwater.md)

These need [salt water](saltwater.md#salinity).

They have their own **Saltwater** block in the [Pet Store](pet-store.md), to the right of the freshwater shelves (a
species goes there because of its water: `sectionOf` in `config/store.ts`). Salt fish stand beside the Fish shelf,
invertebrates beside Invertebrates, and the rarer ones (those with a `rare` delivery chance) beside Rare & Unique.

## Species

| Pet | Scientific name | Price | Likes | Bioload |
| --- | --- | --- | --- | --- |
| Ocellaris Clownfish | *Amphiprion ocellaris* | $16 (+) | 24–28 °C | 0.6 |
| Royal Gramma | *Gramma loreto* | $14 | 24–28 °C | 0.45 |
| Four-Stripe Damselfish | *Dascyllus melanurus* | $7 | 23–28 °C | 0.5 |
| Bicolor Blenny | *Ecsenius bicolor* | $11 | 24–28 °C | 0.45 |
| Bluestreak Cleaner Wrasse | *Labroides dimidiatus* | $18 | 24–28 °C | 0.4 |
| Skunk Cleaner Shrimp | *Lysmata amboinensis* | $15 | 24–28 °C | 0.35 |
| Seahorse | *Hippocampus kuda* | $26 (+) | 23–26 °C | 0.5 |
| Yellow Longnose Butterflyfish | *Forcipiger flavissimus* | $28 | 24–28 °C | 0.9 |
| Blue Tang | *Paracanthurus hepatus* | $32 | 24–28 °C | 1.2 |
| Nardoa Sea Star | *Nardoa novaecaledoniae* | $22 (+) | 24–27 °C | 0.4 |
| Porcupine Pufferfish | *Diodon holocanthus* | $30 | 24–28 °C | 1.6 |
| Peacock Mantis Shrimp | *Odontodactylus scyllarus* | $35 | 24–28 °C | 0.6 |
| Red Lionfish | *Pterois volitans* | $38 | 23–28 °C | 1.8 |

| Pet | Tank (sold / happy) | What it does and wants |
| --- | --- | --- |
| Ocellaris Clownfish (orange, black, snowflake) | Small | Lives in a **Bubble-tip Anemone**: with one in the tank it spends most of its time nestled in it or hovering over it. Wants one. |
| Royal Gramma | Small | Keeps to **live rock**, hovering at a ledge, often rolled over upside down under it. Wants rock. |
| Four-Stripe Damselfish | Small / Medium | Hardy and bold. Nips smaller, gentler reef fish (clowns, grammas, blennies, seahorses, wrasses) and gets scrappy when crowded. |
| Bicolor Blenny | Small | No swim bladder: hops from perch to perch (rock tops, else the gravel), props itself up and looks about. Wants rock. |
| Bluestreak Cleaner Wrasse | Small / Medium | Swims up to one fish after another and cleans it. Wants at least 3 fish to clean. |
| Skunk Cleaner Shrimp | Small | A crawler with long white feelers. Fish that pass its station get cleaned. |
| Seahorse (yellow, black, red) | Small / Medium | A poor swimmer that stays upright and spends most of its day hitched to **coral** (or a plant). Fast, pushy tank mates unsettle it. Cooler water (23–26 °C). |
| Yellow Longnose Butterflyfish | Medium / Large | Picks at the live rock with its long snout. Wants rock. |
| Blue Tang | Medium / Large | Swims laps and grazes **Caulerpa**. Wants a plant to graze, rock to dive into and open water. |
| Nardoa Sea Star | Medium | Glides slowly, grazing film off rock and glass. Hates dirty water. Wants rock. Breaks down when it dies (no shell). |
| Porcupine Pufferfish | Medium / Large | Watches you with big eyes and crunches shrimp and snails now and then. A real fright makes it **puff up into a spiky ball** for a few seconds. Eats pellets. |
| Peacock Mantis Shrimp | Medium | A green smasher with leopard-spotted shoulders and eyes that swivel on their own. Walks the sand and makes short swims (it never climbs the glass), punching its clubs out now and then (more often when alarmed). A hunter like the panther crab: smashes snails and shrimp and grabs slow or bottom-dwelling fish (45% per check), but leaves the sea star alone. Wants live rock to dig in under, and no other mantis shrimp. Rare (1 in 2 deliveries). **Controllable**. |
| Red Lionfish | Medium / Large | Drifts with its fans spread and swallows any fish under about half its length, and shrimp. Wants rock to hang under. Eats pellets. |

**Cleaners** (`cleaner: true`): any fish close to a cleaner shrimp or a cleaner wrasse slowly gains health and
happiness while it's there (`cleanStations` in `game/tankLife.ts`).

For what they stress and hunt, see the [mixed-tank rules](pets.md#mixed-tank-rules).
