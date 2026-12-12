import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "manifold-3d";
import * as opentype from "opentype.js";
const parse = opentype.parse ?? opentype.default.parse;
import { createTokenSvg, defaults, svgRings } from "../src/token.js";
import { extrudeSvg } from "../src/geometry.js";
import { fileName, toStl } from "../src/stl.js";
import { defaultTokens } from "../src/tokens.js";

const api = await Module();
api.setup();
const file = readFileSync(
  new URL(
    "../node_modules/@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff",
    import.meta.url,
  ),
);
const font = parse(new Uint8Array(file).buffer);

function build(options) {
  const p = { ...defaults, ...options };
  const { svg, warnings } = createTokenSvg(api, font, p);
  return { svg, warnings, mesh: extrudeSvg(api, svg, p) };
}

function assertWatertight(stl) {
  const view = new DataView(stl.buffer);
  const triangles = view.getUint32(80, true);
  const edges = new Map();
  for (let t = 0; t < triangles; t++) {
    const corners = [0, 1, 2].map((v) =>
      [0, 1, 2]
        .map((axis) =>
          view.getFloat32(84 + t * 50 + 12 + v * 12 + axis * 4, true),
        )
        .join(","),
    );
    assert.equal(new Set(corners).size, 3, "degenerate triangle");
    corners.forEach((a, i) => {
      const edge = `${a}>${corners[(i + 1) % 3]}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    });
  }
  for (const [edge, count] of edges) {
    assert.equal(count, 1, "edge used twice in the same direction");
    assert.equal(edges.get(edge.split(">").reverse().join(">")), 1, "open edge");
  }
}

const texts = [
  ["Siege Mode"],
  ["Ägypten ß & Qjg @#%"],
  ["A very long token name that has to shrink", "second line"],
];

const cases = [
  ...defaultTokens,
  ...["terran", "zerg", "protoss"].flatMap((faction) =>
    texts.flatMap((lines) =>
      [true, false].flatMap((arrow) =>
        [30, 40, 100].map((width) => ({ faction, lines, arrow, width })),
      ),
    ),
  ),
];

test("generates watertight meshes with the requested size", async (t) => {
  for (const token of cases) {
    const p = { ...defaults, ...token };
    const name = `${p.faction}: ${p.lines.join(" / ")}, ${p.width} mm, arrow ${p.arrow}`;
    await t.test(name, () => {
      const { mesh } = build(p);
      assertWatertight(toStl(mesh));
      const { min, max } = mesh.bounds;
      assert.ok(Math.abs(max[0] - min[0] - p.width) < 0.01);
      assert.ok(Math.abs(max[2] - p.base - p.relief) < 1e-6);
    });
  }
});

test("uses only the two relief levels", () => {
  const { mesh } = build(defaultTokens[0]);
  const levels = new Set();
  for (let i = 2; i < mesh.positions.length; i += 3)
    levels.add(mesh.positions[i].toFixed(3));
  assert.deepEqual([...levels].sort(), ["0.000", "1.200", "1.800"]);
});

test("relief stays on the base plate and text stays inside the frame", () => {
  const { svg } = build({ lines: texts.at(-1) });
  const [x, y, w, h] = svg.match(/viewBox="([^"]*)"/)[1].split(" ").map(Number);
  for (const [px, py] of svgRings(svg, "relief").flat()) {
    assert.ok(px > x && px < x + w);
    assert.ok(py > y && py < y + h);
  }
});

test("the arrow makes the token taller", () => {
  const height = (arrow) => {
    const { min, max } = build({ ...defaultTokens[0], arrow }).mesh.bounds;
    return max[1] - min[1];
  };
  assert.ok(height(true) - height(false) > 8);
});

test("rejects empty text and reports unsupported characters", () => {
  assert.throws(() => build({ lines: ["  "] }), /enter a text/);
  assert.match(build({ lines: ["Stim 漢"] }).warnings[0], /漢/);
});

test("builds readable file names", () => {
  assert.equal(
    fileName(
      { faction: "terran", lines: ["Precision (2)", "Move (+2)"] },
      "stl",
    ),
    "sc-token-terran-precision-2-move-plus2.stl",
  );
});
