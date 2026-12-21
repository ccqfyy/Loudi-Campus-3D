// Update text only when the displayed value changes. Gameplay queries (door
// entry, collisions, timed deliveries) continue to run every simulation step.
export function createRideStatus(player, landmarks, buildings) {
  const title = document.getElementById('loc-title');
  const speed = document.getElementById('speed-val');
  const boost = document.getElementById('sport-boost');
  const footprints = buildings.map(b => ({
    ...b, cos: Math.cos(b.angle || 0), sin: Math.sin(b.angle || 0),
  }));
  let x = Infinity, y = Infinity, nextUpdate = 0, location = '';

  function nearestLabel() {
    let distance = Infinity, label = '校园漫游';
    for (const point of landmarks) {
      const d = Math.hypot(x - point.x, y - point.y);
      if (d < distance && d < 50) {
        distance = d;
        label = point.name.replace('(可进馆)', '');
      }
    }
    distance = Math.min(17, distance);
    for (const b of footprints) {
      const dx = x - b.cx, dy = y - b.cy;
      const edge = Math.hypot(
        Math.max(0, Math.abs(dx * b.cos + dy * b.sin) - b.sx / 2),
        Math.max(0, Math.abs(-dx * b.sin + dy * b.cos) - b.sy / 2),
      );
      const d = Math.min(Math.hypot(x - b.ex, y - b.ey), edge + 3);
      if (d < distance) {
        distance = d;
        label = b.name;
      }
    }
    return label;
  }

  return function update(now, velocity, drifting, boosting, override, low) {
    if (boost.hidden !== !boosting) boost.hidden = !boosting;
    const moved = (x - player.x) ** 2 + (y - player.y) ** 2;
    if (now >= nextUpdate || moved > 25) {
      nextUpdate = now + (low ? 100 : 50);
      const text = (velocity * 3.6).toFixed(1) + (drifting ? ' km/h · 甩尾' : ' km/h');
      if (speed.textContent !== text) speed.textContent = text;
      if (moved >= .25) {
        x = player.x;
        y = player.y;
        location = nearestLabel();
      }
    }
    const shown = override || location;
    if (title.textContent !== shown) title.textContent = shown;
  };
}
