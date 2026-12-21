import * as THREE from 'three';

export function createBasketball({ worldGrp, awardStamp, player }, runtime) {
  const bballGrp = new THREE.Group();
  bballGrp.userData.noBatch = true;
  const bballMat = new THREE.MeshStandardMaterial({ color: 0xe8611a, roughness: 0.55, metalness: 0.05 });
  const bballSeamMat = new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.8 });
  const bballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), bballMat);
  bballMesh.castShadow = true;
  bballGrp.add(bballMesh);
  const seam1 = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.012, 6, 24), bballSeamMat);
  const seam2 = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.012, 6, 24), bballSeamMat);
  seam2.rotation.y = Math.PI / 2;
  bballGrp.add(seam1, seam2);
  bballGrp.position.set(341.8, 0.22, -205);
  worldGrp.add(bballGrp);

  const arcDots = [];
  const arcDotGeo = new THREE.SphereGeometry(0.065, 8, 8);
  const arcDotMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.82 });
  for (let i = 0; i < 16; i++) {
    const d = new THREE.Mesh(arcDotGeo, arcDotMat);
    d.visible = false;
    worldGrp.add(d);
    arcDots.push(d);
  }

  const shootState = {
    active: false, t: 0, dur: 1.05, startMs: 0, dropStartMs: 0,
    start: [339.6, 205, 1.95], target: [345.54, 205, 3.05],
    peakZ: 4.55, willScore: true, scored: false,
    attempts: 0, made: 0, streak: 0,
    dropPhase: false, dropT: 0,
  };

  function playShootSfx(kind) {
    try {
      if (!runtime.audioCtx) runtime.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if(runtime.audioCtx.state==="suspended")runtime.audioCtx.resume();
      const now = runtime.audioCtx.currentTime;
      const osc = runtime.audioCtx.createOscillator();
      const g = runtime.audioCtx.createGain();
      if (kind === "swish") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      } else if (kind === "launch") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      } else {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      }
      osc.connect(g); g.connect(runtime.audioCtx.destination);
      osc.start(now); osc.stop(now + 0.25);
    } catch (_) {}
  }

  function refreshScoreboard(msg = "") {
    document.getElementById("sc-att").textContent = shootState.attempts;
    document.getElementById("sc-made").textContent = shootState.made;
    document.getElementById("sc-streak").textContent = shootState.streak;
    if (msg) {
      const fb = document.getElementById("shoot-feedback");
      fb.textContent = msg;
      fb.style.color = msg.includes("命中") || msg.includes("入网") ? "#34d399" : "#fb923c";
    }
  }

  function launchBasketballShot(forceScore = null) {
    shootState.attempts += 1;
    shootState.active = true;
    shootState.dropPhase = false;
    shootState.t = 0;
    shootState.dropT = 0;
    shootState.startMs = performance.now();
    shootState.dropStartMs = 0;
    shootState.scored = false;
    shootState.willScore = forceScore !== null ? !!forceScore : (shootState.attempts === 1 || Math.random() < 0.78);
    // Launch 1.5m in front of player so the orange basketball & golden arc are clearly visible in FPV
    const sx = Math.max(352, Math.min(370.0, player.x + 1.5));
    const sy = Math.max(205, Math.min(219, player.y));
    shootState.start = [sx, sy, 1.95];
    shootState.target = shootState.willScore ? [345.54, 205, 3.05] : [345.19, 205.35, 3.12];
    shootState.peakZ = 4.45 + Math.min(1.1, Math.hypot(345.54 - sx, 205 - sy) * 0.05);
    arcDots.forEach((d, idx) => {
      const u = (idx + 1) / (arcDots.length + 1);
      const ax = shootState.start[0] + (shootState.target[0] - shootState.start[0]) * u;
      const ay = shootState.start[1] + (shootState.target[1] - shootState.start[1]) * u;
      const baseZ = shootState.start[2] + (shootState.target[2] - shootState.start[2]) * u;
      const az = baseZ + 4 * (shootState.peakZ - Math.max(shootState.start[2], shootState.target[2])) * u * (1 - u);
      d.position.set(ax, az, -ay);
      d.visible = true;
    });
    playShootSfx("launch");
    refreshScoreboard("出手飞行中...");
  }

  function updateBasketball(dt) {
    if (!shootState.active) return;
    const nowMs = performance.now();
    if (!shootState.dropPhase) {
      shootState.t = Math.max(0, (nowMs - shootState.startMs) / 1000);
      const u = Math.min(1, shootState.t / shootState.dur);
      const ax = shootState.start[0] + (shootState.target[0] - shootState.start[0]) * u;
      const ay = shootState.start[1] + (shootState.target[1] - shootState.start[1]) * u;
      const baseZ = shootState.start[2] + (shootState.target[2] - shootState.start[2]) * u;
      const az = baseZ + 4 * (shootState.peakZ - Math.max(shootState.start[2], shootState.target[2])) * u * (1 - u);
      bballGrp.position.set(ax, az, -ay);
      bballGrp.rotation.z -= dt * 9.5;
      if (u >= 1) {
        shootState.dropPhase = true;
        shootState.dropT = 0;
        shootState.dropStartMs = nowMs;
        if (shootState.willScore) {
          shootState.made += 1;
          shootState.streak += 1;
          playShootSfx("swish");
          awardStamp("gym");
          refreshScoreboard(shootState.streak >= 2 ? `🔥 空心入网！${shootState.streak}连中` : "✨ 空心入网！");
        } else {
          shootState.streak = 0;
          playShootSfx("rim");
          refreshScoreboard("💥 磕筐弹出，再来一球");
        }
      }
    } else {
      shootState.dropT = Math.max(0, (nowMs - shootState.dropStartMs) / 1000);
      const t = shootState.dropT;
      if (shootState.willScore) {
        const z = Math.max(0.22, 3.05 - 0.5 * 9.8 * t * t);
        bballGrp.position.set(345.54 - t * 0.4, z, -205);
      } else {
        const z = Math.max(0.22, 3.12 + 1.4 * t - 0.5 * 9.8 * t * t);
        bballGrp.position.set(345.19 - t * 2.2, z, -(205.35 + t * 0.9));
      }
      if (t > 1.25) {
        shootState.active = false;
        arcDots.forEach(d => { d.visible = false; });
      }
    }
  }

  return { bballGrp, shootState, refreshScoreboard, launchBasketballShot, updateBasketball };
}
