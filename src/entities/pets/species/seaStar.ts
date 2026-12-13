// Sea star: glides slowly on its tube feet. It has no shell to pull into, and when it dies it simply breaks down.
import { Snail } from "#entities/pets/snail";
import type { Remains } from "#entities/pets/pet";

export class SeaStar extends Snail {
  override get remains(): Remains {
    return "dissolve";
  }
  protected override get withdraws() {
    return false;
  }
}
