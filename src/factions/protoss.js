import { diamond, ellipse, mirror, pairs, path } from "../shapes.js";

const outlineArrow = path(
  [0, -238],
  [
    [28, -172],
    [92, -110],
    [188, -56],
  ],
  [
    [146, -62],
    [116, -56],
    [98, -40],
  ],
  [
    [88, -24],
    [96, -6],
    [124, 0],
  ],
);
const outlinePlain = [
  [0, 0],
  [124, 0],
];
const outlineBody = path(
  [124, 0],
  [250, 0],
  [
    [300, 0],
    [340, -14],
    [372, -48],
  ],
  [
    [378, -6],
    [404, 22],
    [428, 54],
  ],
  [
    [450, 92],
    [462, 144],
    [490, 180],
  ],
  [
    [462, 216],
    [450, 268],
    [428, 306],
  ],
  [
    [404, 338],
    [378, 366],
    [372, 408],
  ],
  [
    [340, 374],
    [300, 360],
    [250, 360],
  ],
  [0, 360],
).slice(1);

export default {
  id: "protoss",
  label: "Protoss",
  textWidth: 720,
  design({ arrow, frameWidth, lineWidth }) {
    const outline = mirror([
      ...(arrow ? outlineArrow : outlinePlain),
      ...outlineBody,
    ]);
    const bays = [
      ellipse(474, 180, 76, 66),
      ellipse(-474, 180, 76, 66),
      ellipse(0, 364, 74, 60),
      ellipse(204, 12, 94, 54),
      ellipse(-204, 12, 94, 54),
    ];
    return {
      outline,
      parts: [
        { band: outline, width: frameWidth },
        { band: outline, inset: 36, width: lineWidth, bites: bays },
        diamond(428, 180, 20, 42),
        diamond(-428, 180, 20, 42),
        diamond(0, 330, 46, 21),
        ...pairs([
          diamond(204, 40, 34, 16),
          diamond(155, 30, 10, 10),
          diamond(253, 30, 10, 10),
          ellipse(402, 72, 9),
          ellipse(402, 288, 9),
        ]),
        ...(arrow
          ? [
              diamond(0, -100, 23, 44),
              ...pairs([
                path(
                  [36, -74],
                  [
                    [46, -44],
                    [46, -8],
                    [40, 18],
                  ],
                  [
                    [62, -10],
                    [64, -46],
                    [36, -74],
                  ],
                ),
              ]),
            ]
          : []),
      ],
    };
  },
};
