// A list of things to show in the tank that React puts into the 3D scene (world/vivarium.tsx). The game adds and takes out;
// what is drawn follows at once, so nothing is ever a frame late. The tests run the game with nobody watching the list.
export class Shown<T> {
  private list: readonly T[] = [];
  private readonly watchers = new Set<() => void>();

  constructor(...first: T[]) {
    this.list = first;
  }
  /** what is in it now: a new list after every change */
  readonly now = () => this.list;
  add(thing: T) {
    this.set([...this.list, thing]);
  }
  remove(thing: T) {
    if (this.list.includes(thing)) this.set(this.list.filter((t) => t !== thing));
  }
  set(list: readonly T[]) {
    this.list = list;
    for (const w of this.watchers) w();
  }
  readonly watch = (changed: () => void) => {
    this.watchers.add(changed);
    return () => void this.watchers.delete(changed);
  };
}
