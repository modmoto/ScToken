export function createEngine() {
  const worker = new Worker(new URL("./worker.js", import.meta.url), {
    type: "module",
  });
  const pending = new Map();
  let nextId = 0;
  let failure;
  worker.onmessage = ({ data }) => {
    const request = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) request.reject(new Error(data.error));
    else request.resolve(data.result);
  };
  worker.onerror = () => {
    failure = new Error(
      "Could not load the geometry engine. Please reload the page.",
    );
    for (const { reject } of pending.values()) reject(failure);
    pending.clear();
  };
  return (options, { svgOnly = false } = {}) =>
    new Promise((resolve, reject) => {
      if (failure) return reject(failure);
      pending.set(++nextId, { resolve, reject });
      worker.postMessage({ id: nextId, options, svgOnly });
    });
}
