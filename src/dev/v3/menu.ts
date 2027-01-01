// The start page: buttons for each test, and the results so far.
import { asText, table, type Report } from "./report";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-queue]")) b.onclick = () => {
  const [first, ...rest] = b.dataset.queue!.split(","), [tank, gfx] = first.split(".");
  const min = document.querySelector<HTMLInputElement>("#long input:checked")!.value;
  const q = new URLSearchParams({ how: b.dataset.how ?? "today", tank, gfx, min });
  if (rest.length) q.set("queue", rest.join(","));
  location.href = (q.get("how") === "moved" ? "game.html?" : "before/game.html?") + q;
};
const all = (await (await fetch("/results")).json()) as Report[];
if (all.length) {
  $("none").hidden = true;
  $("copy").hidden = false;
  $("table").append(table(all));
  if (location.hash === "#results") $("results").scrollIntoView();
}
$("copy").onclick = async () => {
  const box = $<HTMLTextAreaElement>("text");
  box.value = asText(all);
  box.hidden = false;
  box.select();
  let ok = false;
  try {
    // (over Wi-Fi an iPhone only allows the older way)
    if (navigator.clipboard) await navigator.clipboard.writeText(box.value), (ok = true);
    else ok = document.execCommand("copy");
  } catch { /* the text is there to copy by hand */ }
  $("copy").textContent = ok ? "Copied" : "Copy the text below";
};
