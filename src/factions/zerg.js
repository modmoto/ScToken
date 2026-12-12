import { ellipse, mirror, pairs, path } from "../shapes.js";

const outlineArrow = path(
  [0, -228],
  [
    [32, -165],
    [95, -130],
    [196, -44],
  ],
  [
    [150, -70],
    [112, -66],
    [88, -50],
  ],
  [
    [84, -22],
    [100, -4],
    [130, 4],
  ],
);
const outlinePlain = path(
  [0, -4],
  [
    [50, -6],
    [95, -4],
    [130, 4],
  ],
);
const outlineBody = path(
  [130, 4],
  [
    [165, -16],
    [260, -18],
    [330, 8],
  ],
  [
    [375, 10],
    [430, -12],
    [484, -46],
  ],
  [
    [468, -10],
    [462, 30],
    [474, 72],
  ],
  [
    [446, 92],
    [440, 124],
    [458, 144],
  ],
  [
    [470, 154],
    [482, 164],
    [490, 182],
  ],
  [
    [482, 196],
    [470, 208],
    [458, 216],
  ],
  [
    [440, 236],
    [446, 268],
    [474, 290],
  ],
  [
    [462, 330],
    [468, 370],
    [484, 406],
  ],
  [
    [430, 372],
    [375, 352],
    [330, 354],
  ],
  [
    [260, 380],
    [165, 378],
    [125, 356],
  ],
  [
    [90, 374],
    [40, 376],
    [0, 368],
  ],
).slice(1);

const fang = (x, top, length, lean) =>
  path(
    [x - 17, top],
    [x + 17, top],
    [
      [x + 16, top + length * 0.45],
      [x + 8 + lean * 0.6, top + length * 0.75],
      [x + lean + 5, top + length],
    ],
    [x + lean - 5, top + length],
    [
      [x + lean * 0.4 - 12, top + length * 0.7],
      [x - 16, top + length * 0.4],
      [x - 17, top],
    ],
  );

export default {
  id: "zerg",
  label: "Zerg",
  textWidth: 750,
  design({ arrow, frameWidth, lineWidth }) {
    const outline = mirror([
      ...(arrow ? outlineArrow : outlinePlain),
      ...outlineBody,
    ]);
    const bays = [
      ellipse(228, 6, 92, 62),
      ellipse(-228, 6, 92, 62),
      ellipse(0, 366, 100, 66),
      ellipse(470, 180, 58, 52),
      ellipse(-470, 180, 58, 52),
    ];
    return {
      outline,
      parts: [
        { band: outline, width: frameWidth + 2 },
        { band: outline, inset: 38, width: lineWidth, bites: bays },
        ...pairs([
          fang(188, 0, 48, 10),
          fang(232, -2, 54, 6),
          fang(276, 2, 46, 2),
          ellipse(448, 180, 14, 20),
          ellipse(441, 144, 9),
          ellipse(441, 216, 9),
          ellipse(44, 334, 11),
          ellipse(72, 340, 7),
          ellipse(420, 40, 13),
          ellipse(424, 318, 13),
        ]),
        ellipse(0, 331, 20, 16),
        ...(arrow
          ? [
              path(
                [0, -130],
                [
                  [8, -102],
                  [26, -90],
                  [26, -72],
                ],
                [
                  [26, -38],
                  [-26, -38],
                  [-26, -72],
                ],
                [
                  [-26, -90],
                  [-8, -102],
                  [0, -130],
                ],
              ),
            ]
          : []),
      ],
    };
  },
};
