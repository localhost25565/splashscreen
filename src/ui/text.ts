// How the game's words are written. A label (a title, button, tab, tag, setting's name, reading or short control hint) is
// in Title Case with no period; anything that explains or tells (a message, note, description or fact) is a sentence with
// its period. Write both out in full where they are used: titleCase() is for words that also turn up inside a sentence.

/** the small words that stay lowercase inside a label */
const SMALL = new Set("a an the and or nor but of in on to for from by with as at into vs per".split(" "));
/** units stay as they are written */
const UNITS = new Set(["gal", "cm", "mm", "ppt"]);

/** "salt water only" → "Salt Water Only", "needs a 15 gal tank or bigger" → "Needs a 15 gal Tank or Bigger" */
export const titleCase = (text: string) =>
  text.replace(/(^|[\s(/-])([a-z][a-z']*)/g, (all, gap: string, word: string, at: number) =>
    at > 0 && (SMALL.has(word) || UNITS.has(word)) ? all : gap + word[0].toUpperCase() + word.slice(1));
