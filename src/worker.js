import Module from "manifold-3d";
import wasmUrl from "manifold-3d/manifold.wasm?url";
import fontUrl from "@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff?url";
import { parse } from "opentype.js";
import { createTokenSvg } from "./token.js";
import { extrudeSvg } from "./geometry.js";

const ready = Promise.all([
  Module({ locateFile: () => wasmUrl }).then((api) => {
    api.setup();
    return api;
  }),
  fetch(fontUrl)
    .then((response) => response.arrayBuffer())
    .then((buffer) => parse(buffer)),
]);

self.onmessage = async ({ data: { id, options, svgOnly } }) => {
  try {
    const [api, font] = await ready;
    const { svg, warnings } = createTokenSvg(api, font, options);
    const mesh = svgOnly ? null : extrudeSvg(api, svg, options);
    self.postMessage(
      { id, result: { svg, warnings, ...mesh } },
      mesh ? [mesh.positions.buffer, mesh.indices.buffer] : [],
    );
  } catch (error) {
    self.postMessage({
      id,
      error: error.message || "Geometry calculation failed.",
    });
  }
};
