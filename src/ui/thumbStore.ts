// Where the model pictures (thumbs.ts) are kept: in memory as object URLs, and in the published game also on the
// device (IndexedDB), so a picture is drawn from its model once per game version instead of on every visit.
//   - A picture is encoded off the main thread (canvas.toBlob): WebP where the browser can write it, PNG where it
//     can't (Safari hands back a PNG when asked for WebP; the blob's own type says which it got).
//   - Saved pictures belong to one build of the game: the main script's hashed URL. A new version starts afresh, so
//     a reshaped model never shows its old picture. The dev server keeps pictures in memory only (its models change
//     with every edit while its script URL doesn't).
//   - Anything IndexedDB refuses (private browsing, a full disk) only means pictures are drawn again next visit.

/** a picture: its URL now, or once it's encoded */
export type Thumb = string | Promise<string>;

/** most pictures kept, in memory and on the device: store fish are one of a kind, so they would pile up without end */
const MAX = 400;
const DB = "splash-pictures", STORE = "pics", VERSION_KEY = "#version";
const PERSIST = process.env.NODE_ENV === "production" && typeof indexedDB !== "undefined";
const version = new URL(import.meta.url).pathname;

const mem = new Map<string, string>();
const pending = new Map<string, Promise<string>>();
let db: IDBDatabase | null = null;

function keep(key: string, url: string) {
  const old = mem.get(key);
  if (old) URL.revokeObjectURL(old);
  mem.delete(key);
  mem.set(key, url);
  while (mem.size > MAX) {
    const [k, u] = mem.entries().next().value!;
    mem.delete(k);
    URL.revokeObjectURL(u); // (a picture already on screen stays: it's decoded)
    if (db) req(db.transaction(STORE, "readwrite").objectStore(STORE).delete(k)).catch(() => {});
  }
}

const req = <T,>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });

/** open the device's picture store and bring its pictures into memory (they're on hand before a panel asks) */
export const ready: Promise<void> = PERSIST ? load().catch(() => void (db = null)) : Promise.resolve();

async function load() {
  const open = indexedDB.open(DB, 1);
  open.onupgradeneeded = () => open.result.createObjectStore(STORE);
  const d = await req(open);
  // (each step in a transaction of its own: some browsers close one across an await)
  const saved = (await req(d.transaction(STORE, "readonly").objectStore(STORE).get(VERSION_KEY))) as string | undefined;
  if (saved !== version) {
    // another version of the game drew these: its models may differ
    const st = d.transaction(STORE, "readwrite").objectStore(STORE);
    st.clear();
    await req(st.put(version, VERSION_KEY));
  } else {
    const st = d.transaction(STORE, "readonly").objectStore(STORE);
    const [keys, vals] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]);
    keys.forEach((k, i) => {
      if (k !== VERSION_KEY && vals[i] instanceof Blob && !mem.has(k as string)) keep(k as string, URL.createObjectURL(vals[i]));
    });
  }
  db = d;
}

/** a picture already made (this visit, or saved on the device), or one still being encoded */
export function cachedThumb(key: string): Thumb | undefined {
  return mem.get(key) ?? pending.get(key);
}

/** encode what `canvas` holds now as picture `key` (the canvas can be drawn over at once: toBlob copies it first) */
export function storeThumb(key: string, canvas: HTMLCanvasElement): Promise<string> {
  const p = new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("picture not encoded"))), "image/webp", 0.92))
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      keep(key, url);
      if (db) req(db.transaction(STORE, "readwrite").objectStore(STORE).put(blob, key)).catch(() => {});
      return url;
    })
    .finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

/** which picture each <img> is waiting for: a later request wins over a slower earlier one */
const wants = new WeakMap<HTMLImageElement, Thumb>();

/** put a picture into an <img>, now or as soon as it's encoded */
export function showThumb(img: HTMLImageElement, t: Thumb) {
  wants.set(img, t);
  if (typeof t === "string") {
    img.src = t;
    return;
  }
  void t.then(
    (url) => wants.get(img) === t && (img.src = url),
    () => {},
  );
}
