const curveSteps = 8;

export function textContours(font, text, size, x, baseline) {
  const contours = [];
  let ring = [];
  let last = [0, 0];
  const close = () => {
    if (ring.length >= 3) contours.push(ring);
    ring = [];
  };
  const curve = (points) => {
    for (let i = 1; i <= curveSteps; i++) {
      let level = points;
      const t = i / curveSteps;
      while (level.length > 1)
        level = level
          .slice(1)
          .map(([px, py], j) => [
            level[j][0] + (px - level[j][0]) * t,
            level[j][1] + (py - level[j][1]) * t,
          ]);
      ring.push(level[0]);
    }
  };
  for (const c of font.getPath(text, x, baseline, size).commands) {
    if (c.type === "M") {
      close();
      ring.push([c.x, c.y]);
    } else if (c.type === "L") ring.push([c.x, c.y]);
    else if (c.type === "Q") curve([last, [c.x1, c.y1], [c.x, c.y]]);
    else if (c.type === "C")
      curve([last, [c.x1, c.y1], [c.x2, c.y2], [c.x, c.y]]);
    else close();
    if (c.type !== "Z") last = [c.x, c.y];
  }
  close();
  return contours;
}

function wrap(line, widest) {
  const words = line.split(" ").filter(Boolean);
  let best = [line];
  for (let i = 1; i < words.length; i++) {
    const rows = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (best.length === 1 || widest(rows) < widest(best)) best = rows;
  }
  return best;
}

export const textStyle = {
  centerY: 176,
  maxWidth: 780,
  fontSize: { 1: 116, 2: 112 },
  lineHeight: 1.02,
  wrapBelow: 100,
};

export function layoutText(font, lines, style) {
  const missing = [
    ...new Set(
      [...lines.join("")].filter((c) => font.charToGlyph(c).index === 0),
    ),
  ];
  const clean = lines.map((line) =>
    [...line].filter((c) => !missing.includes(c)).join(""),
  );
  const widest = (rows) =>
    Math.max(...rows.map((row) => font.getAdvanceWidth(row, 1)));
  const rows =
    clean.length === 1 && style.maxWidth / widest(clean) < style.wrapBelow
      ? wrap(clean[0], widest)
      : clean;
  const size = Math.min(
    style.fontSize[rows.length],
    style.maxWidth / widest(rows),
  );
  const capHeight =
    (-font.getPath("H", 0, 0, 1).getBoundingBox().y1) * size;
  const pitch = size * style.lineHeight;
  const placed = rows.map((line, i) => ({
    text: line,
    x: -font.getAdvanceWidth(line, size) / 2,
    baseline:
      style.centerY + (i - (rows.length - 1) / 2) * pitch + capHeight / 2,
  }));
  return { size, capHeight, placed, missing };
}
