// Temperatures as the player likes to read them (Settings → Temperature). The game itself always works in Celsius: only
// what is shown is turned into Fahrenheit.
import { prefs } from "#prefs";

const F = (c: number) => (c * 9) / 5 + 32;
const unit = () => (prefs.fahrenheit ? "°F" : "°C");
const inUnit = (c: number) => (prefs.fahrenheit ? F(c) : c);

/** a reading, to a tenth: "25.0 °C" is tempText(25, " ") */
export const tempText = (c: number, gap = "") => `${inUnit(c).toFixed(1)}${gap}${unit()}`;
/** a comfort range in whole degrees: "24–28°C" */
export const rangeText = (min: number, max: number, gap = "") => `${Math.round(inUnit(min))}–${Math.round(inUnit(max))}${gap}${unit()}`;
/** written text with Celsius ranges in it (a species' needs), in the player's unit */
export const inMyUnit = (text: string) => (prefs.fahrenheit ? text.replace(/(\d+)\s*[–-]\s*(\d+)\s*°C/g, (_, a, b) => rangeText(+a, +b, " ")) : text);
