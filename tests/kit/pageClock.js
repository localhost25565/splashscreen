// Goes first into the real game's page: its clock stands still until a test plays on (`__test.play`), its random numbers are
// always the same ones, and it can reach only the test's own server.
(function () {
  "use strict";
  var now = __NOW__, seed = __SEED__, start = now;
  function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  Math.random = random;
  crypto.getRandomValues = function (a) {
    var b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (var i = 0; i < b.length; i++) b[i] = Math.floor(random() * 256);
    return a;
  };
  crypto.randomUUID = undefined; // (the game then makes its own from getRandomValues)

  var RealDate = Date;
  window.Date = class extends RealDate {
    constructor() {
      if (arguments.length) super(...arguments);
      else super(now);
    }
    static now() { return now; }
  };
  performance.now = function () { return now - start; };

  // ---- timers and frames
  var realTimeout = window.setTimeout.bind(window), timers = new Map(), frames = new Map(), next = 1;
  function add(f, ms, args, every) {
    var wait = Math.max(1, Number(ms) || 0);
    timers.set(next, { f: f, args: args, at: now + wait, every: every ? wait : 0 });
    return next++;
  }
  window.setTimeout = function (f, ms) { return add(f, ms, Array.prototype.slice.call(arguments, 2), false); };
  window.setInterval = function (f, ms) { return add(f, ms, Array.prototype.slice.call(arguments, 2), true); };
  window.clearTimeout = window.clearInterval = function (id) { timers.delete(id); };
  window.requestAnimationFrame = function (f) { frames.set(next, f); return next++; };
  window.cancelAnimationFrame = function (id) { frames.delete(id); };
  window.requestIdleCallback = function (f) { return add(function () { f({ didTimeout: false, timeRemaining: function () { return 5; } }); }, 1, [], false); };
  window.cancelIdleCallback = window.clearTimeout;

  // ---- the network
  var asking = 0, line = Promise.resolve(), realFetch = window.fetch.bind(window), problems = [];
  window.fetch = function (to, how) {
    var url = new URL(typeof to === "string" ? to : to.url, location.href);
    if (url.origin !== location.origin) {
      problems.push("tried to reach " + url.href);
      return Promise.reject(new TypeError("Failed to fetch"));
    }
    if (url.pathname.indexOf("/api/") !== 0) return realFetch(to, how);
    how = Object.assign({}, how);
    how.headers = Object.assign({ "x-test-now": String(now) }, how.headers);
    asking++;
    // (one at a time: two sent together would reach the server in either order. The whole answer is here before the game gets
    // it, so a frame never falls in between)
    var answer = line.then(function () { return realFetch(to, how); }).then(function (r) {
      return r.text().then(function (t) { return new Response(t, { status: r.status }); });
    }).finally(function () { asking--; });
    line = answer.catch(function () {});
    return answer;
  };
  if (navigator.serviceWorker) navigator.serviceWorker.register = function () { return Promise.reject(new Error("off in the tests")); };
  window.addEventListener("error", function (e) { problems.push(String(e.message)); });
  window.addEventListener("unhandledrejection", function (e) { problems.push("unhandled: " + String(e.reason && e.reason.message || e.reason)); });
  var realError = console.error;
  console.error = function () { problems.push(Array.prototype.map.call(arguments, String).join(" ")); realError.apply(console, arguments); };

  // ---- drawing: the game does all its work, but the picture is only made when a test asks for it (it is slow without a
  // graphics card)
  var draw = false, gl = null, realContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind) {
    var c = realContext.apply(this, arguments);
    if (kind === "webgl2" && !gl) gl = c; // (the tank's: the first one made)
    return c;
  };
  ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "drawRangeElements"].forEach(function (k) {
    var real = WebGL2RenderingContext.prototype[k];
    WebGL2RenderingContext.prototype[k] = function () { if (draw) real.apply(this, arguments); };
  });

  // (a test that never asks for a picture also skips preparing the drawing code, the slowest part of all)
  if (!__DRAWS__) {
    var P = WebGL2RenderingContext.prototype, about = P.getProgramParameter;
    P.compileShader = P.linkProgram = P.useProgram = P.validateProgram = function () {};
    P.getProgramParameter = function (p, what) {
      if (what === P.LINK_STATUS || what === 0x91b1) return true; // (0x91b1: done in the background, KHR_parallel_shader_compile)
      if (what === P.ACTIVE_UNIFORMS || what === P.ACTIVE_ATTRIBUTES || what === P.ACTIVE_UNIFORM_BLOCKS) return 0;
      return about.call(this, p, what);
    };
  }

  var channel = new MessageChannel(), waiting = [];
  channel.port1.onmessage = function () { waiting.shift()(); };
  function turn() { return new Promise(function (r) { waiting.push(r); channel.port2.postMessage(0); }); }
  async function settle() {
    for (var quiet = 0; quiet < 2; ) {
      await turn();
      if (asking) { quiet = 0; await new Promise(function (r) { realTimeout(r, 1); }); } else quiet++;
    }
  }
  function due() {
    var best = null;
    timers.forEach(function (t, id) { if (t.at <= now && (!best || t.at < best.t.at)) best = { t: t, id: id }; });
    return best;
  }
  async function frame() {
    now += 1000 / 60;
    for (var d; (d = due()); ) {
      if (d.t.every) d.t.at = now + d.t.every;
      else timers.delete(d.id);
      if (typeof d.t.f === "function") d.t.f.apply(window, d.t.args);
      if (asking) await settle();
    }
    var list = Array.from(frames.values());
    frames.clear();
    list.forEach(function (f) { f(now - start); });
    await (asking ? settle() : turn());
  }
  window.__test = {
    problems: problems,
    /** run the game for `seconds`, in equal steps of 1/60 s */
    play: async function (seconds) {
      for (var n = Math.round(seconds * 60); n > 0; n--) await frame();
      await settle();
      return now;
    },
    /** wait for the answers still on their way, with the clock standing still */
    settled: settle,
    /** wait for a promise of the game's, playing on meanwhile */
    until: async function (p) {
      var out, done = false, failed = null;
      p.then(function (v) { out = v; done = true; }, function (e) { failed = e; done = true; });
      for (var n = 0; !done && n < 60 * 60; n++) await frame();
      if (failed) throw failed;
      if (!done) throw new Error("It never finished.");
      return out === undefined ? null : out;
    },
    /** draw one frame, and count its different colors (the page must be opened with `draws`) */
    picture: async function () {
      draw = true;
      var list = Array.from(frames.values());
      now += 1000 / 60;
      frames.clear();
      list.forEach(function (f) { f(now - start); });
      var w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4), seen = new Set();
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      for (var i = 0; i < px.length; i += 4) seen.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
      draw = false;
      return seen.size;
    },
  };
})();
