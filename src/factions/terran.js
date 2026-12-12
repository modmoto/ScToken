import { ellipse, mirror, mirrorX, slats } from "../shapes.js";

const half = 490;
const height = 360;
const outlineArrow = [
  [0, -218],
  [184, -60],
  [184, -46],
  [102, -46],
  [102, -24],
  [126, 0],
];
const lineArrow = [
  [0, -176],
  [114, -78],
  [70, -78],
  [70, 32],
];
const lineBody = [
  [156, 32],
  [180, 56],
  [310, 56],
  [334, 32],
  [422, 32],
  [458, 68],
  [458, 115],
  [436, 137],
  [436, 223],
  [458, 245],
  [458, 292],
  [422, 328],
  [158, 328],
  [134, 304],
  [0, 304],
];

function hatches(frameWidth) {
  const inner = frameWidth - 2;
  const slanted = (mid) => ([x, y]) => x + y - mid;
  const top = [
    [138 + inner, inner],
    [352 - inner, inner],
    [306, 46],
    [184, 46],
  ];
  const bottom = [
    [-61, height - 46],
    [61, height - 46],
    [91, height - inner],
    [-91, height - inner],
  ];
  const left = [
    [-half + inner, 111],
    [-444, 141],
    [-444, 219],
    [-half + inner, 249],
  ];
  const leftPieces = slats(left, slanted(180 - 459), [-16, 16], 17);
  return [
    ...slats(mirrorX(top), slanted(32), [-277, -245, -213], 17),
    ...slats(top, slanted(32), [213, 245, 277], 17),
    ...slats(bottom, slanted(height - 31), [-32, 0, 32], 17),
    ...leftPieces,
    ...leftPieces.map(mirrorX),
  ];
}

function dots(arrow) {
  const sides = [
    [455, 35],
    [455, height - 35],
    [102, height - 35],
  ];
  if (arrow) sides.push([90, 11]);
  return sides.flatMap(([x, y]) => [ellipse(x, y, 8), ellipse(-x, y, 8)]);
}

export default {
  id: "terran",
  label: "Terran",
  design({ arrow, frameWidth, lineWidth }) {
    const outline = mirror([
      ...(arrow ? outlineArrow : [[0, 0]]),
      [half, 0],
      [half, height],
      [0, height],
    ]);
    const line = mirror([...(arrow ? lineArrow : [[0, 32]]), ...lineBody]);
    return {
      outline,
      parts: [
        { band: outline, width: frameWidth },
        { band: line, width: lineWidth },
        ...hatches(frameWidth),
        ...dots(arrow),
      ],
    };
  },
};
