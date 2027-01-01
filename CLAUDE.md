# Working notes for Claude

## Art style

**Realistic 3D, built in code** with Three.js (no image, texture or model files). Follow it for anything new:

- Pets look like the real animal: its anatomy, its true proportions, and scales, fin rays, skin or shell worked out per
  pixel in the shader (`models/fish/lifeMaterial.ts`, `models/critters/skin.ts`).
- Everything is as big as in life: 1 unit = 10 cm. A pet's length is in `config/species/lengths.ts`; its `size` is only how
  much it counts in the rules. `wiki/real-sizes.md` lists the sizes and what is remade so far.
- Plants, wood and stone look natural, and ornaments look like the real thing you would buy.
- Every pet, plant, reef piece, stone, ornament and piece of gear is remade this way. So are the food
  and care packs in the shop pictures (`models/gear/carePacks.ts`). Leaves are made with
  `models/plants/blade.ts`, their veins drawn per pixel by `scene/leafVeins.ts`; reef pieces with `models/reef/kit.ts`, their surface by `scene/reefSkin.ts`;
  stones with `models/decor/stone.ts`, their surface by `scene/stoneSkin.ts`; ornaments with `models/decor/craft.ts`, their
  surface by `scene/craftSkin.ts`; gear, the basking platform and the breeder box with `models/gear/kit.ts`, their surface
  (plastic, metal, clear acrylic, sponge, turf, displays) by `scene/gearSkin.ts`. Cords and hoses leave the tank by
  `models/gear/cords.ts`: up the back glass, over the rim, down behind and in under the tank (no plugs or pump on the ground).
- The small things too: food (`models/food.ts`) and waste (`models/waste.ts`) take their surface from `scene/crumbSkin.ts`, eggs
  (`models/eggs.ts`) from `scene/eggSkin.ts`, which traces the yolk and embryo inside, and glass film and hair algae
  (`models/algae.ts`) from `scene/algaeSkin.ts`. Shrimps' shed shells come from `scene/moltSkin.ts`, and crabs' burrows (`models/burrow.ts`) from `scene/burrowSkin.ts`.
  They are instanced: keep each kind to one draw call.
- What a pet or plant has been through shows on it: torn and regrowing fins, bitten leaves, illness (`uTorn`, `uRegrown`, `uIll`; `config/visibleLife.ts`),
  and snails' trails (`systems/trails.ts`). New pets get it from `lifeMaterial.ts` or `critters/skin.ts`; it never changes the rules.
- The **showcase look** (on by default, `graphics.showcase`) adds one strong sun with real shadows, darkness round the tank, a
  camera lens and fine per-pixel detail on plants, decor and gravel (`scene/surfaceDetail.ts`), still with no texture files.
  With it off, light and materials must look exactly as they did before it existed. Remade pets and items have only the
  one model, on or off: check both when touching light or materials.
- The tank floats in the dark (`scene/surround.ts`): no room, furniture, stand or plinth. The camera goes all the way round
  it, so models need a finished back. The old picture
  frame (`models/decor/photoFrame.ts`, `ui/photo.ts`) is unused on purpose: the owner may make it a piece of decor.
- A tank holds only what the player put there: no automatic scenery. Stones, wood, plants and substrates are bought and
  kept in stock; reshaping, moving and reusing them is free. Nothing may sprout or move on its own round the player's layout.
- Don't call it "stylized" or "low poly"; for references use photos of the real animal, plant or stone.
- Movement and poses should look like the real animal: check how it behaves in life before animating it, and keep
  bodies soft and flowing (the head leads, the tail and fins follow).

The same style is described for players and contributors in `README.md` (Art style).

## Pet model guide

Follow this when adding or reshaping a pet. Each rule comes from a fault the owner spotted in an earlier model.

**Start from the animal**
- **Photos first, never a written description alone.** Before making or changing any model (animal, plant, stone, ornament),
  find photos of the real thing and look at them: whole body from above, the side and the front, plus the face. Ask the
  owner for some, or search; how to find them is in `wiki/adding-content.md` (Photos first). Text is only for sizes and habits.
- Then compare renders of the model with those photos side by side before calling it done. Match silhouette first, then face, then pattern and color.
- Copy the features that identify the species (the musk turtle's face stripes, barbels, scutes and claws; where a
  snail's eyes sit).

**One continuous shape**
- No part may float: where two parts meet, they overlap or share one radius. Check hands, claws, jaws and tails.
- Soft limbs, feelers and antennae never show joints. Use `tube()` (`models/critters/kit.ts`), or capsules whose
  ends share a radius (`capsule()` in `rigs/dwarfFrog.ts`), or one loft (the axolotl's trunk, the turtle's neck).
- Hard-bodied animals (crabs, shrimp) may show joints, but each segment still connects.
- A loft's blunt end (the tail end of `bodyGeometry`) must sit deep inside the body: run necks and roots well in,
  and check that nodding or turning the part can't bring the end out.
- Bodies and shells are closed surfaces: never leave a dome open underneath or a tube open at its root (`tube()` only
  caps its tip, so bury and cap the other end). Single-sided faces look see-through from behind.
- Start a moving limb exactly on its pivot (shrimp and turtle legs): a root placed further in swings through the belly
  as the limb moves. Check from underneath through a whole walk and swim cycle.
- Melt a limb's root into the body by blending its color from the flank color.

**Round and clean**
- No flat facets or cut-gem outlines. `blob()`, `limb()` and `spiralShell()` already round things up; give hand-made
  lofts enough segments for crisp painted stripes (the turtle's head uses 150 × 90).
- Painted edges must be at least as wide as the vertex spacing, or they saw-tooth. Paint lofts with `paintLoft()`
  (fish designs get it automatically): it splits each quad along the painted edge. Bands on the mid body: spread the
  rings with the third `bodyRes` value. Blotches and freckles: `valueNoise()`, never `hash3(Math.floor(…))`, which
  paints square cells.
- Keep small details small: thin stripes, faint freckles, tiny barbels. Large pale bits read as fangs or breaks.
- Spend triangles where they show (silhouettes, close-ups in View mode), not where they don't: phones render a whole
  tank of these.

**Movement and mood**
- Turning fish curve into a C, head first and tail following (`uHead` / `uBend`); sprints are fast and flat out.
- Every pet shows mood without UI: faded when stressed, clamped or drawn in when sick (`uClamp`), perked up when
  excited (`uFlare`). A rig with its own parts reads these in its `animate()`.

**Check before calling it done**
- Look at it close up from the side, front, above and below, and at the extremes of every pose.

## Show visual work in a side preview

When a change or addition can be seen (models, animation, UI, scenery, effects) and you're running in the Claude
desktop app, show it in the Browser pane beside the conversation, without being asked:

1. Start the `dev` server from `.claude/launch.json` and bring the Browser pane forward
   (`mcp__ccd_view__show_pane` with pane `preview`).
2. Set up a scene that shows the change itself: spawn the pets or items involved, loop the animation, enlarge small
   things and caption each stage. `window.__game` is available on the dev server.
3. Do any pane reload first and inject the scene after, then check the pane is visible and showing that tab.
4. Don't let a demo touch the saved game: stub `Storage.prototype.setItem` before spawning anything.
