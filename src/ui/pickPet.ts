// A popup with your living pets, each with its picture, to pick one from: to send to a friend, or to sell on the Market.
import type { WebGLRenderer } from "three";
import { SPECIES, type SpeciesId } from "#config";
import type { FishSave } from "#save";
import { petLabel, type PetRef } from "#net/multiplayer";
import { popupFrame } from "./popups";
import { fishThumb, showThumb } from "./thumbs";

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export const petRef = (p: FishSave): PetRef => ({ id: p.id, species: p.species, name: p.name, variant: p.variant, seed: p.seed, grow: p.grow });

/** `block`: why a pet can't be picked (it says so under its name), or null */
export function pickPet(renderer: WebGLRenderer, title: string, text: string, pets: { pet: FishSave; tank: string }[], onPick: (p: FishSave) => void, block: (p: FishSave) => string | null = () => null) {
  const p = popupFrame(`<div class="pill mp-pick"><h2></h2><p></p><div class="choices"></div><div class="actions"><button class="btn">Cancel</button></div></div>`, title, pets.length ? text : "You have no pets to pick from right now.", () => p.close());
  const list = p.wrap.querySelector(".choices")!;
  // (the ones you can pick first)
  const all = pets.map((x) => ({ ...x, no: block(x.pet) })).sort((a, b) => +!!a.no - +!!b.no);
  for (const { pet, tank, no } of all) {
    const b = el("button", "btn choice mp-choice"), img = el("img"), m = el("span", "mp-pet-main");
    b.disabled = !!no;
    img.alt = "";
    if (Object.prototype.hasOwnProperty.call(SPECIES, pet.species)) showThumb(img, fishThumb(renderer, pet.species as SpeciesId, pet.variant, false, pet.seed, pet.grow));
    m.append(el("b", "", pet.name), el("small", no ? "why" : "", no ?? `${petLabel(pet)} · ${tank}`));
    b.append(img, m);
    b.addEventListener("click", () => {
      p.close();
      onPick(pet);
    });
    list.appendChild(b);
  }
  p.wrap.querySelector(".actions button")!.addEventListener("click", p.close);
  p.show();
}
