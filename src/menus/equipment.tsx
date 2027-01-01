// Habitat → Equipment: every piece of gear as a tile that switches it, and under them what can be set, folded away with a
// line saying how it is set now.
import { useRef, type PointerEvent, type KeyboardEvent } from "react";
import { sound } from "#audio";
import { LIGHT_COLORS, LIGHT_LEVELS, LIGHT_WHITE, MOON_LEVELS, TANK, gearFits } from "#config";
import { BEAM_RANGE, lightBarLength } from "#scene/stage";
import { GEAR_NAMES, isAway, setAway, type GearKey } from "#systems/gearAway";
import type { IconName } from "#ui/icons";
import type { PanelHost } from "#ui/panels";
import { tempText } from "#ui/temperature";
import { Button, Card, Choice, Fold, Icon, Row, Slider, Switch } from "./kit";

/** what stays while the Habitat sheet is open: which settings are unfolded, and the gear switched back on here */
export class EquipmentView {
  readonly open = new Set<string>();
  readonly back = new Set<GearKey>();
}

interface Props {
  host: PanelHost;
  view: EquipmentView;
  /** something was set: show it */
  changed(): void;
  shop(): void;
}

const hours = (h: number) => `${h} ${h === 1 ? "Hour" : "Hours"}`;
const pinches = (n: number) => (n === 0 ? "Auto (By Hungry Fish)" : `${n} ${n === 1 ? "Pinch" : "Pinches"}`);
const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
const names = (all: readonly string[]) => all.map((n, i) => [String(i), n] as const);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function Equipment({ host, view, changed, shop }: Props) {
  const s = host.state, e = s.env;
  const has = (g: string) => s.gear.includes(g) && gearFits(g); // (gear too big for this tank stays packed away)
  const top = (g: string) => (has(g + "3") ? 3 : has(g + "2") ? 2 : has(g) ? 1 : 0);
  /** a change to keep; `click` for what makes no sound of its own */
  const set = (run: () => void, click = true) => {
    run();
    if (click) sound.click();
    host.onChange();
    changed();
  };
  /** while a slider moves: kept once it is let go of */
  const slide = (run: () => void) => {
    run();
    changed();
  };
  const fold = (key: string) => ({
    open: view.open.has(key),
    toggle: () => {
      sound.click();
      if (!view.open.delete(key)) view.open.add(key);
      changed();
    },
  });

  // ---- the board
  /** gear turned off from Decorate comes back into the tank with a tap */
  const bringBack = (gear: string) => {
    if (!isAway(e, gear)) return;
    setAway(e, gear, false);
    host.gearBack();
  };
  const device = (gear: string, ic: IconName, name: string, on: boolean, turn: (on: boolean) => void) => {
    const first = gear === "filter" ? "filter1" : gear;
    if (!has(first)) return gearFits(first) ? <Tile key={gear} ic={ic} name={name} state="Get One" press={shop} /> : <Tile key={gear} ic={ic} name={name} state="Needs a Bigger Tank" />;
    const level = [3, 2].find((n) => has(gear + n)), runs = on && !isAway(e, gear);
    return <Tile key={gear} ic={ic} name={name} on={runs} state={(level ? `Level ${level} · ` : "") + (runs ? "On" : "Off")} press={() => set(() => {
      turn(!runs);
      if (!runs) bringBack(gear);
    })} />;
  };
  const away = (["skimmer", "ato", "waterfall", "fountain"] as const).filter((k) => has(k) && (isAway(e, k) || view.back.has(k)));

  const heats = has("heater") || has("chiller"), feeder = top("feeder"), light = top("light");
  const feeds = feeder > 0 && e.feederOn !== false && !isAway(e, "feeder"), shines = light > 0 && e.lightOn && !isAway(e, "light");
  // (read the same way the feeder does: a whole number 0..10, anything else is auto)
  const amount = typeof e.feederAmount === "number" && Number.isFinite(e.feederAmount) ? clamp(Math.round(e.feederAmount), 0, 10) : 0;
  const every = clamp(e.feederHours ?? 4, 1, 8);
  return (
    <div>
      <div className="tw:mt-1 tw:mb-3 tw:grid tw:grid-cols-2 tw:gap-2">
        {device("filter", "swirl", "Filter", e.filterOn !== false, (v) => (e.filterOn = v))}
        {device("lid", "lid", "Lid", e.lidOn !== false, (v) => (e.lidOn = v))}
        {device("heater", "flame", "Heater", e.heaterOn, (v) => (e.heaterOn = v))}
        {device("chiller", "snowflake", "Chiller", e.chillerOn, (v) => (e.chillerOn = v))}
        {device("bubbler", "bubbles", "Air Bubbler", e.bubblerOn, (v) => (e.bubblerOn = v))}
        {device("pump", "swirl", "Water Pump", e.pumpOn !== false, (v) => (e.pumpOn = v))}
        {device("mister", "mist", "Mister", e.misterOn !== false, (v) => (e.misterOn = v))}
        {device("fogger", "fog", "Fogger", e.foggerOn !== false, (v) => (e.foggerOn = v))}
        {device("feeder", "feed", "Auto Feeder", e.feederOn !== false, (v) => (e.feederOn = v))}
        {device("light", "bulb", "Tank Light", e.lightOn, (v) => (e.lightOn = v))}
        {away.map((k) => <Tile key={k} ic="swirl" name={GEAR_NAMES[k]} on={!isAway(e, k)} state={isAway(e, k) ? "Off" : "On"} press={isAway(e, k) ? () => set(() => {
          bringBack(k);
          view.back.add(k);
        }) : undefined} />)}
      </div>
      <Card>
        {heats && (
          <Row title={`Target Temperature: ${tempText(e.targetTemp)}`} sub="Heater warms, chiller cools toward this." below={
            <Slider label="Target Temperature" min={18} max={30} step={0.5} value={e.targetTemp} text={tempText(e.targetTemp)} set={(v) => slide(() => (e.targetTemp = v))} done={host.onChange} />
          } />
        )}
        {feeds && (
          <Fold {...fold("feed")} title="Feeding" sub={`${e.feederFood === "pellet" ? "Pellets" : "Flakes"}, every ${hours(every).toLowerCase()}`}>
            <Row title="Feeder Food" sub="What the feeder drops."><Choice label="Feeder Food" options={[["flake", "Flakes"], ["pellet", "Pellets"]]} value={e.feederFood === "pellet" ? "pellet" : "flake"} pick={(v) => set(() => (e.feederFood = v))} /></Row>
            {feeder >= 2 && <Row title={`Amount: ${pinches(amount)}`} sub="Pinches dropped each feeding. Auto drops a pinch for every 3 hungry fish, and skips a feeding when nobody is hungry. More means more waste if it isn't eaten." below={
              <Slider label="Amount" min={0} max={10} step={1} value={amount} text={pinches(amount)} set={(v) => slide(() => (e.feederAmount = v))} done={host.onChange} />
            } />}
            {feeder >= 3 && <Switch title="Hunger Sensor" sub="Dispenses food right away when a fish begs at the top of the tank." on={e.feederSensor !== false} set={(v) => set(() => (e.feederSensor = v), false)} />}
            <Row title={`Feeds Every: ${hours(every)}`} sub="In-game hours. Waits for morning rather than feeding at night." below={
              <Slider label="Feeds Every" min={1} max={8} step={1} value={every} text={hours(every)} set={(v) => slide(() => (e.feederHours = v))} done={host.onChange} />
            } />
          </Fold>
        )}
        {shines && (
          <Fold {...fold("light")} title="Light" sub={[LIGHT_LEVELS[clamp(e.lightLevel ?? 1, 0, 2)].name, light >= 3 && e.lightAuto ? `on by ${e.lightSchedule === "night" ? "night" : "day"}` : ""].filter(Boolean).join(", ")}>
            <Light host={host} tier={light} set={set} slide={slide} />
          </Fold>
        )}
        {TANK.round
          ? <Row title="Tank Style" sub="A round bowl is one piece of glass, with no frame to choose. Framed or rimless comes with the Small Tank and up." />
          : <Row title="Tank Style" sub="Dark trim round the glass, or rimless."><Choice label="Tank Style" options={[["framed", "Framed"], ["glass", "Glass"]]} value={s.look.frame ?? "framed"} pick={(v) => {
              host.setFrame(v);
              sound.click();
              changed();
            }} /></Row>}
      </Card>
    </div>
  );
}

function Tile({ ic, name, state, on, press }: { ic: IconName; name: string; state: string; /** (left out: it isn't owned) */ on?: boolean; press?(): void }) {
  const look = on === undefined ? "tw:text-dim tw:outline-1 tw:-outline-offset-1 tw:outline-dashed tw:outline-ink/20" : on ? "tw:bg-gold/14 tw:inset-ring-[1.5px] tw:inset-ring-gold" : "tw:bg-card tw:inset-ring tw:inset-ring-line";
  return (
    <button type="button" disabled={!press} aria-pressed={on} onClick={press} className={`tw:flex tw:min-h-14 tw:items-center tw:gap-3 tw:rounded-[15px] tw:px-3.5 tw:py-2 tw:text-left tw:transition-colors tw:disabled:cursor-default ${look}`}>
      <span className={`tw:text-[21px] ${on ? "tw:text-gold" : "tw:text-dim"}`}><Icon name={ic} /></span>
      <span className="tw:min-w-0">
        <span className="tw:block tw:text-[14px] tw:leading-tight tw:font-semibold">{name}</span>
        <span className={`tw:mt-0.5 tw:block tw:text-[12.5px] tw:leading-tight ${on ? "tw:text-gold" : "tw:text-dim"}`}>{state}</span>
      </span>
    </button>
  );
}

function Light({ host, tier, set, slide }: { host: PanelHost; tier: number; set(run: () => void, click?: boolean): void; slide(run: () => void): void }) {
  const e = host.state.env, li = host.lightInfo(), color = e.lightColor ?? LIGHT_WHITE, width = clamp(e.lightWidth ?? 0.5, 0, 1);
  const wide = width < 0.3 ? "Narrow" : width < 0.7 ? "Medium" : "Wide";
  const use = li.spectrum >= 1.1 ? "very well" : li.spectrum >= 0.98 ? "well" : "a little less well than white";
  const algae = li.excess > 0.05
    ? `Too bright for ${li.plants ? `${li.plants} ${li.plants === 1 ? "plant" : "plants"}` : "a tank with no plants"}: green glass algae grows faster. Add plants or turn it down. (Overfeeding grows brown diatoms instead: feed less.)`
    : "Your plants can use all this light: no extra algae.";
  const custom = !(LIGHT_COLORS as readonly number[]).includes(color);
  const ring = (on: boolean) => (on ? "tw:outline-2 tw:outline-offset-2 tw:outline-gold" : "tw:inset-ring tw:inset-ring-line");
  return (
    <>
      <Row title="Brightness" sub="Brighter light means more oxygen from your plants." below={<Choice label="Light Brightness" options={names(LIGHT_LEVELS.map((l) => l.name))} value={String(clamp(e.lightLevel ?? 1, 0, 2))} pick={(i) => set(() => (e.lightLevel = +i))} />} />
      {tier >= 2 && (
        <Row title="Color" sub="Pick a color for the tank light." below={
          <div className="tw:grid tw:grid-cols-5 tw:gap-2.5 tw:p-1">
            {LIGHT_COLORS.map((n) => <button key={n} type="button" aria-label={`Light Color ${hex(n)}`} aria-pressed={n === color} onClick={() => set(() => (e.lightColor = n))} style={{ background: hex(n) }} className={`tw:h-10 tw:rounded-[12px] tw:pointer-fine:h-8 ${ring(n === color)}`} />)}
            {/* your own: a rainbow over the browser's color picker */}
            <label style={{ background: custom ? hex(color) : "conic-gradient(#ff4d4d, #ffd24d, #5dff6e, #4de3ff, #6a6aff, #ff4dff, #ff4d4d)" }} className={`tw:relative tw:h-10 tw:overflow-hidden tw:rounded-[12px] tw:pointer-fine:h-8 ${ring(custom)}`}>
              <input type="color" aria-label="Pick a Custom Light Color" data-tip="" value={hex(color)} onChange={(ev) => set(() => (e.lightColor = parseInt(ev.target.value.slice(1), 16)), false)} className="tw:absolute tw:inset-0 tw:size-full tw:cursor-pointer tw:opacity-0" />
            </label>
          </div>
        } />
      )}
      {/* (the bowl's desk lamp stays put: only its beam width can be set) */}
      {tier >= 2 && !TANK.round && (
        <Row title="Position" sub="Drag to move where the beam shines from." below={<LampPad host={host} slide={slide} />}>
          <Button onClick={() => set(() => (e.lightX = e.lightZ = 0))}>Center</Button>
        </Row>
      )}
      {tier >= 2 && (
        <Row title={`Beam Width: ${wide}`} sub="Wide reaches the corners; narrow makes a focused spotlight." below={
          <Slider label="Beam Width" min={0} max={1} step={0.05} value={width} text={wide} set={(v) => slide(() => (e.lightWidth = v))} done={host.onChange} />
        } />
      )}
      {tier >= 3 && <Switch title="Auto Day / Night" sub="Turns the light on and off by itself." on={!!e.lightAuto} set={(v) => set(() => (e.lightAuto = v), false)} />}
      {tier >= 3 && e.lightAuto && (
        <Row title="Shine During" sub="On by day and off at night, or the other way round. It fades over dusk and dawn.">
          <Choice label="Shine During" options={[["day", "Day"], ["night", "Night"]]} value={e.lightSchedule === "night" ? "night" : "day"} pick={(v) => set(() => (e.lightSchedule = v))} />
        </Row>
      )}
      {tier >= 3 && e.lightAuto && <Switch title="Moonlight" sub="While auto mode has the light off, it glows a dim blue instead, fading in as the light fades out." on={!!e.lightMoon} set={(v) => set(() => (e.lightMoon = v), false)} />}
      {tier >= 3 && e.lightAuto && e.lightMoon && (
        <Row title="Moonlight Brightness" sub="Just for looks: moonlight doesn't feed plants or algae." below={
          <Choice label="Moonlight Brightness" options={names(MOON_LEVELS.map((m) => m.name))} value={String(clamp(e.lightMoonLevel ?? 1, 0, 2))} pick={(i) => set(() => (e.lightMoonLevel = +i))} />
        } />
      )}
      <span className="tw:block tw:py-3 tw:text-[12.5px] tw:leading-snug tw:text-dim">{tier >= 2 && `Plants use this color ${use}. `}{algae}</span>
    </>
  );
}

/** moving the lamp: the tank seen from above (its back at the top), with a dot to drag where the beam starts */
function LampPad({ host, slide }: { host: PanelHost; slide(run: () => void): void }) {
  const e = host.state.env, x = e.lightX ?? 0, z = e.lightZ ?? 0, held = useRef(false), pad = useRef<HTMLDivElement>(null);
  const left = ((x * BEAM_RANGE.x) / TANK.w + 0.5) * 100, top = ((z * (z < 0 ? BEAM_RANGE.zBack : BEAM_RANGE.zFront)) / TANK.d + 0.5) * 100;
  const move = (ev: PointerEvent<HTMLElement>) => {
    const r = ev.currentTarget.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width - 0.5) * TANK.w, pz = ((ev.clientY - r.top) / r.height - 0.5) * TANK.d;
    const along = pz < 0 ? BEAM_RANGE.zBack : BEAM_RANGE.zFront;
    slide(() => {
      e.lightX = BEAM_RANGE.x ? clamp(px / BEAM_RANGE.x, -1, 1) : 0;
      e.lightZ = along ? clamp(pz / along, -1, 1) : 0;
    });
  };
  const end = () => {
    if (held.current) host.onChange();
    held.current = false;
    pad.current!.classList.remove("drag");
  };
  const key = (ev: KeyboardEvent) => {
    const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    ev.stopPropagation(); // (the arrows also turn the view)
    slide(() => {
      e.lightX = clamp(x + d[0], -1, 1);
      e.lightZ = clamp(z + d[1], -1, 1);
    });
    host.onChange();
  };
  return (
    <div ref={pad} className="lamp-pad" role="slider" tabIndex={0} aria-label="Light Position" aria-valuenow={Math.round(x * 100)} aria-valuetext={`${Math.round(x * 100)}% Right, ${Math.round(z * 100)}% Front`} style={{ aspectRatio: `${TANK.w} / ${TANK.d}` }}
      onPointerDown={(ev) => {
        ev.preventDefault();
        ev.currentTarget.setPointerCapture(ev.pointerId);
        ev.currentTarget.classList.add("drag");
        held.current = true;
        move(ev);
      }} onPointerMove={(ev) => held.current && move(ev)} onPointerUp={end} onPointerCancel={end} onKeyDown={key}>
      <span className="lamp-pad-back">Back</span><span className="lamp-pad-front">Front</span>
      <i className="lamp-pad-bar" style={{ width: `${(lightBarLength() / TANK.w) * 100}%`, top: `${top}%` }} />
      <b className="lamp-pad-dot" style={{ left: `${left}%`, top: `${top}%` }} />
    </div>
  );
}
