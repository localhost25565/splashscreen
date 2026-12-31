// The game's hover tips, in place of the browser's own (never use `title`): a small glass label with what a button is called, its key,
// and a second line for what else it does. An element asks for one with `data-tip` (left empty: its `aria-label`), and optionally
// `data-hotkey` and `data-note`.
// For a mouse and for keyboard focus only: a finger would cover it, and holding a button means something of its own.

/** how long the mouse rests before the first tip (ms), and how soon after one the next comes at once */
const REST = 380;
const NEXT = 350;
/** px between a tip and its button, and between a tip and the edge of the screen */
const GAP = 10;
const EDGE = 8;

/** give everything with `data-tip` under `root` its tip, shown in `box` (which fills no space and takes no taps) */
export function hoverTips(root: HTMLElement, box: HTMLElement) {
  let on: HTMLElement | null = null;
  let timer = 0;
  let closedAt = -Infinity;

  const line = (tag: string, text: string) => {
    const e = document.createElement(tag);
    e.textContent = text;
    return e;
  };
  const hide = () => {
    clearTimeout(timer);
    if (box.classList.contains("show")) closedAt = performance.now();
    box.classList.remove("show");
  };
  const show = (el: HTMLElement) => {
    // (an open menu or panel says what it is itself)
    if (!el.checkVisibility() || el.getAttribute("aria-expanded") === "true") return;
    const { hotkey, note } = el.dataset, tip = el.dataset.tip || el.getAttribute("aria-label");
    if (!tip) return;
    const top = line("b", tip);
    if (hotkey) top.append(line("kbd", hotkey));
    box.replaceChildren(top, ...(note ? [line("small", note)] : []));
    // on the side of the button that faces the middle of the screen, and never past its edge
    const r = el.getBoundingClientRect(), up = r.top > innerHeight / 2;
    const w = box.offsetWidth, x = r.left + r.width / 2 - w / 2;
    box.style.left = Math.max(EDGE, Math.min(innerWidth - EDGE - w, x)) + "px";
    box.style.top = (up ? r.top - GAP - box.offsetHeight : r.bottom + GAP) + "px";
    box.classList.toggle("up", up);
    box.classList.add("show");
  };
  const at = (e: Event) => (e.target as Element).closest<HTMLElement>("[data-tip]");

  root.addEventListener("pointerover", (e) => {
    const el = e.pointerType === "mouse" ? at(e) : null;
    if (el === on) return;
    on = el;
    hide();
    if (el) timer = window.setTimeout(() => show(el), performance.now() - closedAt < NEXT ? 0 : REST);
  });
  root.addEventListener("pointerleave", () => {
    on = null;
    hide();
  });
  // pressed: out of the way until the mouse comes back to it
  root.addEventListener("pointerdown", hide);
  root.addEventListener("focusin", (e) => {
    const el = at(e);
    hide();
    if (el?.matches(":focus-visible")) show(el);
  });
  root.addEventListener("focusout", hide);
  window.addEventListener("keydown", (e) => { if (e.key !== "Tab") hide(); }, true);
  window.addEventListener("resize", hide);
  root.addEventListener("scroll", hide, true); // (what it points at moves away)
}
