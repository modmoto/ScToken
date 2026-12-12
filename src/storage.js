import { factions } from "./factions/index.js";
import { defaults, limits, textLines } from "./token.js";

export const storageKey = "sc-token.v1";

export const defaultSettings = {
  faction: "terran",
  lines: ["Siege Mode", ""],
  ...defaults,
};

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const inRange = (value, [min, max]) =>
  Number.isFinite(value) && value >= min && value <= max;

function sanitize(input) {
  const source = isObject(input) ? input : {};
  const lines = Array.isArray(source.lines) ? source.lines : null;
  return {
    faction: Object.hasOwn(factions, source.faction)
      ? source.faction
      : defaultSettings.faction,
    lines: lines
      ? [0, 1].map((i) => (typeof lines[i] === "string" ? lines[i] : ""))
      : [...defaultSettings.lines],
    arrow:
      typeof source.arrow === "boolean" ? source.arrow : defaultSettings.arrow,
    ...Object.fromEntries(
      Object.entries(limits).map(([key, range]) => [
        key,
        inRange(source[key], range) ? source[key] : defaultSettings[key],
      ]),
    ),
  };
}

const isToken = (token) =>
  isObject(token) &&
  typeof token.id === "string" &&
  Object.hasOwn(factions, token.faction) &&
  Array.isArray(token.lines) &&
  token.lines.every((line) => typeof line === "string") &&
  textLines(token.lines).length > 0;

export function loadState(storage) {
  let data;
  try {
    data = JSON.parse(storage.getItem(storageKey));
  } catch {
    data = null;
  }
  return {
    settings: sanitize(data?.settings),
    editing: typeof data?.editing === "string" ? data.editing : null,
    tokens: (Array.isArray(data?.tokens) ? data.tokens : [])
      .filter(isToken)
      .map((token) => ({ id: token.id, ...sanitize(token) })),
  };
}

export function saveState(storage, { settings, editing, tokens }) {
  try {
    storage.setItem(
      storageKey,
      JSON.stringify({ settings, editing, tokens }),
    );
    return true;
  } catch {
    return false;
  }
}

export function upsertToken(tokens, id, settings) {
  const token = { id, ...sanitize(settings) };
  return tokens.some((t) => t.id === id)
    ? tokens.map((t) => (t.id === id ? token : t))
    : [token, ...tokens];
}

export const removeToken = (tokens, id) => tokens.filter((t) => t.id !== id);
