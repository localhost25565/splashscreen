/**
 * What a pet is up to at this moment, read off its own behavior (Pet.doing). The follow card and the field journal put
 * it into words (game/activity.ts); nothing in the game depends on it.
 */
export type Doing =
  // any pet
  | "ridden" | "ill" | "sleep" | "feed" | "beg" | "gasp" | "wander"
  // fish
  | "flee" | "fight" | "tag" | "guard" | "spawn" | "eggs" | "curious" | "notice" | "algae" | "bubbles" | "leaves" | "school"
  | "flare" | "nest" | "air" | "home" | "clean" | "perch" | "ledge" | "pick" | "hold" | "court" | "dart" | "heavy" | "hide" | "peck" | "sniff" | "rest" | "bask" | "puff"
  // crawlers
  | "graze" | "browse" | "scour" | "comb" | "dig" | "haul" | "den" | "molt" | "soft" | "shell" | "climb" | "deck" | "hop" | "alarm" | "jet" | "camo" | "tuck" | "filter" | "shut" | "plow"
  // frogs
  | "stalk" | "leap" | "watch";
