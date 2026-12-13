import { isFrame } from "./custom-frame.js";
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

const isFaction = (id, frames) =>
  Object.hasOwn(factions, id) || frames.some((f) => f.id === id);

function sanitize(input, frames = []) {
  const source = isObject(input) ? input : {};
  const lines = Array.isArray(source.lines) ? source.lines : null;
  return {
    faction: isFaction(source.faction, frames)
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

const isToken = (token, frames) =>
  isObject(token) &&
  typeof token.id === "string" &&
  isFaction(token.faction, frames) &&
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
  const frames = (Array.isArray(data?.frames) ? data.frames : []).filter(
    isFrame,
  );
  return {
    frames,
    settings: sanitize(data?.settings, frames),
    editing: typeof data?.editing === "string" ? data.editing : null,
    tokens: (Array.isArray(data?.tokens) ? data.tokens : [])
      .filter((token) => isToken(token, frames))
      .map((token) => ({ id: token.id, ...sanitize(token, frames) })),
  };
}

export function saveState(storage, { settings, editing, tokens, frames }) {
  try {
    storage.setItem(
      storageKey,
      JSON.stringify({ settings, editing, tokens, frames }),
    );
    return true;
  } catch {
    return false;
  }
}

export function upsertToken(tokens, id, settings, frames = []) {
  const token = { id, ...sanitize(settings, frames) };
  return tokens.some((t) => t.id === id)
    ? tokens.map((t) => (t.id === id ? token : t))
    : [token, ...tokens];
}

export const removeToken = (tokens, id) => tokens.filter((t) => t.id !== id);

export function exportTokens(tokens, frames) {
  const used = frames.filter((f) => tokens.some((t) => t.faction === f.id));
  return JSON.stringify({ tokens, frames: used }, null, 2);
}

export function importTokens(text, { tokens, frames }) {
  const data = loadState({ getItem: () => text });
  if (!data.tokens.length) throw new Error("No tokens found in this file.");
  const merge = (imported, existing) => [
    ...imported,
    ...existing.filter((item) => !imported.some((i) => i.id === item.id)),
  ];
  return {
    tokens: merge(data.tokens, tokens),
    frames: merge(data.frames, frames),
    count: data.tokens.length,
  };
}
