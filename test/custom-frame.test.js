import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "manifold-3d";
import * as opentype from "opentype.js";
import { normalizeFrame } from "../src/custom-frame.js";
import { extrudeSvg } from "../src/geometry.js";
import { createTokenSvg, defaults } from "../src/token.js";

const parse = opentype.parse ?? opentype.default.parse;
const api = await Module();
api.setup();
const file = readFileSync(
  new URL(
    "../node_modules/@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff",
    import.meta.url,
  ),
);
const font = parse(new Uint8Array(file).buffer);
const rect = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const ring = [rect(0, 0, 200, 100), rect(8, 8, 184, 84)];
const build = (frame) => {
  const options = { ...defaults, lines: ["Own"], frame };
  const { svg, warnings } = createTokenSvg(api, font, options);
  return { warnings, mesh: extrudeSvg(api, svg, options) };
};

test("builds a token with the set width from an own frame", () => {
  const frame = normalizeFrame({
    shapes: [ring],
    strokes: [],
    base: [],
    textArea: [],
  });
  const { warnings, mesh } = build(frame);
  const { min, max } = mesh.bounds;
  assert.ok(Math.abs(max[0] - min[0] - defaults.width) < 0.05);
  assert.deepEqual(warnings, []);
});

test("covers separate parts with one base and warns", () => {
  const frame = normalizeFrame({
    shapes: [[rect(0, 0, 20, 100)], [rect(180, 0, 20, 100)]],
    strokes: [],
    base: [],
    textArea: [],
  });
  assert.equal(build(frame).warnings.length, 1);
});

test("rejects an SVG without shapes", () => {
  assert.throws(() =>
    normalizeFrame({ shapes: [], strokes: [], base: [], textArea: [] }),
  );
});
