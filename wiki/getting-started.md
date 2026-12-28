# Getting started and controls

[← Wiki index](README.md)

## What the game is

A mobile-friendly pet fish care game built with **Bun + Three.js only**. Every visual (fish, plants, rocks,
castle, bubbles, food, algae, gravel, water, even the logo and app icon) is generated in code: shapes built from geometry, with
their colors and fine detail worked out on the points and in the shaders. There are **no image, texture or model files** in
the project. The pets are realistic and as big as the real animals (see [Real sizes](real-sizes.md)).

You're a kid looking after a fish tank. Feed your fish, scrub the glass and keep the water healthy. Your parents
drop by at random times during the day (8 AM to 8 PM in-game) and pay allowance for good care. Spend it at the Pet Store: browse its tanks for new fish, shrimp and snails, or pick up
plants, decor, tank backgrounds, substrates, gear, food and medicine from Supplies. Neglect has consequences: pets
get sick, and if it goes on long enough they can die. A new game starts with **one random fish** (a betta or a guppy, the original fish that are happy in a bowl) in an empty 5 gal **Bowl** with **no filter**, **no lid** and $5.00, so every plant, decor piece and bit of gear (the Lv 1 filter included) is something you buy. If your tank is
empty and you can't afford even the cheapest pet, it's [game over](economy.md#game-over).

## How to play

### 2D front view (the normal screen)

Feed, Clean and Decorate are **toggles**: tap one to switch it on, tap it again (or press `Esc`) to switch it off. With none on, the game is in **look mode** (there is no Look button): tap a fish to swim as it (3D mode), tap a dead fish to say goodbye, tap an uprooted plant to replant it, and drag to look round the tank.

| Tool | Key | What it does |
| --- | --- | --- |
| **Feed** | `1` | Tap the water to drop one pinch of flakes or a pellet. **Drag** to sprinkle a trail (one pinch about every 34 px). Every pinch costs food (when the water already holds all the food it can, a tap drops nothing and costs nothing), and what isn't eaten rots into poop, so don't overfeed. Hold on a fish to swim as it. |
| **Clean** | `2` | Drag to scrub algae off the glass and vacuum poop and empty snail shells off the gravel. |
| **Decorate** | `3` | Drag plants and decor left/right. Drag up/down to push them back or bring them forward. Items stop at the glass. Tap a plant or decoration to select it: a bar shows **Place** (done with it) and, for a decoration, **Store**, which puts it into [storage](supplies.md#storage), or for a plant **Remove**, which takes it out for good (it asks first, and there is no refund); **swipe left or right on an empty part of the tank** to turn the selected item smoothly to any angle, or use the mouse wheel over it (5° a notch); a tap on the tank or the `R` key turns it a quick 45° step. Gear moves too: the **air bubbler** goes anywhere on the gravel (its airline and bubble stream come along), the **heater** and **chiller** slide left/right along the back glass, and the **filter** slides along the back rim (its outflow bubbles follow), as do the **protein skimmer** and **auto top-off**, and the **auto feeder** slides along the rim. The **tank light** hangs under the lid and doesn't move. Gear spots are saved. |
| **Tank** | `Tab` | The Tank panel, in three tabs you tap or swipe between like Supplies: **Inhabitants** (your fish list), **Water** (the gauges, the filter, water conditioner and [salt water](saltwater.md) care) and **Equipment**, in cards: **Heat & Air** (target temperature, heater, chiller, bubbler), **Feeding** (the auto feeder and its settings), **Light** (the tank light and its settings) and **Look** (the **Tank Style**: **Framed** with dark trim, or rimless **Glass** with teal-tinted glass edges; and the **Landscape**: **Planted** (**Reef** in salt water) for scenery around your own things, or **Open** for only what you placed; it shows with the [Showcase look](graphics-sound-ui.md#graphics-sound-and-haptics)). The feeder's and the light's settings fold away while that switch is off. The header names the tank you're looking at. |
| **Shop** (tap the allowance pill, top-right; it shows a cart while the store is open) | `S` | Opens the Pet Store (fish tanks on shelves) with a button to Supplies. |

`Esc` closes any open panel.

The top-left shows the [in-game clock](tank-simulation.md#day-and-night), with the **pause**, **bell** (Inbox), **gear** (Settings)
and **eye** ([Watch mode](#watch-mode)) buttons side by side below it. The top-right shows your allowance, which is also the **Shop** button (a cart appears
in it while the store is open), with the **Friends** button below it when you're online. Your other tanks and the
Collection are in the **Tank** panel.

### Watch mode

The game opens in Watch mode. Its close button (or `Esc`) goes to the normal screen, with the shop, the Inbox and your friends, and the **eye** button (or `V`) there comes back. Watch mode clears the buttons away and shows the whole tank; tap a pet and the camera follows it close up, with a card that says what it is
doing right now. Its **Actions** menu has the Feed, Clean and Decorate tools, **Play** (be a pet, in 3D mode), **Follow** (the camera stays with a pet) and the view (six camera angles, three ways the camera can move by itself, and the color round the tank), and its Journal keeps your messages and what your pets have been up to. Press `Esc` to come
back. Everything on its screen is described in [Watch mode](graphics-sound-ui.md#watch-mode).

### Wallpaper mode

In look mode, **hold the tank** (somewhere with no fish under your finger, about 0.65 s) to turn the game into a live
wallpaper. A ripple rolls out from your finger, like NameDrop on an iPhone, the HUD, toasts and "+$" pop-ups hide, the
camera eases back to the front view and the page asks to go full screen when you lift your finger. Orbiting and zooming are
off, but the scrub brush works: drag to clean as usual (the brush ring only shows while you touch), and a **tap knocks on
the glass** so nearby fish dart off or come to look. **Hold still for 0.8 s** anywhere, press `Esc` or leave full
screen to go back to the tool you had before. From [Watch mode](#watch-mode), hold the full screen button instead; leaving then
brings you back to Watch mode.

- **Clock:** the device's time, with the date under it. Settings → **Wallpaper Clock** turns it off, and **Clock
  position** puts it in one of nine spots (top center to start with).
- **Other tanks:** with more than one tank, swipe left/right along the bottom of the screen (where the toolbar usually
  is), or press `A`/`D` (or `←`/`→`), to go to the next or previous tank. It changes in place under a ripple, so full
  screen stays on; the tank's name shows for a moment.
- **The screen stays awake** while wallpaper mode is on (the Screen Wake Lock API, where the browser has it), and
  sleeps as normal again when you leave.
- **Battery saver:** while nobody is touching it, wallpaper mode draws at 30 fps instead of 60. Any touch, key, tank
  switch or ripple brings back full speed for 2.5 s. Fish move about a pixel per frame, so the difference is hard to see.
- **Markers:** with the HUD hidden, anything that needs you pulses as a marker at the top center, with a chime the first
  time it shows. Tap one to leave wallpaper mode where you can fix it:
  | Marker | Shows when | Tapping it |
  | --- | --- | --- |
  | red **!** | a snail climbed out of the tank | Look tool: tap the snail's own marker to put it back |
  | broken heart | a pet died | Look tool: tap it to say goodbye |
  | sick face | a pet is sick | opens the Tank panel (medicine is in Inhabitants) |
  | food | a pet's hunger is under 30% | Feed tool |
  | bubbles | the water is dirty (under 40%), low on oxygen (under 30%) or the wrong temperature | opens the Tank panel |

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
  message still goes to the Inbox). Important messages made while in wallpaper mode are kept in the
  [Inbox](graphics-sound-ui.md#mobile-and-desktop-ui) either way. Options if this changes: clear toasts on leaving, or
  don't make any while wallpaper mode is on.

### Picture-in-picture (desktop Chrome and Edge)

Press **`/`** and the tank moves into a small window (520 × 360, resizable) that stays on top of your other apps, so it
can sit in a corner while you work. The game keeps running there even when its tab is in the background, and the page
shows "Your Tank Is in Its Own Window" in its place. The camera goes back to the front view and the Look tool comes back.

- In the window the tank is only watched: a **click knocks on the glass**. There are no tools, HUD or markers.
- **`/`** or **`Esc`** (in the window), **`/`** or a click on the page, or the window's own close button bring the
  tank back to the page.
- It isn't offered in the fish cam, while paused, in the Pet Store or while a tank is switching.
- It uses the Document Picture-in-Picture API, which only Chromium browsers on desktop have (Chrome and Edge, and the app
  installed from them). Elsewhere `/` does nothing.
- A new build isn't switched on while the tank is in the window (it would reload the page and close it); it waits until
  the tank is back.
- The ripple is a post pass (`src/scene/screenRipple.ts`) that only runs for the ~1 s it plays.

### Pause

The pause button (or `P`) freezes the whole game: fish, hunger, water, food and the check-in timer. The HUD is hidden and a
dim "Paused" message shows; **tap anywhere** (or press `P` or `Esc`) to resume. Panels close when you pause, and the shop,
3D mode and tank taps are blocked until you resume. (Paused from [Watch mode](#watch-mode), the tank stands still but you can go on looking round it.) Pause is saved: a game closed while paused reopens paused, and the
time it was closed doesn't count against the tank (no [time-away](saving.md#saving-and-time-away) catch-up). The
pause covers every tank: your other tanks don't count paused time as time away either.

### Settings

The gear opens Settings, a side panel on desktop and a full-screen page on phones. It is sorted into titled cards:

**Display**

- **Graphics:** **Auto**, **Low** or **High**, applied live (see [Graphics, sound and haptics](graphics-sound-ui.md#graphics-sound-and-haptics)).
- **Showcase Look:** on/off switch, on to start with: darkness round the tank, sunlight with real shadows, scenery and a camera lens. Off is
  the plain, evenly lit tank.
- **Reduce Motion:** on/off switch that cuts the animations: panels and banners appear at once, the floating +$ fades
  in place instead of rising, and the loading screen becomes a plain fade. Until you touch it, it follows the
  device's own reduced-motion setting.
- **Wallpaper Clock:** on/off switch for the time and date in [wallpaper mode](#wallpaper-mode).
- **Clock Position** (while the clock is on): picks one of nine spots on the screen for it.

**Controls**

- **Camera Speed:** **Slow**, **Normal** or **Fast**: how fast the view turns when you drag it, on the normal screen, in
  Watch mode and in the 3D fish cam. In Watch mode it also sets the pace of the [motions](graphics-sound-ui.md#watch-mode) (turntable, cinematic
  and tour) and of the move to another angle. Zooming, the keys and the joystick are not affected.
- **Glide After Move/Swipe:** on/off switch. After a quick move or swipe the view keeps turning for a moment, then eases to a
  stop; touch it to stop it sooner. Off, it stops with your finger. Until you touch the switch it is on, unless motion is reduced.
- **Invert Camera:** on/off switch, off to start with: the view turns the opposite way to your drag, sideways and up and down.
- **Haptics:** on/off switch for a short vibration on feeding, buying and earning. Android browsers vibrate; on iPhone
  (iOS 18 or later) it's a light system tick instead. On browsers that can do neither the switch is grayed out and says so.
- **Controls on the Left** (touch screens only; the left-handed layout): moves the fish cam's joystick and the pet's name to the right,
  and the action button and close (X) button to the left.

**Sound**

- **Music:** on/off switch and a volume slider, for whichever soundscape is chosen.
- **Soundscape** (while Music is on): what plays in the background. **Calm** (piano and strings) is the one you start with. **Ocean**, **Rain**,
  **Stream**, **Quiet Night** and **Fire** are real recordings, downloaded the first time you pick them. A line above the tiles says what the
  chosen one is good for ([what each one sounds like](graphics-sound-ui.md#soundscapes), [where they come from](graphics-sound-ui.md#sources)).
- **Sound Effects:** on/off switch and a volume slider.

**Saves and Updates**

- **Updates:** **Check for Updates** saves your tank and reloads the game, picking up the newest version if there is one.
- **Online** (while the multiplayer server is set up): **Sync Now** and **Same Game on All Your Devices**, and a
  **Transfer Code** to sign in another device (see [Multiplayer](multiplayer.md#cloud-save-the-same-game-on-all-your-devices)).
- **Backup:** **Save Backup** downloads your whole game (every tank) as a `.json` file; **Load Backup** asks you to confirm, then replaces the current game with a file you pick and reloads. A file that isn't saved-game data is refused with a message.

**Start Over** (reset save), in a red card at the end: an in-game confirmation popup, then it wipes the tank and begins a new one with a random starter fish
and the beginner kit ($5.00, the Bowl). Music, sound, graphics, haptics, motion, camera and layout settings are kept.

Choices are saved on the device (`localStorage`).

### Tank: the header and My Aquariums

The Tank panel's header names the tank you're looking at, in a pill with a ▾. Tap it for **My Aquariums**: a page of the
same panel listing every tank (see [More tanks](supplies.md#more-tanks)). The back arrow, or a drag to the right,
returns to the tabs.

### Tank → Inhabitants

At the top, chips show how many pets you have, how many need care, and your medicine. Pets that need you come first
(sick, then getting better, then hungry or unhappy, then happy ones). Each pet has a card with its picture, name,
species, a status badge (**Sick**, **Getting Better**, **Hungry**, **Unhappy** or **Happy**) and three color-coded bars with percentages: **Health**, **Fullness** and
**Happiness** (green, amber below 45%, red below 25%). If something is bothering the pet, an amber line under the
bars says what (for example "Wants more room: the tank is crowded").

Tap a card to open that pet's **profile**: its name heads the page, with a pencil beside it to **rename** it (up to 16
characters), and the actions below are on the profile. Under its picture, a tile gives its **Age** (Fry, Tadpole or
Baby, then Juvenile, then Adult, by how grown it is, beside "Joined 3 Days Ago" or, for one bred in your tank, "Born 4
Min Ago"). Pets from before this was kept say "With You from Early On". The date is the pet's `since` in the save.

The profile's **Care Guide** has six tiles, each with a few words under it that say why:

- **Care Difficulty:** Easy, Moderate, Hard or Expert.
- **Temperament:** Peaceful, Semi-Aggressive or Aggressive.
- **Diet:** Herbivore, Omnivore, Carnivore or Filter Feeder, what it eats, and whether it only takes pellets.
- **Availability:** how easy it is to buy one in real life: Widely Sold, Specialist Stores, Hard to Find, Restricted (by
  law) or Hitchhiker (it comes along on plants). The game's Pet Store has its own rarity, shown in the Collection.
- **Size:** its length now, in real-life cm, with "Grows to …" for young pets or the biggest its kind gets for grown
  ones. Each pet's size comes from its seed, and guppy females are half as long again as males.
- **Temperature:** the range it likes, and what the tank is now (red when that is too cold or too warm).

The words are in `config/species/care.ts` and lengths in `config/species/lengths.ts`.

The **Collection** is the round 📖 book button at the bottom right of the Inhabitants tab. It opens every species in the game: the ones you've
had show their picture, the rest are silhouettes (see [Saving](saving.md)). Its back arrow returns to Inhabitants.

- **Give Medicine · N Left** (big red button): on a sick, untreated pet when you have medicine.
- **Buy Medicine · None Left**: the same spot when you have none; it opens Supplies → Food & Care.
- **Medicine Working**: once treated, a blue bar fills as the pet heals. Keep the water clean meanwhile.
- **Swim as {name}** (or **Control {name}** for the big shrimp and snails): enter 3D mode as that pet. Baby pets
  that are too small show "Too Tiny to Control".
- **More** (or tap the picture): opens the details: scientific name, the species' traits and what it needs, plus
  **Rename**, **Move {name}** (to another tank, when you have more than one) and **Sell** (to the Pet Store, for a
  [price](economy.md#selling-pets) that goes by its health, happiness and size). **Less** closes them.

### 3D fish cam

- **Mobile:** left joystick (right, with Settings → Controls on the Left) to swim and turn, drag the screen to look around and tilt (swim forward to rise or dive),
  the action button to dash (its ring shows the cooldown), the close (X) button to exit.
- **Desktop:** `W`/`S` or `↑`/`↓` swim, `A`/`D` or `←`/`→` turn, mouse drag to look and tilt, `Space`/`Shift` dash (holding the key doesn't repeat it),
  `Esc` or the close (X) button exit. A line at the bottom left says the keys.
- **The top line** is Watch mode's: the pet's name, kind and scientific name at the left, always with its health,
  fullness and happiness under them (red under 25% health, once it is too hungry to dash, or under 35% happy); the arrows and
  the close button at the right.
- **Switching inhabitants:** the arrows at the top, or `Q` and `E`, go on as the inhabitant before or after, in the order Watch mode
  follows them; the camera glides over. The ones too tiny to control are skipped, and with nobody to switch to the arrows are
  hidden. If Watch mode was following a pet, it comes back to the last one you were.
- **Eating:** the pet you're playing eats any food that touches its mouth or head (a slightly bigger reach than
  the AI fish get), even when it's nearly full. Food lying on the gravel counts: swim just over it.

**Look and feel.** 3D mode has the same dark glass, honey and serif look as [Watch mode](#watch-mode), whichever screen you
come from, and its HUD fades in while the camera swoops toward the fish. Thin fins fade
softly when seen edge-on and have soft rims, so they never show as hard slivers. With the Showcase look one strong sun lights the tank; with it off the light is soft and even. Looking out of
the tank there is only the water's color fading into the dark: the tank floats in darkness, with no room round it.

**Dashing costs energy.** Each dash uses 6 points of the fish's hunger meter, and a fish below 35 hunger (the
point where fish start looking for food) is too weak to dash: the action button fades, loses its ring and is disabled until you feed
it. A dash leaves a steady stream of small soap-bubble-shaded bubbles behind the tail.

While you swim as a fish, other fish may get curious and circle yours for a few seconds. Neon tetras scatter if
you swoop past fast.

### Panels

- **Desktop (mouse, 700px+):** Supplies, Tank, Settings, Collection and Friends open as a side panel docked to the right
  edge. **Pull the panel left** by the grip on its edge (or its header), or click the grip, to turn it into a full-screen
  page. Pull it right to turn it back into a panel, and right again to close it.
  Each panel remembers its size and opens that way next time.
- **Phones and touch screens:** they open as full-screen pages. Close one with its **X**, or pull its header down.
- **One at a time:** opening a panel closes whichever one was open, and tapping the button that opened a panel
  (Tank, Settings) closes it again.
