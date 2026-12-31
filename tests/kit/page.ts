// A pretend browser page: just enough of a browser for the game's code to start in, with its own storage and no way out.

export class Memory {
  readonly map = new Map<string, string>();
  /** writing fails, as when a phone's storage is full */
  full = false;
  getItem = (k: string) => this.map.get(String(k)) ?? null;
  setItem = (k: string, v: string) => {
    if (this.full) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    this.map.set(String(k), String(v));
  };
  removeItem = (k: string) => void this.map.delete(String(k));
  clear = () => this.map.clear();
  key = (i: number) => [...this.map.keys()][i] ?? null;
  get length() {
    return this.map.size;
  }
}

/** a page element nobody looks at: it takes whatever is set on it and does nothing */
function element(): any {
  const el: any = new EventTarget();
  const inside: unknown[] = [];
  Object.assign(el, {
    style: { setProperty() {}, removeProperty() {} }, dataset: {}, childNodes: inside, children: inside, hidden: false, textContent: "", innerHTML: "", clientWidth: 1280, clientHeight: 800,
    classList: { add() {}, remove() {}, toggle: () => false, contains: () => false },
    append: (...x: unknown[]) => void inside.push(...x), appendChild: (x: unknown) => (inside.push(x), x), prepend() {}, remove() {}, replaceChildren() {}, insertAdjacentHTML() {}, focus() {}, blur() {}, click() {},
    setAttribute() {}, removeAttribute() {}, toggleAttribute: () => false, getAttribute: () => null, hasAttribute: () => false,
    querySelector: () => element(), querySelectorAll: () => [], closest: () => null, contains: () => false, getContext: () => null,
    getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 800, width: 1280, height: 800 }),
  });
  return el;
}

export interface PageNeeds {
  storage: Memory;
  userAgent: string;
  timers: { set(run: () => void, ms: unknown, repeat: boolean): number; clear(id: unknown): void };
  Date: DateConstructor;
  Math: Math;
  bytes(n: number): Uint8Array;
  now(): number;
  fetch: typeof fetch;
  reload(): void;
  problem(kind: string, args: unknown[]): void;
}

/** the names the game's code finds instead of the real browser's */
export function page(n: PageNeeds) {
  const window: any = new EventTarget(), document: any = element();
  const navigator = { userAgent: n.userAgent, maxTouchPoints: 0, onLine: true, language: "en-US", languages: ["en-US"], hardwareConcurrency: 4 };
  const location = { href: "https://game.vivaria.invalid/", origin: "https://game.vivaria.invalid", host: "game.vivaria.invalid", hostname: "game.vivaria.invalid", protocol: "https:", pathname: "/", search: "", hash: "", reload: n.reload };
  const setTimeout = (f: () => void, ms?: number) => n.timers.set(f, ms, false);
  const setInterval = (f: () => void, ms?: number) => n.timers.set(f, ms, true);
  const clear = (id: unknown) => n.timers.clear(id);
  const start = n.now();
  const crypto = {
    getRandomValues<T extends ArrayBufferView>(a: T): T {
      new Uint8Array(a.buffer, a.byteOffset, a.byteLength).set(n.bytes(a.byteLength));
      return a;
    },
    randomUUID() {
      const b = n.bytes(16);
      b[6] = (b[6] & 0x0f) | 0x40;
      b[8] = (b[8] & 0x3f) | 0x80;
      return Buffer.from(b).toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    },
  };
  const matchMedia = (media: string) => Object.assign(new EventTarget(), { media, matches: false });
  Object.assign(document, { hidden: false, visibilityState: "visible", documentElement: element(), body: element(), head: element(), createElement: element, createElementNS: element, createTextNode: element, getElementById: () => element(), defaultView: window, fonts: { ready: Promise.resolve() } });
  const names = {
    window, self: window, document, navigator, location, crypto, matchMedia,
    localStorage: n.storage, sessionStorage: new Memory(),
    fetch: n.fetch, setTimeout, setInterval, clearTimeout: clear, clearInterval: clear,
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    Date: n.Date, Math: n.Math, performance: { now: () => n.now() - start, timeOrigin: start },
    addEventListener: window.addEventListener.bind(window), removeEventListener: window.removeEventListener.bind(window),
    console: { log() {}, info() {}, debug() {}, warn: (...a: unknown[]) => n.problem("warning", a), error: (...a: unknown[]) => n.problem("error", a) },
    // (no other way to the network or to the disk)
    XMLHttpRequest: undefined, WebSocket: undefined, EventSource: undefined, Worker: undefined, SharedWorker: undefined, BroadcastChannel: undefined, indexedDB: undefined, caches: undefined, Bun: undefined, process: undefined,
  };
  for (const [k, v] of Object.entries(names)) if (k !== "addEventListener" && k !== "removeEventListener") window[k] = v;
  Object.assign(window, { innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1, screen: { width: 1280, height: 800 } });
  return names;
}
