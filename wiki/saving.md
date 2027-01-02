# Saving and time away

[← Wiki index](README.md)

## Saving and time away

Everything saves to `localStorage`: money, fish (including dead ones), items, gear, food, medicine, water state and
poop (with each poop's size), empty snail shells, the Pearl Collection, the cleanup crew's numbers and the dead leaves (per tank), the ant colony (per tank: its kind, workers, food, health and how much nest is dug, as plain numbers so older copies of the game keep them), and each shellfish's growing pearl (it keeps growing during time away), food in the water (floating, sinking or on the gravel; after a break of a minute or more it has all sunk, and anything that sat on the gravel over 30 seconds has rotted into poop), the Shop's stock, the tank size, the tank lid and feeder settings, the Tank Light's level, color and modes, snails waiting beside the tank, a picture you chose for the picture frame (not in the game right now; a small WebP or JPEG as base64 text), and whether the game was paused. Music, sound, graphics, haptics, reduce-motion, camera, wallpaper clock, temperature unit, Landscape brush and left-handed choices are separate `localStorage` keys, so Start Over and Load Backup leave them alone. So are the journal's [Messages](graphics-sound-ui.md#mobile-and-desktop-ui) (`vivaria.inbox.v1`): they stay on the device they were shown on. The [field journal](graphics-sound-ui.md#view-mode) (`vivaria.fieldNotes.v1`) and the showcase look (`vivaria.showcase.v1`) work the same way. The game was called Splashscreen before it was Vivaria: a small script at the top of `index.html` moves the old `splashscreen.*` keys to `vivaria.*` before anything reads them. The first save key of all (`fishtank.save.v1`) is still read.
Multiplayer adds two lists to the save: the gift, trade and [Market](multiplayer.md#the-market) steps already applied (`mpDone`; a pet on sale is locked by its step there) and copies of your pets
waiting at the pet post office (`mpOut`), and each tank can be marked hidden from friends (`hidden`); see [Multiplayer](multiplayer.md). Your player name and its sign-in token are
a separate key (`vivaria.player`), so Start Over and Load Backup keep them.
The shaped ground and its layers are saved per tank, and the spare soil and substrates for all of them. A copy of the
game from before the Landscape tool, still open on another device, drops save fields it doesn't know, so both are kept
where it leaves them alone: the ground as plain numbers in the tank's water readings (`env.g0…`, `l0…`;
`src/scene/ground.ts`) and the stock as entries among the owned looks. The newer stones and wood, their tilt and how
deep they are sunk are copied there the same way. Each tank's water level is a plain number there too (`env.level`, the share of a full tank; missing means full). The water pump's switch is `env.pumpOn`, the mister's `env.misterOn` and the fogger's `env.foggerOn` (missing means on), and where the pump, waterfall and fountain were put is in `gearPos`, like other gear. The tank's plant food, fresh air and Balance (`env.nutrients`, `env.air`, `env.balance`) are plain numbers there as well. Cloud saves and friends' visits carry all of it.

The save also has the small things: the eggs and their age, the algae spots, conditioner, salt mix and tools you own, what is in Storage with each plant's size,
how branches are bent and how pieces lie, the tank style, when each habitat was set up, and the last day you were paid.

It is written every 8 seconds, and when you leave or hide the page. When it is read, everything is checked and built again from what the game knows,
so a broken or edited file can't harm it (`sanitizeSave` in `save.ts`). The most it takes: 4 habitats, 100 pets and 200 pieces in each, and 40 clutches of eggs. A backup file over 5 MB is refused.

Torn fins (`torn`, `regrown`) and bitten leaves (`chewed`) are saved with each pet and plant, and vampire crabs' burrows with the tank
(`env.burrows`). Shells that shrimp have shed are not saved.

A save from before version 2.0.0 had automatic scenery. On loading, that scenery is gone and matching stones, wood and
plants wait free in storage, once; every substrate you had bought comes back as a bag of it.

The **Collection** (in the Habitat menu) is the save's `journal` list: every look you have ever had, as
`"species:variant"`. Each save adds whatever pets you have in any tank, escaped beside the tank or at the post office, so bought,
bred and gifted pets all count (ants and the cleanup crew too, as `"isopod:isopodBlue"`: `config/colonies.ts`), and a species new to the journal gets a toast. A save from before the journal fills it
in from the pets you have, without toasts.
You can move your game between devices with **Settings → Game → Backup → Save Backup / Load Backup** (all tanks at once; older
exported files still import). With an online player name, **Same Game on All Your Devices** (Settings → Game → Online) keeps
the save itself on the server and in step on every device signed in as you; see
[Multiplayer → Cloud save](multiplayer.md#cloud-save-the-same-game-on-all-your-devices). Only the save key is synced:
the device settings above, the server address and the player sign-in stay on each device, and the sync bookkeeping
(which cloud revision this device has, its device id, the on/off choice) is its own key, `vivaria.cloud`. Start
Over and Load Backup replace the game on every synced device (they upload like any other change).

**Several tanks (save version 2).** The save keeps a list of tanks, each with its own pets, items, gear, water, look and
the time it was last running, plus which one is active. In memory the active tank's fields sit flat beside the player's
(money, food, stats, …), so the rest of the game works on "the tank" as before; `writeState` packs it back into the
list, and `switchTank` swaps another one in. The page doesn't reload: `swapTank` in `main.ts` clears the old tank's
pets, food, waste, algae and shells (`Tank.clear` in `game/tank.ts`), `setTankSize` changes `TANK` in place (code reads it live), `stage.rebuild()` builds
the tank for the new size, and the new tank's world is loaded as a page load would (time away included). A version 1 save (one tank) becomes Habitat 1 when it
loads. See [More tanks](supplies.md#more-tanks).
Saves from before v2.1, when every tank came with a Lv 1 filter, keep it: it's added to their gear on load.

A [balanced](tank-simulation.md#the-ecosystem) tank is hit much less by what follows.
While you're away (capped at 1 hour, and not counted at all if you left the game paused; with several tanks, each
tank counts from when you last left it, minus any time the game spent paused, so going to a tank you haven't looked at for a while catches it up the same way) the tank gets a bit dirty
and the fish get a bit hungry, the water temperature drifts toward the room's 22 °C (over about half an hour), but never below 45% clean or 15% fullness from the time away alone (a tank that was
already worse than that stays as it was, never better). Fish can also
**sicken** while you're gone, within sensible limits:

- The first 20 minutes away are a free pass.
- After that health drains slowly, faster the hungrier the fish and the dirtier the water ended up. The most a fish
  can lose is 75 points, and its health never drops below 25 (the sick threshold is 30), so a long absence leaves it
  sick but alive. Happiness drops a little too.
- On your return a notification names the fish that got sick ("Gus got sick while you were gone!"). Medicine
  helps them as it does any sick fish.

Some things go on as they would with the game open: young pets grow, pregnancies and eggs carry on, plants grow (slowly), pearls
grow, and torn fins and bitten leaves mend (not on a sick pet or a plant in trouble). Nothing at all happens to a pet on sale on the Market.

Fish still **cannot die** while the game is closed; they only die while it's open. A fish that is close to death
restarts its 240-second countdown after a reload. The day/night clock does not advance while you're away.
