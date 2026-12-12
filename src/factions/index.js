import terran from "./terran.js";
import zerg from "./zerg.js";
import protoss from "./protoss.js";

export const factions = Object.fromEntries(
  [terran, zerg, protoss].map((faction) => [faction.id, faction]),
);
