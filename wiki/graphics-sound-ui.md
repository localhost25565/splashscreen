# Graphics, sound, UI and technical notes

[← Wiki index](README.md)

## Mist and fog

The Mister's spray and the Fogger's fog (`systems/mist.ts`) are one draw call each, moved entirely by their shaders. A small grid
of ground and water heights keeps the fog lying on both and soft at the edges. Low graphics draws about 60% as many droplets
and puffs. With **Reduce Motion** no droplets fly: a soft haze comes and goes under the nozzles, and the fog lies still.

## Graphics, sound and haptics

**Graphics** (`src/graphics.ts`, Settings → Graphics) is one saved preference with three modes:

- **Auto** (default) checks the device instead of guessing from its type. Behind the loading screen it draws the tank on High a
  few times (under a second in all) and picks High if a frame takes 11 ms or less, at full sharpness or else at 1.25×; if
  neither is fast enough, Low. A High result is kept and not checked again; after a Low one the check runs again the next time
  the game opens, or when Auto is picked again. If High can't hold about 40 fps even at the lowest resolution for a few seconds,
  the game switches to Low and shows a notice.
- **iPhone Low Power Mode** shows 30 frames a second however little there is to draw. So when frames come slowly the game first
  measures how long one takes to make: if the device could go faster (14 ms or less), neither sharpness nor quality is lowered.
- These numbers are **provisional** until the owner's devices have been measured ([V3 plan](v3-plan.md)): all are in `config/autoGraphics.ts`.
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
- **Finish** (High only; `config/finish.ts` says how strong each part is, 0 is off):
  - *Reflections* (`scene/surroundings.ts`): the backdrop, the bed and the Tank Light as a tiny blurred picture round the
    tank, which smooth things reflect. It takes over part of the even fill light. It is made again when those colors change,
    twice a second at most.
  - *Soft shade* (`scene/softShade.ts`): worked out from the picture's distances at half size, smoothed without crossing
    edges, and laid on before the lens.
  - *Mirrors* (`scene/tankMirror.ts`): the end panes and the water's underside follow each mirrored ray through the last
    frame's picture. What wasn't in that picture stays the water's color. They need the soft shade's copy of the picture.
    The end panes have a strength of their own (`panes`), kept faint so the tank doesn't seem to go on behind the glass.
  - *Natural surfaces* (`natural` in `scene/surfaceDetail.ts` and `scene/substratePieces.ts`): worn gravel, leaves that differ, gritty
    stone and wood.
- **Lens** (`scene/lens.ts`): the scene is drawn into a buffer with its depth, then through a lens that blurs what is out
  of focus, darkens the corners and lets the sun's shafts pass behind and in front of things. The front view only
  softens what is far behind; the close-ups of [View mode](#view-mode) use it fully.
  Low draws edges once and the lens smooths them in the finished picture; High draws them 4 times (`config/lens.ts`).

**The tank itself** (`scene/tankCase.ts`, `scene/waterSurface.ts`, `scene/studio.ts`) is built like a real aquarium, with no
textures, and looks the same with the showcase look on or off:

- **Glass:** panes of real thickness (6 mm for the Small Tank, 9 mm Medium, 12 mm Large) standing round a glass floor, the
  ends glued in between the front and back. Face-on they are nearly clear, at a glancing angle they mirror. What they
  reflect is a few soft panels of light standing in the dark (`studio()`), dimmer at night. The ground edges are pale green
  with streaks that slide as you move. The front pane is never clouded; the others cloud up with dirty water.
- **Silicone** seals the corners: black in a framed tank, clear in a rimless one.
- **Framed** (Habitat → Equipment → Tank Style): a molded black plastic band round the top and the bottom, with a lip where it
  meets the glass, rounded edges and an inner ledge. The Medium Tank has one bar across the top, the Large two. There are no
  corner posts. **Glass** hides the trim and shows the bare polished edges.
- **Water surface:** gentle waves of a millimeter or two, worked out in the shaders (`SURFACE_WAVE`; `surfaceWave()` is the
  same formula for floating plants, and the ripples ride it too). It climbs the glass by 3 mm all the way round. From above it is clear and
  mirrors more toward the far side; from below it is a rippling silver mirror, with a round window of light overhead when
  you are in the water. Above the line are faint, broken mineral marks. The line stays at the same height: evaporation
  shows in Habitat → Water, not in the tank.

**The Bowl** (`buildBowl` in `scene/stage.ts`, `createBowlGlass()` in `scene/tankCase.ts`) is a lathe of the ball its glass is part of
(`bowlRadius()` in `config/tank.ts`). Its shader works out how much glass each line of sight runs through, which gives blown glass its double
outline. The lip is a rolled round of solid glass and the foot a heavy lens that picks up the gravel's color. It has no
backdrop: the dark shows through its far side. Everything that keeps things inside the tank (`keepInTank`, `pastGlass`,
`randomInTank`, `glassZ`) handles both shapes. The bowl has no frame, so Habitat → Equipment shows a note in place of the
Tank Style switch (the tank keeps its setting).

**Round the tank** (`scene/surround.ts`) there is no room: the tank floats over a faint pool of light with its own soft shadow in it,
and a shader fills the rest of the view with soft, smoky darkness (a fine grain keeps it from banding).
The pool has no edge or horizon: it fades with distance and the flatter you look along it, so it never reads as a table.
`scene/waterLook.ts` sets the color each frame: a neutral dark gray in the showcase look (`#171717`, with a faint `#2a2a2a` glow behind and under the tank; the lens leaves both as they are), deep teal in the
plain one, and the water's own color from inside the tank.

**Dirty water** shows from every view. From outside the tank, a green algae film lies inside the front and side panes
and under the water line, and each side pane carries a sheet of the water's color; they stay while the camera swoops
in and give way only once it is in the water. In Play mode the glass is lined on the inside with a **water haze**:
the water's color, as thick as the water fog is at that distance and never thinner than the dirt allows, so the
view out through the glass is clear in clean water, misty when it's dirty and nearly hidden when it's filthy.

**Tank Light** (`scene/stage.ts`, `scene/fx.ts`): a real spotlight under the lid plus a light-shaft volume, both driven by
one shared `BEAM` (position, aim and cone angle). The Lv 2 light's **Position** and **Beam Width** settings move it live
([Supplies](supplies.md)).

**Small movements in the water and the plants**

- **Silt:** what swims or crawls close over the ground, lands on it or digs in it stirs it up, each substrate in its own way: soil makes a dark
  cloud that hangs, aqua soil a thinner dust, sand settles again in seconds, gravel drops straight back, river pebbles barely stir and glass
  beads only hop.
- **Water waves** (High with the Showcase Look): what touches the surface sends out real waves that spread, cross and come back off the glass.
  Otherwise rings are drawn on the surface.
- **Leaves** bend away from pets that push through them and from tools, and press along the pane of a tank wall they reach.
- **Trails** (High with the Showcase Look): snails, mussels and sea stars leave a shallow furrow in the ground, deepest in sand and hardly any in gravel, and
  a snail on the glass leaves winding marks where it ate through the algae film (none on clean glass). They are gone in a few minutes.
- **Pieces you let go of** in Decorate sink, touch down, and tip or lean until they rest. With Reduce Motion they are simply there.

**Sound** (`src/audio.ts`) uses Web Audio. The chosen [soundscape](#soundscapes) plays on its own bus, and
short effects made in code (a click on every button, bubble, plop, pop, a shell's clack, the shimmer of a harvested pearl, scrub, coin, buy, "nope", whoosh, welcome, notify, delivery, and a watery plunge with spreading ripple rings when wallpaper mode starts and a
draining glug with one last big bubble when it ends) on another; the filter, bubbler and water pump add a
quiet ambient loop. Music and effects each have an on/off switch and volume. Browsers only allow audio after a tap, so it wakes on the first
gesture, and it rebuilds itself if the phone suspends audio (calls, lock screen, other apps). It stops while the tab is hidden.

**Haptics** (`src/haptics.ts`) buzz briefly for taps, coins, purchases and refusals, on browsers that support `navigator.vibrate`.
On iPhone (iOS 18+) each buzz instead clicks a hidden switch-style checkbox, which gives a single light system tick.

**Loading screen** (`src/ui/veil.ts`): something closes over the screen, the scene changes behind it, then it clears. It has three
looks, each a shader in `src/ui/veilLooks.ts`, picked at random and never the same twice in a row:

- **Misted glass:** the glass fogs up; drops run down it and wipe it clear.
- **Leaves parting:** dark leaves close over the screen, then open.
- **Lights on:** the light goes out; a warm lamp comes on and lights the scene again.

When an update reloads the page, the screen before and the one after are one unbroken loading screen.
All three keep the same timing (0.95 s to cover, 1.75 s to clear). It's the first thing you see, with the logo on it (`src/ui/logo.ts`)
(`veilBoot.ts` is built separately and inlined into the page, so it's up before the game has downloaded; on the dev server, which
has no inlined script, `main.ts` puts it up first thing), and stays at least 1.7 s so the logo can be seen. It plays again, without
the logo, for tank upgrades and switching tanks (in wallpaper mode a tank switch uses the ripple instead).
Upgrades and switches rebuild the scene in place, without reloading the page. Its clock waits while the game is busy loading, so the
movement never jumps, and it draws at a lower resolution on a device that can't keep up. Until the game has drawn its first frame the
page background is a plain night green; the dark round the tank (`html.booted`) only comes in after. With Settings → Reduce Motion on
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
- **Play mode** (`#hudPlay`, `html.in-play` while the camera is in or on its way out of the water) is dressed as [View mode](#view-mode)
  by the same rules in `styles.css`: the palette, the top line, the round buttons, the hover tips, the hint and the messages. Its own
  are the joystick (hidden on desktop, where a line says the keys instead) and the action button (`#btnAction`: a dash, hidden for snails), whose ring fills with gold until the next one.
  The arrows (`#playSwitch`) go on as another inhabitant: `CameraRig.switchTo()` lets the one before go and glides over.
  The pet's health, fullness and happiness (`#playStats`) are always under its name, and messages keep clear of them (except on an upright phone, where they drop over the top line).
- Scrollbars are thin and tinted to match the game.
- **Money earned** (`hud.earned()`) shows as a small dark glass label with honey text where it was earned, and the balance glows.
  While you clean, one label adds up the stroke and follows the hand; it goes 1.1 s after the last payment.
- **Toasts and messages.** Toasts are banners for quick news: they drop in from the top with a soft sound, last 4.2 s, and at most 3
  show at once (a 4th pushes the oldest out). Tap one or flick it up to send it away; while you hold it, it stays. Anything a player shouldn't miss also goes to the
  **Messages** page of the [journal](#view-mode), whose button shows a gold dot while there are unread ones: deaths, sickness and weakness, pets caught or
  nipped, escapes, plants dug up, duckweed, babies, eggs and the Breeder Box, the water turning salty, fresh or brackish,
  gauge warnings, the tank coming into balance, pearls, new Collection finds, the time-away summary, the auto feeder running empty, and friends' news
  (offers waiting for you, gifts, sales, trades, pets coming home). The midnight payout and anything you did yourself
  ("Bought it!", "Replanted!", medicine given) stay toasts only.
  - Newest first, each with its icon, how long ago, and (once messages come from more than one tank) the tank's name.
    The same message again while unread becomes one line with a count (×3). Opening the page marks everything read;
    messages new since the last look keep a tinted background until it closes. Delete one with its ×, or all with the bin.
  - Some messages have a button: **See {name}** follows that pet (while it's alive in the tank on screen), **Open
    Shop** (the feeder is out of food), **Open Friends** (an offer is waiting).
  - Kept on this device only (`vivaria.inbox.v1`): the newest 50, none older than 14 days. It isn't part of the
    save, so backups and cloud sync leave it out, like the device settings. `vivaria.inboxSeen.v1` remembers
    which friends' offers were already announced.
  - In code: `hud.toast(msg, icon)` is a toast only; `hud.notify(msg, icon, { go, anyTank })` is a toast plus a
    copy in the messages (`ui/inbox.ts`), filed under the tank on screen unless `anyTank`; `hud.keep()` files it without a toast.

### Wording and numbers

- **Labels are in Title Case**, with no period: titles, headings, buttons, tabs, menus, settings, tags, readings, short control hints and
  times ("3 Min Ago"). Small words (a, the, and, of, in, on, to, for, from, by, with) stay lowercase unless they come first or last, and
  so do units (gal, cm). `titleCase()` in `ui/text.ts` does it for words that also turn up inside sentences.
- **Sentences are written as sentences**, and end in a period, `!` or `?`: messages, notes, descriptions, facts and the small line under a
  setting.
- **Numbers that change roll** to the new value, digit by digit: up when they grow, down when they fall, a clock always up. Use `roll()`
  (`ui/rolling.ts`) in place of `textContent`, and `Roll` (`menus/kit.tsx`) in the React menus. A roll takes 0.38 s, less than a
  minute of the game's clock (0.5 s). With Reduce Motion on, the new number is simply there.

### View mode

This is the game's screen: it opens on it, and Play mode, a visit, wallpaper mode, picture-in-picture and switching tanks all come back to it. The tank
belongs to a View mode camera (`controls/viewMode.ts`, `ui/viewMode.ts`). It starts on the front view, and follows a pet only once you pick one.

**On screen:** the tank's name and size at the top left; the time, temperature and cleanliness (red when it's low) at
the top right, with the balance (the **Shop**), **Pause** and **Settings**; **Actions**, **Habitat** and **Journal** in the bar at
the bottom, with the followed pet's card to its left; and two buttons at the bottom right, **Hide** (the controls) and full
screen. On upright phones the buttons in the bar have their word under the icon, with **Front** beside them. Resting the mouse on a
button shows its name and key (`ui/tips.ts`).

- **Follow:** a long lens outside the front glass keeps one pet in focus and picks an angle that sees past plants, wood and
  stones. Tap another pet, or use the arrows on the card, to change; drag to go all the way round (a quick drag [glides on](getting-started.md#settings) for a moment), scroll or pinch to zoom. If the pet leaves the
  tank or dies, the camera goes back to the whole tank. The card's × stops following and goes back to the tank.
- **A tap tends to the tank first** (`tend` in `ui/tankInput.ts`): a snail that climbed out, a dead pet, a ready pearl or a dug-up plant under it is seen
  to before a pet is followed, and a tap on bare glass knocks ([the list](getting-started.md#the-tank)).
- **The card** names the pet, counts it ("Following 2 / 9"), says what it is doing and has a **Play as {name}** button. The words come from the pet's own behavior: each class reports a
  `doing` (`entities/pets/doing.ts`), and `game/activity.ts` turns it into a title and a sentence.
- **Actions:** a menu with the tools as tiles two by two (**Feed** and **Tools**, then **Decorate** and **Landscape**), and **Play** (Play
  mode), **Follow** and **View** in a plain row under a divider.
- **[Tools](getting-started.md#the-tank)** work from the front: picking one brings the camera back there (tipped down on the ground for Landscape), stops its motion and resumes
  a paused tank. A line over the bar has the foods, the Landscape brushes (its **Substrate & Water** button is at the right side), or **Place**, the tilt and sink buttons and **Store**, and **Done** to put the tool away (so does
  `Esc`). Following a pet, an angle, a motion, pausing or hiding the controls puts it away too. Scroll or pinch still zooms.
  Decorate and Landscape also have [**Undo** and **Redo**](getting-started.md#undo-and-redo) at the left side.
- **Play** opens Play mode: you swim as the pet being followed, or with none followed, one the camera picks. Leaving it comes
  back to View mode (and to that pet, if it was being followed).
- **View:** a page of the menu with toggles for the **Angle** and the **Motion** (`ANGLES` and `MOTIONS` in
  `controls/viewMode.ts`). They go together, and the menu stays open while you try them. An angle and a motion work on the pet being followed, or on the whole tank with none followed, and
  stay as they are when you go from one to another.
  - **Angle**, one of them always on: **Corner** (from the right, about level with the water, with both the front and the side in view; the longer the tank, the further round), **Front**, **Side**,
    **Top** (almost straight down into the tank), **Low** (from the front, looking up at it) and **Close Up** (the middle of the
    tank). But for the close-up, the lens fits the whole tank in, whatever its size. The lid doesn't hold the camera back: with it on, Top and a drag upward show the hood from
    above. A pet you follow is seen from less high up in Top, so that the rim, the light and the hood don't cover it, and the tour leaves Top out while the lid is on.
  - **Motion:** one at a time, or none; tap it again to stop. **Turntable** circles once in 45 seconds, waits while you drag and
    stops where it is. **Cinematic** sweeps slowly to either side, up and down, closer and back, with less of the picture in focus. **Tour**
    goes from pet to pet: it moves on every 11 seconds, prefers pets you haven't just seen and those up to something, stays longer for special moments (courting, a hunt, guarding eggs), and every fourth
    stop is the tank from another angle. It doesn't stay long with a pet that hides behind plants. The follow card stays away: **Follow** or a tap on a pet
    ends the tour and brings it, and turning the tour off goes back to the tank. The other two motions carry on round a pet you pick.
  - **Camera Speed** (Settings → Controls) sets the pace of all three motions and of the move to another angle, also while one runs. The times above are
    for Normal: Slow takes nearly twice as long (once round in 82 seconds, a pet every 20), Fast a bit over half (26 and 6.5).
  - A dot on Actions says the camera is moving by itself. With reduced motion the ones you pick still run.
- **Front view:** with no pet followed, a line in the card's place says how to look round (left out on small screens). Once you have dragged, zoomed or
  picked another angle or a motion, a **Front View** button takes its place, stops the motion and brings the camera back.
- **Shop:** the balance in the top line opens it (`B`): a dark glass sheet over the whole screen, with the tank running behind it and **Inhabitants** first, then
  Food & Care, Decor, Gear and Tools ([the Shop page](pet-store.md#the-shop-page)). The controls go away while it is open; its header has the balance and the
  close button. `Esc` goes from a pet back to the list, then closes the sheet.
- **Habitat:** a menu like Actions, with **Inhabitants**, **Water** and **Equipment** in its first row, and **Storage**, **Collection** and
  **My Habitats** in its second. **Friends** has a row of its own under them while the server can be reached, with a red count of offers and new friends (and a
  dot on the Habitat button), and the [**Market**](multiplayer.md#the-market) one under it. Each is a panel of its own (no tabs), and the button stays lit while one is open:
  - **Inhabitants:** population, fullness and happiness in a row over the pet cards.
  - **Water:** cleanliness, oxygen, temperature (and salinity) as dials, then water care and salt.
  - **Equipment:** a board of tiles (the lid among them), lit while the gear runs. Tap one to switch it; a tile for gear you don't own leads to
    Shop → Gear. The settings of what is on come below it.
- **The sheets** (those, and Settings) show as dark glass at the side, so the tank stays in
  view. One of them, or the journal, is open at a time, and opening the Actions or
  Habitat menu closes the journal.
- **Pause** makes the tank stand still, but you can still look round, follow a pet, change the view and open the sheets.
- **Hide the Controls** leaves only the tank; a tap, `H` or `Esc` brings them back.
- **Full Screen:** tap the button to go full screen, or **hold** it for [wallpaper mode](getting-started.md#wallpaper-mode):
  its border fills with gold as you hold, and letting go early cancels.
  Leaving wallpaper mode brings you back to View mode and the same pet (unless you left by tapping a marker). Where a page can't go full screen (iPhone Safari), a tap
  starts wallpaper mode.
- **Field journal** (`game/fieldNotes.ts`): what pets were seen doing and the tank's news, newest first, per tank. Kept on
  this device only (`vivaria.fieldNotes.v1`, the newest 160), like the messages. A gold dot on Journal means there are unread messages or new notes: a soft halo pulses out of it every two seconds until you open the journal (it stays still with reduced motion);
  tap a note about a pet that is in the tank to follow it. The journal has two pages: **Messages** and **Pet Notes**. It opens on Messages while there are unread ones; one that comes in while you are on Pet Notes puts a
  dot on the Messages tab. On either page the × deletes one line and the trash can all of them, once you confirm (Pet Notes: this tank's only). **See {name}** follows the pet; **Open Shop** and **Open Friends** open those.
- **Icons:** few, and on purpose. One is there only when it is quicker to find than its word (the menus, a **Sick** badge, the
  kind of message), saves room there isn't, or backs up an action (**Give Medicine**, **Sell**), and it has a word beside it
  unless everybody knows it: close, back, pause, settings, delete, rename, full screen. Headings, settings, readings and notes are
  words alone (the Breeding card's checklist keeps its ticks and warnings: they say what is done). The sheets are shared with a visit, which keeps their icons; `styles.css` hides them
  here (the rule under "the words' own icons are gold"). In Play mode, health, fullness and happiness are words too.
- **Colors:** this screen has a palette of its own (`html.viewing` in `styles.css`): night `#0E1819` (the glass), a faint tint of cream
  `#F2EDE1` (quiet buttons), moss `#4E6133` (switched on) and honey `#DB9942` (picked, and the icons). The rest of the game keeps its colors.
- At night the darkness and the glow of fluorescent fish are lighter up close, so pets can still be made out.
- Keys: `1` `2` `3` `4` feed, tools, decorate, landscape, `5` `6` `7` `8` sponge, vacuum, net, scissors, `Ctrl`/`Cmd`+`Z` undo and `Ctrl`/`Cmd`+`Shift`+`Z` (or `Ctrl`+`Y`) redo with Decorate, Landscape or the scissors in hand, `←` `→` previous / next pet, `A` actions, `E` habitat menu, `J` journal, `P` pause, `S` settings, `B` shop, `H` hide the controls, `Space` front view (while the button shows),
  `F` full screen (held: wallpaper mode, like the button). `Esc` closes what is open: a sheet, the journal, a menu, a tool.
  `Esc` takes one step at a time: hidden controls come back first, then a sheet goes back or closes, then the journal, the menu and the tool.
  `Tab` goes into the menu or panel that is open, then on from its button (`ui/tabbing.ts`).

---

## The Debug panel

A hidden panel for testing (`ui/debugPanel.ts`, `ui/settingsButton.ts`). **Hold the Settings button for 4 seconds** to switch debug
mode on: the button turns red and the panel opens. After that a double tap on it, or `Ctrl` by itself, opens and closes the panel (a single
tap is still Settings). Hold again to switch it off. It lasts until the browser tab is closed, and doesn't work on a visit.

| Tab | What it does |
|---|---|
| **Game** | Frame rate, draw calls and triangles; time of day and game speed (0.1 to 10 times); money, a payout now, and **Infinite Money** (nothing you buy costs anything, from other players too, and the Shop's locks on tank size and needed gear are skipped; `systems/freeShop.ts`); a free-flying camera (keys below); a snapshot of the whole game to go back to, kept until the tab is closed |
| **Water** | Every reading, with **Hold** to keep it there; all of them at once; adding waste, settled food and algae |
| **Pets** | Everyone at once, or one pet: its needs, growth and look, making it sick or letting it die, a copy of it, a new pattern, breeding, hatching eggs |
| **Spawn** | Any pet in any look, up to 10 at a time, grown or young, past the tank's rules with **Ignore the Rules** (a save still holds 100 pets a tank at most) |
| **Items** | Tank size, plants and decor, supplies and gear |

**The free camera:** `W` `A` `S` `D` or the arrows fly, `Space` or `E` goes up, `Shift` or `Q` down, drag to look, the wheel sets the speed and `R`
starts over. On a phone, drag to look and put a second finger down to fly forward. `Esc`, or a tap on the line of help, leaves it.

What it changes is your real saved game, so take a snapshot first.

---

## Technical notes

- Resolution is capped by the [graphics mode](#graphics-sound-and-haptics) and MSAA is always on. It steps down 0.25 at a
  time (never below 1) when frames average slower than 50 fps (unless [something else holds them back](#graphics-sound-and-haptics)), steps back up after about 7 s of steady 57+ fps, and stops retrying a level that failed soon after a raise.
- **React Three Fiber** (`src/world/`) owns the canvas: its size, its sharpness (the renderer's pixel ratio is set nowhere else)
  and the game's turn each frame. When a frame comes is the game's choice (`frame()` in `main.ts`), so the loop can move to the
  picture-in-picture window. What is in the scene is put there by components (`world/vivarium.tsx`): something that comes and
  goes is added to a list (`scene/shown.ts`: `tank.shown` for pets), never to the scene itself, and is in the picture at once.
  React does nothing on an ordinary frame, and never frees a model: the game does (`dispose()`).
- **Menus in React** (`src/menus/`: Settings, the Shop, Storage, Habitat, the Collection, Friends and the Market): the values stay in `prefs`, `graphics`, `sound` and the save, never in React; a page
  shows them as they are when it is drawn and is drawn again after a change. The sheet, its tabs and swiping are still the shared ones
  (`ui/panels.ts`, `ui/swipeTabs.ts`). Their look is made of Tailwind classes, all starting with `tw:` so none clashes with
  `styles.css`. After changing a class run `bun run css` (the build does it too) and commit `menus/menus.css`.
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
- High-quality shadows are redrawn every frame, but no more than about 60 times a second, so a 120 or 144 Hz screen
  doesn't draw every pet into the shadow map twice as often.
- Bubbles are their real size (an air stone's are 1 to 3 mm) and rise at their real speed; the bigger ones are flattened and zigzag, and some sit on the surface a moment before bursting. Their shader is clear in the middle with a mirror-like outer ring (total internal reflection) and a thin dark edge.
- **Pictures in the menus** are drawn from the real models (`ui/thumbs.ts`), those in view first, and kept on the device (IndexedDB, `ui/thumbStore.ts`) until the next
  version of the game, so each is drawn once per version.
- Notifications ignore the same message for 3 s, and food drops are debounced, so mashing a button can't spam.

### Hosting (GitHub Pages)

`.github/workflows/deploy.yml` builds with Bun and publishes `dist/` on every push to `main`. One-time setup:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

### Hosting (Netlify)

`netlify.toml` builds the same `dist/` with Bun, and stops the CDN caching `sw.js` so updates still roll out.
