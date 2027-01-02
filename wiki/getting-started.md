# Getting started and controls

[← Wiki index](README.md)

## What the game is

A vivarium simulator game for phones and desktop, built with **Bun, Three.js and React** (React Three Fiber runs the 3D scene). Every visual (pets, plants, rocks,
castle, bubbles, food, algae, gravel, water, even the logo and app icon) is generated in code: shapes built from geometry, with
their colors and fine detail worked out on the points and in the shaders. There are **no image, texture or model files** in
the project. The pets are realistic and as big as the real animals (see [Real sizes](real-sizes.md)).

As the player, you build and look after your own vivarium, from a full freshwater or saltwater tank to a planted shore or dry land. Feed
your pets, keep the glass clean and the water healthy, and shape the ground they live on. At midnight
(in-game) you're paid for good care. Spend it at the Shop on new pets (fish, shrimp, snails, crabs, frogs and more), or on
plants, decor, tank backgrounds, substrates, gear, food and medicine. Neglect has consequences: pets
get sick, and if it goes on long enough they can die. A new game starts with **one random fish** (a betta or a guppy, the original fish that are happy in a bowl) in an empty 5 gal **Bowl** with **no filter**, **no lid** and $5.00, so every plant, decor piece and bit of gear (the Lv 1 filter included) is something you buy. If your tank is
empty and you can't afford even the cheapest pet, it's [game over](economy.md#game-over).

## How to play

### The tank

The game opens on your whole tank ([View mode](graphics-sound-ui.md#view-mode) describes everything on the screen). A line at the top has the
tank's name, the [in-game clock](tank-simulation.md#day-and-night), the temperature and cleanliness, your balance (which opens the **Shop**), **Pause**
and **Settings**. The bar at the bottom has **Actions**, **Habitat** and **Journal**.

With no tool in hand, a tap does what the thing under it needs:

| Tap | What happens |
| --- | --- |
| A pet | The camera follows it close up, with a card that says what it is doing |
| A snail that climbed out, or the red **!** over it | It goes back into the water |
| A pet that died | You say goodbye, and it is taken out |
| A pearl oyster or mussel with a ready pearl | You harvest the pearl, if the shell is open (with no pearl ready, the camera follows it) |
| A plant that was dug up | It is planted again |
| The top of the tank, once you own a Tank Lid | The lid goes on or comes off |
| A springtail, an isopod, an ant or the ants' nest | The camera closes in on it and a message gives its name (and size); zoom in for a still closer look |
| The front glass, with nothing under it | A knock: nearby fish dart off or come to look |

In a paused tank, a tap on something that needs a hand starts it again. With the controls hidden, the first tap only brings them back. Drag to look
round the tank. On a [visit](multiplayer.md) to a friend's tank a tap on a pet lets you swim as it and a tap on bare glass knocks; pearls are for
the owner to harvest.

The **tools** are in the Actions menu: tap one to pick it up, and **Done** (or `Esc`) to put it away.

| Tool | Key | What it does |
| --- | --- | --- |
| **Feed** | `1` | The button over the bar shows the food in hand and how much is left: tap it for another. Tap the water to drop one pinch of flakes or a pellet. From the front it lands at a random depth; turn the view to look down into the tank and it lands where you tap on the water. Fish nearby come to look. A Bowl only takes food through its opening. **Drag** to sprinkle a trail (one pinch about every 34 px). Every pinch costs food (when the water already holds all the food it can, a tap drops nothing and costs nothing), and what isn't eaten rots into poop, so don't overfeed. |
| **Tools** | `2` | Opens a page with the tools you hold in the tank in 3D: **Sponge** (`5`), **Vacuum** (`6`), **Net** (`7`) and **Scissors** (`8`). With one in hand, a button above the bar shows which: tap it for a menu to swap it (a tap on the tank closes the menu without using the tool); `2` or **Done** puts it away. The lid comes off while a tool is in. A drag that starts beside the tank (or the right mouse button) turns the view. |
| **Sponge** | `5` | Drag to wipe algae and unwanted eggs off. It lies against the glass, and reaches in for algae on the back glass, stones and wood. A stroke can start a little off the glass. Put two fingers down together to zoom: a thumb or palm that touches the screen during a stroke is ignored. |
| **Vacuum** | `6` | Drag along the ground to suck up poop, empty snail shells, shells shrimp have shed and dead leaves. |
| **Decorate** | `3` | Drag plants and decor left/right. Drag up/down to push them back or bring them forward. Items stop at the glass; a plant can stand right up against it, and its leaves bend along the pane. Tap a plant or decoration to select it: a bar shows **Place** (done with it), a button with the name of the adjustment used last, which opens a row that stays while you use it, with **Lean** and **Tip** (tilt it, keys `T` and `Y`), **Sink** and **Lift** (push it into the ground or back out, `↓` and `↑`), **Bend** for Driftwood and Spider Wood (`G`: each main branch has a round handle; drag it, or nudge it with the arrow keys. A branch never bends into the ground or through the glass), and **Store**, which puts it into [storage](supplies.md#storage) to use again. A piece you put down sinks to the ground, comes to rest the way it would in life, and stays there. Dragged onto stones or wood it rests on top of them. **swipe left or right on an empty part of the tank** to turn the selected item smoothly to any angle, or use the mouse wheel over it (5° a notch); a tap on the tank or the `R` key turns it a quick 45° step. Gear moves too: the **air bubbler** goes anywhere on the gravel (its airline and bubble stream come along), the **heater** and **chiller** slide left/right along the back glass, and the **filter** slides along the back rim (its outflow bubbles follow), as do the **protein skimmer** and **auto top-off**, and the **auto feeder** slides along the rim. The **tank light** hangs under the lid and doesn't move. Gear spots are saved. Tap a piece of gear for its **Turn Off** button: it comes out of the tank and stops working, and you still own it. Switch it on again in **Habitat → Equipment** and it goes back where it stood. Feed and Clean turn the same way, from beside the tank or with the right mouse button. To look round while decorating, drag an empty spot (with a piece selected, drag beside the tank) or drag with the right mouse button. |
| **Landscape** | `4` | Shape the ground. The view tips down to look on it. Pick **Raise**, **Dig** or **Smooth** from the button over the bar, then hold or drag on the ground (mouse or finger). The panel lists your substrates and how much of each is spare, with a **Shop** shortcut to [buy more](supplies.md#substrates). Raising lays the chosen one; you can dig right down to the glass floor. Ground left too steep slides down to its natural slope: sand lies flattest, soil stands steepest, and stones and wood hold it back. The lid is off while you work. **Brush** sets how big the brush is (50 to 250%) and how strongly it works (1 to 5), and is kept on this device. Picking a substrate picks **Raise** too. To look round, drag beside the tank (or drag with the right mouse button); **Front View** brings you back. The **Substrate & Water** button at the right side of the screen opens into a panel over itself, with two tabs: **Substrate** and **Water Level**. It stays open while you work: hide it with **×**. On a phone it hides by itself once you pick a substrate or touch the tank. What you dig goes back into your stock, so reshaping what you own is free. Pets, plants, decor and food follow the ground. The panel also sets the water level (below). |
| **Net** | `7` | Until you buy the [Aquarium Net](supplies.md), its row opens the Shop. The net dips into the tank and follows your finger or mouse. Sweep it through duckweed to scoop it into the bag, then lift it out of the water to empty it and get paid. It picks up pets that died the same way (up to three at a time); lifting it out says goodbye to them. The bag holds about one and a half full rafts. It works from any side; looking straight down, move it off the tank to lift it. |
| **Scissors** | `8` | Until you buy the [Aquascaping Scissors](supplies.md), its row opens the Shop. Tap a plant where you want to cut it: it is cut back to about that height (see [Living plants](tank-simulation.md#living-plants)). Press and drag to aim; they cut where you let go. The blades open wide when they are at a plant that can be cut. A cut can be undone. |

**Water level:** **Landscape → Substrate & Water** sets how high the water stands in this tank, from **Full** to **Dry**, with a slider or the **Drain** and **Fill** buttons. **Dry** drains even the deepest hole. Water finds its level: ground above it is dry, and a dug hollow stays dry until the level reaches it, so you can shape ponds, shores and islands.

Your pets live in the water, so it never drains below what the biggest of them needs over the deepest spot. To drain a tank further, move its pets to another tank first. Pets keep to the water, and if heaped ground would leave them too little, the water rises to suit them. No pet is ever left dry.

**Flowing water:** buy a **Water Pump** (Shop → Gear), then a **Waterfall** or a **Fountain**, and lower the water so there is land for it. Drag each into place with **Decorate**: the pump goes in the pool, the waterfall on ground or stones above it. The waterfall faces downhill by itself until you turn it: tap it again, swipe sideways, scroll over it or press R, as with a decoration. While you carry the pump its hose and cord are out of sight; they are run again where you put it down. A waterfall or fountain stops pouring while you carry it, and starts again where you put it down. The water runs downhill over whatever you shaped and follows the water level. The pump's switch is in **Habitat → Equipment**.

**Ants:** a colony bought in the Shop is looked after from **Habitat → Inhabitants**, where you feed it ([the ant colonies](tank-simulation.md#the-ant-colonies)).

**Play**, in the same menu, lets you be a pet ([Play mode](#play-mode)). The **Habitat** menu (`E`) has a page each for your pets (**Inhabitants**), the
**Water** (the water gauges, the filter, water conditioner and [salt water](saltwater.md) care), the **Equipment**, [Storage](supplies.md#storage), the
Collection, [My Habitats](supplies.md#more-tanks) and, when you're online, [Friends](multiplayer.md) and the [Market](multiplayer.md#the-market). `Esc` closes whatever is open.

**Equipment** starts with a tile for each piece of gear (filter, lid, heater, chiller, air bubbler, water pump, mister, fogger, auto feeder and tank light; anything else you turned off from Decorate shows here too): tap one to switch it on
or off, or **Get One** to buy it. Below are the settings of what is on: the **Target Temperature** the heater and chiller aim for (18 to 30 °C), and the feeder's and the [light's](supplies.md#supplies), folded under **Feeding** and **Light** until you tap them. Then comes the **Tank Style** (**Framed** with dark trim, or rimless **Glass** with
teal-tinted glass edges).

### Undo and redo

**Undo** and **Redo** stand at the left side while Decorate, Landscape or the Scissors are in hand (`Ctrl`/`Cmd`+`Z` and `Ctrl`/`Cmd`+`Shift`+`Z` on a keyboard).

- One step is one brush stroke, one change of the water level, or one piece placed, moved, turned, tilted, sunk, bent or stored, or one plant cut. Moving gear and **Turn Off** count too.
- Soil, substrates, stored pieces and cuttings go back where they came from, so nothing is made or lost. Shop purchases are not undone.
- Only the layout goes back. Plants keep what they grew, and pets, water readings, ants' nests and the clock are left alone. A pet standing where ground comes back is lifted onto it.
- A step that is no longer possible (the plant died, its cuttings were used, no room is left) is skipped with a message, and nothing changes.
- The last 100 steps are kept for the tank on screen, for this visit: another tank, a bigger one or a reload starts afresh.

### Wallpaper mode

**Hold the full screen button** at the bottom right (or `F`) until its border has filled with gold to turn the game into a live
wallpaper. A ripple rolls out from your finger, like NameDrop on an iPhone, the HUD, toasts and "+$" pop-ups hide, the
camera eases back to the front view and the page asks to go full screen when you lift your finger. Orbiting and zooming are
off, but the scrub brush works: drag to clean as usual (the brush ring only shows while you touch), and a **tap knocks on
the glass** so nearby fish dart off or come to look. **Hold still for 0.8 s** anywhere (a hint says so as it starts), press `Esc` or leave full
screen to go back to where you were, and to the pet you were following.

- **Clock:** the device's time, with the date under it. Settings → **Wallpaper Clock** turns it off, and **Clock
  Position** puts it in one of nine spots (top center to start with).
- **Other tanks:** with more than one tank, swipe left/right along the bottom of the screen (where the bar usually
  is), or press `A`/`D` (or `←`/`→`), to go to the next or previous tank. It changes in place under a ripple, so full
  screen stays on; the tank's name shows for a moment, with which one it is ("2 of 3").
- **The screen stays awake** while wallpaper mode is on (the Screen Wake Lock API, where the browser has it), and
  sleeps as normal again when you leave.
- **Battery saver:** while nobody is touching it, wallpaper mode draws at 30 fps instead of 60. Any touch, key, tank
  switch or ripple brings back full speed for 2.5 s. Fish move about a pixel per frame, so the difference is hard to see.
- **Markers:** with the HUD hidden, anything that needs you pulses as a marker at the top center, with a chime and a buzz the first
  time it shows. Tap one to leave wallpaper mode where you can fix it:
  | Marker | Shows when | Tapping it |
  | --- | --- | --- |
  | red **!** | a snail climbed out of the tank | back to the tank: tap the snail or its own marker to put it back |
  | broken heart | a pet died | back to the tank: tap the pet to say goodbye |
  | sick face | a pet is sick | opens Habitat → Inhabitants, where the medicine is |
  | food | a pet's hunger is under 30% | Feed tool |
  | bubbles | the water is dirty (under 40%), low on oxygen (under 30%) or the wrong temperature | opens Habitat → Water |

  A marker pulses faster when it's urgent (a snail about to dry out, a pet nearly starved or very ill, very dirty or
  airless water). Game over ends wallpaper mode.
- iPhone Safari has no full-screen API for web pages, so there wallpaper mode only hides the HUD. The installed app
  (Add to Home Screen) already runs full screen.
- With **Reduce Motion** on, the ripple and the markers' pulse are skipped.
- **Toasts made while you're away can show when you leave (known behavior, left as is for now).** The game keeps
  running, so its usual toasts ("Your fish are getting hungry", "The water is getting dirty", …) are still made; wallpaper
  mode only hides the box they appear in. A toast lasts 4.2 s and at most 3 show at once, so any made in the last few
  seconds before you leave pop up as you do. Usually there are none; sometimes one repeats what the marker you tapped
  already said. The escaped-pet toast is the exception: it isn't made in wallpaper mode, since its marker says it (the
  message still goes to the journal). Important messages made while in wallpaper mode are kept in the
  [journal](graphics-sound-ui.md#mobile-and-desktop-ui) either way. Options if this changes: clear toasts on leaving, or
  don't make any while wallpaper mode is on.

### Picture-in-picture (desktop Chrome and Edge)

Press **`/`** and the tank moves into a small window (520 × 360, resizable) that stays on top of your other apps, so it
can sit in a corner while you work. The game keeps running there even when its tab is in the background, and the page
shows "Your Habitat Is in Its Own Window" in its place. The camera goes back to the front view and the tool is put away.

- In the window the tank is only watched: a **click knocks on the glass**. There are no tools, HUD or markers.
- **`/`** or **`Esc`** (in the window), **`/`** or a click on the page, or the window's own close button bring the
  tank back to the page.
- It isn't offered in Play mode, while paused or while a tank is switching.
- It uses the Document Picture-in-Picture API, which only Chromium browsers on desktop have (Chrome and Edge, and the app
  installed from them). Elsewhere `/` does nothing.
- A new build isn't switched on while the tank is in the window (it would reload the page and close it); it waits until
  the tank is back.
- The ripple is a post pass (`src/scene/screenRipple.ts`) that only runs for the ~1 s it plays.

### Pause

The pause button (or `P`) freezes the whole game: fish, hunger, water, food and the day's clock. The tank
stands still, but you can go on looking round it, follow a pet and open its pages; press `P` or the button again to resume. Picking up a tool, starting Play
mode or helping a pet resumes it too. Pause is saved: a game closed while paused reopens paused, and the
time it was closed doesn't count against the tank (no [time-away](saving.md#saving-and-time-away) catch-up). The
pause covers every tank: your other tanks don't count paused time as time away either.

### Settings

The gear opens Settings, at the side on a laptop or a phone on its side, over the lower part of the screen on a phone. It has four
pages, **Display**, **Controls**, **Sound** and **Game**: press a tab, or swipe left and right. It opens on the page you left. For an on/off
setting, press anywhere on its row; the arrow keys go through a row of choices.

**Display**

- **Graphics:** **Auto**, **Low** or **High**, applied live (see [Graphics, sound and haptics](graphics-sound-ui.md#graphics-sound-and-haptics)).
- **Showcase Look:** on/off switch, on to start with: darkness round the tank, sunlight with real shadows and a camera lens. Off is
  the plain, evenly lit tank.
- **Reduce Motion:** on/off switch that cuts the animations: panels and banners appear at once, the floating +$ fades
  in place instead of rising, and the loading screen becomes a plain fade. Until you touch it, it follows the
  device's own reduced-motion setting.
- **Wallpaper Clock:** on/off switch for the time and date in [wallpaper mode](#wallpaper-mode).
- **Clock Position** (while the clock is on): picks one of nine spots on the screen for it.
- **Temperature Unit:** **Celsius** (to start with) or **Fahrenheit**: how every temperature is shown, on the top line, in
  the Habitat panel and on pet cards. It is kept on this device.

**Controls**

- **Camera Speed:** **Slow**, **Normal** or **Fast**: how fast the view turns when you drag it, on your tank, on a
  visit and in Play mode. It also sets the pace of the [motions](graphics-sound-ui.md#view-mode) (turntable, cinematic
  and tour) and of the move to another angle. Zooming, the keys and the joystick are not affected.
- **Glide After Move/Swipe:** on/off switch. After a quick move or swipe the view keeps turning for a moment, then eases to a
  stop; touch it to stop it sooner. Off, it stops with your finger. Until you touch the switch it is on, unless motion is reduced.
- **Invert Camera:** on/off switch, off to start with: the view turns the opposite way to your drag, sideways and up and down.
- **Haptics:** on/off switch for a short vibration on feeding, buying and earning. Android browsers vibrate; on iPhone
  (iOS 18 or later) it's a light system tick instead. On browsers that can do neither the switch is grayed out and says so.
- **Controls on the Left** (touch screens only; the left-handed layout): moves Play mode's joystick and the pet's name to the right,
  and the action button and close (X) button to the left.

**Sound**

- **Music:** on/off switch and a volume slider, for whichever soundscape is chosen.
- **Soundscape** (while Music is on): what plays in the background. **Calm** (piano and strings) is the one you start with. **Ocean**, **Rain**,
  **Stream**, **Quiet Night** and **Fire** are real recordings, downloaded the first time you pick them. A line above the tiles says what the
  chosen one is good for ([what each one sounds like](graphics-sound-ui.md#soundscapes), [where they come from](graphics-sound-ui.md#sources)).
- **Sound Effects:** on/off switch and a volume slider.

**Game**

- **Updates:** the version you are playing (it comes from `package.json`). The game also looks for a new one every 30 minutes and when you come back to it, and
  switches to it only as it starts or while it is in the background, never while you play. **Check for Updates** saves your tank and reloads the game, picking up the newest version if there is one.
- **Online** (while the multiplayer server is set up): **Sync Now** and **Same Game on All Your Devices**, and a
  **Transfer Code** to sign in another device (see [Multiplayer](multiplayer.md#cloud-save-the-same-game-on-all-your-devices)).
- **Backup:** **Save Backup** downloads your whole game (every tank) as a `.json` file; **Load Backup** asks you to confirm, then replaces the current game with a file you pick and reloads. A file that isn't saved-game data is refused with a message.

- **Start Over** (reset save), in a red card at the end: an in-game confirmation popup, then it wipes the tank and begins a new one with a random starter fish
  and the beginner kit ($5.00, the Bowl). Music, sound, graphics, haptics, motion, camera and layout settings are kept.

Choices are saved on the device (`localStorage`).

### Habitat → Inhabitants

At the top, chips show how many pets you have, how many need care, and your medicine. Pets that need you come first
(sick, then getting better, then hungry or unhappy, then happy ones). Each pet has a card with its picture, name,
species, a status badge (**Sick**, **Getting Better**, **Hungry**, **Unhappy**, **Happy** or, for one on the [Market](multiplayer.md#the-market), **On Sale**) and three color-coded bars with percentages: **Health**, **Fullness** and
**Happiness** (green, amber below 45%, red below 25%). If something is bothering the pet, an amber line under the
bars says what (for example "Wants more room: the tank is crowded"). A sick pet's card also has its medicine button.
Below the pets are the [ant colony](tank-simulation.md#the-ant-colonies) and the [cleanup crew](tank-simulation.md#the-cleanup-crew), if the tank has them.

Tap a card to open that pet's **profile**: its name heads the page, with a pencil beside it to **rename** it (up to 16
characters). Under its picture are its species, its status and its stage of life (Fry, Tadpole or
Baby, then Juvenile, then Adult, by how grown it is, beside "Joined 3 Days Ago" or, for one bred in your tank, "Born 4
Min Ago"). Pets from before this was kept say "With You from Early On". The date is the pet's `since` in the save.

Next come its actions:

- **Give Medicine · N Left** (big red button): on a sick, untreated pet when you have medicine.
- **Buy Medicine · None Left**: the same spot when you have none; it opens Shop → Food & Care.
- **Medicine Working**: once treated, a blue bar fills as the pet heals. Keep the water clean meanwhile.
- **Play as {name}**: enter Play mode as that pet. Every pet can be played, the young and the tiny ones too.

Under them are three pages: **Overview**, **Care Guide** and **Breeding**.

The **Overview** has the three bars and what is bothering it, if anything; for pearl oysters and mussels **Pearl Growing** (how far
along the [pearl](pearls.md) is and its luster so far) or **Pearl Ready!**; and its **Look** (sex, tail, pattern, color and so on). At its end:

- **Sell on the Market** (online) or, for a pet on sale, **Take Off Sale**: see [the Market](multiplayer.md#the-market).
- **Into Breeder Box** / **Let Out of Breeder Box**: for a pet that fits, when the tank has a [Breeder Box](pets.md#breeding).
- **Move to Another Habitat**, when you have more than one.
- **Sell** (**Sell to the Shop** while the Market is open), for a [price](economy.md#selling-pets) that goes by its health, happiness and size.

The **Care Guide** has a tile for each of these, each with a few words under it that say why:

- **Care Difficulty:** Easy, Moderate, Hard or Expert.
- **Temperament:** Peaceful, Semi-Aggressive or Aggressive.
- **Diet:** Herbivore, Omnivore, Carnivore or Filter Feeder, what it eats, and whether it only takes pellets.
- **Availability:** how easy it is to buy one in real life: Widely Sold, Specialist Stores, Hard to Find, Restricted (by
  law) or Hitchhiker (it comes along on plants). The game's Shop has its own rarity, shown in the Collection.
- **Size:** its length now, in real-life cm, with "Grows to …" for young pets or the biggest its kind gets for grown
  ones. Each pet's size comes from its seed, and guppy females are half as long again as males.
- **Temperature:** the range it likes, and what the tank is now (red when that is too cold or too warm).
- **Tank:** the size it is happy in, and the size of this tank (red when it is cramped).
- **Water** (a saltwater pet, or any tank with salt in it): the water it needs, and what this tank has (red when it is the wrong one).

The words are in `config/species/care.ts` and lengths in `config/species/lengths.ts`.

Under them, **About the Species** says what it is like and what it needs.

The **Breeding** page (its tab shows how much of the checklist is met) is a guide for that pet: how its kind breeds (or why it doesn't in a home tank), what
it is busy with now (expecting, eggs about to hatch, resting, still growing), a checklist of **What It Takes** with a
tick for everything this tank already has (a mate, happiness, fullness, clean and warm water, room), and how long eggs
and babies take and how to keep them safe. See [Breeding](pets.md#breeding).

### Habitat → Collection

Every inhabitant in the game, found or not: the pets, the ants and the cleanup crew (isopods are one species in three colors). The ones you've had show their picture, the rest are silhouettes, sorted as the
Shop sorts them: Vertebrates, Arthropods, Mollusks and Echinoderms, each with its classes as filters. At the top is how many species and looks you have found.

- **All**, **Freshwater** or **Saltwater**, and **All**, **Found** or **Missing**, pick what is listed.
- The dot on each tile is its rarity in the Shop: **Common**, **Uncommon**, **Rare** or **Very Rare** (by how seldom a delivery
  brings a full tank of them, then by price; `rarityOf` in `menus/collection.tsx`).
- Tap a species for its page, found or not. **About** has what it is like, its price, temperature, tank size and water, whether it lives in a
  group, and how it breeds. **Looks** shows the looks you've had, with a **?** for the ones still to find; for bettas,
  guppies and crayfish it counts each part (tail, pattern, color) instead. Tap a look to see it big.

What counts as found is under [Saving](saving.md).

### Play mode

- **Mobile:** left joystick (right, with Settings → Controls on the Left) to swim and turn, drag the screen to look around and tilt (swim forward to rise or dive),
  the action button to dash (its ring shows the cooldown), the close (X) button to exit.
- **Desktop:** `W`/`S` or `↑`/`↓` swim, `A`/`D` or `←`/`→` turn, mouse drag to look and tilt, `Space`/`Shift` dash (holding the key doesn't repeat it),
  `Esc` or the close (X) button exit. A line at the bottom left says the keys.
  The mouse pointer hides while you drag and when the mouse lies still; move the mouse to bring it back.
- **The top line** is View mode's: the pet's name, kind and scientific name at the left, always with its health,
  fullness and happiness under them (red under 25% health, once it is too hungry to dash, or under 35% happy); the arrows and
  the close button at the right.
- **Switching inhabitants:** the arrows at the top, or `Q` and `E`, go on as the inhabitant before or after, in the order View mode
  follows them; the camera glides over. With nobody else to switch to the arrows are
  hidden. If View mode was following a pet, it comes back to the last one you were.
- **Eating:** the pet you're playing eats any food that touches its mouth or head (a slightly bigger reach than
  the AI fish get), even when it's nearly full. Food lying on the gravel counts: swim just over it.

**The camera** keeps behind and a little above the pet. It goes round or over stones and wood, comes closer only when it has to, rises near the
glass and leans into turns (not with Reduce Motion). Leaving Play mode swings back from where it was.

**Look and feel.** Play mode has the same dark glass, honey and serif look as [View mode](graphics-sound-ui.md#view-mode), whichever screen you
come from, and its HUD fades in while the camera swoops toward the fish. Thin fins fade
softly when seen edge-on and have soft rims, so they never show as hard slivers. With the Showcase look one strong sun lights the tank; with it off the light is soft and even. Looking out of
the tank there is only the water's color fading into the dark: the tank floats in darkness, with no room round it.

**Dashing costs energy.** Each dash uses 6 points of the fish's hunger meter, and a fish below 35 hunger (the
point where fish start looking for food) is too weak to dash: the action button fades, loses its ring and is disabled until you feed
it (a message says so). It lasts just under a second at 2.6 times the normal speed, and is ready again after 3.2 seconds. Mussels and pearl oysters have **Shut** in its place: they clap shut, which costs no
energy. Snails have no action button. A dash leaves a steady stream of small soap-bubble-shaded bubbles behind the tail.

While you swim as a fish, other fish may get curious and circle yours for a few seconds. Neon tetras scatter if
you swoop past fast.

### Panels

- The Shop fills the screen. The Habitat pages, Settings and the Collection open at the side, so the tank stays in view.
- **Laptops (mouse, 700px+), and phones on their side:** a panel stands at the side, in one size. Close it with its **X** or `Esc`.
- **Upright phones:** it covers the lower part of the screen. Close it with its **X**, or pull its header down.
- **One at a time:** opening a panel closes whichever one was open, and tapping the button that opened a panel
  (Habitat, Settings) closes it again.
