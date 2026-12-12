import { svgRings } from "./token.js";

export function extrudeSvg(api, svg, { base, relief }) {
  const owned = [];
  const keep = (value) => (owned.push(value), value);
  try {
    const box = svg.match(/viewBox="([^"]*)"/)[1].split(" ").map(Number);
    const center = [box[0] + box[2] / 2, box[1] + box[3] / 2];
    const section = (id) => {
      const rings = svgRings(svg, id).map((ring) =>
        ring.map(([x, y]) => [x - center[0], center[1] - y]),
      );
      return keep(api.CrossSection.nonZero(rings));
    };
    const plate = keep(section("base").extrude(base));
    const raised = keep(section("relief").extrude(relief));
    const result = keep(
      api.Manifold.union([plate, keep(raised.translate([0, 0, base]))]),
    );
    if (
      result.status() !== "NoError" ||
      result.isEmpty() ||
      result.volume() <= 0
    )
      throw new Error("Could not create a closed solid for this token.");
    const mesh = result.getMesh();
    const positions = new Float32Array(mesh.numVert * 3);
    for (let i = 0; i < mesh.numVert; i++)
      positions.set(
        mesh.vertProperties.subarray(i * mesh.numProp, i * mesh.numProp + 3),
        i * 3,
      );
    return {
      positions,
      indices: new Uint32Array(mesh.triVerts),
      volume: result.volume(),
      bounds: result.boundingBox(),
    };
  } finally {
    for (let i = owned.length - 1; i >= 0; i--) owned[i].delete();
  }
}
