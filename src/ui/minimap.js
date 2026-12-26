export function paintMinimap({ DATA, minimapBuildings, lakePts, mmStaticCanvas, structures }) {
  (function buildStaticMinimap() {
    const ctx = mmStaticCanvas.getContext("2d");
    const w = mmStaticCanvas.width, h = mmStaticCanvas.height;
    const sx = x => (x + 580) / 1320 * w;
    const sy = y => (340 - y) / 590 * h;
    const sLen = d => (d / 1320) * w;

    ctx.fillStyle = "#0b1322";
    ctx.fillRect(0, 0, w, h);

    // Campus green boundary
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.8;
    ctx.fillStyle = "rgba(22, 101, 52, 0.34)";
    ctx.beginPath();
    DATA.boundary.forEach(([x, y], i) => i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y)));
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // OSM Peripheral Roads
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    DATA.osm_roads.forEach(r => {
      ctx.strokeStyle = "rgba(100, 116, 139, 0.72)";
      ctx.lineWidth = Math.max(2, sLen(r.w));
      ctx.beginPath();
      r.pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y)));
      ctx.stroke();
    });

    // Internal Campus Roads
    DATA.internal_roads.forEach(r => {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.85)";
      ctx.lineWidth = Math.max(1.5, sLen(r.w));
      ctx.beginPath();
      r.pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y)));
      ctx.stroke();
    });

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
    ctx.beginPath();
    lakePts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y)));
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
  })();
}
