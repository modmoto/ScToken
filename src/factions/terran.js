import { ellipse, mirror, mirrorX, pairs, slats } from "../shapes.js";

const half = 490;
const height = 360;
const outlineArrow = [
  [0, -218],
  [184, -60],
  [184, -46],
  [102, -46],
  [102, 0],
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
  [145, 328],
  [121, 304],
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
  const socket = (side) =>
    Array.from({ length: 13 }, (_, i) => {
      const angle = ((i * 17 - 102) * Math.PI) / 540;
      return [
        side * (106 - 26 * Math.cos(angle)),
        height - 31 + 26 * Math.sin(angle),
      ];
    });
  const bottom = [
    ...socket(1),
    [106, height - inner],
    [-106, height - inner],
    ...socket(-1).reverse(),
  ];
  const sides = [144, 172, 200].map((y) => [
    [-half + inner, y + 28],
    [-446, y],
    [-446, y + 16],
    [-half + inner, y + 44],
  ]);
  return [
    ...slats(mirrorX(top), slanted(31), [-277, -245, -213], 17),
    ...slats(top, slanted(31), [213, 245, 277], 17),
    ...slats(bottom, slanted(height - 31), [-32, 0, 32], 16),
    ...sides,
    ...sides.map(mirrorX),
  ];
}

const shaftDot = [83, 19];
const shaftCorner = [
  [83, -5],
  [107, 19],
  [83, 19],
];

function dots(arrow) {
  const sides = [
    [455, 35],
    [455, height - 35],
    [106, height - 31],
  ];
  return [
    ...pairs(sides.map(([x, y]) => ellipse(x, y, 8))),
    ...(arrow ? pairs([ellipse(...shaftDot, 6.5)]) : []),
  ];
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
        {
          band: outline,
          width: frameWidth,
          cuts: arrow ? pairs([shaftCorner]) : [],
        },
        { band: line, width: lineWidth },
        ...hatches(frameWidth),
        ...dots(arrow),
      ],
    };
  },
};
