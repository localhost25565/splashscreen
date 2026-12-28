# Graphics, sound, UI and technical notes

[← Wiki index](README.md)

## Graphics, sound and haptics

**Graphics** (`src/graphics.ts`, Settings → Graphics) is one saved preference with three modes:

- **Auto** (default): phones (coarse pointer) start on Low, everything else on High. If High can't hold about 40 fps even at the
  lowest resolution for a few seconds, the game switches to Low, remembers it and shows a notice. Picking Auto again resets that.
- **Low:** soft grounding shadows under pets, a gentle vignette, resolution capped at 1.25×.
- **High:** adds light shafts from the lid (when the Tank Light is on), drifting motes, a finer second caustic layer on the gravel, rim-lit fish
  and up to full device resolution (capped at 2×, or 1.75× on touch screens). The fish shimmer and glow tetra glow work on both modes ([Glow and shimmer](pets-freshwater.md#glow-and-shimmer)).

Switching is live (shader uniforms change, no reload). Adaptive resolution runs on either mode: see [Technical notes](#technical-notes).

**Showcase Look** (Settings → Showcase Look, `graphics.showcase`, on by default, kept per device as
`vivaria.showcase.v1`) works with Low and High. Off is the plain, evenly lit tank, with light, water and materials as they were
before it existed, in a deep teal dark. What has been remade in the [realistic style](../README.md#art-style) (every pet, the
freshwater plants, the reef pieces, the stones and clay pot, the ornaments, the castle, the driftwood, the basking platform, the breeder box and the gear) has only the one model, on or off: a pet's scales, skin and shell
belong to the model (`models/fish/lifeMaterial.ts`, `models/critters/skin.ts`), and so do the veins of a leaf (`scene/leafVeins.ts`), the pores, crusts, coral cups and tentacle marks of the reef pieces (`scene/reefSkin.ts`) and the speckles, bands, veins and beds of the stones and the lime on the clay pot (`scene/stoneSkin.ts`) and the ornaments' planks, chipped paint, rust, coins, sailcloth, mossy blocks and pineapple rind (`scene/craftSkin.ts`) and the gear's plastic, metal, sponge, foam, displays and clear parts (`scene/gearSkin.ts`), the flakes, pellets and droppings (`scene/crumbSkin.ts`), the eggs (`scene/eggSkin.ts`) and the algae (`scene/algaeSkin.ts`); only the light on it differs. On, it adds:

- **Light** (`scene/stage.ts`): one strong sun from the front left with real shadows, a cool moon at night, and nearly
  black darkness round the tank. Enough fill light reaches the shade to see plants and pets in it, and nights
  are lighter than in the plain look.
- **Surface detail** (`scene/surfaceDetail.ts`): grain, pits and bumps per pixel from 3D noise on rock, wood, leaves and
  gravel, light through the leaves and the surface's moving light net on everything. No texture files.
- **Lens** (`scene/lens.ts`): the scene is drawn into a buffer with its depth, then through a lens that blurs what is out
  of focus, darkens the corners and lets the sun's shafts pass behind and in front of things. The front view only
  softens what is far behind; the close-ups of [Watch mode](#watch-mode) use it fully.
- **Scenery** (`scene/scape.ts`, `models/scape/`): dense planting, driftwood and boulders in fresh water, rockwork and
  corals in salt water. It grows from a seed per tank, so a tank always looks the same, keeps an open lane through the
  middle, steps aside for what you place, and ducks down while the Decorate or Clean tool is out. It is part of the view,
  not of the game: no oxygen, no item slots, nothing to eat. Pets do steer round its wood and stones. Turn it off for
  one tank with **Tank → Equipment → Landscape → Open** (`look.scape` in the save).

**The tank itself** (`scene/tankCase.ts`, `scene/waterSurface.ts`, `scene/studio.ts`) is built like a real aquarium, with no
textures, and looks the same with the showcase look on or off:

- **Glass:** panes of real thickness (6 mm for the Small Tank, 9 mm Medium, 12 mm Large) standing round a glass floor, the
  ends glued in between the front and back. Face-on they are nearly clear, at a glancing angle they mirror. What they
  reflect is a few soft panels of light standing in the dark (`studio()`), dimmer at night. The ground edges are pale green
  with streaks that slide as you move. The front pane is never clouded; the others cloud up with dirty water.
- **Silicone** seals the corners: black in a framed tank, clear in a rimless one.
- **Framed** (Tank → Equipment → Tank Style): a molded black plastic band round the top and the bottom, with a lip where it
  meets the glass, rounded edges and an inner ledge. The Medium Tank has one bar across the top, the Large two. There are no
  corner posts. **Glass** hides the trim and shows the bare polished edges.
- **Water surface:** gentle waves of a millimeter or two, worked out in the shaders (`SURFACE_WAVE`; `surfaceWave()` is the
  same formula for floating plants, and the ripples ride it too). It climbs the glass by 3 mm all the way round. From above it is clear and
  mirrors more toward the far side; from below it is a rippling silver mirror, with a round window of light overhead when
  you are in the water. Above the line are faint, broken mineral marks. The line stays at the same height: evaporation
  shows on the Water tab, not in the tank.

**The Bowl** (`buildBowl` in `scene/stage.ts`, `createBowlGlass()` in `scene/tankCase.ts`) is a lathe of the ball its glass is part of
(`bowlRadius()` in `config/tank.ts`). Its shader works out how much glass each line of sight runs through, which gives blown glass its double
outline. The lip is a rolled round of solid glass and the foot a heavy lens that picks up the gravel's color. It has no
backdrop: the dark shows through its far side. Everything that keeps things inside the tank (`keepInTank`, `pastGlass`,
`randomInTank`, `glassZ`) handles both shapes. The bowl has no frame, so Tank → Equipment shows a note in place of the
Tank style switch (the tank keeps its setting).

**Round the tank** (`scene/surround.ts`) there is no room: the tank floats over a faint pool of light with its own soft shadow in it,
and a shader fills the rest of the view with soft, smoky darkness (a fine grain keeps it from banding).
The pool has no edge or horizon: it fades with distance and the flatter you look along it, so it never reads as a table.
`scene/waterLook.ts` sets the color each frame: a neutral dark gray in the showcase look (`#171717`, with a faint `#2a2a2a` glow behind and under the tank; the lens leaves both as they are), deep teal in the
plain one, and the water's own color from inside the tank.

**Dirty water** shows from every view. From outside the tank, a green algae film lies inside the front and side panes
and under the water line, and each side pane carries a sheet of the water's color; they stay while the camera swoops
in and give way only once it is in the water. In the fish cam the glass is lined on the inside with a **water haze**:
the water's color, as thick as the water fog is at that distance and never thinner than the dirt allows, so the
view out through the glass is clear in clean water, misty when it's dirty and nearly hidden when it's filthy.

**Tank Light** (`scene/stage.ts`, `scene/fx.ts`): a real spotlight under the lid plus a light-shaft volume, both driven by
one shared `BEAM` (position, aim and cone angle). The Lv 2 light's **Position** and **Beam Width** settings move it live
([Supplies](supplies.md)).

**Sound** (`src/audio.ts`) uses Web Audio. The chosen [soundscape](#soundscapes) plays on its own bus, and
short effects made in code (click, bubble, plop, pop, scrub, coin, buy, "nope", whoosh, welcome, notify, delivery, and a watery plunge with spreading ripple rings when wallpaper mode starts and a
draining glug with one last big bubble when it ends) on another; the filter and bubbler add a
quiet ambient loop. Music and effects each have an on/off switch and volume. Browsers only allow audio after a tap, so it wakes on the first
gesture, and it rebuilds itself if the phone suspends audio (calls, lock screen, other apps). It stops while the tab is hidden.

**Haptics** (`src/haptics.ts`) buzz briefly for taps, coins, purchases and refusals, on browsers that support `navigator.vibrate`.
On iPhone (iOS 18+) each buzz instead clicks a hidden switch-style checkbox, which gives a single light system tick.

**Loading screen** (`src/ui/veil.ts`): something closes over the screen, the scene changes behind it, then it clears. It has three
looks, each a shader in `src/ui/veilLooks.ts`, picked at random and never the same twice in a row:

- **Misted glass:** the glass fogs up; drops run down it and wipe it clear.
- **Leaves parting:** dark leaves close over the screen, then open.
- **Lights on:** the light goes out; a warm lamp comes on and lights the scene again.

All three keep the same timing (0.95 s to cover, 1.75 s to clear). It's the first thing you see, with the logo on it (`src/ui/logo.ts`)
(`veilBoot.ts` is built separately and inlined into the page, so it's up before the game has downloaded; on the dev server, which
has no inlined script, `main.ts` puts it up first thing), and stays at least 1.7 s so the logo can be seen. It plays again, without
the logo, for the Pet Store doors, tank upgrades and switching tanks (in wallpaper mode a tank switch uses the ripple instead).
Upgrades and switches rebuild the scene in place, without reloading the page. Its clock waits while the game is busy loading, so the
movement never jumps, and it draws at a lower resolution on a device that can't keep up. Until the game has drawn its first frame the
page background is a plain night green; the dark round the tank (`html.booted`) only comes in after. With Settings → Reduce motion on
(or without WebGL) it's a plain fade.

---

### Soundscapes

Settings → Sound → **Soundscape** picks what plays in the background. The choice is kept on the device (in `vivaria.sound`).

| Name | What you hear | Good for |
|---|---|---|
| **Calm** (default) | An original, very slow waltz for felt piano and strings, with long rests | Winding down |
| **Ocean** | Gentle waves washing over a sandy beach | Falling asleep |
| **Rain** | Light rain dripping on fallen leaves | Blocking street noise |
| **Stream** | A gentle stream over stones | Studying, covering voices |
| **Quiet Night** | One cricket in still night air | Light sleepers |
| **Fire** | A campfire, crackling and popping | Getting cozy |

How they work (`src/soundscapes/`):

- **Calm** (`calm.ts`) is made in code, written down as chords and melodies. Each time round it takes another order of sections and
  another key, leaves notes out and shifts the timing. The strings only swell fully once in most rounds, near the end.
- **The others are real recordings** (`recording.ts`, files in `recordings/`, about 6 MB in all). One is only downloaded when it is first
  picked, and the service worker keeps it from then on, so it also plays offline. Without a connection, what is playing carries on (or Calm
  fills in) and the game tries again every 15 seconds.
- **Loops without a seam.** `parts` are the stretches that are played. Each melts into the next over 2.5 to 4 seconds, and the last into
  the first, at an even loudness. The ends were picked to match in tone and loudness, for Quiet Night in the rhythm of the chirps too.
- **Trimmed.** Left out: distant traffic in Rain, a few loud splashes in Stream, a click and a passing car in Quiet Night. `low` takes out rumble,
  `hum` a steady tone, and `peak` holds back sudden drops and pops so nothing startles.
- **Wide.** Rain was recorded with a single microphone, so it plays twice, half a loop apart, one towards each ear.
- **Same loudness.** `level` in `index.ts` brings all six to about -28 LUFS, measured over a whole loop through the game's own volume
  chain. After changing one, measure it again and set its `level`.
- **No stutter.** They are prepared in steps of a few milliseconds (generators that `yield`). The one playing carries on until the new one is
  ready, then they crossfade.

To add a recording, put the file in `recordings/`, add it to `SOUNDSCAPES` in `index.ts` with a name, icon, line, `parts` and `level`, and list
it below. Only use sounds whose license allows it.

#### Sources

| Soundscape | Recording | By | Recorded | Part used | License |
|---|---|---|---|---|---|
| **Calm** | Original piece, made in code for this game (`calm.ts`) | Vivaria | | | |
| **Ocean** | [Waves On The Beach (Sand Wash)](https://freesound.org/people/ralph.whitehead/sounds/470648/) | ralph.whitehead | Gylly Beach, Falmouth, UK | 0:01.5 to 1:06.1 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Rain** | [LightRainOctober31st2015](https://freesound.org/people/kvgarlic/sounds/328142/) | kvgarlic | A leaf-covered front yard | 0:10 to 0:28.5 and 0:41 to 1:03.5 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Stream** | [Gentle Stream Natural Stream Sound](https://freesound.org/people/BurghRecords/sounds/446019/) | BurghRecords | Duns, Scotland | 0:01.5 to 0:15.2 and 0:24.6 to 0:59 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Quiet Night** | [Cricket sound](https://freesound.org/people/bolkmar/sounds/401952/) | bolkmar | At night | 0:03.5 to 0:27.2 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Fire** | [Campfire 01](https://freesound.org/people/HECKFRICKER/sounds/729395/) | HECKFRICKER | A campfire in a car's tire rim | 0:22.1 to 1:25.7 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

All five come from [Freesound](https://freesound.org). CC0 means free to use, change and share, also in something you sell, without having to
credit anyone; they are listed here to say thanks and to keep track. The files are Freesound's high-quality MP3 previews, cut to the part used and
not re-encoded.

## Mobile and desktop UI

- Installable as a **PWA**: full screen, works offline after the first visit (a recorded soundscape once it has been played), home-screen icon (the logo, drawn in code
  by `scripts/icon.ts` from the shapes in `src/ui/logo.ts`).
  - iPhone / iPad: Safari → Share → Add to Home Screen. The icon has no background of its own, so iOS puts its own behind it. A web
    app can't give iOS a light and a dark icon, and Apple doesn't say which background it picks (reports: white, or black in dark
    mode), so the mark has a dark edge that holds it on white and a cream frame that holds it on black. iOS keeps the icon from the
    day it was added: to get a new one, remove the app and add it again.
  - Android (Chrome): ⋮ → Add to Home screen / Install app.
  - Desktop Chrome / Edge: the install icon in the address bar.
- Updates install themselves: the service worker is versioned by the build's contents. It never answers `/admin` (the server's page): an outage shows the real error, not the cached game.
- Double-tap and pinch zoom are disabled so fast taps always go to the game.
- **3D mode** (`#hud3d`, `html.swimming` while the camera is in or on its way out of the water) is dressed as [Watch mode](#watch-mode)
  by the same rules in `styles.css`: the palette, the top line, the round buttons, the hover tips, the hint and the messages. Its own
  are the joystick (hidden on desktop, where a line says the keys instead) and the action button (`#btnAction`: a dash, hidden for snails), whose ring fills with gold until the next one.
  The arrows (`#povSwitch`) go on as another inhabitant: `CameraRig.switchTo()` lets the one before go and glides over.
  The pet's health, fullness and happiness (`#povStats`) are always under its name, and messages keep clear of them (except on an upright phone, where they drop over the top line).
- Scrollbars are thin and tinted to match the game.
- **Toasts and the Inbox.** Toasts are banners for quick news: they drop in from the top, last 4.2 s, and at most 3
  show at once (a 4th pushes the oldest out). Anything a player shouldn't miss also goes to the **Inbox**, the bell
  between Pause and Settings, with a red count of unread messages: deaths, sickness and weakness, pets caught or
  nipped, escapes, plants dug up, duckweed, babies, eggs and the Breeder Box, the water turning salty, fresh or brackish,
  gauge warnings, pearls, new Collection finds, the time-away summary, the auto feeder running empty, and friends' news
  (offers waiting for you, gifts, sales, trades, pets coming home). Dad's check-in and anything you did yourself
  ("Bought it!", "Replanted!", medicine given) stay toasts only.
  - Newest first, each with its icon, how long ago, and (once messages come from more than one tank) the tank's name.
    The same message again while unread becomes one line with a count (×3). Opening the Inbox marks everything read;
    messages new since the last look keep a tinted background until it closes. Delete one with its ×, or all with the bin.
  - Some messages have a button: **See {name}** opens that pet's profile (while it's alive in the tank on screen), **Open
    Supplies** (the feeder is out of food), **Open Friends** (an offer is waiting).
  - Kept on this device only (`vivaria.inbox.v1`): the newest 50, none older than 14 days. It isn't part of the
    save, so backups and cloud sync leave it out, like the device settings. `vivaria.inboxSeen.v1` remembers
    which friends' offers were already announced.
  - In code: `hud.toast(msg, icon)` is a toast only; `hud.notify(msg, icon, { go, anyTank })` is a toast plus an Inbox
    copy, filed under the tank on screen unless `anyTank`; `hud.keep()` files it without a toast.

### Wording and numbers

- **Labels are in Title Case**, with no period: titles, headings, buttons, tabs, menus, settings, tags, readings, short control hints and
  times ("3 Min Ago"). Small words (a, the, and, of, in, on, to, for, from, by, with) stay lowercase unless they come first or last, and
  so do units (gal, cm). `titleCase()` in `ui/text.ts` does it for words that also turn up inside sentences.
- **Sentences are written as sentences**, and end in a period, `!` or `?`: messages, notes, descriptions, facts and the small line under a
  setting.
- **Numbers that change roll** to the new value, digit by digit: up when they grow, down when they fall, a clock always up. Use `roll()`
  (`ui/rolling.ts`) in place of `textContent`. For a page that is built again when something changes (Tank, Storage, Supplies), mark
  the number or the bar's fill with `data-roll="a name"`: `keepNumbers()` carries it over from the old page. A roll takes 0.38 s, less than a
  minute of the game's clock (0.5 s). With Reduce Motion on, the new number is simply there.

### Watch mode

This is the screen the game opens on, and the one that 3D mode, the store, picture-in-picture and switching tanks come back to
when you left from it. Its close button goes to the normal screen until the game is opened again; there, the eye button beside Settings (or `V`) hides the buttons and hands the tank to a watching camera (`controls/watch.ts`,
`ui/watch.ts`). Nothing in the tank changes: needs, the clock and important messages carry on. It starts on the front view, and
follows a pet only once you pick one. It can't be started on a visit, in the fish's view, in the store, in wallpaper mode or while paused.

**On screen:** the tank's name and size at the top left; the time, temperature and cleanliness (red when it's low) at
the top right, with **Pause**, **Settings** and the way back to the game; **Actions**, **Tank** and **Journal** in the bar at
the bottom, with the followed pet's card to its left; and two buttons at the bottom right, **Hide** (the controls) and full
screen. On upright phones the buttons in the bar have their word under the icon, with **Front** beside them. Resting the mouse on a
button shows its name and key (`ui/tips.ts`).

- **Follow:** a long lens outside the front glass keeps one pet in focus and picks an angle that sees past plants, wood and
  stones. Tap another pet, or use the arrows on the card, to change; drag to go all the way round (a quick drag [glides on](getting-started.md#settings) for a moment), scroll or pinch to zoom. If the pet leaves the
  tank or dies, the camera goes back to the whole tank. The card's × stops following and goes back to the tank.
- **The card** names the pet, counts it ("Following 2 / 9") and says what it is doing. The words come from the pet's own behavior: each class reports a
  `doing` (`entities/pets/doing.ts`), and `game/activity.ts` turns it into a title and a sentence.
- **Actions:** a menu with the tools (**Feed**, **Clean**, **Decorate**) in its first row, **Play** (3D mode), **Follow** and
  **View** in its second.
- **Tools** work as in the [normal view](getting-started.md#2d-front-view-the-normal-screen), from the front: picking one brings the camera back there, stops its motion and resumes
  a paused tank. A line over the bar has the foods, or **Place** and **Remove**, and **Done** to put the tool away (so does
  `Esc`). Following a pet, an angle, a motion, pausing or hiding the controls puts it away too. Scroll or pinch still zooms.
- **Play** opens 3D mode: you swim as the pet being followed, or with none followed, one that can be controlled. Leaving it comes
  back to Watch mode (and to that pet, if it was being followed).
- **View:** a page of the menu with toggles for the **Angle** and the **Motion** (`ANGLES` and `MOTIONS` in
  `controls/watch.ts`). They go together, and the menu stays open while you try them. An angle and a motion work on the pet being followed, or on the whole tank with none followed, and
  stay as they are when you go from one to another.
  - **Angle**, one of them always on: **Corner** (from the right, about level with the water, with both the front and the side in view; the longer the tank, the further round), **Front**, **Side**,
    **Top** (almost straight down into the tank), **Low** (from the front, looking up at it) and **Close Up** (the middle of the
    tank). But for the close-up, the lens fits the whole tank in, whatever its size. The lid doesn't hold the camera back: with it on, Top and a drag upward show the hood from
    above. A pet you follow is seen from less high up in Top, so that the rim, the light and the hood don't cover it, and the tour leaves Top out while the lid is on.
  - **Motion:** one at a time, or none; tap it again to stop. **Turntable** circles once in 45 seconds, waits while you drag and
    stops where it is. **Cinematic** sweeps slowly to either side, up and down, closer and back, with less of the picture in focus. **Tour**
    goes from pet to pet: it moves on every 11 seconds, stays longer for special moments (courting, a hunt, guarding eggs), and every fourth
    stop is the tank from another angle. It doesn't stay long with a pet that hides behind plants. The follow card stays away: **Follow** or a tap on a pet
    ends the tour and brings it, and turning the tour off goes back to the tank. The other two motions carry on round a pet you pick.
  - **Camera Speed** (Settings → Controls) sets the pace of all three motions and of the move to another angle, also while one runs. The times above are
    for Normal: Slow takes nearly twice as long (once round in 82 seconds, a pet every 20), Fast a bit over half (26 and 6.5).
  - A dot on Actions says the camera is moving by itself. With reduced motion the ones you pick still run.
- **Front view:** with no pet followed, a line in the card's place says how to look round (left out on small screens). Once you have dragged, zoomed or
  picked another angle or a motion, a **Front View** button takes its place, stops the motion and brings the camera back.
- **Shop:** the balance in the top line opens it (`B`): a dark glass sheet over the whole screen, with the tank running behind it and **Pets** first, then
  Food & Care, Decor and Gear ([the Shop page](pet-store.md#the-shop-page)). The controls go away while it is open; its header has the balance and the
  close button. `Esc` goes from a pet back to the list, then closes the sheet.
- **Tank:** a menu like Actions, with **Inhabitants**, **Water** and **Equipment** in its first row, and **Storage**, **Collection** and
  **My Tanks** in its second. Each is a panel of its own (no tabs), and the button stays lit while one is open:
  - **Inhabitants:** population, fullness and happiness in a row over the pet cards.
  - **Water:** cleanliness, oxygen, temperature (and salinity) as dials, then water care and salt.
  - **Equipment:** a board of tiles, lit while the gear runs. Tap one to switch it; a tile for gear you don't own leads to
    Supplies → Gear. The settings of what is on come below it.

  On the normal screen Inhabitants, Water and Equipment are still the tabs of one Tank sheet.
- **The sheets** (those, and Settings) show as dark glass at the side, so the tank stays in
  view. One of them, or the journal, is open at a time.
- **Pause** makes the tank stand still, but you can still look round, follow a pet, change the view and open the sheets.
  Pausing from the normal view still covers the screen until you resume.
- **Hide the Controls** leaves only the tank; a tap, `H` or `Esc` brings them back.
- **Full Screen:** tap the button to go full screen, or **hold** it for [wallpaper mode](getting-started.md#wallpaper-mode):
  its border fills with gold as you hold, and letting go early cancels.
  Leaving wallpaper mode brings you back to Watch mode and the same pet (unless you left by tapping a marker). Where a page can't go full screen (iPhone Safari), a tap
  starts wallpaper mode.
- **Field journal** (`game/fieldNotes.ts`): what pets were seen doing and the tank's news, newest first, per tank. Kept on
  this device only (`vivaria.fieldNotes.v1`, the newest 160), like the Inbox. A gold dot on Journal means there are unread messages or new notes: a soft halo pulses out of it every two seconds until you open the journal (it stays still with reduced motion);
  tap a note about a pet that is in the tank to follow it. The journal has two pages: **Messages**, the same Inbox as the bell on the normal screen
  (read or deleted in one, it is in the other too), and **Pet Notes**. It opens on Messages while there are unread ones; one that comes in while you are on Pet Notes puts a
  dot on the Messages tab. **See {name}** follows the pet; **Open Supplies** opens the Shop here; **Open Friends** steps out to the normal screen, and closing it comes back to Watch mode.
- **Icons:** few, and on purpose. One is there only when it is quicker to find than its word (the menus, a **Sick** badge, the
  kind of message), saves room there isn't, or backs up an action (**Give Medicine**, **Sell**), and it has a word beside it
  unless everybody knows it: close, back, pause, settings, delete, rename, full screen. Headings, settings, readings and notes are
  words alone. The Tank and Settings sheets are shared with the normal screen, which keeps all its icons; `styles.css` hides them
  here (the rule under "the words' own icons are gold"). In 3D mode, health, fullness and happiness are words too.
- **Colors:** this screen has a palette of its own (`html.watching` in `styles.css`): night `#0E1819` (the glass), a faint tint of cream
  `#F2EDE1` (quiet buttons), moss `#4E6133` (switched on) and honey `#DB9942` (picked, and the icons). The rest of the game keeps its colors.
- At night the darkness and the glow of fluorescent fish are lighter up close, so pets can still be made out.
- Keys: `1` `2` `3` feed, clean, move, `←` `→` previous / next pet, `A` actions, `E` tank menu, `J` journal, `P` pause (on the normal screen too), `S` settings, `B` shop, `H` hide the controls,
  `F` full screen (held: wallpaper mode, like the button), `V` back to the game. `Esc` closes what is open first (a sheet, the journal, a menu, a tool), then goes back.
  `Tab` goes into the menu or panel that is open, then on from its button (`ui/tabbing.ts`).

---

## Technical notes

- Resolution is capped by the [graphics mode](#graphics-sound-and-haptics) and MSAA is always on. It steps down 0.25 at a
  time (never below 1) when frames average slower than 50 fps, steps back up after about 7 s of steady 57+ fps, and stops retrying a level that failed soon after a raise.
- `InstancedMesh` for bubbles, flakes, pellets, eggs, algae and waste. What is inside an egg is worked out per pixel, so a
  clutch is still one draw call; hair algae's threads turn to face the camera in the vertex shader. Preallocated typed arrays, swap-remove pools and
  reused vectors/quaternions/matrices, so the frame loop doesn't allocate.
- Merged per-model geometries: one mesh per fish, shrimp and crab, and the frog, axolotl and turtle are each one skin over bones
  (`models/fish/rigs/hide.ts`), so a whole animal is one draw call (and one shadow draw). Plant sway and floor caustics run
  in shaders via `onBeforeCompile`.
- Pointer Events with `touch-action: none` for unified touch and mouse input.
- Pets are frustum-culled like the rest of the scene, by the camera and by the Tank Light's shadow camera. Models whose
  vertices move after they are built (the fish swim wave, critter joints, the axolotl's tail) get bounds grown once to
  cover the movement (`padBounds` in `models/geo.ts`). Instanced effects (bubbles, flakes, algae…) spread over the
  whole tank and stay unculled.
- In the store, whole tanks off screen are skipped, their fish updates included. While the store or pause is open the
  home tank is simulated only about 5 times a second; the shader clock still advances every frame so the plants sway
  smoothly.
- High-quality shadows are redrawn every frame, but no more than about 60 times a second, so a 120 or 144 Hz screen
  doesn't draw every pet into the shadow map twice as often.
- Bubbles use a small fresnel shader (clear center, bright rim, glints) and ease toward a size-based rise speed.
- Notifications ignore the same message for 3 s, and food drops are debounced, so mashing a button can't spam.

### Hosting (GitHub Pages)

`.github/workflows/deploy.yml` builds with Bun and publishes `dist/` on every push to `main`. One-time setup:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

### Hosting (Netlify)

`netlify.toml` builds the same `dist/` with Bun, and stops the CDN caching `sw.js` so updates still roll out.
