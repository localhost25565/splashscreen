// In-game popups, instead of the browser's confirm and prompt boxes: a card over a dimmed backdrop, one at a time.
// (No imports: ui/photo.ts uses this, and save.ts loads that early.)

/** the id every popup shares, so only one shows at a time (and others can tell one is up) */
const POPUP_ID = "confirmPopup";

/** a popup is up */
export const popupOpen = () => !!document.getElementById(POPUP_ID);

/**
 * The frame every popup shares: its card (`html`: a .pill with an h2 and a p first) over the backdrop, with the title
 * and text filled in as plain text. A click on the backdrop itself runs `onBackdrop` (without it, nothing happens).
 * Wire up the card, then `show()` it.
 */
export function popupFrame(html: string, title: string, text: string, onBackdrop?: () => void) {
  const wrap = document.createElement("div");
  wrap.id = POPUP_ID;
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-label", title);
  wrap.innerHTML = html;
  wrap.querySelector("h2")!.textContent = title;
  wrap.querySelector("p")!.textContent = text;
  if (onBackdrop) wrap.addEventListener("click", (e) => e.target === wrap && onBackdrop());
  return { wrap, close: () => wrap.remove(), show: () => document.getElementById("app")!.appendChild(wrap) };
}

/** a popup's text field: typing in it must not trigger game shortcuts; Enter and Escape answer it */
export function popupField(field: HTMLInputElement, accept: () => void, dismiss: () => void) {
  field.addEventListener("keydown", (e) => {
    e.stopPropagation(); // typing must not trigger game shortcuts
    if (e.key === "Enter") accept();
    if (e.key === "Escape") dismiss();
  });
}

/**
 * Popup asking to confirm something. With `input` it has a text field holding that text (max 16 characters), and the
 * typed text is passed to `onOk`. With `match` the field starts empty (showing `match` grayed as a hint) and the button
 * only works once it holds that exact text (any case): for something that can't be undone, like removing a tank by
 * typing its name.
 */
export function confirmPopup(title: string, text: string, okLabel: string, onOk: (value: string) => void, input?: string, danger = true, match?: string) {
  if (match !== undefined) input = "";
  const p = popupFrame(`<div class="pill"><h2></h2><p></p>${input !== undefined ? '<input type="text" maxlength="16" autocomplete="off" spellcheck="false">' : ""}<div class="actions"><button class="btn">Cancel</button><button class="btn"></button></div></div>`, title, text, () => p.close());
  const close = p.close;
  const field = p.wrap.querySelector<HTMLInputElement>("input");
  if (field) field.value = input!;
  const [cancel, ok] = p.wrap.querySelectorAll<HTMLButtonElement>("button");
  ok.textContent = okLabel;
  ok.classList.add(danger ? "danger" : "primary");
  const matches = () => !field || match === undefined || field.value.trim().toLowerCase() === match.trim().toLowerCase();
  if (field && match !== undefined) {
    field.placeholder = match;
    field.setAttribute("aria-label", `Type ${match} to Confirm`);
    ok.disabled = true;
    field.addEventListener("input", () => (ok.disabled = !matches()));
  }
  const accept = () => {
    const v = field ? field.value.trim().slice(0, 16) : "";
    if (field && !v) return;
    if (!matches()) return;
    close();
    onOk(v);
  };
  cancel.addEventListener("click", close);
  ok.addEventListener("click", accept);
  if (field) popupField(field, accept, close);
  p.show();
  if (field) {
    field.focus();
    field.select();
  }
}

/** Popup with a list of choices (one button each) and Cancel (`cancel` renames it). A label that is a `name` is cut short with
 *  "…" where it doesn't fit; any other wraps. */
export function choicePopup(title: string, text: string, options: { label: string; sub: string; name?: boolean; disabled?: boolean }[], onPick: (index: number) => void, cancel = "Cancel") {
  const p = popupFrame(`<div class="pill"><h2></h2><p></p><div class="choices"></div><div class="actions"><button class="btn"></button></div></div>`, title, text, () => p.close());
  const close = p.close;
  const cancelBtn = p.wrap.querySelector<HTMLButtonElement>(".actions button")!;
  cancelBtn.textContent = cancel;
  const list = p.wrap.querySelector(".choices")!;
  options.forEach((o, k) => {
    const b = document.createElement("button");
    b.className = "btn choice";
    b.disabled = !!o.disabled;
    b.innerHTML = `<b${o.name ? ' class="cut"' : ""}></b><small></small>`;
    b.querySelector("b")!.textContent = o.label;
    b.querySelector("small")!.textContent = o.sub;
    b.addEventListener("click", () => {
      close();
      onPick(k);
    });
    list.appendChild(b);
  });
  cancelBtn.addEventListener("click", close);
  p.show();
}

/**
 * A small in-game popup whose OK runs an async action: the buttons wait while it runs, and an error message it
 * returns is shown in the popup instead of closing it. With `input`, a text field (max 16 characters) is shown.
 */
export function askPopup(o: { title: string; text: string; ok: string; cancel?: string; input?: string; inputMode?: string; onOk: (value: string) => Promise<string | null>; onCancel?: () => void }) {
  const p = popupFrame(`<div class="pill"><h2></h2><p></p>${o.input !== undefined ? '<input type="text" maxlength="16" autocomplete="off" spellcheck="false" autocapitalize="words">' : ""}<p class="mp-err" hidden></p><div class="actions"><button class="btn"></button><button class="btn primary"></button></div></div>`, o.title, o.text, () => dismiss());
  const { wrap, close } = p;
  const field = wrap.querySelector<HTMLInputElement>("input");
  if (field) {
    field.value = o.input!;
    if (o.inputMode) field.inputMode = o.inputMode;
  }
  const errEl = wrap.querySelector<HTMLElement>(".mp-err")!;
  const [cancel, ok] = wrap.querySelectorAll<HTMLButtonElement>(".actions button");
  cancel.textContent = o.cancel ?? "Cancel";
  ok.textContent = o.ok;
  const dismiss = () => {
    if (ok.disabled) return;
    close();
    o.onCancel?.();
  };
  const accept = async () => {
    if (ok.disabled) return;
    const v = field ? field.value.trim().slice(0, 16) : "";
    if (field && !v) return field.focus();
    ok.disabled = cancel.disabled = true;
    const label = ok.textContent;
    ok.textContent = "…";
    const err = await o.onOk(v);
    if (!err) return close();
    ok.disabled = cancel.disabled = false;
    ok.textContent = label;
    errEl.hidden = false;
    errEl.textContent = err;
    field?.focus();
  };
  cancel.addEventListener("click", dismiss);
  field?.addEventListener("input", () => (errEl.hidden = true)); // the last error was about the old text
  ok.addEventListener("click", () => void accept());
  if (field) popupField(field, () => void accept(), dismiss);
  p.show();
  if (field) {
    field.focus();
    field.select();
  }
}

/** a price as typed ("4.50", "$1,200"), in cents, or what is wrong with it */
export function priceFrom(text: string): number | string {
  const n = Number(text.replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return "Type a price, like 4.50.";
  const cents = Math.round(n * 100);
  return cents < 1 || cents > 999_999 ? "Prices go from $0.01 to $9,999.99." : cents;
}
