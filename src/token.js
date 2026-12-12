import { factions } from "./factions/index.js";
import { layoutText, textContours, textStyle } from "./text.js";

export const defaults = {
  width: 40,
  base: 1.2,
  relief: 0.6,
  arrow: true,
};

export const limits = {
  width: [30, 100],
  base: [0.4, 5],
  relief: [0.2, 3],
};

const unitsPerWidth = 1000;
const thinStrokeRatio = 0.1;
const minStroke = 0.45;
const baseMargin = 10;

export function validate(p) {
  for (const [key, [min, max]] of Object.entries(limits))
    if (!Number.isFinite(p[key]) || p[key] < min || p[key] > max)
      throw new Error(
        `${key[0].toUpperCase()}${key.slice(1)} must be between ${min} and ${max} mm.`,
      );
}

export function textLines(lines) {
  return lines.map((line) => line.trim()).filter(Boolean).slice(0, 2);
}

export function createTokenSvg(api, font, options) {
  const p = { ...defaults, faction: "terran", ...options };
  validate(p);
  const faction = p.frame ? null : factions[p.faction];
  if (!p.frame && !faction) throw new Error("Unknown faction.");
  const lines = textLines(p.lines);
  if (!lines.length) throw new Error("Please enter a text.");
  const unit = p.width / unitsPerWidth;
  const toMm = (ring) => ring.map(([x, y]) => [x * unit, y * unit]);
  const owned = [];
  const keep = (value) => (owned.push(value), value);
  const warnings = [];
  try {
    const section = (ring) => keep(api.CrossSection.nonZero([toMm(ring)]));
    const custom = p.frame && customGeometry(api, p.frame, unit, keep);
    if (custom?.warning) warnings.push(custom.warning);
    const { outline, parts: design } = custom ? { parts: [] } : faction.design({
      arrow: p.arrow,
      frameWidth: Math.max(18, 0.6 / unit),
      lineWidth: Math.max(11, 0.42 / unit),
    });
    const plate =
      custom?.plate ??
      keep(section(outline).offset(baseMargin * unit, "Round", 2, 32));
    const parts = design.map((part) => {
      if (Array.isArray(part)) return section(part);
      let area = section(part.band);
      if (part.inset)
        area = keep(area.offset(-part.inset * unit, "Round", 2, 32));
      for (const bite of part.bites ?? [])
        area = keep(area.subtract(section(bite)));
      const hole = keep(area.offset(-part.width * unit, "Miter", 4));
      let band = keep(area.subtract(hole));
      for (const cut of part.cuts ?? [])
        band = keep(band.subtract(section(cut)));
      return band;
    });
    const frame = custom?.relief ?? keep(api.CrossSection.union(parts));
    const glyphParts = [];
    const box = p.frame?.text;
    const layout = layoutText(
      font,
      lines,
      box
        ? {
            ...textStyle,
            centerY: box.y,
            maxWidth: box.width,
            fontSize: {
              1: Math.min(textStyle.fontSize[1], box.height / 0.8),
              2: Math.min(textStyle.fontSize[2], box.height / 1.8),
            },
          }
        : { ...textStyle, maxWidth: faction.textWidth ?? textStyle.maxWidth },
    );
    const delta = Math.min(
      0.12,
      Math.max(0.02, (minStroke - thinStrokeRatio * layout.size * unit) / 2),
    );
    for (const { text, x, baseline } of layout.placed)
      for (const character of glyphs(
        font,
        text,
        layout.size,
        x + (box?.x ?? 0),
        baseline,
      )) {
        const glyph = keep(
          api.CrossSection.nonZero(character.map(toMm)),
        );
        glyphParts.push(keep(glyph.offset(delta, "Round", 2, 24)));
      }
    if (layout.missing.length)
      warnings.push(`Unsupported characters: ${layout.missing.join(" ")}`);
    if (layout.capHeight * unit < 1.6)
      warnings.push(
        "The text is very small and may not print legibly. Shorten it, use two lines or increase the width.",
      );
    const relief = keep(api.CrossSection.union([frame, ...glyphParts]));
    const baseRings = plate.toPolygons();
    const xs = baseRings.flat().map(([x]) => x);
    const ys = baseRings.flat().map(([, y]) => y);
    const viewBox = [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    ].map(round);
    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${viewBox[2]}mm" height="${viewBox[3]}mm" viewBox="${viewBox.join(" ")}">`,
      `<path id="base" fill="#262626" d="${pathData(baseRings)}"/>`,
      `<path id="relief" fill="#d4d4d4" d="${pathData(relief.toPolygons())}"/>`,
      `</svg>`,
    ].join("");
    return { svg, warnings };
  } finally {
    for (let i = owned.length - 1; i >= 0; i--) owned[i].delete();
  }
}

function customGeometry(api, frame, unit, keep) {
  const toMm = (ring) => ring.map(([x, y]) => [x * unit, y * unit]);
  const shape = (rings) =>
    keep(new api.CrossSection(rings.map(toMm), "EvenOdd"));
  const strokes = frame.strokes.length
    ? [keep(api.CrossSection.nonZero(frame.strokes.map(toMm)))]
    : [];
  const relief = keep(
    api.CrossSection.union([...frame.shapes.map(shape), ...strokes]),
  );
  if (frame.base.length)
    return {
      relief,
      plate: keep(api.CrossSection.union(frame.base.map(shape))),
    };
  const outer = relief
    .toPolygons()
    .filter((ring) => signedArea(ring) > 0);
  const filled = keep(api.CrossSection.nonZero(outer));
  let plate = keep(filled.offset(baseMargin * unit, "Round", 2, 32));
  const pieces = plate.toPolygons().filter((ring) => signedArea(ring) > 0);
  if (pieces.length === 1) return { relief, plate };
  plate = keep(plate.hull());
  return {
    relief,
    plate,
    warning:
      "The frame has separate parts, so the base covers them all. Add an element with id=\"base\" to set your own outline.",
  };
}

const signedArea = (ring) =>
  ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    return sum + x * ny - nx * y;
  }, 0);

function glyphs(font, text, size, x, baseline) {
  return [...text]
    .map((character, i) =>
      textContours(
        font,
        character,
        size,
        x + font.getAdvanceWidth(text.slice(0, i), size),
        baseline,
      ),
    )
    .filter((contours) => contours.length);
}

const round = (n) => Math.round(n * 1e4) / 1e4;

function pathData(rings) {
  return rings
    .map(
      (ring) =>
        `M${ring.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`,
    )
    .join("");
}

export function svgRings(svg, id) {
  const d = svg.match(new RegExp(`id="${id}"[^>]* d="([^"]*)"`))[1];
  return d
    .split("Z")
    .filter(Boolean)
    .map((ring) =>
      ring
        .slice(1)
        .split("L")
        .map((point) => point.split(" ").map(Number)),
    );
}
