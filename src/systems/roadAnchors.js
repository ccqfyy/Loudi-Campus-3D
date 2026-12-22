// The road graph supplies respawn positions and headings. The route solver
// works on a separate grid so it can also cross plazas and walkways.
export function createRoadAnchors(DATA, hitsCollider) {
  const navNodes = [];
  const navAdj = [];

  function getOrAddNode(x, y) {
    for (let i = 0; i < navNodes.length; i++) {
      if (Math.hypot(navNodes[i].x - x, navNodes[i].y - y) < 8.5) return i;
    }
    const id = navNodes.length;
    navNodes.push({ x, y });
    navAdj.push([]);
    return id;
  }
  function link(a, b) {
    if (a === b) return;
    const d = Math.hypot(navNodes[a].x - navNodes[b].x, navNodes[a].y - navNodes[b].y);
    if (d < 0.5) return;
    if (!navAdj[a].some(e => e.to === b)) navAdj[a].push({ to: b, w: d });
    if (!navAdj[b].some(e => e.to === a)) navAdj[b].push({ to: a, w: d });
  }
  const allRoads = [
    {
      pts: [
        [276.8, -220],
        [276.8, -187],
        [279, -175],
      ],
    },
    ...(DATA.internal_roads || []),
    ...(DATA.osm_roads || []),
  ];
  allRoads.forEach(r => {
    const pts = r.pts || [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i],
        [x1, y1] = pts[i + 1];
      if (Math.min(x0, x1) > 685 || Math.max(x0, x1) < -545 || Math.min(y0, y1) > 295 || Math.max(y0, y1) < -220) continue;
      const segL = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(segL / 22));
      let prev = getOrAddNode(x0, y0);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const cur = getOrAddNode(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
        link(prev, cur);
        prev = cur;
      }
    }
  });

  function nearest(x, y) {
    let best = null;
    for (const [index, node] of navNodes.entries()) {
      const distance = Math.hypot(node.x - x, node.y - y);
      if (best && distance >= best.distance) continue;
      if (hitsCollider(node.x, node.y, 0.15)) continue;
      const edge = navAdj[index][0];
      const next = edge && navNodes[edge.to];
      const yaw = next && Math.atan2(-(next.x - node.x), next.y - node.y);
      best = { ...node, distance, yaw };
    }
    return best;
  }

  return { nearest, count: navNodes.length };
}
