const unitsPerWidth = 1000;
const baseMargin = 10;
const maxStored = 500_000;

const boundsOf = (rings) => {
  const xs = rings.flat().map(([x]) => x);
  const ys = rings.flat().map(([, y]) => y);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
};

export function normalizeFrame({ shapes, strokes, base, textArea }) {
  const relief = [...shapes.flat(), ...strokes];
  if (!relief.length)
    throw new Error("The SVG contains no filled or stroked shapes.");
  const outline = base.length ? base.flat() : relief;
  const box = boundsOf(outline);
  if (!(box.width > 0 && box.height > 0))
    throw new Error("The SVG shapes are empty.");
  const margin = base.length ? 0 : baseMargin;
  const scale = (unitsPerWidth - 2 * margin) / box.width;
  const move = ([x, y]) => [
    Math.round((x - box.minX - box.width / 2) * scale * 10) / 10,
    Math.round((y - box.minY - box.height / 2) * scale * 10) / 10,
  ];
  const ring = (r) => r.map(move);
  const height = box.height * scale;
  const area = textArea.length
    ? boundsOf(textArea.map(ring))
    : {
        minX: -300,
        maxX: 300,
        minY: -height * 0.2,
        maxY: height * 0.2,
        width: 600,
        height: height * 0.4,
      };
  const design = {
    shapes: shapes.map((s) => s.map(ring)),
    strokes: strokes.map(ring),
    base: base.map((s) => s.map(ring)),
    text: {
      x: (area.minX + area.maxX) / 2,
      y: (area.minY + area.maxY) / 2,
      width: area.width,
      height: area.height,
    },
  };
  if (JSON.stringify(design).length > maxStored)
    throw new Error("The SVG is too detailed. Please simplify its paths.");
  return design;
}

export const isFrame = (frame) =>
  Boolean(
    frame &&
      typeof frame.id === "string" &&
      frame.id.startsWith("custom-") &&
      typeof frame.name === "string" &&
      Array.isArray(frame.design?.shapes) &&
      Array.isArray(frame.design?.strokes) &&
      Array.isArray(frame.design?.base) &&
      Number.isFinite(frame.design?.text?.width),
  );
