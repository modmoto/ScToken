const curveSteps = 12;

export function mirror(rightHalf) {
  const left = rightHalf
    .filter(([x]) => x !== 0)
    .map(([x, y]) => [-x, y])
    .reverse();
  return [...rightHalf, ...left];
}

export const mirrorX = (polygon) => polygon.map(([x, y]) => [-x, y]).reverse();

export const square = (x, y, size) => [
  [x - size / 2, y - size / 2],
  [x + size / 2, y - size / 2],
  [x + size / 2, y + size / 2],
  [x - size / 2, y + size / 2],
];

function clip(polygon, value, limit) {
  const result = [];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    const va = value(a) - limit;
    const vb = value(b) - limit;
    if (va <= 0) result.push(a);
    if (va * vb < 0) {
      const t = va / (va - vb);
      result.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  });
  return result;
}

export function slats(polygon, value, centers, gap) {
  const limits = [
    -Infinity,
    ...centers.flatMap((c) => [c - gap / 2, c + gap / 2]),
    Infinity,
  ];
  const pieces = [];
  for (let i = 0; i < limits.length; i += 2) {
    let piece = polygon;
    if (Number.isFinite(limits[i]))
      piece = clip(piece, (p) => -value(p), -limits[i]);
    if (Number.isFinite(limits[i + 1]))
      piece = clip(piece, value, limits[i + 1]);
    if (piece.length >= 3) pieces.push(piece);
  }
  return pieces;
}

export function path(start, ...segments) {
  const points = [start];
  for (const segment of segments) {
    if (typeof segment[0] === "number") {
      points.push(segment);
      continue;
    }
    const [a, b, c, d] = [points.at(-1), ...segment];
    for (let i = 1; i <= curveSteps; i++) {
      const t = i / curveSteps;
      const u = 1 - t;
      points.push(
        [0, 1].map(
          (k) =>
            u * u * u * a[k] +
            3 * u * u * t * b[k] +
            3 * u * t * t * c[k] +
            t * t * t * d[k],
        ),
      );
    }
  }
  return points;
}

export const ellipse = (x, y, rx, ry = rx) =>
  Array.from({ length: 32 }, (_, i) => [
    x + rx * Math.cos((i * Math.PI) / 16),
    y + ry * Math.sin((i * Math.PI) / 16),
  ]);

export const diamond = (x, y, rx, ry) => [
  [x, y - ry],
  [x + rx, y],
  [x, y + ry],
  [x - rx, y],
];

export const pairs = (polygons) =>
  polygons.flatMap((polygon) => [polygon, mirrorX(polygon)]);
