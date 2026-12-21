import * as THREE from 'three';

export function createStamps({ worldGrp, showActionToast, putLocal, refreshStamps }, runtime) {
  // === Aesthetic Upgrade: 5-Stamp Campus Quest + Graduation Night 3D Particle Fireworks ===
  const STAMPS = {
    gate:    { name: "南门初见", hint: "南大门广场", done: false },
    rotunda: { name: "综合楼穹顶", hint: "行政综合楼", done: false },
    gym:     { name: "体育馆空心球", hint: "在馆内投进一球", done: false },
    library: { name: "月塘来信", hint: "进馆读一封信", done: false },
    lake:    { name: "学海湖心亭", hint: "东区学海湖", done: false },
  };
  let fireworksLaunched = 0;
  const fwBursts = [];
  const fwColors = [0xffd166, 0xff6b9d, 0x38bdf8, 0x34d399, 0xfb923c, 0xc084fc];

  function spawnFireworkBurst(bx, by, bz) {
    const count = 90;
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 8 + Math.random() * 14;
      vel.push([Math.sin(phi) * Math.cos(theta) * spd, Math.cos(phi) * spd + 3.0, Math.sin(phi) * Math.sin(theta) * spd]);
      pos[i * 3] = bx; pos[i * 3 + 1] = bz; pos[i * 3 + 2] = -by;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const col = fwColors[fireworksLaunched % fwColors.length];
    const mat = new THREE.PointsMaterial({ color: col, size: 1.45, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    worldGrp.add(pts);
    fwBursts.push({ pts, geo, mat, vel, startMs: performance.now(), dur: 2.8 });
    fireworksLaunched += 1;
  }

  function launchFireworksShow() {
    // Launch 5 celebratory bursts above South Gate, Rotunda & Xuehai Lake
    const spots = [
      [260, -165, 52], [235, -140, 62], [285, -145, 58],
      [541, -56, 48],  [109, -77, 66],
    ];
    spots.forEach(([x, y, z], i) => {
      if (i === 0) spawnFireworkBurst(x, y, z);
      else setTimeout(() => spawnFireworkBurst(x, y, z), i * 260);
    });
    showActionToast("毕业季烟花已绽放，可用明信片留念");
  }

  function updateFireworks() {
    const nowMs = performance.now();
    for (let b = fwBursts.length - 1; b >= 0; b--) {
      const fw = fwBursts[b];
      const t = Math.max(0.05, (nowMs - fw.startMs) / 1000);
      if (t >= fw.dur) {
        worldGrp.remove(fw.pts);
        fw.geo.dispose(); fw.mat.dispose();
        fwBursts.splice(b, 1);
        continue;
      }
      const arr = fw.geo.attributes.position.array;
      const step = 0.032;
      for (let i = 0; i < fw.vel.length; i++) {
        fw.vel[i][1] -= 4.8 * step;
        fw.vel[i][0] *= 0.985; fw.vel[i][2] *= 0.985;
        arr[i * 3] += fw.vel[i][0] * step;
        arr[i * 3 + 1] += fw.vel[i][1] * step;
        arr[i * 3 + 2] += fw.vel[i][2] * step;
      }
      fw.geo.attributes.position.needsUpdate = true;
      fw.mat.opacity = Math.max(0, 1.0 - (t / fw.dur) * 0.95);
    }
  }

  function awardStamp(key) {
    if (!STAMPS[key] || STAMPS[key].done) return;
    STAMPS[key].done = true;
    const doneCnt = Object.values(STAMPS).filter(s => s.done).length;
    putLocal('stamp.'+key,'1');refreshStamps();
    showActionToast("收集到「"+STAMPS[key].name+"」印章  ·  "+doneCnt+"/5");
    if (doneCnt === 5) launchFireworksShow();
  }

  function checkProximityStamps() {
    if (!STAMPS.gate.done && Math.hypot(runtime.player.x - 260, runtime.player.y + 187) < 34) awardStamp("gate");
    if (!STAMPS.rotunda.done && Math.hypot(runtime.player.x - 109, runtime.player.y + 77) < 42) awardStamp("rotunda");
    if (!document.body.classList.contains("spring-posting") && !STAMPS.lake.done && Math.hypot(runtime.player.x - 541, runtime.player.y + 56) < 48) awardStamp("lake");
  }

  function renderStampPopover() {
    const listEl = document.getElementById("sp-list");
    const titleEl = document.getElementById("sp-title");
    if (!listEl || !titleEl) return;
    const entries = Object.values(STAMPS);
    const doneCnt = entries.filter(s => s.done).length;
    titleEl.textContent = `🏮 校园寻迹印章 (${doneCnt}/5)`;
    listEl.innerHTML = entries.map(s =>
      `<li class="sp-item${s.done ? ' done' : ''}"><span>${s.done ? '✅' : '⬜'} ${s.name}</span><span class="sp-hint">${s.done ? '已点亮' : s.hint}</span></li>`
    ).join("");
  }
  function toggleStampPopover(e) {
    if (e) e.stopPropagation();
    const pop = document.getElementById("stamp-popover");
    if (!pop) return;
    renderStampPopover();
    pop.classList.toggle("open");
  }
  renderStampPopover();
  document.getElementById("btn-fireworks").addEventListener("click", launchFireworksShow);
  document.getElementById("stamp-pill").addEventListener("click", toggleStampPopover);
  const spCloseBtn = document.getElementById("sp-close");
  if (spCloseBtn) spCloseBtn.addEventListener("click", () => document.getElementById("stamp-popover").classList.remove("open"));
  document.addEventListener("click", (e) => {
    const pop = document.getElementById("stamp-popover");
    if (pop && pop.classList.contains("open") && !pop.contains(e.target) && e.target.id !== "stamp-pill") {
      pop.classList.remove("open");
    }
  });

  return {
    STAMPS, awardStamp, checkProximityStamps, renderStampPopover,
    updateFireworks, launchFireworksShow,
    stats: () => ({ fireworksLaunched, activeFireworks: fwBursts.length }),
  };
}
