import * as THREE from 'three';

export function createSkidMarks(worldGrp) {
  // Persistent fading tire skid marks (Single InstancedMesh -> 1 Draw Call max)
  const SKID_POOL_MAX = 180;
  const skidGeo = new THREE.PlaneGeometry(0.15, 0.56);
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x17191e, transparent: true, opacity: 0.44, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2,
  });
  const skidIM = new THREE.InstancedMesh(skidGeo, skidMat, SKID_POOL_MAX);
  skidIM.userData.noBatch = true;
  skidIM.frustumCulled = false;
  skidIM.visible = false;
  const _skidDummy = new THREE.Object3D();
  const _skidZeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const skidPool = [];
  let skidHead = 0, skidActiveCount = 0;
  for (let i = 0; i < SKID_POOL_MAX; i++) {
    skidIM.setMatrixAt(i, _skidZeroM);
    skidPool.push({ x: 0, y: 0, z: 0, yaw: 0, slope: 0, life: 0, maxLife: 14.0 });
  }
  skidIM.instanceMatrix.needsUpdate = true;
  worldGrp.add(skidIM);
  function spawnSkidMark(x, y, z, moveYaw, slope, intensity) {
    const idx = skidHead;
    skidHead = (skidHead + 1) % SKID_POOL_MAX;
    const slot = skidPool[idx];
    slot.x = x; slot.y = y; slot.z = z; slot.yaw = moveYaw; slot.slope = slope;
    slot.life = slot.maxLife;
    _skidDummy.position.set(x, z + 0.042, -y);
    _skidDummy.rotation.order = "YXZ";
    _skidDummy.rotation.set(slope, moveYaw, 0);
    _skidDummy.scale.set(0.85 + intensity * 0.35, 1, 1);
    _skidDummy.updateMatrix();
    skidIM.setMatrixAt(idx, _skidDummy.matrix);
    skidIM.instanceMatrix.needsUpdate = true;
    skidIM.visible = true;
  }
  function updateSkidMarks(dt) {
    let active = 0, dirty = false;
    for (let i = 0; i < SKID_POOL_MAX; i++) {
      const s = skidPool[i];
      if (s.life > 0) {
        s.life -= dt;
        if (s.life <= 0) {
          s.life = 0;
          skidIM.setMatrixAt(i, _skidZeroM);
          dirty = true;
        } else {
          if (s.life < 2.5) {
            const k = Math.max(0.05, s.life / 2.5);
            _skidDummy.position.set(s.x, s.z + 0.042, -s.y);
            _skidDummy.rotation.order = "YXZ";
            _skidDummy.rotation.set(s.slope, s.yaw, 0);
            _skidDummy.scale.set(k, 1, k);
            _skidDummy.updateMatrix();
            skidIM.setMatrixAt(i, _skidDummy.matrix);
            dirty = true;
          }
          active++;
        }
      }
    }
    if (dirty) skidIM.instanceMatrix.needsUpdate = true;
    skidIM.visible = active > 0;
    skidActiveCount = active;
  }

  return { spawnSkidMark, updateSkidMarks, get count() { return skidActiveCount; } };
}

export function createWheelWake(worldGrp, runtime) {
  // =========================================================================
  // 车轮尾迹粒子池 (单 InstancedMesh = 1 Draw Call；「流畅」档关闭)
  // 晴天：微尘 + 春季零星落樱；细雨：积水微细水花飞溅
  // =========================================================================
  const WAKE_POOL_MAX = 140;
  const wakeGeo = new THREE.OctahedronGeometry(0.052, 0);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const wakeIM = new THREE.InstancedMesh(wakeGeo, wakeMat, WAKE_POOL_MAX);
  wakeIM.userData.noBatch = true;
  wakeIM.frustumCulled = false;
  wakeIM.castShadow = false;
  wakeIM.receiveShadow = false;
  const _wakeZeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const _wakeDummy = new THREE.Object3D();
  const _wakeCol = new THREE.Color();
  const wakePool = [];
  for (let i = 0; i < WAKE_POOL_MAX; i++) {
    wakeIM.setMatrixAt(i, _wakeZeroM);
    wakeIM.setColorAt(i, _wakeCol.setHex(0xd8cbb8));
    wakePool.push({
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 0.65, kind: 0, // 0=dust, 1=petal, 2=splash
      rx: 0, ry: 0, rz: 0, spin: 0, sz: 1.0,
    });
  }
  wakeIM.instanceMatrix.needsUpdate = true;
  if (wakeIM.instanceColor) wakeIM.instanceColor.needsUpdate = true;
  wakeIM.visible = false;
  worldGrp.add(wakeIM);

  let wakeHead = 0, wakeActiveCount = 0, wakeEmitAccum = 0;
  let wakeLastMode = "idle";
  function clearWakePool() {
    for (let i = 0; i < WAKE_POOL_MAX; i++) {
      wakePool[i].life = 0;
      wakeIM.setMatrixAt(i, _wakeZeroM);
    }
    wakeIM.instanceMatrix.needsUpdate = true;
    wakeIM.visible = false;
    wakeActiveCount = 0;
    wakeEmitAccum = 0;
  }
  window.__syncWakeQuality = (tier) => {
    if (tier === "low") clearWakePool();
  };

  function spawnWakeParticle(rx, ry, rz, yaw, speedMag, isRain, isSpring) {
    const idx = wakeHead;
    wakeHead = (wakeHead + 1) % WAKE_POOL_MAX;
    const pt = wakePool[idx];
    const bx = Math.sin(yaw), by = -Math.cos(yaw);
    const sx = Math.cos(yaw), sy = Math.sin(yaw);
    const latOff = (Math.random() - 0.5) * 0.24;
    pt.x = rx + sx * latOff;
    pt.y = ry + sy * latOff;
    pt.z = rz + 0.04 + Math.random() * 0.06;

    const backSpd = 0.7 + Math.min(3.4, speedMag * 0.28) * (0.65 + Math.random() * 0.6);
    const spreadLat = (Math.random() - 0.5) * (isRain ? 1.35 : 1.05);
    if (isRain) {
      pt.kind = 2; // water splash droplet
      pt.vx = bx * backSpd + sx * spreadLat;
      pt.vy = by * backSpd + sy * spreadLat;
      pt.vz = 1.45 + Math.min(2.2, speedMag * 0.18) * (0.7 + Math.random() * 0.65);
      pt.maxLife = 0.36 + Math.random() * 0.22;
      pt.sz = 0.72 + Math.random() * 0.55;
      pt.spin = (Math.random() - 0.5) * 8.0;
      _wakeCol.setHex(Math.random() > 0.45 ? 0xd8f0ff : 0xf2faff);
      wakeLastMode = "rain_splash";
    } else if (isSpring && Math.random() < 0.48) {
      pt.kind = 1; // fluttering cherry blossom petal
      pt.vx = bx * (backSpd * 0.72) + sx * (spreadLat * 1.45);
      pt.vy = by * (backSpd * 0.72) + sy * (spreadLat * 1.45);
      pt.vz = 0.85 + Math.random() * 0.95;
      pt.maxLife = 0.95 + Math.random() * 0.55;
      pt.sz = 1.05 + Math.random() * 0.45;
      pt.spin = (Math.random() - 0.5) * 7.5;
      _wakeCol.setHex(Math.random() > 0.35 ? 0xf9a8d4 : 0xfbcfe8);
      wakeLastMode = "spring_petal_dust";
    } else {
      pt.kind = 0; // fine sunlit road dust
      pt.vx = bx * (backSpd * 0.65) + sx * spreadLat;
      pt.vy = by * (backSpd * 0.65) + sy * spreadLat;
      pt.vz = 0.48 + Math.random() * 0.58;
      pt.maxLife = 0.52 + Math.random() * 0.34;
      pt.sz = 0.95 + Math.random() * 0.70;
      pt.spin = (Math.random() - 0.5) * 4.5;
      _wakeCol.setHex(Math.random() > 0.5 ? 0xd9ccb6 : 0xc7b79e);
      if (!isSpring) wakeLastMode = "clear_dust";
    }
    pt.life = pt.maxLife;
    pt.rx = Math.random() * 6.28;
    pt.ry = Math.random() * 6.28;
    pt.rz = Math.random() * 6.28;
    wakeIM.setColorAt(idx, _wakeCol);
    if (wakeIM.instanceColor) wakeIM.instanceColor.needsUpdate = true;
  }

  function updateWheelWake(dt) {
    const { player } = runtime;
    if (runtime.currentQuality === "low") {
      if (wakeIM.visible) clearWakePool();
      return;
    }
    const speedMag = Math.hypot(player.vx, player.vy);
    const isRain = (runtime.currentWeather === "rain");
    const isSpring = (runtime.currentSeason === "spring");
    if (runtime.camMode === 4 && runtime.isMounted && speedMag > 1.8) {
      const rate = (speedMag - 1.5) * (isRain ? 18.0 : 11.5) * (runtime.isDrifting ? 1.55 : 1.0);
      wakeEmitAccum = Math.min(8,wakeEmitAccum + rate * dt);
      const rx = player.x + Math.sin(player.yaw) * (runtime.activeVehicle.userData.type==='sport'?1.09:.72);
      const ry = player.y - Math.cos(player.yaw) * (runtime.activeVehicle.userData.type==='sport'?1.09:.72);
      const rz = Math.max(0, player.z) + 0.05;
      let spawned = 0;
      while (wakeEmitAccum >= 1.0 && spawned < 6) {
        wakeEmitAccum -= 1.0;
        const track=runtime.activeVehicle.userData.type==='sport'?((wakeHead%2)?.665:-.665):0;
        spawnWakeParticle(rx+track*Math.cos(player.yaw),ry+track*Math.sin(player.yaw),rz,player.yaw,speedMag,isRain,isSpring);
        spawned++;
      }
    } else {
      wakeEmitAccum = 0;
    }

    let active = 0, dirty = false;
    for (let i = 0; i < WAKE_POOL_MAX; i++) {
      const pt = wakePool[i];
      if (pt.life <= 0) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.life = 0;
        wakeIM.setMatrixAt(i, _wakeZeroM);
        dirty = true;
        continue;
      }
      const grav = pt.kind === 2 ? 7.8 : (pt.kind === 1 ? 1.15 : 1.65);
      const drag = pt.kind === 2 ? 0.96 : (pt.kind === 1 ? 0.93 : 0.91);
      const df = Math.pow(drag, dt * 60);
      pt.vx *= df; pt.vy *= df;
      pt.vz -= grav * dt;
      if (pt.kind === 1) {
        pt.vx += Math.sin(pt.life * 9.0 + i) * 0.35 * dt;
        pt.vz = Math.max(pt.vz, -0.55);
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z = Math.max(0.03, pt.z + pt.vz * dt);
      pt.rx += pt.spin * dt;
      pt.ry += pt.spin * 0.8 * dt;
      const u = pt.life / pt.maxLife;
      const fade = Math.min(1.0, u * 2.2) * Math.min(1.0, (1.0 - u) * 7.5 + 0.25);
      const sc = pt.sz * fade;
      _wakeDummy.position.set(pt.x, pt.z, -pt.y);
      _wakeDummy.rotation.set(pt.rx, pt.ry, pt.rz);
      if (pt.kind === 1) {
        _wakeDummy.scale.set(sc * 1.85, sc * 0.24, sc * 1.25);
      } else if (pt.kind === 2) {
        _wakeDummy.scale.set(sc * 0.55, sc * 1.35, sc * 0.55);
      } else {
        const puff = sc * (1.0 + (1.0 - u) * 0.75);
        _wakeDummy.scale.set(puff * 1.25, puff * 0.95, puff * 1.25);
      }
      _wakeDummy.updateMatrix();
      wakeIM.setMatrixAt(i, _wakeDummy.matrix);
      dirty = true;
      active++;
    }
    if (dirty) wakeIM.instanceMatrix.needsUpdate = true;
    wakeIM.visible = active > 0;
    wakeActiveCount = active;
  }

  return {
    updateWheelWake,
    stats: () => ({ wakeVisible: wakeIM.visible, wakeActive: wakeActiveCount, wakeMode: wakeLastMode }),
  };
}
