import "./style.css";
import { zipSync } from "fflate";
import { createEngine } from "./engine.js";
import { readFrameSvg } from "./frame-svg.js";
import { factions } from "./factions/index.js";
import {
  defaultSettings,
  exportTokens,
  importTokens,
  loadState,
  removeToken,
  saveState,
  upsertToken,
} from "./storage.js";
import { fileName, toStl } from "./stl.js";
import { limits, textLines } from "./token.js";
import { defaultTokens } from "./tokens.js";
import { createViewer } from "./viewer.js";

const $ = (id) => document.getElementById(id);
const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};

let storage;
try {
  storage = window.localStorage;
} catch {
  storage = undefined;
}
const state = loadState(storage);
if (!state.tokens.some((t) => t.id === state.editing)) state.editing = null;

const engine = createEngine();
const frameOf = ({ faction }) => state.frames.find((f) => f.id === faction);
const generate = (settings, options) =>
  engine({ ...settings, frame: frameOf(settings)?.design }, options);
const labelOf = (settings) =>
  factions[settings.faction]?.label ?? frameOf(settings)?.name ?? "Own frame";
let viewer,
  current = null,
  sequence = 0,
  timer,
  fitted = "";

function setStatus(message, type = "", id = "status") {
  $(id).textContent = message;
  $(id).className = type;
}

function persist() {
  if (!saveState(storage, state))
    setStatus(
      "Your browser does not allow saving. Changes are lost when you close this page.",
      "error",
      "library-status",
    );
}

Object.defineProperty($("faction"), "value", {
  get() {
    return this.querySelector("input:checked")?.value ?? "";
  },
  set(id) {
    for (const input of this.querySelectorAll("input"))
      input.checked = input.value === id;
  },
});

function fillFactions() {
  const choice = ({ id }, label) =>
    element(
      "label",
      {},
      element("input", { type: "radio", name: "faction", value: id }),
      element("span", { textContent: label }),
    );
  $("faction").replaceChildren(
    ...Object.values(factions).map((f) => choice(f, f.label)),
    ...state.frames.map((f) => choice(f, `Own: ${f.name}`)),
  );
}

function updateFrameControls() {
  const custom = Boolean(frameOf({ faction: $("faction").value }));
  $("remove-frame").hidden = !custom;
  $("arrow").disabled = custom;
}

fillFactions();
for (const key of Object.keys(limits)) {
  [$(key).min, $(key).max] = limits[key];
}
[$("size-slider").min, $("size-slider").max] = limits.width;

try {
  viewer = createViewer($("viewer"));
} catch {
  viewer = null;
}

function fillForm(settings) {
  $("faction").value = settings.faction;
  $("line1").value = settings.lines[0] ?? "";
  $("line2").value = settings.lines[1] ?? "";
  $("arrow").checked = settings.arrow;
  for (const key of Object.keys(limits)) $(key).value = settings[key];
  $("size-slider").value = settings.width;
  updateFrameControls();
}

function readForm() {
  return {
    faction: $("faction").value,
    lines: [$("line1").value, $("line2").value],
    arrow: $("arrow").checked,
    ...Object.fromEntries(
      Object.keys(limits).map((key) => [key, $(key).valueAsNumber]),
    ),
  };
}

const validNumbers = (settings) =>
  Object.entries(limits).every(
    ([key, [min, max]]) => settings[key] >= min && settings[key] <= max,
  );

const nameOf = ({ lines }) => textLines(lines).join(" / ");

const dataUrl = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

function download(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  element("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateButtons() {
  const editing = state.editing !== null;
  $("save").firstChild.textContent = editing
    ? "Update saved token "
    : "Save to My tokens ";
  $("save-copy").hidden = !editing;
  $("download").disabled = $("download-svg").disabled = !current;
}

async function preview() {
  const id = ++sequence;
  const settings = readForm();
  current = null;
  updateButtons();
  $("busy").hidden = false;
  try {
    const result = await generate(settings);
    if (id !== sequence) return;
    current = { settings, result };
    const shape = `${settings.faction}/${settings.arrow}/${settings.width}`;
    viewer?.setModel(result, settings.base, shape !== fitted);
    fitted = shape;
    $("flat").src = dataUrl(result.svg);
    $("flat").hidden = false;
    const { min, max } = result.bounds;
    const fmt = (n) =>
      n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    $("bounds").textContent =
      `${fmt(max[0] - min[0])} × ${fmt(max[1] - min[1])} mm`;
    $("total-height").textContent = `${fmt(max[2] - min[2])} mm`;
    $("volume").textContent = `${fmt(result.volume / 1000)} cm³`;
    if (document.activeElement !== $("footprint-height"))
      $("footprint-height").value = (max[1] - min[1]).toFixed(1);
    if (!viewer)
      setStatus(
        "The 3D preview requires WebGL. Downloads still work.",
        "warning",
      );
    else
      setStatus(
        result.warnings.join(" ") || "Done. Your token is ready to download.",
        result.warnings.length ? "warning" : "",
      );
  } catch (error) {
    if (id !== sequence) return;
    viewer?.clear();
    $("flat").hidden = true;
    setStatus(error.message, "error");
  } finally {
    if (id === sequence) $("busy").hidden = true;
    updateButtons();
  }
}

function schedulePreview() {
  sequence++;
  current = null;
  updateButtons();
  clearTimeout(timer);
  timer = setTimeout(preview, 250);
}

function formChanged() {
  const settings = readForm();
  if (validNumbers(settings)) {
    state.settings = settings;
    persist();
    refreshThumbnails();
  }
  schedulePreview();
}

function edit(settings, id) {
  state.editing = id;
  state.settings = {
    ...defaultSettings,
    ...settings,
    lines: [settings.lines[0] ?? "", settings.lines[1] ?? ""],
  };
  delete state.settings.id;
  fillForm(state.settings);
  persist();
  renderMine();
  refreshThumbnails();
  schedulePreview();
  $("token-title").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

const readySettings = (token) => {
  const { arrow, width, base, relief } = state.settings;
  return { ...token, arrow, width, base, relief };
};

async function stlOf(settings) {
  return toStl(await generate(settings));
}

async function downloadToken(settings, button) {
  button.disabled = true;
  try {
    download(await stlOf(settings), fileName(settings, "stl"), "model/stl");
  } catch (error) {
    setStatus(error.message, "error", "library-status");
  } finally {
    button.disabled = false;
  }
}

async function downloadZip(tokens, name) {
  const buttons = document.querySelectorAll("[data-zip]");
  const settings = tokens.map(readySettings);
  buttons.forEach((button) => (button.disabled = true));
  try {
    const files = {};
    for (const [i, token] of settings.entries()) {
      setStatus(
        `Creating ${i + 1} of ${settings.length} …`,
        "",
        "library-status",
      );
      files[`${token.faction}/${fileName(token, "stl")}`] = await stlOf(token);
    }
    download(zipSync(files), name, "application/zip");
    setStatus(`${name} downloaded.`, "", "library-status");
  } catch (error) {
    setStatus(error.message, "error", "library-status");
  } finally {
    buttons.forEach((button) => (button.disabled = false));
  }
}

const action = (label, onclick, className = "secondary") =>
  element("button", {
    type: "button",
    className,
    textContent: label,
    onclick,
  });

function card(settings, detail, ...actions) {
  const image = element("img", { alt: "", loading: "lazy" });
  const thumbnail = element(
    "button",
    {
      type: "button",
      className: "thumbnail",
      title: "Load into the editor",
    },
    image,
  );
  thumbnail.setAttribute("aria-label", `Load ${nameOf(settings)}`);
  const node = element(
    "article",
    { className: "card" },
    thumbnail,
    element("strong", { textContent: nameOf(settings) }),
    element("small", { textContent: detail }),
    element("div", { className: "card-actions" }, ...actions),
  );
  return { node, image, thumbnail };
}

const thumbnails = new Map();
function thumbnail(settings) {
  const key = JSON.stringify([
    settings.faction,
    settings.lines,
    settings.arrow,
    settings.width,
  ]);
  if (!thumbnails.has(key))
    thumbnails.set(
      key,
      generate(settings, { svgOnly: true }).then(({ svg }) => dataUrl(svg)),
    );
  return thumbnails.get(key);
}

const readyCards = [];
for (const faction of Object.values(factions)) {
  const tokens = defaultTokens.filter((t) => t.faction === faction.id);
  const zip = action(`${faction.label} ZIP ↓`, () =>
    downloadZip(tokens, `sc-token-${faction.id}.zip`),
  );
  zip.dataset.zip = "";
  const grid = element("div", { className: "grid" });
  for (const token of tokens) {
    const stl = action("Download STL", () =>
      downloadToken(readySettings(token), stl),
    );
    const item = card(token, faction.label, stl);
    item.thumbnail.onclick = () => edit(readySettings(token), null);
    grid.append(item.node);
    readyCards.push({ token, image: item.image });
  }
  $("ready").append(
    element(
      "div",
      { className: "faction-heading" },
      element("h3", { textContent: faction.label }),
      zip,
    ),
    grid,
  );
}
$("zip-all").dataset.zip = "";

let thumbnailRun = 0,
  thumbnailShape = "";
async function refreshThumbnails() {
  const { arrow, width } = state.settings;
  const shape = `${arrow}/${width}`;
  if (shape === thumbnailShape) return;
  thumbnailShape = shape;
  const run = ++thumbnailRun;
  await new Promise((resolve) => setTimeout(resolve, 400));
  for (const { token, image } of readyCards) {
    if (run !== thumbnailRun) return;
    try {
      image.src = await thumbnail(readySettings(token));
    } catch (error) {
      setStatus(error.message, "error", "library-status");
      return;
    }
  }
}

function renderMine() {
  $("mine-empty").hidden = state.tokens.length > 0;
  $("export").disabled = !state.tokens.length;
  $("mine").replaceChildren(
    ...state.tokens.map((token) => {
      const stl = action("STL ↓", () => downloadToken(token, stl));
      const remove = action(
        "Delete",
        () => {
          if (!remove.dataset.armed) {
            remove.dataset.armed = "true";
            remove.textContent = "Really?";
            setTimeout(() => {
              delete remove.dataset.armed;
              remove.textContent = "Delete";
            }, 3000);
            return;
          }
          state.tokens = removeToken(state.tokens, token.id);
          if (state.editing === token.id) state.editing = null;
          persist();
          renderMine();
          updateButtons();
        },
        "secondary danger",
      );
      const load = () => edit(token, token.id);
      const item = card(
        token,
        `${labelOf(token)} · ${token.width} mm${token.arrow ? "" : " · no arrow"}`,
        action("Edit", load),
        stl,
        remove,
      );
      item.thumbnail.onclick = load;
      item.node.classList.toggle("active", token.id === state.editing);
      thumbnail(token).then(
        (url) => (item.image.src = url),
        () => {},
      );
      return item.node;
    }),
  );
}

function save(id) {
  const settings = readForm();
  if (!validNumbers(settings) || !textLines(settings.lines).length) {
    setStatus("Enter a text and valid dimensions before saving.", "error");
    return;
  }
  state.editing = id;
  state.settings = settings;
  state.tokens = upsertToken(state.tokens, id, settings, state.frames);
  persist();
  renderMine();
  updateButtons();
  setStatus("Saved to My tokens.");
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

$("save").addEventListener("click", () => save(state.editing ?? newId()));
$("save-copy").addEventListener("click", () => save(newId()));
$("new").addEventListener("click", () => {
  edit({ ...state.settings, lines: ["", ""] }, null);
  $("line1").focus();
});
for (const id of ["faction", "line1", "line2", "arrow", "base", "relief"])
  $(id).addEventListener("input", formChanged);
$("width").addEventListener("input", () => {
  $("size-slider").value = $("width").value;
  formChanged();
});
$("size-slider").addEventListener("input", () => {
  $("width").value = $("size-slider").value;
  formChanged();
});
$("footprint-height").addEventListener("change", () => {
  const height = $("footprint-height").valueAsNumber;
  if (!current || !Number.isFinite(height)) return;
  const { min, max } = current.result.bounds;
  const [from, to] = limits.width;
  const width = (height * (max[0] - min[0])) / (max[1] - min[1]);
  $("width").value = Math.round(Math.min(to, Math.max(from, width)) * 10) / 10;
  $("size-slider").value = $("width").value;
  $("footprint-height").blur();
  formChanged();
});
$("reset").addEventListener("click", () => {
  const { width, base, relief, arrow } = defaultSettings;
  fillForm({ ...readForm(), width, base, relief, arrow });
  formChanged();
});
$("view-reset").addEventListener("click", () => viewer?.reset());
$("download").addEventListener("click", () => {
  if (!current) return;
  download(
    toStl(current.result),
    fileName(current.settings, "stl"),
    "model/stl",
  );
});
$("download-svg").addEventListener("click", () => {
  if (!current) return;
  download(
    current.result.svg,
    fileName(current.settings, "svg"),
    "image/svg+xml",
  );
});
$("frame-file").addEventListener("change", async () => {
  const [file] = $("frame-file").files;
  $("frame-file").value = "";
  if (!file) return;
  try {
    const frame = {
      id: `custom-${newId()}`,
      name: file.name.replace(/\.svg$/i, "").slice(0, 40),
      design: readFrameSvg(await file.text()),
    };
    state.frames = [...state.frames, frame];
    fillFactions();
    $("faction").value = frame.id;
    updateFrameControls();
    formChanged();
  } catch (error) {
    setStatus(error.message, "error");
  }
});
$("remove-frame").addEventListener("click", () => {
  const id = $("faction").value;
  if (state.tokens.some((t) => t.faction === id)) {
    setStatus("Delete the saved tokens that use this frame first.", "error");
    return;
  }
  state.frames = state.frames.filter((f) => f.id !== id);
  fillFactions();
  $("faction").value = "terran";
  updateFrameControls();
  formChanged();
});
$("faction").addEventListener("input", updateFrameControls);
$("export").addEventListener("click", () =>
  download(
    exportTokens(state.tokens, state.frames),
    "sc-token-my-tokens.json",
    "application/json",
  ),
);
$("import").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", async () => {
  const [file] = $("import-file").files;
  $("import-file").value = "";
  if (!file) return;
  try {
    const { tokens, frames, count } = importTokens(await file.text(), state);
    const selected = $("faction").value;
    state.tokens = tokens;
    state.frames = frames;
    fillFactions();
    $("faction").value = selected;
    setStatus(
      `Imported ${count} ${count === 1 ? "token" : "tokens"}.`,
      "",
      "mine-status",
    );
    persist();
    renderMine();
  } catch (error) {
    setStatus(error.message, "error", "mine-status");
  }
});
$("zip-all").addEventListener("click", () =>
  downloadZip(defaultTokens, "sc-token-all.zip"),
);

fillForm(state.settings);
renderMine();
preview();
refreshThumbnails();
