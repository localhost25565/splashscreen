// Crab burrows (systems/burrows.ts): how big they get, and how long a crab takes over one.
/** lumps of mud a crab carries out before its burrow is done */
export const LUMPS = 36;
/** half the width of the mouth, and how deep the shaft goes (1 unit = 10 cm) */
export const HOLE = 0.15, DEEP = 0.75;
/** from the middle of the mouth to the middle of the heap */
export const HEAP = 0.6;
/** lumps it carries out in one go before it does something else */
export const SPELL = [4, 9] as const;
/** seconds an empty burrow stands before it has fallen in */
export const EMPTY = 900;
/** the most burrows in a tank */
export const MOST = 8;
