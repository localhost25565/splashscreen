// Runs first on every test page, before any of the game's code: nothing here can reach the player's saved game.
// localStorage and sessionStorage become lists in memory that vanish with the page, the browser's databases and offline
// worker are out of reach, and the only network address left is this site. The one thing kept in the browser is the tests' own results,
// under a name of their own. If any of that fails, the page stops.
(function () {
  "use strict";
  function Memory() {
    var m = new Map();
    this.getItem = function (k) { return m.has(String(k)) ? m.get(String(k)) : null; };
    this.setItem = function (k, v) { m.set(String(k), String(v)); };
    this.removeItem = function (k) { m.delete(String(k)); };
    this.clear = function () { m.clear(); };
    this.key = function (i) { return Array.from(m.keys())[i] ?? null; };
    Object.defineProperty(this, "length", { get: function () { return m.size; } });
  }
  // the results: handed out as the address "/results" (GET: all of them, POST: one more), the only key the tests can write
  var KEY = "vivaria.v3results", KEEP = 40, real = null, get = Storage.prototype.getItem, set = Storage.prototype.setItem;
  try { real = window.localStorage; } catch (e) { /* this browser keeps nothing: said where a result can't be saved */ }
  function results(how) {
    var all = [];
    try { all = JSON.parse(get.call(real, KEY)) || []; } catch (e) { /* none, or unreadable */ }
    if (!how || how.method !== "POST") return new Response(JSON.stringify(all));
    try {
      all.push(JSON.parse(how.body));
      set.call(real, KEY, JSON.stringify(all.slice(-KEEP)));
      return new Response("{}");
    } catch (e) {
      return new Response("", { status: 507 });
    }
  }
  try {
    ["localStorage", "sessionStorage"].forEach(function (name) {
      var mem = new Memory();
      Object.defineProperty(window, name, { configurable: false, get: function () { return mem; } });
      if (window[name] !== mem) throw new Error(name + " could not be replaced");
    });
    // (a second lock: even a real storage object someone held on to can't be written)
    ["setItem", "removeItem", "clear"].forEach(function (f) {
      Storage.prototype[f] = function () { throw new Error("The tests may not touch saved games."); };
    });
    Object.defineProperty(window, "indexedDB", { configurable: false, get: function () { return undefined; } });
    if (window.indexedDB !== undefined) throw new Error("indexedDB could not be shut off");
    if (navigator.serviceWorker) navigator.serviceWorker.register = function () { return Promise.reject(new Error("off in the tests")); };
    var realFetch = window.fetch.bind(window);
    window.fetch = function (to, how) {
      if (to === "/results") return Promise.resolve(results(how));
      var url = new URL(typeof to === "string" ? to : to.url || String(to), location.href);
      return url.origin === location.origin ? realFetch(to, how) : Promise.reject(new Error("The tests stay offline."));
    };
  } catch (e) {
    window.stop();
    document.documentElement.textContent = "Test stopped: this browser wouldn't let it keep away from saved games. (" + e.message + ")";
    throw e;
  }
  window.__v3safe = true;
  // (switches off the page's own "reload once if it hasn't started" check: a reload would restart a test)
  window.__booted = true;

  var q = new URLSearchParams(location.search);
  // the same random numbers every time, so the pets and their wandering start out the same way
  // (?still: they start over when the game reads its save and on every frame, so a library that takes one doesn't shift the rest)
  var s = 20261231;
  Math.random = function () {
    s = (s + 0x6d2b79f5) | 0;
    var t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // ?still=N: a clock that moves exactly 1/60 s a frame and stops after N frames, to compare two versions' pictures
  var still = +q.get("still");
  if (still > 0) {
    var now = 1000, day = 1767225600000;
    window.__v3still = { frames: still, step: function () { now += 1000 / 60; s = Math.round(now * 1000); } };
    var get = window.localStorage.getItem;
    window.localStorage.getItem = function (k) { if (k === "vivaria.save.v1") s = 20261231; return get(k); };
    performance.now = function () { return now; };
    Date.now = function () { return day + now; };
  }
})();
