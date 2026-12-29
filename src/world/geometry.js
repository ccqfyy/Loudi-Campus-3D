function pointInPoly2D(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi)) inside = !inside;
  }
  return inside;
}

export function distanceToSegment(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / lengthSq)) : 0;
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

function distToPolyEdge(x, y, poly) {
  let minD = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
    const d = distanceToSegment(x, y, p0[0], p0[1], p1[0], p1[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

export { pointInPoly2D, distToPolyEdge };
