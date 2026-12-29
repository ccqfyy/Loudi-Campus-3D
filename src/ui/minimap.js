// Canvas drawing and clicks use the same east/north bounds in campus metres.
const west = -580, north = 340, spanX = 1320, spanY = 590;

export function createMinimap({
  DATA, minimapBuildings, lakePts, structures, canvas, atlas, openPanel, teleportTo,
}, runtime) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const background = document.createElement('canvas');
  background.width = w;
  background.height = h;
  const sx = x => (x - west) / spanX * w;
  const sy = y => (north - y) / spanY * h;
  const sLen = d => d / spanX * w;
  const trail = [];
  let revision = -1, lastDraw = 0, visible = true;

  canvas.addEventListener('click', event => {
    if (runtime.job || runtime.loop727.onboard) return;
    if (atlas.hidden) return openPanel('atlas-btn');
    const rect = canvas.getBoundingClientRect();
    const x = west + (event.clientX - rect.left) / rect.width * spanX;
    const y = north - (event.clientY - rect.top) / rect.height * spanY;
    teleportTo({ id: 'map', name: `校园漫游 (${x.toFixed(0)}m, ${y.toFixed(0)}m)`, x, y, yaw: runtime.player.yaw });
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; });
    observer.observe(canvas);
  }

  function path(context, points) {
    context.beginPath();
    for (const [x, y] of points) context.lineTo(sx(x), sy(y));
  }

  function refreshBackground() {
    if (revision === structures.revision) return;
    revision = structures.revision;
    const ctx = background.getContext('2d');
    ctx.fillStyle = "#0b1322";
    ctx.fillRect(0, 0, w, h);

    // Campus green boundary
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.8;
    ctx.fillStyle = "rgba(22, 101, 52, 0.34)";
    path(ctx, DATA.boundary);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    function roads(list, color, minimum) {
      ctx.strokeStyle = color;
      for (const road of list) {
        ctx.lineWidth = Math.max(minimum, sLen(road.w));
        path(ctx, road.pts);
        ctx.stroke();
      }
    }
    roads(DATA.osm_roads, 'rgba(100, 116, 139, 0.72)', 2);
    roads(DATA.internal_roads, 'rgba(148, 163, 184, 0.85)', 1.5);

    // Cultural Fan Plaza & Palm Roundabout
    ctx.fillStyle = "rgba(203, 213, 225, 0.35)";
    ctx.fillRect(sx(200), sy(-35), sLen(120), sLen(140));
    ctx.beginPath(); ctx.arc(sx(140), sy(-135), sLen(24), 0, Math.PI * 2); ctx.fill();

    // 400m Track & Soccer Turf + West Track + Courts
    ctx.fillStyle = "#b91c1c";
    ctx.beginPath();ctx.roundRect(sx(180),sy(253),sLen(92),sLen(180),sLen(46));ctx.fill();
    ctx.fillStyle="#15803d";ctx.fillRect(sx(192),sy(215),sLen(68),sLen(104));
    ctx.save();ctx.translate(sx(-370),sy(42));ctx.rotate(.326);
    ctx.fillStyle="#b91c1c";ctx.beginPath();ctx.roundRect(-sLen(69),-sLen(25),sLen(138),sLen(50),sLen(25));ctx.fill();
    ctx.fillStyle="#15803d";ctx.fillRect(-sLen(36),-sLen(15),sLen(72),sLen(30));ctx.restore();
    ctx.fillStyle='#1d4ed8';
    for(const [x,y,w,d] of [[108,60,50,34],[103.5,135,55,32],[488.5,269,65,98]])ctx.fillRect(sx(x),sy(y),sLen(w),sLen(d));

    // Xuehai Lake Polygon & Pier
    ctx.fillStyle = "#0ea5e9";
    path(ctx, lakePts);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(sx(521),sy(-54),sLen(20),sLen(4)); ctx.beginPath();ctx.arc(sx(541),sy(-56),sLen(6),0,Math.PI*2);ctx.fill();

    // All Campus Buildings (rotated OBB footprints!)
    minimapBuildings.forEach(b => {
      ctx.save();
      ctx.translate(sx(b.cx), sy(b.cy));
      ctx.rotate(-b.rotZ);
      ctx.fillStyle = b.kind === "landmark" ? "#f87171" : (b.kind === "teaching" ? "#fb923c" : "#cbd5e1");
      ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
      ctx.lineWidth = 0.8;
      const bw = sLen(b.sx), bd = sLen(b.sy);
      if (structures.buildings.get(b.structureId)?.destroyed) {
        ctx.fillStyle = '#71675c';
        ctx.strokeStyle = '#c5a47d';
        ctx.setLineDash([2,2]);
      }
      ctx.fillRect(-bw * 0.5, -bd * 0.5, bw, bd);
      ctx.strokeRect(-bw * 0.5, -bd * 0.5, bw, bd);
      ctx.restore();
    });

    for (const owner of structures.buildings.values()) {
      if (!owner.fracture) continue;
      ctx.fillStyle = '#654b42';
      for (const p of owner.fracture.hits) {
        ctx.beginPath();
        ctx.arc(sx(p.x),sy(-p.z),Math.max(1.6,sLen(3.5)),0,Math.PI*2);
        ctx.fill();
      }
    }

    // Landmark pins
    ctx.fillStyle = "#fbbf24";
    DATA.landmarks.forEach(lm => {
      ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.0; ctx.stroke();
    });
  }

  function pin([x, y], radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw() {
    const { player, loop727, activeNavPath } = runtime;
    refreshBackground();
    ctx.drawImage(background, 0, 0);
    loop727.map(ctx, sx, sy);
    if (loop727.onboard) return;
    if (trail.length >= 2) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.2;
      path(ctx, trail);
      ctx.stroke();
    }
    if (activeNavPath.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.lineCap = ctx.lineJoin = 'round';
      path(ctx, activeNavPath);
      ctx.stroke();
      pin(activeNavPath[0], 4.5, '#10b981');
      pin(activeNavPath.at(-1), 5.2, '#f59e0b');
      ctx.restore();
    }

    // Player FOV cone + chevron
    const px = sx(player.x), py = sy(player.y);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    grad.addColorStop(0, "rgba(251, 191, 36, 0.35)");
    grad.addColorStop(1, "rgba(251, 191, 36, 0.0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 26, -Math.PI * 0.72, -Math.PI * 0.28); ctx.closePath(); ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function resetTrail(start) {
    trail.length = 0;
    if (start) trail.push([start.x, start.y]);
    lastDraw = 0;
  }

  function update(now) {
    if (runtime.loop727.onboard) return;
    const { x, y } = runtime.player, last = trail.at(-1);
    if (!last || Math.hypot(x - last[0], y - last[1]) > 2.5) {
      trail.push([x, y]);
      if (trail.length > 180) trail.shift();
    }
    if (!visible || now - lastDraw < (runtime.currentQuality === 'low' ? 150 : 80)) return;
    draw();
    lastDraw = now;
  }
  return { draw, resetTrail, update };
}
