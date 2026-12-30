// Plant / decor / gear model registry. Each model lives in its own file:
//   plants/  vallisneria · javaFern · swordPlant · javaMoss · anubias · luckyBamboo · duckweed · hairgrass · rotala · fittonia · cushionMoss · bromeliad · caulerpa
//   decor/   pebbleRocks (+ white and glow pebbles) · stoneArch · castle · driftwood · treasureChest · shipwreck · clayPot · sunkenStatue · baskingPlatform · breederBox · pirateShip · pineappleHouse · blackSeiryu
//   reef/    liveRock · anemone · mushroomCoral · staghornCoral (salt water only)
//   gear/    bubbler · waterPump · waterfall · fountain · mister · fogger · heater · chiller · filter · light · feeder · tankPicture (the tank sizes in the Shop and My Habitats) · skimmer · ato · saltMeter
// Every model is deterministic (same shape every time): smooth-shaded vertex colors, no textures.
import { BufferAttribute, type BufferGeometry } from "three";
import { baskingPlatform } from "./decor/baskingPlatform";
import { breederBox } from "./decor/breederBox";
import { blackSeiryu } from "./decor/blackSeiryu";
import { castle } from "./decor/castle";
import { clayPot } from "./decor/clayPot";
import { driftwood } from "./decor/driftwood";
import { glowPebbles, whitePebbles, pebbleRocks } from "./decor/pebbleRocks";
import { branch, dragon, dragonSmall, slate, slateSmall } from "./decor/scapeStone";
import { pineappleHouse } from "./decor/pineappleHouse";
import { pirateShip } from "./decor/pirateShip";
import { shipwreck } from "./decor/shipwreck";
import { stoneArch } from "./decor/stoneArch";
import { sunkenStatue } from "./decor/sunkenStatue";
import { treasureChest } from "./decor/treasureChest";
import { bubbler } from "./gear/bubbler";
import { waterPump } from "./gear/waterPump";
import { waterfallPipe } from "./gear/waterfall";
import { fountain } from "./gear/fountain";
import { mister } from "./gear/mister";
import { fogger } from "./gear/fogger";
import { chiller } from "./gear/chiller";
import { feeder } from "./gear/feeder";
import { filter } from "./gear/filter";
import { heater } from "./gear/heater";
import { lid } from "./gear/lid";
import { light } from "./gear/light";
import { anubias } from "./plants/anubias";
import { bromeliad } from "./plants/bromeliad";
import { cushionMoss } from "./plants/cushionMoss";
import { fittonia } from "./plants/fittonia";
import { hairgrass } from "./plants/hairgrass";
import { rotala } from "./plants/rotala";
import { duckweed } from "./plants/duckweed";
import { javaFern } from "./plants/javaFern";
import { javaMoss } from "./plants/javaMoss";
import { vallisneria } from "./plants/vallisneria";
import { swordPlant } from "./plants/swordPlant";
import { caulerpa } from "./plants/caulerpa";
import { luckyBamboo } from "./plants/luckyBamboo";
import { liveRock } from "./reef/liveRock";
import { anemone } from "./reef/anemone";
import { mushroomCoral } from "./reef/mushroomCoral";
import { staghornCoral } from "./reef/staghornCoral";
import { skimmer } from "./gear/skimmer";
import { ato } from "./gear/ato";
import { hydrometer, refractometer } from "./gear/saltMeter";

type Builder = (shape?: number) => BufferGeometry;

/** keyed by catalog id (see config/catalog.ts CATALOG) */
export const PLANT_MODELS: Record<string, Builder> = {
  grass: vallisneria,
  fern: javaFern,
  sword: swordPlant,
  moss: javaMoss,
  anubias,
  bamboo: luckyBamboo,
  duckweed,
  caulerpa,
  hairgrass,
  rotala,
  fittonia,
  cushionmoss: cushionMoss,
  bromeliad,
};

export const DECOR_MODELS: Record<string, Builder> = {
  slate: (s = 0) => slate(s),
  slatesmall: (s = 0) => slateSmall(s),
  dragon: (s = 0) => dragon(s),
  dragonsmall: (s = 0) => dragonSmall(s),
  branch: (s = 0) => branch(s),
  rocks: pebbleRocks,
  whiterocks: whitePebbles,
  glowrocks: glowPebbles,
  arch: stoneArch,
  castle,
  wood: driftwood,
  chest: treasureChest,
  wreck: shipwreck,
  pot: clayPot,
  statue: sunkenStatue,
  basking: baskingPlatform,
  breeder: breederBox,
  pirate: pirateShip,
  pineapple: pineappleHouse,
  seiryu: blackSeiryu,
  liverock: liveRock,
  anemone,
  mushroom: mushroomCoral,
  staghorn: staghornCoral,
};

export const GEAR_MODELS: Record<string, Builder> = {
  bubbler: () => bubbler(),
  pump: () => waterPump(),
  waterfall: waterfallPipe,
  fountain,
  mister: () => mister(2, 0.62),
  fogger: () => fogger(0.4),
  heater: () => heater(),
  chiller: () => chiller(),
  light: () => light(1),
  light2: () => light(2),
  light3: () => light(3),
  feeder: () => feeder(1),
  feeder2: () => feeder(2),
  feeder3: () => feeder(3),
  lid: () => lid(),
  filter1: () => filter(1),
  filter2: () => filter(2),
  filter3: () => filter(3),
  skimmer: () => skimmer(),
  ato: () => ato(),
  hydrometer,
  refractometer,
};

function build(table: Record<string, Builder>, kind: string, id: string, shape?: number) {
  const b = table[id];
  if (!b) throw new Error(`No ${kind} model for "${id}"`);
  return b(shape);
}

/** A plant's model. Every one carries `aRoot`, the height each vertex sways about (plantMat): 0 (from the gravel up)
 *  unless the model sets its own, as Lucky Bamboo does for leaves on stiff canes. */
export function plantGeometry(id: string) {
  const g = build(PLANT_MODELS, "plant", id);
  if (!g.getAttribute("aRoot")) g.setAttribute("aRoot", new BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
  return g;
}
export const decorGeometry = (id: string, shape = 0) => build(DECOR_MODELS, "decor", id, shape);
export const gearGeometry = (id: string) => build(GEAR_MODELS, "gear", id);
