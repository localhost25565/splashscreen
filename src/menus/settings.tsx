// Settings: four short pages (Display, Controls, Sound, Game) instead of one long list. Made in React; the sheet round it,
// its tabs and swiping between them are the ones every sheet has (ui/panels.ts, ui/swipeTabs.ts).
import { useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { sound } from "#audio";
import { graphics } from "#graphics";
import { haptics } from "#haptics";
import { CAMERA_SPEEDS, CLOCK_SPOTS, prefs } from "#prefs";
import { SOUNDSCAPE_IDS, SOUNDSCAPES } from "#soundscapes";
import { $ } from "#ui/hud";
import type { PanelHost } from "#ui/panels";
import { confirmPopup } from "#ui/popups";
import { SwipeTabs } from "#ui/swipeTabs";
import { titleCase } from "#ui/text";
import { version } from "../../package.json";
import { Button, Buttons, Card, Choice, Field, Row, Slider, Switch, Tiles } from "./kit";

type Host = Pick<PanelHost, "sync" | "transfer" | "toast" | "exportSave" | "importSave" | "resetGame">;
/** `changed`: a setting was changed, show it */
interface PageProps { host: Host; changed(): void }

/** the settings live in prefs, graphics, sound and haptics, not in React: a page shows them as they are when it is drawn */
const setter = (changed: () => void, click = true) => <A extends unknown[]>(set: (...a: A) => void) => (...a: A) => {
  set(...a);
  if (click) sound.click();
  changed();
};

const names = <T extends string>(all: readonly T[]) => all.map((v) => [v, titleCase(v)] as const);

function Display({ changed }: PageProps) {
  const set = setter(changed), quiet = setter(changed, false);
  const about = {
    auto: `Picked for this device by its speed: now ${graphics.high ? "High" : "Low"}.`,
    low: "Light and smooth, for phones and older devices.",
    high: "Light shafts, drifting motes and finer light in the water.",
  }[graphics.mode];
  return (
    <Card>
      <Row title="Graphics" sub={about} below={<Choice label="Graphics Quality" options={names(["auto", "low", "high"] as const)} value={graphics.mode} pick={set((m) => graphics.setMode(m))} />} />
      <Switch title="Showcase Look" sub="Darkness round the tank, sunlight with real shadows, a camera lens." on={graphics.showcase} set={set((on) => graphics.setShowcase(on))} />
      <Switch title="Reduce Motion" sub="Fewer animations." on={prefs.reducedMotion} set={quiet((on) => prefs.setReducedMotion(on))} />
      <Row title="Temperature Unit">
        <Choice label="Temperature Unit" options={[["c", "°C"], ["f", "°F"]]} value={prefs.fahrenheit ? "f" : "c"} pick={set((u) => prefs.setFahrenheit(u === "f"))} />
      </Row>
      <Switch title="Wallpaper Clock" sub="The time and date, in wallpaper mode." on={prefs.wallClock} set={quiet((on) => prefs.setWallClock(on))} />
      {prefs.wallClock && <Row title="Clock Position" below={<Tiles map label="Clock Position" options={names(CLOCK_SPOTS)} value={prefs.wallClockSpot} pick={set((p) => prefs.setWallClockSpot(p))} />} />}
    </Card>
  );
}

function Controls({ changed }: PageProps) {
  const set = setter(changed), quiet = setter(changed, false);
  return (
    <Card>
      <Row title="Camera Speed" sub="When you drag the view, and when it moves by itself." below={<Choice label="Camera Speed" options={names(CAMERA_SPEEDS)} value={prefs.cameraSpeed} pick={set((v) => prefs.setCameraSpeed(v))} />} />
      <Switch title="Glide After Move/Swipe" sub="The view eases to a stop after a quick swipe." on={prefs.glide} set={quiet((on) => prefs.setGlide(on))} />
      <Switch title="Invert Camera" sub="The view turns against your drag." on={prefs.invertCamera} set={quiet((on) => prefs.setInvertCamera(on))} />
      <Switch title="Haptics" sub={haptics.supported ? "A short buzz when you feed, buy or earn." : "This browser can't vibrate."} on={haptics.enabled && haptics.supported} disabled={!haptics.supported} set={quiet((on) => haptics.set(on))} />
      {!matchMedia("(pointer: fine)").matches && <Switch title="Controls on the Left" sub="Play mode: buttons on the left, joystick on the right." on={prefs.leftHanded} set={quiet((on) => prefs.setLeftHanded(on))} />}
    </Card>
  );
}

function Sound({ changed }: PageProps) {
  const quiet = setter(changed, false), now = sound.settings;
  /** (a press here may be the first the browser lets sound start on) */
  const put = quiet((p: Parameters<typeof sound.setPref>[0]) => {
    sound.unlock();
    sound.setPref(p);
  });
  const volume = quiet((p: Parameters<typeof sound.setPref>[0]) => sound.setPref(p));
  return (
    <Card>
      <div>
        <Switch title="Music" on={now.music} set={(music) => put({ music })} />
        <Slider label="Music Volume" value={Math.round(now.musicVol * 100)} disabled={!now.music} set={(v) => volume({ musicVol: v / 100 })} />
      </div>
      {now.music && (
        <Row title="Soundscape" sub={SOUNDSCAPES[now.soundscape].about} below={<Tiles label="Soundscape" options={SOUNDSCAPE_IDS.map((id) => [id, SOUNDSCAPES[id].name, SOUNDSCAPES[id].icon] as const)} value={now.soundscape} pick={(soundscape) => put({ soundscape })} />} />
      )}
      <div>
        <Switch title="Sound Effects" sub="Splashes, coins and clicks." on={now.sfx} set={(sfx) => put({ sfx })} />
        <Slider label="Sound Effects Volume" value={Math.round(now.sfxVol * 100)} disabled={!now.sfx} set={(v) => volume({ sfxVol: v / 100 })} />
      </div>
    </Card>
  );
}

/** send your tanks and your cloud save now and fetch the latest offers; switch the cloud save on or off, see when it last
 *  synced, and choose a game when another device saved newer progress */
function Online({ sync, host, changed }: PageProps & { sync: NonNullable<Host["sync"]> }) {
  const [busy, setBusy] = useState(false);
  const { cloud } = sync, last = sync.last(), name = sync.name();
  const ago = last ? Math.round((Date.now() - last) / 60000) : -1;
  const run = async () => {
    sound.click();
    setBusy(true);
    const err = await sync.run();
    setBusy(false);
    changed();
    if ($("settingsPanel").classList.contains("hidden")) return;
    host.toast(err ?? (cloud.on() ? "Synced: your game, habitats and offers are up to date." : "Synced: your habitats and offers are up to date."));
  };
  return (
    <Card>
      <Row title="Online" sub={(name ? `Playing as ${name}. ` : "") + (last ? `Synced ${ago < 1 ? "just now" : `${ago} min ago`}.` : "Your habitats sync every few minutes while you play.")}>
        <Button onClick={run} disabled={busy}>{busy ? "Syncing…" : "Sync Now"}</Button>
      </Row>
      <Switch title="Same Game on All Your Devices" sub={cloud.status()} on={cloud.on()} disabled={!cloud.available()} set={(on) => {
        sound.click();
        cloud.setOn(on);
        changed();
        if (cloud.on()) void sync.run().then(changed); // check the cloud right away
      }} />
      {cloud.conflict() && <div className="tw:flex tw:py-3"><Button kind="main" wide onClick={() => (sound.click(), cloud.choose())}>Choose a Game</Button></div>}
    </Card>
  );
}

/** the whole game in a file: Save Backup downloads it, Load Backup puts one back */
function Backup({ host }: PageProps) {
  const save = () => {
    sound.click();
    const url = URL.createObjectURL(new Blob([host.exportSave()], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `vivaria-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    host.toast("Saved data downloaded.");
  };
  const load = async (f: File) => {
    let text = "";
    try {
      text = await f.text();
    } catch {
      return host.toast("Couldn't read that file.");
    }
    confirmPopup("Import Saved Data?", `This replaces your current habitat with the data in ${f.name}.`, "Import", () => {
      const err = host.importSave(text);
      if (err) host.toast(err);
    });
  };
  const choose = () => {
    sound.click();
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.addEventListener("change", () => file.files?.[0] && void load(file.files[0]));
    file.click();
  };
  return (
    <Row title="Backup" sub="Your whole game in a file, to load here or on another device. Loading replaces the game you have now." below={
      <Buttons><Button wide onClick={save}>Save Backup</Button><Button wide onClick={choose}>Load Backup</Button></Buttons>
    } />
  );
}

/** a short one-time code carries the whole game to another device */
function Transfer({ transfer, host }: PageProps & { transfer: NonNullable<Host["transfer"]> }) {
  const [busy, setBusy] = useState<"" | "make" | "use">("");
  const [typed, setTyped] = useState("");
  const make = async () => {
    sound.click();
    setBusy("make");
    const res = await transfer.make();
    setBusy("");
    if ($("settingsPanel").classList.contains("hidden")) return;
    if ("error" in res) return host.toast(res.error);
    confirmPopup("Your Transfer Code", `${res.code}. Type it on your other device within ${res.minutes} minutes (Settings → Game). It works once.`, "Done", () => {});
  };
  const use = () => {
    const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) return host.toast("Codes have 6 letters and numbers.");
    confirmPopup("Use This Code?", "This replaces the game on this device with the one the code carries.", "Load It", async () => {
      setBusy("use");
      const err = await transfer.use(code);
      setBusy("");
      if (err) host.toast(err);
    });
  };
  return (
    <Row title="Transfer Code" sub="Plays this game, as you, on another device too: make a code here and type it there within 15 minutes. It works once, and replaces the game on that device." below={
      <div className="tw:flex tw:flex-col tw:gap-2">
        <Buttons><Button wide onClick={make} disabled={busy === "make"}>{busy === "make" ? "Making…" : "Make Code"}</Button></Buttons>
        <Buttons>
          <Field label="Code from Another Device" value={typed} set={setTyped} go={use} placeholder="ABC123" max={7} />
          <Button onClick={() => (sound.click(), use())} disabled={busy === "use"}>Use Code</Button>
        </Buttons>
      </div>
    } />
  );
}

/** reloads the game, picking up any new version */
function Updates() {
  const [busy, setBusy] = useState(false);
  const check = async () => {
    sound.click();
    setBusy(true);
    // fetch any new files, then reload into them (the game saves on the way out)
    try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* offline: just reload */ }
    location.reload();
  };
  return <Row title="Updates" sub={`Version ${version}`}><Button onClick={check} disabled={busy}>{busy ? "Updating…" : "Check for Updates"}</Button></Row>;
}

function Game(p: PageProps) {
  const { sync, transfer } = p.host;
  return (
    <>
      {sync && <Online {...p} sync={sync} />}
      <Card>
        <Updates />
        <Backup {...p} />
        {transfer && <Transfer {...p} transfer={transfer} />}
      </Card>
      <Card danger>
        <Row title="Start Over" sub={`Erases all your habitats, pets, items, money and progress for good. Your settings stay.${sync?.cloud.on() ? " Your other devices start over too: they play this same game." : ""}`} below={
          <Buttons><Button kind="danger" wide onClick={() => confirmPopup("Reset Habitat?", "Everything will be erased and you'll start a brand new habitat.", "Reset", () => p.host.resetGame())}>Start Over</Button></Buttons>
        } />
      </Card>
    </>
  );
}

const PAGES: readonly (readonly [name: string, icon: ConstructorParameters<typeof SwipeTabs>[2][number][1], page: (p: PageProps) => ReactNode])[] = [
  ["Display", "screen", Display],
  ["Controls", "wave", Controls],
  ["Sound", "soundOn", Sound],
  ["Game", "storage", Game],
];

export class SettingsMenu {
  private readonly root = createRoot($("settingsBody"));
  private readonly tabs: SwipeTabs;

  constructor(private readonly host: Host) {
    this.tabs = new SwipeTabs($("settingsTabs"), $("settingsBody"), PAGES.map(([name, ic]) => [name, ic]), () => this.show());
    graphics.onChange(() => this.refresh()); // (Auto went from High to Low, or back)
  }

  /** draw the page the tabs are on, at once: the sheet or the swipe is about to move it */
  show() {
    this.tabs.sync();
    flushSync(() => this.draw());
  }

  /** something shown here changed: draw it again if Settings is open */
  readonly refresh = () => {
    if (!$("settingsPanel").classList.contains("hidden")) this.draw();
  };

  private draw() {
    const [name, , Page] = PAGES[this.tabs.index];
    this.root.render(<div key={name}><Page host={this.host} changed={this.refresh} /></div>);
  }
}
