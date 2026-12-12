import { diamond, mirror, mirrorX } from "../shapes.js";

function smooth(start, ...segments) {
  const pts = [start];
  for (const s of segments) {
    if (typeof s[0] === "number") {
      pts.push(s);
      continue;
    }
    const [a, b, c, d] = [pts.at(-1), ...s];
    for (let i = 1; i <= 64; i++) {
      const t = i / 64,
        u = 1 - t;
      pts.push(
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
  return pts;
}

const side = [
  [250, 0],
  [
    [320, 0],
    [380, -20],
    [420, -64],
  ],
  [
    [428, 40],
    [452, 120],
    [490, 180],
  ],
  [
    [452, 240],
    [428, 320],
    [412, 424],
  ],
  [
    [376, 380],
    [320, 360],
    [250, 360],
  ],
];

const flip = (polygon) => polygon.map(([x, y]) => [x, 360 - y]).reverse();
const chevron = [
  [-90, 309],
  [-77.8, 309],
  [0, 270.1],
  [77.8, 309],
  [90, 309],
  [90, 320],
  [75.2, 320],
  [0, 282.4],
  [-75.2, 320],
  [-90, 320],
];
const gap = [
  [-88, 262],
  [88, 262],
  [88, 330],
  [-88, 330],
];
const gem = diamond(0, 330, 50, 25);

export default {
  id: "protoss",
  label: "Protoss",
  textWidth: 660,
  design({ arrow = true, frameWidth: fw, lineWidth: lw }) {
    const top = arrow
      ? [
          [0, -300],
          [118, -150],
          [70, -54],
          [
            [84, -20],
            [112, 0],
            [156, 0],
          ],
        ]
      : [
          [0, -40],
          [80, 0],
        ];
    const outline = mirror(smooth(...top, ...side, [80, 360], [0, 400]));
    const line = mirror(smooth([0, 0], ...side, [0, 360]));
    const facets = [
      [
        [23, -214],
        [67, -159],
        [40, -159],
      ],
      [
        [41, -147],
        [69, -147],
        [23, -62],
      ],
    ];
    const core = [
      [0, -240],
      [28, -153],
      [0, -22],
      [-28, -153],
    ];
    return {
      outline,
      parts: [
        { band: outline, width: fw + 2 },
        { band: line, inset: 40, width: lw, cuts: [gap, flip(gap)] },
        chevron,
        flip(chevron),
        ...(arrow ? [core, ...facets, ...facets.map(mirrorX)] : []),
        gem,
        flip(gem),
      ],
    };
  },
};
