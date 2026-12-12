import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { normalizeFrame } from "./custom-frame.js";

const maxBytes = 2_000_000;

const hasId = (node, id) => {
  for (let n = node; n?.getAttribute; n = n.parentNode)
    if (n.getAttribute("id") === id) return true;
  return false;
};

const points = (curvePath) =>
  curvePath.getPoints(24).map(({ x, y }) => [x, y]);

function strokeTriangles(path) {
  const triangles = [];
  for (const sub of path.subPaths) {
    const geometry = SVGLoader.pointsToStroke(
      sub.getPoints(24),
      path.userData.style,
    );
    if (!geometry) continue;
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i += 3) {
      const ring = [0, 1, 2].map((v) => [
        position.getX(i + v),
        position.getY(i + v),
      ]);
      const [a, b, c] = ring;
      const area =
        (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (area) triangles.push(area > 0 ? ring : ring.reverse());
    }
    geometry.dispose();
  }
  return triangles;
}

export function readFrameSvg(text) {
  if (text.length > maxBytes) throw new Error("The SVG is larger than 2 MB.");
  const { paths } = new SVGLoader().parse(text);
  const shapes = [];
  const strokes = [];
  const base = [];
  const textArea = [];
  for (const path of paths) {
    const { node, style } = path.userData;
    if (style.visibility === "hidden" || style.display === "none") continue;
    const filled = style.fill !== "none";
    const rings = () =>
      SVGLoader.createShapes(path).map((shape) => [
        points(shape),
        ...shape.holes.map(points),
      ]);
    if (hasId(node, "text")) textArea.push(...rings().flat());
    else if (hasId(node, "base")) base.push(...rings());
    else {
      if (filled) shapes.push(...rings());
      if (style.stroke && style.stroke !== "none")
        strokes.push(...strokeTriangles(path));
    }
  }
  return normalizeFrame({ shapes, strokes, base, textArea });
}
