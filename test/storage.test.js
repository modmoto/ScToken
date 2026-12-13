import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultSettings,
  exportTokens,
  importTokens,
  loadState,
  removeToken,
  saveState,
  storageKey,
  upsertToken,
} from "../src/storage.js";

function memory(initial) {
  const data = new Map(initial ? [[storageKey, initial]] : []);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

const broken = {
  getItem() {
    throw new Error("blocked");
  },
  setItem() {
    throw new Error("quota");
  },
};

test("restores settings and tokens after saving", () => {
  const storage = memory();
  const settings = {
    ...defaultSettings,
    faction: "zerg",
    lines: ["Creep", "Tumor"],
    arrow: false,
    width: 55,
  };
  const tokens = upsertToken([], "a", settings);
  assert.ok(saveState(storage, { settings, editing: "a", tokens }));
  assert.deepEqual(loadState(storage), {
    frames: [],
    settings,
    editing: "a",
    tokens: [{ id: "a", ...settings }],
  });
});

test("updates and deletes tokens", () => {
  let tokens = upsertToken([], "a", { ...defaultSettings });
  tokens = upsertToken(tokens, "b", { ...defaultSettings });
  tokens = upsertToken(tokens, "a", { ...defaultSettings, lines: ["New", ""] });
  assert.deepEqual(
    tokens.map((t) => [t.id, t.lines[0]]),
    [
      ["b", "Siege Mode"],
      ["a", "New"],
    ],
  );
  assert.deepEqual(
    removeToken(tokens, "b").map((t) => t.id),
    ["a"],
  );
});

test("survives missing, corrupt and blocked storage", () => {
  const empty = {
    frames: [],
    settings: defaultSettings,
    editing: null,
    tokens: [],
  };
  for (const storage of [
    memory(),
    memory("{not json"),
    memory("42"),
    memory('{"tokens":"x","settings":[]}'),
    broken,
    undefined,
  ])
    assert.deepEqual(loadState(storage), empty);
  assert.equal(saveState(broken, empty), false);
});

test("drops invalid tokens and repairs invalid values", () => {
  const state = loadState(
    memory(
      JSON.stringify({
        settings: { faction: "xelnaga", width: 9999, lines: [5] },
        tokens: [
          null,
          { id: "x", faction: "toString", lines: ["a"] },
          { id: "y", faction: "terran", lines: ["  "] },
          { id: "z", faction: "protoss", lines: ["Shade"], base: -1 },
        ],
      }),
    ),
  );
  assert.equal(state.settings.faction, "terran");
  assert.equal(state.settings.width, defaultSettings.width);
  assert.deepEqual(state.settings.lines, ["", ""]);
  assert.deepEqual(
    state.tokens.map((t) => [t.id, t.lines, t.base]),
    [["z", ["Shade", ""], defaultSettings.base]],
  );
});

test("keeps own frames and the tokens that use them", () => {
  const storage = memory();
  const frames = [
    {
      id: "custom-a",
      name: "Mine",
      design: { shapes: [], strokes: [], base: [], text: { width: 1 } },
    },
  ];
  const settings = { ...defaultSettings, faction: "custom-a" };
  const tokens = upsertToken([], "a", settings, frames);
  assert.ok(saveState(storage, { settings, editing: "a", tokens, frames }));
  const state = loadState(storage);
  assert.deepEqual(state.frames, frames);
  assert.equal(state.settings.faction, "custom-a");
  assert.equal(state.tokens[0].faction, "custom-a");
});

test("exports tokens with their frames and imports them again", () => {
  const design = { shapes: [], strokes: [], base: [], text: { width: 1 } };
  const frames = [
    { id: "custom-a", name: "Used", design },
    { id: "custom-b", name: "Unused", design },
  ];
  let tokens = upsertToken([], "a", { ...defaultSettings }, frames);
  tokens = upsertToken(
    tokens,
    "b",
    { ...defaultSettings, faction: "custom-a" },
    frames,
  );
  const file = exportTokens(tokens, frames);

  const own = upsertToken([], "c", { ...defaultSettings });
  const result = importTokens(file, { tokens: own, frames: [] });
  assert.equal(result.count, 2);
  assert.deepEqual(
    result.tokens.map((t) => t.id),
    ["b", "a", "c"],
  );
  assert.deepEqual(result.frames, [frames[0]]);
  assert.equal(importTokens(file, result).tokens.length, 3);
});

test("rejects a file without tokens", () => {
  for (const file of ["{not json", "[]", '{"tokens":[]}'])
    assert.throws(() => importTokens(file, { tokens: [], frames: [] }));
});
