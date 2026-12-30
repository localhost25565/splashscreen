// Built separately and inlined at the top of the page (scripts/build.ts): the loading screen is up before the game has even
// downloaded. The game's own code (main.ts) picks it up and clears it once the first frame is drawn.
import { veilBoot } from "./veil";

veilBoot();
