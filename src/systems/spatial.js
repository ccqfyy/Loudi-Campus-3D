// Static footprints, live objects. A collision can disable a prop by changing
// its maxZ without re-indexing. Rebuild after adding or moving footprints.
export function createIndex(items, bounds, margin, cellSize = 16) {
  const columns = new Map();
  const empty = [];
  const cell = value => Math.floor(value / cellSize);
  for (const item of items) {
    const [left, bottom, right, top] = bounds(item);
    for (let x = cell(left - margin); x <= cell(right + margin); x++) {
      if (!columns.has(x)) columns.set(x, new Map());
      const column = columns.get(x);
      for (let y = cell(bottom - margin); y <= cell(top + margin); y++) {
        if (!column.has(y)) column.set(y, []);
        column.get(y).push(item);
      }
    }
  }
  // A single padded bucket avoids allocations and duplicate candidates.
  // Longer camera sweeps still use the full list.
  return (x, y, radius = 0) => radius > margin
    ? items
    : columns.get(cell(x))?.get(cell(y)) ?? empty;
}

export function indexBuildings(boxes) {
  return createIndex(boxes, ({ cx, cy, hw, hd, cos, sin }) => {
    const w = hw * Math.abs(cos) + hd * Math.abs(sin);
    const h = hw * Math.abs(sin) + hd * Math.abs(cos);
    return [cx - w, cy - h, cx + w, cy + h];
  }, 10);
}

export function indexTrees(trees) {
  return createIndex(trees, ({ x, y }) => [x, y, x, y], 10);
}

export function indexRoads(roads) {
  return createIndex(roads, ([x, y, u, v, width]) => [
    Math.min(x, u) - width, Math.min(y, v) - width,
    Math.max(x, u) + width, Math.max(y, v) + width,
  ], 3.1);
}
