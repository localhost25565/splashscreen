// Game configuration, split by topic. Import from "config" and you get all of it:
//   tank.ts      tank sizes and the water volume
//   species/     every pet species (one file each), their looks and the registry
//   store.ts     the Shop's pets: restocking and groups
//   catalog.ts   the Shop's catalog and Tank Light settings
//   economy.ts   allowance, hunger pace and pet names
//   water.ts     salt water: salinity, water kinds and what lives in each
//   pearls.ts    pearls: how the oyster and mussels grow them, and what they are worth
export * from "./tank";
export * from "./species";
export * from "./store";
export * from "./catalog";
export * from "./economy";
export * from "./water";
export * from "./pearls";
