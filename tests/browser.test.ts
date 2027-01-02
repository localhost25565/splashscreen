// The whole real game in a real browser: only the few things that main.ts wires together and the other tests can't start.
import { describe, expect, test } from "bun:test";
import { emptySave, START, vivaria } from "./kit";
import { BrowserGame, CHROME } from "./kit/browser";
import { catchUp, list, onSale, petsOf } from "./kit/trading";

if (!CHROME) test.skip("the browser tests need Chrome or Edge on this computer (or its path in BUN_CHROME_PATH)", () => {});
else describe("the real page", () => {
  const save = () => {
    const s: any = emptySave(START, "medium", 1000);
    s.tanks[0].fish = ["guppy", "tetra", "nerite"].map((species, i) => ({ id: i + 1, species, variant: "", seed: i / 10, name: `Pet ${i}`, hunger: 80, happiness: 80, health: 100, x: i - 1, y: 2, z: 0 }));
    return s;
  };

  vivaria("opens a saved game, draws it, plays, saves, and opens it again", async (w) => {
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } }, true);
    expect(await g.ask("game.state.cents")).toBe(1000);
    expect(await g.ask("__test.picture()")).toBeGreaterThan(200); // (a blank or broken picture has only a few colors)
    await g.play(9); // (it saves by itself every 8 seconds)
    const s = await g.saved();
    expect(s.tanks[0].fish.map((f: any) => f.name)).toEqual(["Pet 0", "Pet 1", "Pet 2"]);
    expect(s.time).toBeGreaterThan(7);
    await g.reload();
    expect(await g.ask("game.fish.map((f) => f.name)")).toEqual(["Pet 0", "Pet 1", "Pet 2"]);
    expect(await g.ask("game.state.time")).toBeGreaterThanOrEqual(s.time);
  });

  vivaria("sells, buys and receives pets", async (w) => {
    const ann = await w.player("Ann", ["Nemo", "Dory"], 500), bob = await w.player("Bob", [], 700);
    await w.befriend(ann, bob);
    // Bob goes on in the browser
    await bob.close();
    const g = await BrowserGame.open(w, "Bob", Object.fromEntries(bob.storage.map));
    const nemo = ann.game.ref(ann.game.pet("Nemo")), bobs = { id: JSON.parse(bob.storage.getItem("vivaria.player")!).profile.id, name: "Bob" };
    expect(await w.finish(ann.game.mp.send(bobs, nemo, undefined, 300))).toBeNull();
    await g.play(1);
    expect(await g.until("game.mp.refreshOffers().then(() => game.mp.accept(game.mp.incoming[0]))")).toBeNull();
    await g.play(1);
    expect(await g.ask("game.fish.map((f) => f.name)")).toEqual(["Nemo"]);
    expect((await g.saved()).cents).toBe(400);
    // and gives one back
    expect(await g.until(`(() => { const f = game.fish[0]; return game.mp.send({ id: ${JSON.stringify(ann.game.mp.profile!.id)}, name: "Ann" }, { id: f.id, species: f.def.id, name: f.name, seed: f.seed }); })()`)).toBeNull();
    expect(await g.ask("game.fish.length")).toBe(0);
    expect((await g.saved()).mpOut).toHaveLength(1);
    await catchUp(w);
    expect(await w.finish(ann.game.mp.accept(ann.game.mp.incoming[0]))).toBeNull();
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(ann.saved.cents).toBe(800);
  });

  vivaria("the 3D scene follows the game: pets come and go, tanks change, the canvas fits", async (w) => {
    const two = save();
    two.tanks.push({ ...structuredClone(two.tanks[0]), name: "Second", tank: "large", fish: two.tanks[0].fish.slice(0, 1).map((f: any) => ({ ...f, id: 9 })) });
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": two, "vivaria.player": { skipped: true } });
    /** things in the scene, pets in it, pets of the game missing from it */
    const scene = () => g.ask<[number, number, number]>(`(() => {
      const roots = game.fish.map((f) => f.model.root), out = roots.filter((r) => r.parent !== game.scene).length;
      return [game.scene.children.length, roots.length, out];
    })()`);
    const [all, pets, out] = await scene();
    expect([pets, out]).toEqual([3, 0]);
    // (at once, not a frame later)
    await g.ask("void game.spawnFish({ ...game.fish[0].toSave(), id: 50, name: 'New' })");
    expect(await scene()).toEqual([all + 1, 4, 0]);
    await g.ask("void game.fish.pop().dispose()");
    expect(await scene()).toEqual([all, 3, 0]);
    await g.play(4); // (the loading screen clears)
    await g.ask("void game.goToTank(1)");
    await g.play(6);
    expect(await g.ask("game.TANK.w")).toBeGreaterThan(18);
    expect(await scene()).toEqual([all - 2, 1, 0]);
    // the canvas: as big as its place, as sharp as the game asks for (Low: at most 1.25), the camera in its shape
    expect(await g.ask(`(() => {
      const view = document.getElementById("view"), c = view.querySelector("canvas:not(.fish-glow)"), r = Math.min(devicePixelRatio, 1.25);
      return [c.width === Math.floor(view.clientWidth * r), c.height === Math.floor(view.clientHeight * r), Math.abs(game.camera.aspect - view.clientWidth / view.clientHeight) < 1e-6, c.style.width === view.clientWidth + "px"];
    })()`)).toEqual([true, true, true, true]);
  });

  vivaria("Settings shows each setting as it is, changes it, and keeps it", async (w) => {
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } });
    await g.play(4); // (the loading screen clears)
    const body = `document.getElementById("settingsBody")`;
    const press = (what: string) => g.ask(`void ${body}.querySelector(${JSON.stringify(what)}).click()`);
    const tab = (i: number) => g.ask(`void document.querySelectorAll("#settingsTabs .tab")[${i}].click()`);
    const on = (name: string) => g.ask<string | undefined>(`${body}.querySelector('[aria-label="${name}"]')?.ariaChecked ?? undefined`);
    await g.ask(`void document.getElementById("viewSettings").click()`);
    expect(await g.ask(`[...${body}.querySelectorAll('[aria-label="Graphics Quality"] button')].find((b) => b.ariaChecked === "true").textContent`)).toBe("Low");
    // a setting that shows another one, and one that carries another along until it is set by hand
    expect(await on("Bottom Left")).toBe("false");
    await press('[aria-label="Bottom Left"]');
    expect(await on("Bottom Left")).toBe("true");
    await press('[aria-label="Wallpaper Clock"]');
    expect(await on("Bottom Left")).toBeUndefined();
    await press('[aria-label="Reduce Motion"]');
    await tab(1);
    expect(await on("Glide After Move/Swipe")).toBe("false");
    await press('[aria-label="Glide After Move/Swipe"]');
    await tab(2);
    await press('[aria-label="Music"]');
    expect(await g.ask(`${body}.querySelector('[aria-label="Music Volume"]').disabled`)).toBe(true);
    // starting over asks first
    await tab(3);
    await g.ask(`void [...${body}.querySelectorAll("button")].find((b) => b.textContent === "Start Over").click()`);
    expect(await g.ask(`document.querySelector("#confirmPopup h2").textContent`)).toBe("Reset Habitat?");
    await g.ask(`void document.querySelector("#confirmPopup button").click()`);
    await g.reload();
    expect(await g.ask(`["wallClock", "wallClockSpot", "motion", "glide"].map((k) => localStorage.getItem("vivaria." + k + ".v1"))`)).toEqual(["0", "bottom left", "1", "1"]);
    expect(await g.ask(`JSON.parse(localStorage.getItem("vivaria.sound")).music`)).toBe(false);
    expect(await g.ask("game.fish.length")).toBe(3);
  });

  vivaria("the tool in hand is swapped from its menu", async (w) => {
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": { ...save(), tools: ["scissors"] }, "vivaria.player": { skipped: true } });
    await g.play(4);
    const click = (what: string) => g.ask(`void document.querySelector('${what}').click()`);
    const open = () => g.ask(`document.getElementById("handButton").ariaExpanded`), name = () => g.ask(`document.getElementById("handButton").textContent.trim()`);
    await g.ask(`void game.setTool("sponge")`);
    expect([await name(), await open()]).toEqual(["Sponge", "false"]);
    await click("#handButton");
    expect(await open()).toBe("true");
    // Escape closes the menu and keeps the tool
    await g.ask(`void document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }))`);
    expect([await name(), await open()]).toEqual(["Sponge", "false"]);
    await click("#handButton");
    await click('[data-hand="cut"]');
    expect([await name(), await open()]).toEqual(["Scissors", "false"]);
    // the net isn't bought yet (the scissors are): its row leads to the Shop
    await click("#handButton");
    await click('[data-hand="net"]');
    expect(await g.ask(`game.panels.isShown("shop")`)).toBe(true);
  });

  vivaria("the food and what Landscape does are picked from their menus", async (w) => {
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } });
    await g.play(4);
    const click = (what: string) => g.ask(`void document.querySelector('${what}').click()`), text = (what: string) => g.ask(`document.querySelector('${what}').textContent`);
    await g.ask(`void game.setTool("feed")`);
    expect([await text("#foodButton span"), await text("#foodButton b")]).toEqual(["Flakes", "10"]);
    expect(await g.ask(`getComputedStyle(document.getElementById("brineChip")).display`)).toBe("none"); // (none of it yet)
    await click("#foodButton");
    await click('[data-food="pellet"]');
    expect([await text("#foodButton span"), await text("#foodButton b")]).toEqual(["Pellets", "0"]);
    await g.ask(`void game.setTool("land")`);
    await click("#sculptButton");
    await click('[data-sculpt="dig"]');
    expect([await text("#sculptButton span"), await g.ask(`document.getElementById("sculptButton").ariaExpanded`)]).toEqual(["Dig", "false"]);
  });

  vivaria("Adjust stays open while it is used, and closes with the piece", async (w) => {
    const s = save() as any;
    s.tanks[s.active ?? 0].items = [{ id: "sword", uid: 900, x: 0, z: 0, rot: 0, size: 1 }];
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": s, "vivaria.player": { skipped: true } });
    await g.play(4);
    const click = (what: string) => g.ask(`void document.querySelector('${what}').click()`), open = () => g.ask(`document.getElementById("adjustButton").ariaExpanded`);
    await g.ask(`void game.setTool("move")`);
    await g.ask(`void game.input.select(game.state.items.find((i) => i.uid === 900))`);
    await click("#adjustButton");
    await click('[data-adjust="tz"]');
    await click('[data-adjust="tz"]');
    expect(await open()).toBe("true");
    expect(await g.ask(`!!game.state.items.find((i) => i.uid === 900).tz`)).toBe(true);
    // the button says what was used last
    expect(await g.ask(`document.getElementById("adjustButton").textContent`)).toBe("Lean");
    await click('[data-adjust="sink"][data-step="1"]');
    expect(await g.ask(`[document.getElementById("adjustButton").textContent, document.querySelector("#adjustMenu .active").textContent]`)).toEqual(["Sink", "Sink"]);
    await click("#placeItem");
    expect(await open()).toBe("false");
  });

  vivaria("the Shop sells and Storage keeps", async (w) => {
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } });
    const state = (what: string) => g.ask(`game.state.${what}`);
    const text = (id: string) => g.ask(`document.getElementById("${id}").textContent`);
    const press = (id: string, name: string) => g.ask(`void [...document.getElementById("${id}").querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent).startsWith("${name}")).click()`);
    /** a thing of the Shop's list: open it on its own screen, and buy it there */
    const buy = async (name: string) => {
      await g.ask(`void [...document.querySelectorAll("#shopGrid button[data-key]")].find((b) => b.textContent.includes("${name}")).click()`);
      expect(await text("shopTitle")).toStartWith(name);
      await press("shopGrid", "Buy " + name);
    };
    const back = () => g.ask(`void document.getElementById("shopBack").click()`);
    await g.ask("void (game.state.cents = 100000)");
    // food: the price is paid, and its screen and its card count what you have
    await g.ask(`void game.panels.openShop("food")`);
    const flakes = await state("food.flake ?? 0");
    await buy("Flakes");
    const now = await state("food.flake");
    expect(now).toBeGreaterThan(flakes);
    expect(await text("shopGrid")).toContain(`You Have ${now}`);
    expect(await state("cents")).toBeLessThan(100000);
    await back();
    expect(await text("shopTitle")).toBe("Shop");
    expect(await text("shopGrid")).toContain(`You Have ${now}`);
    // a tool turns into a row under "Already Yours"
    await g.ask(`void game.panels.openShop("tools")`);
    await buy("Aquarium Net");
    expect(await state("tools")).toEqual(["net"]);
    // the scissors too: until they are bought, picking them up leads to the Shop
    const cut = `document.querySelector('[data-tool="cut"]')`;
    expect(await g.ask(`${cut}.querySelector("small").textContent`)).toBe("Cut plants · $4.00 in the Shop");
    await g.ask(`void ${cut}.click()`);
    expect(await g.ask(`document.getElementById("handChooser").classList.contains("hidden")`)).toBe(true);
    await buy("Aquascaping Scissors");
    expect(await state("tools")).toEqual(["net", "scissors"]);
    expect(await g.ask(`${cut}.querySelector("small").textContent`)).toBe("Tap a plant to cut it there");
    await back();
    expect(await text("shopGrid")).toContain("Already Yours");
    // a pet: its own page, and back to the list
    await g.ask(`void game.panels.openShop("pets")`);
    await g.ask(`void document.querySelector('#shopGrid button[data-key]:not([data-key="sort"])').click()`);
    expect(await text("shopGrid")).toContain("Temperament");
    // its picture turns into the model itself: a drag turns it, and doesn't go back to the list as a swipe elsewhere does
    await g.until(`new Promise((ok) => { const look = () => document.querySelector("#shopGrid canvas[data-live]") ? ok(1) : setTimeout(look, 50); look(); })`);
    const swipe = (on: string) => g.ask(`void ["pointerdown", "pointermove", "pointermove", "pointerup"].forEach((type, i) => {
      const at = document.querySelector('${on}'); at.setPointerCapture = () => {};
      at.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: "touch", clientX: 60 + Math.min(i, 2) * 90, clientY: 200 }));
    })`);
    await swipe("#shopGrid canvas");
    expect(await g.ask(`Math.abs(game.turntable.yaw) > 0.5`)).toBe(true);
    expect(await g.ask(`!!document.querySelector("#shopGrid canvas")`)).toBe(true);
    await back();
    await g.until(`new Promise((ok) => { const look = () => (game.turntable.subject ? setTimeout(look, 50) : ok(1)); look(); })`); // (let go with its screen)
    expect(await text("shopGrid")).toContain("in Stock");
    // the animals by branch, then class: isopods among the crustaceans, no ants
    await press("shopNav", "Arthropods");
    expect(await text("shopGrid")).toContain("Harvester Ants");
    await press("shopGrid", "Crustaceans");
    expect(await text("shopGrid")).toContain("Vampire Crab");
    expect(await text("shopGrid")).toContain("Cleanup Crew");
    expect(await text("shopGrid")).not.toContain("Harvester Ants");
    // the other water; where a class has nothing in it, every class shows
    await press("shopGrid", "Saltwater");
    expect(await text("shopGrid")).toContain("Peacock Mantis Shrimp");
    expect(await text("shopGrid")).not.toContain("Vampire Crab");
    await press("shopNav", "Echinoderms");
    await press("shopGrid", "Freshwater");
    expect(await text("shopGrid")).toContain("None in Freshwater");
    await press("shopGrid", "Show Saltwater");
    expect(await text("shopGrid")).toContain("Sea Star");
    // decor goes to Storage and out again
    await g.ask(`void game.panels.openShop("decor")`);
    const out = await state("items.length");
    await buy("Duckweed");
    expect(await state("items.length")).toBe(out + 1);
    await g.ask("void game.panels.openStorage()");
    await press("storageBody", "Store");
    expect(await state("items.length")).toBe(out);
    await press("storageBody", "Put in Habitat");
    expect(await state("items.length")).toBe(out + 1);
    // spare substrate shows there too, and Lay takes up Landscape with it picked
    expect(await text("storageBody")).not.toContain("Aqua Soil");
    await g.ask(`void game.panels.openShop("decor")`);
    await press("shopNav", "Substrates");
    await buy("Aqua Soil");
    await g.ask("void game.panels.openStorage()");
    expect(await text("storageBody")).toContain("Aqua Soil 5 L");
    await press("storageBody", "Lay Aqua Soil");
    expect(await g.ask("game.panels.isOpen()")).toBe(false);
    expect(await g.ask(`document.getElementById("landChooser").classList.contains("hidden")`)).toBe(false);
    expect(await g.ask(`document.querySelector("#matList .active span").textContent`)).toBe("Aqua Soil");
  });

  vivaria("the Habitat pages switch gear, treat pets and sell them", async (w) => {
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } });
    const find = (name: string) => `[...document.querySelectorAll("#tankBody button, #tankBody [role=radio]")].find((b) => (b.getAttribute("aria-label") ?? b.textContent).startsWith("${name}"))`;
    const press = (name: string) => g.ask(`void ${find(name)}.click()`);
    const page = () => g.ask(`document.getElementById("tankBody").textContent`);
    // Equipment: a tile switches its gear; what isn't owned leads to the Shop
    await g.ask(`void (game.state.gear.push("light", "feeder"), game.state.medicine = 1, game.panels.openTankTab("Equipment"))`);
    const lit = await g.ask("game.state.env.lightOn");
    await press("Tank Light");
    expect(await g.ask("game.state.env.lightOn")).toBe(!lit);
    await press("Feeding");
    await press("Pellets");
    expect(await g.ask("game.state.env.feederFood")).toBe("pellet");
    // Water: the gauges and the Balance have their place there
    await g.ask(`void game.panels.openTankTab("Water")`);
    expect(await g.ask(`!!document.querySelector("#tankBody #gauges") && !!document.querySelector("#tankBody .balance")`)).toBe(true);
    // Inhabitants: a sick pet is treated on its card
    await g.ask(`void (game.fish[0].sick = true, game.panels.openTankTab("Inhabitants"))`);
    await press("Give Medicine");
    expect(await g.ask("game.state.medicine")).toBe(0);
    expect(await page()).toContain("Medicine Working");
    // a profile: its three pages, then sold for the price that was shown
    const name = await g.ask("game.fish[1].name"), cents = await g.ask("game.state.cents"), pets = await g.ask("game.fish.length");
    await press(`${name}: Open Profile`);
    expect(await g.ask(`document.getElementById("tankTitle").textContent`)).toBe(name);
    await press("Care Guide");
    expect(await page()).toContain("Availability");
    await press("Breeding");
    await press("Overview");
    await press("Sell");
    await g.ask(`void [...document.querySelectorAll("#confirmPopup .actions button")].pop().click()`);
    expect(await g.ask("game.fish.length")).toBe(pets - 1);
    expect(await g.ask("game.state.cents")).toBeGreaterThan(cents);
    expect(await g.ask(`document.getElementById("tankTitle").textContent`)).toBe("Inhabitants");
  });

  vivaria("the Collection shows what was found, and Friends adds, visits and answers", async (w) => {
    const ann = await w.player("Ann", ["Nemo", "Dory"], 500), bob = await w.player("Bob", ["Pip"], 700), cat = await w.player("Cat", [], 100);
    await w.befriend(ann, bob);
    expect(await w.finish(cat.game.mp.addFriend("Bob"))).toBeTruthy();
    const bobs = { id: bob.game.mp.profile!.id, name: "Bob" };
    expect(await w.finish(ann.game.mp.send(bobs, ann.game.ref(ann.game.pet("Nemo"))))).toBeNull();
    await bob.close();
    const g = await BrowserGame.open(w, "Bob", Object.fromEntries(bob.storage.map));
    const act = async (what: string) => {
      await g.ask(`void ${what}`);
      await g.settled();
    };
    const press = (sheet: string, name: string) => act(`[...document.querySelectorAll("#${sheet} button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent).startsWith("${name}")).click()`);
    const page = (id: string) => g.ask<string>(`document.getElementById("${id}").textContent`);

    // the Collection: found or missing, a species' page and its looks
    await act(`game.viewMode.host.openTankPage("collection")`);
    const found = await g.ask<string>(`document.querySelector("#journalBody [data-found]").dataset.found`);
    expect(await page("journalBody")).toContain("1 Found");
    await press("journalBody", "Mollusks");
    await press("journalBody", "Snails");
    expect(await g.ask(`document.querySelectorAll("#journalBody button[data-tip]").length`)).toBe(6);
    // ants and the cleanup crew have their pages too
    await press("journalBody", "Arthropods");
    await press("journalBody", "Insects");
    await act(`document.querySelector("#journalBody button[data-tip]").click()`);
    expect(await page("journalBody")).toContain("Messor barbarus");
    await press("journalPanel", "Back");
    await press("journalBody", "Vertebrates");
    await press("journalBody", "Missing");
    expect(await g.ask(`!!document.querySelector('#journalBody [data-found="${found}"]')`)).toBe(false);
    await press("journalBody", "Found");
    await act(`document.querySelector("#journalBody [data-found]").click()`);
    expect(await page("journalBody")).toContain("Keeping It");
    await press("journalBody", "Looks");
    expect(await page("journalBody")).not.toContain("Keeping It");
    await press("journalPanel", "Back");
    expect(await page("journalTitle")).toBe("Collection");

    // Friends: an offer waits, so that tab opens; accept it
    await g.play(1);
    await g.until("game.mp.refreshOffers().then(() => null)");
    await act(`game.viewMode.host.openTankPage("friends")`);
    expect(await page("playersBody")).toContain("Ann wants to give you Nemo");
    await press("playersBody", "Accept");
    await g.play(1);
    expect(await g.ask("game.fish.map((f) => f.name)")).toEqual(["Pip", "Nemo"]);

    // the friends tab: Cat added Bob, so there is an Add Back; and Ann's page
    await act(`document.querySelectorAll("#playersTabs .tab")[0].click()`);
    expect(await page("playersBody")).toContain("Added You");
    await press("playersBody", "Add Back");
    expect(await g.until(`game.mp.friends().then((r) => r.friends.map((f) => f.name).sort())`)).toEqual(["Ann", "Cat"]);
    await act(`document.querySelector('#playersBody [data-player="${ann.game.mp.profile!.id}"]').click()`);
    expect(await page("playersBody")).toContain("Visit");
    expect(await page("playersTitle")).toBe("Ann");
    await press("playersPanel", "Back");
    expect(await page("playersTitle")).toBe("Friends");

    // a pet whose send the server hasn't answered: Sell says why not, and doesn't ask for a price
    await g.ask(`void (game.state.mpDone.push("hold:x:" + game.fish[0].id + ":" + game.fish[0].def.id), game.panels.openTankTab("Inhabitants"))`);
    await press("tankBody", "Pip: Open Profile");
    expect(await page("tankBody")).toContain("Waiting for the server to answer");
    await press("tankBody", "Sell");
    expect(await g.ask(`!!document.getElementById("confirmPopup")`)).toBe(false);
    expect(await g.ask(`document.getElementById("toasts").textContent`)).toContain("Pip may be on the way to a friend");
    expect(await g.ask("game.fish.map((f) => f.name)")).toEqual(["Pip", "Nemo"]);
  });

  vivaria("the Market: buys a pet, puts one on sale, and takes it off again", async (w) => {
    const ann = await w.player("Ann", ["Nemo", "Dory"], 500), bob = await w.player("Bob", ["Pip", "Gus"], 1000);
    await catchUp(w);
    expect(await list(w, ann, "Nemo", 450)).toBeNull();
    await bob.close();
    const g = await BrowserGame.open(w, "Bob", Object.fromEntries(bob.storage.map));
    const act = async (what: string) => {
      await g.ask(`void ${what}`);
      await g.settled();
    };
    const press = (root: string, name: string) => act(`[...document.querySelectorAll("#${root} button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent).startsWith("${name}")).click()`);
    const page = (id: string) => g.ask<string>(`document.getElementById("${id}").textContent`);
    await g.play(1);
    await g.until("game.mp.refreshOffers().then(() => null)");
    expect(await g.ask(`document.getElementById("viewMarket").hidden`)).toBe(false);

    await act(`game.viewMode.host.openTankPage("market")`);
    expect(await page("marketBody")).toContain("from Ann");
    await press("marketBody", "Nemo, ");
    expect(await page("marketTitle")).toBe("Nemo");
    await press("marketBody", "Buy Nemo");
    await g.play(1);
    expect(await g.ask("game.fish.map((f) => f.name)")).toEqual(["Pip", "Gus", "Nemo"]);
    expect((await g.saved()).cents).toBe(550);
    expect(await page("marketTitle")).toBe("Market");
    expect(await page("marketBody")).toContain("Nothing on Sale Yet");

    // Pip on sale: locked, and its profile offers only to take it off
    await act(`document.querySelectorAll("#marketTabs .tab")[1].click()`);
    await press("marketBody", "Sell a Pet");
    await act(`[...document.querySelectorAll("#confirmPopup .mp-choice")].find((b) => b.textContent.includes("Pip")).click()`);
    await act(`(() => { document.querySelector("#confirmPopup input").value = "2.50"; [...document.querySelectorAll("#confirmPopup button")].find((b) => b.textContent === "Put on Sale").click(); })()`);
    expect(await page("marketBody")).toContain("$2.50");
    expect((await onSale(w, ann)).map((l) => [l.pet.name, l.price])).toEqual([["Pip", 250]]);
    await act(`game.panels.openTankTab("Inhabitants")`);
    expect(await page("tankBody")).toContain("On Sale");
    await press("tankBody", "Pip: Open Profile");
    expect(await page("tankBody")).toContain("On sale on the Market for $2.50");
    expect(await g.ask(`[...document.querySelectorAll("#tankBody button")].some((b) => b.textContent.startsWith("Sell"))`)).toBe(false);
    await press("tankBody", "Take Off Sale");
    await press("confirmPopup", "Take Off Sale");
    expect(await page("tankBody")).toContain("Sell on the Market");
    expect(await onSale(w, ann)).toEqual([]);
  });

  vivaria("the same start gives the same saved game", async (w) => {
    const left: string[] = [];
    for (let i = 0; i < 2; i++) {
      w.clock.now = START;
      const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } });
      await g.play(12);
      left.push(JSON.stringify(await g.saved()));
      await g.close();
    }
    expect(left[1]).toBe(left[0]);
  });
});
