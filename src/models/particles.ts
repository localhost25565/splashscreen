// The shape shared by everything that bubbles.
import { IcosahedronGeometry } from "three";

export const SHARED = {
  bubble: new IcosahedronGeometry(1, 2), // (a few mm across, hundreds at once)
};
