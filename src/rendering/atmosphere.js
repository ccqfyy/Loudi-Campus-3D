import * as THREE from 'three';

export const SEASON_META = {
  spring: { cn: "春 · 樱雨", full: "春 · 樱雨与新樟", grass: 0x628e48, camphor: 0x4b8a32, ginkgo: 0x629e3a, zenith: 0x2d78c9, sky: 0xaad4f5, fog: 0xc8e1f4, fogD: 0.00105, pCol: 0xf9a8d4, pShow: true },
  summer: { cn: "夏 · 浓荫", full: "夏 · 浓荫与骤雨", grass: 0x467330, camphor: 0x285c1d, ginkgo: 0x326e22, zenith: 0x1b66bd, sky: 0x8cc8f2, fog: 0xb6dbf2, fogD: 0.00095, pCol: 0x86efac, pShow: false },
  autumn: { cn: "秋 · 金桂", full: "秋 · 金桂与银杏", grass: 0x798038, camphor: 0x315c22, ginkgo: 0xf5ab20, zenith: 0x2f68a8, sky: 0xb8cfe0, fog: 0xdfd3be, fogD: 0.00110, pCol: 0xfbbf24, pShow: true },
  winter: { cn: "冬 · 清雾", full: "冬 · 清雾与暖阳", grass: 0x666d46, camphor: 0x2c5224, ginkgo: 0x6e543a, zenith: 0x4e6c8a, sky: 0xc8d4df, fog: 0xcdd8e3, fogD: 0.00190, pCol: 0xe2e8f0, pShow: false },
};

export function createAtmosphere({
  renderer, scene, skyDome, lighting, sunOffsetVec, scheduleReflection, hemiLight, setSunCascades,
  updateSunShadowFollow, M, lotusGrp, windFlagMat, glowPointsMat, glowPoints, updateGodRaysOrient,
  ginkgoCanopies, cherryCanopies, pMat, particleSys, csMat, grassUniforms,
}, runtime) {
  function syncCloudShadowUniforms() {
    if (!M.roadPuddleUniforms || !skyDome || !skyDome.uniforms) return;
    const weatherFactor = runtime.currentWeather === "clear" ? 1.0 : (runtime.currentWeather === "mist" ? 0.16 : 0.0);
    const sunElev = skyDome.uniforms.uSunDir ? skyDome.uniforms.uSunDir.value.y : 0.5;
    const sunElevFactor = Math.max(0.0, Math.min(1.0, (sunElev - 0.08) / 0.26));
    const nightFade = 1.0 - (skyDome.uniforms.uNightMix ? skyDome.uniforms.uNightMix.value : 0.0);
    M.roadPuddleUniforms.uCloudShadowAmp.value = +(weatherFactor * sunElevFactor * nightFade).toFixed(4);
    if (skyDome.uniforms.uCloudCover) {
      M.roadPuddleUniforms.uCloudCover.value = skyDome.uniforms.uCloudCover.value;
    }
  }

  const _atmoTmpC1 = new THREE.Color(), _atmoTmpC2 = new THREE.Color();
  const _atmoZenith = new THREE.Color(), _atmoHorizon = new THREE.Color(), _atmoGlow = new THREE.Color();
  const _atmoFog = new THREE.Color(), _atmoSun = new THREE.Color(), _atmoWaterSky = new THREE.Color();
  let lastAtmoSnapshot = { phaseLabel: "上午通透", nightMix: 0, duskMix: 0, sunElevDeg: 30, lampIntensity: 0 };

  function samplePhysicalAtmo(hour, sm, season) {
    // 7 continuous physical solar-elevation & twilight keyframes (07:30 Dawn -> 09:30 Morning -> 13:00 Midday -> 16:30 Amber -> 18:00 Sunset -> 19:05 Blue Hour -> 21:00+ Night)
    const sunDayHex = season === "autumn" ? 0xffe4bd : 0xfff6e8;
    const sunIntScale = season === "winter" ? 0.80 : 1.0;
    const frames = [
      { h: 7.50,  label: "清晨冷金", zenith: 0x4b74a8, horizon: 0xf0cba4, glow: 0xffd699, fog: 0xd8ccb8, fogMul: 1.15, sun: 0xffd096, sunI: 1.18 * sunIntScale, hemi: 0.58, night: 0.04, dusk: 0.56, lamp: 0.35, glassLit: 0.14, glassWin: 0.04, waterSky: 0xe6c8a8 },
      { h: 9.50,  label: "上午通透", zenith: sm.zenith, horizon: sm.sky, glow: 0xffe9be, fog: sm.fog, fogMul: 1.00, sun: sunDayHex, sunI: 1.92 * sunIntScale, hemi: 0.72, night: 0.00, dusk: 0.00, lamp: 0.00, glassLit: 0.00, glassWin: 0.00, waterSky: sm.sky },
      { h: 13.00, label: "正午明亮", zenith: sm.zenith, horizon: sm.sky, glow: 0xfff3d4, fog: sm.fog, fogMul: 0.94, sun: 0xfffaf0, sunI: 2.08 * sunIntScale, hemi: 0.76, night: 0.00, dusk: 0.00, lamp: 0.00, glassLit: 0.00, glassWin: 0.00, waterSky: sm.sky },
      { h: 16.50, label: "午后琥珀", zenith: 0x3b6ca8, horizon: 0xe8cda6, glow: 0xffcc80, fog: 0xd8c6ad, fogMul: 1.04, sun: 0xffdaa4, sunI: 1.70 * sunIntScale, hemi: 0.66, night: 0.02, dusk: 0.34, lamp: 0.08, glassLit: 0.06, glassWin: 0.02, waterSky: 0xe2c49e },
      { h: 18.00, label: "晚霞绯红", zenith: 0x284378, horizon: 0xe88b62, glow: 0xff9442, fog: 0xc9866e, fogMul: 1.20, sun: 0xffa25e, sunI: 1.28 * sunIntScale, hemi: 0.56, night: 0.22, dusk: 1.00, lamp: 1.60, glassLit: 0.68, glassWin: 0.14, waterSky: 0xe08d67 },
      { h: 19.05, label: "蓝调时刻", zenith: 0x0e1d44, horizon: 0x29467a, glow: 0x74629a, fog: 0x1e325c, fogMul: 1.48, sun: 0x6b8cc7, sunI: 0.46, hemi: 0.48, night: 0.72, dusk: 0.42, lamp: 2.55, glassLit: 0.88, glassWin: 0.08, waterSky: 0x2a4576 },
      { h: 21.00, label: "深夜月光", zenith: 0x060b18, horizon: 0x13203d, glow: 0x4c6896, fog: 0x0e182e, fogMul: 1.72, sun: 0x7c93b8, sunI: 0.24, hemi: 0.40, night: 1.00, dusk: 0.00, lamp: 3.10, glassLit: 0.96, glassWin: 0.04, waterSky: 0x13203d },
      { h: 23.00, label: "深夜月光", zenith: 0x060b18, horizon: 0x13203d, glow: 0x4c6896, fog: 0x0e182e, fogMul: 1.72, sun: 0x7c93b8, sunI: 0.24, hemi: 0.40, night: 1.00, dusk: 0.00, lamp: 3.10, glassLit: 0.96, glassWin: 0.04, waterSky: 0x13203d },
    ];
    const h = Math.max(frames[0].h, Math.min(frames[frames.length - 1].h, hour));
    let i = 0;
    while (i < frames.length - 2 && h > frames[i + 1].h) i++;
    const a = frames[i], b = frames[i + 1];
    const rawT = (b.h > a.h) ? (h - a.h) / (b.h - a.h) : 0;
    const t = rawT * rawT * (3 - 2 * rawT); // Hermite smoothstep for C1-continuous transitions
    const lerp = (x, y) => x + (y - x) * t;
    const lerpCol = (out, hexA, hexB) => out.copy(_atmoTmpC1.setHex(hexA)).lerp(_atmoTmpC2.setHex(hexB), t);

    lerpCol(_atmoZenith, a.zenith, b.zenith);
    lerpCol(_atmoHorizon, a.horizon, b.horizon);
    lerpCol(_atmoGlow, a.glow, b.glow);
    lerpCol(_atmoFog, a.fog, b.fog);
    lerpCol(_atmoSun, a.sun, b.sun);
    lerpCol(_atmoWaterSky, a.waterSky, b.waterSky);

    return {
      label: rawT < 0.5 ? a.label : b.label,
      zenith: _atmoZenith,
      horizon: _atmoHorizon,
      glow: _atmoGlow,
      fog: _atmoFog,
      fogDensity: Math.min(0.0022, sm.fogD * lerp(a.fogMul, b.fogMul)),
      sun: _atmoSun,
      sunI: lerp(a.sunI, b.sunI),
      hemi: lerp(a.hemi, b.hemi),
      nightMix: lerp(a.night, b.night),
      duskMix: lerp(a.dusk, b.dusk),
      lamp: lerp(a.lamp, b.lamp),
      glassLit: lerp(a.glassLit, b.glassLit),
      glassWin: lerp(a.glassWin, b.glassWin),
      waterSky: _atmoWaterSky,
    };
  }

  function updateAtmosphere() {
    const sm = SEASON_META[runtime.currentSeason];
    M.grass.color.setHex(sm.grass);
    if (typeof window.__syncGrassSeason === 'function') window.__syncGrassSeason(runtime.currentSeason, sm.fog, sm.fogD);
    M.camphorLeaf.color.setHex(sm.camphor);
    M.ginkgoLeaf.color.setHex(sm.ginkgo);
    if (M.osmanthusLeaf) M.osmanthusLeaf.color.setHex(runtime.currentSeason === 'autumn' ? 0xc89b2b : sm.camphor);
    if (M.metasequoiaLeaf) M.metasequoiaLeaf.color.setHex(runtime.currentSeason === 'autumn' ? 0xb84a22 : (runtime.currentSeason === 'winter' ? 0x8a5232 : (runtime.currentSeason === 'spring' ? 0x52963c : 0x36722c)));
    ginkgoCanopies.forEach(c => c.visible = (runtime.currentSeason !== "winter"));
    cherryCanopies.forEach(c => c.visible = (runtime.currentSeason !== "winter"));
    const seasonMap6=runtime.currentSeason==='spring'?M.bloomMap6:M.camphorLeaf.map;
    if(M.cherryLeaf.map!==seasonMap6)M.cherryLeaf.map=seasonMap6;
    M.cherryLeaf.color.setHex(runtime.currentSeason === "spring" ? 0xf7b2c4 : (runtime.currentSeason === "autumn" ? 0xb84822 : 0x397528));
    lotusGrp.visible = (runtime.currentSeason !== "winter");
    particleSys.visible = sm.pShow;
    pMat.color.setHex(sm.pCol);

    const tDay = Math.max(0, Math.min(1, (runtime.currentHour - 6.0) / 13.0));
    const elev = Math.sin(tDay * Math.PI) * (runtime.currentSeason === "summer" ? 1.15 : (runtime.currentSeason === "winter" ? 0.52 : 0.85));
    const az = 1.39 - tDay * 2.78;

    const sx = Math.sin(az) * Math.cos(elev) * 260;
    const sy = Math.max(12, Math.sin(elev) * 260);
    const sz = Math.cos(az) * Math.cos(elev) * 260;
    sunOffsetVec.set(sx, sy, sz);
    updateSunShadowFollow();
    skyDome.uniforms.uSunDir.value.set(sx, sy, sz).normalize();
    M.waterMat.uniforms.uSunDir.value.copy(skyDome.uniforms.uSunDir.value);

    // Sample continuous physical atmosphere curve
    const atmo = samplePhysicalAtmo(runtime.currentHour, sm, runtime.currentSeason);
    const rain=runtime.currentWeather==="rain", hazy=runtime.currentWeather==="mist", veil=rain?.80:(hazy?.6:0);
    const day=1-atmo.nightMix;
    const air=new THREE.Color(0x708ba2).lerp(new THREE.Color(0x0e1931),atmo.nightMix);
    if(hazy)air.lerp(new THREE.Color(0xd1d7d3),day*.79);
    atmo.horizon.lerp(air,veil);atmo.zenith.lerp(air,veil*.9);
    atmo.fog.lerp(air,veil);atmo.waterSky.lerp(air,veil);
    atmo.sunI*=1.15-veil*1.24;atmo.hemi*=.74+veil*.23;
    atmo.glow.lerp(air,veil);
    atmo.fogDensity*=hazy?5.35:(rain?2.85:.88);
    renderer.toneMappingExposure=.84+.15*atmo.nightMix+veil*.035;
    atmo.fogDensity*=1.17+veil*.35;
    grassUniforms.uFogDensity.value=atmo.fogDensity;
    hemiLight.groundColor.setHex(0x4f4940).multiplyScalar(.8);
    M.vegUniforms.uVegSSS.value=(1-veil)*(.58-.44*atmo.nightMix);
    M.camphorLeaf.color.multiplyScalar(.63);M.osmanthusLeaf.color.multiplyScalar(.70);
    M.cherryLeaf.color.multiplyScalar(.76);M.ginkgoLeaf.color.multiplyScalar(.72);
    M.grass.color.convertSRGBToLinear().multiplyScalar(1.08);
    M.grass.color.g*=.89;M.grass.color.r*=1.16;
    M.camphorLeaf.color.multiply(new THREE.Color(.69,.66,.61));M.cherryLeaf.color.multiply(runtime.currentSeason==="spring"?new THREE.Color(1.09,.90,.92):new THREE.Color(.72,.82,.72));
    skyDome.uniforms.uVeil.value=veil;

    lastAtmoSnapshot = {
      phaseLabel: atmo.label,
      nightMix: +atmo.nightMix.toFixed(4),
      duskMix: +atmo.duskMix.toFixed(4),
      sunElevDeg: +(Math.asin(Math.max(-1, Math.min(1, skyDome.uniforms.uSunDir.value.y))) * 180 / Math.PI).toFixed(2),
      lampIntensity: +atmo.lamp.toFixed(3),
    };

    // Apply continuous sky, water, fog, directional sun & streetlight transitions
    skyDome.uniforms.uZenithColor.value.copy(atmo.zenith);
    skyDome.uniforms.uHorizonColor.value.copy(atmo.horizon);
    skyDome.uniforms.uSunGlowColor.value.copy(atmo.glow);
    skyDome.uniforms.uNightMix.value = atmo.nightMix;

    M.waterMat.uniforms.uNightMix.value = atmo.nightMix;
    M.waterMat.uniforms.uSkyColor.value.copy(atmo.waterSky);
    if (M.waterMat.uniforms.uDuskMix) {
      M.waterMat.uniforms.uDuskMix.value = atmo.duskMix;
      M.waterMat.uniforms.uFogColor.value.copy(atmo.fog);
      M.waterMat.uniforms.uFogDensity.value = atmo.fogDensity;
    }

    scene.background.copy(atmo.horizon);
    scene.fog.color.copy(atmo.fog);
    scene.fog.density = atmo.fogDensity;
    setSunCascades(atmo.sunI, atmo.sun.getHex());
    // Compensate for indirect sky light when environment filtering is off.
    hemiLight.intensity = atmo.hemi * (runtime.currentQuality === 'low' ? 1.32 : 1);
    M.lampBulb.emissiveIntensity = atmo.lamp;
    M.glassLit.emissiveIntensity = atmo.glassLit;
    M.glassWin.emissiveIntensity = atmo.glassWin;

    // Sync vegetation SSS sunlight tint & Micro-Glint sunlit sparkle
    if (M.vegUniforms) {
      M.vegUniforms.uSunDir.value.copy(skyDome.uniforms.uSunDir.value);
      M.vegUniforms.uSunColor.value.copy(atmo.sun);
      if (M.cherryLeaf && M.cherryLeaf.userData.vegLocal) {
        M.cherryLeaf.userData.vegLocal.uSssTint.value.setHex(
          runtime.currentSeason === "spring" ? 0xffb8a6 : (runtime.currentSeason === "autumn" ? 0xff9248 : 0x74c64b)
        );
      }
      if (M.ginkgoLeaf && M.ginkgoLeaf.userData.vegLocal) {
        M.ginkgoLeaf.userData.vegLocal.uSssTint.value.setHex(
          runtime.currentSeason === "autumn" ? 0xffd24a : 0xa8d846
        );
      }
      if (M.metasequoiaLeaf && M.metasequoiaLeaf.userData.vegLocal) {
        M.metasequoiaLeaf.userData.vegLocal.uSssTint.value.setHex(
          runtime.currentSeason === "autumn" ? 0xf08238 : (runtime.currentSeason === "winter" ? 0xb07c4a : 0x92cf48)
        );
      }
    }
    if (M.roadPuddleUniforms && M.roadPuddleUniforms.uSunDir) {
      M.roadPuddleUniforms.uSunDir.value.copy(skyDome.uniforms.uSunDir.value);
      const clearSunFactor = (runtime.currentWeather === "clear" ? 1.0 : (runtime.currentWeather === "mist" ? 0.35 : 0.0));
      M.roadPuddleUniforms.uSunGlint.value = +(clearSunFactor * Math.max(0, 1.0 - atmo.nightMix * 1.25) * Math.min(1.0, atmo.sunI / 1.5)).toFixed(4);
    }

    if (M.imUniforms) {
      const imNight = runtime.currentHour >= 18.35 ? Math.min(1.0, (runtime.currentHour - 18.35) / 0.85) : 0.0;
      M.imUniforms.uCampusTime5.value=runtime.currentHour;M.imUniforms.uImNight.value = imNight;
      M.imUniforms.uImEnabled.value = (runtime.currentQuality === "low") ? 0.0 : 1.0;
      M.imUniforms.uImSkyTop.value.copy(atmo.zenith);
      M.imUniforms.uImSkyHor.value.copy(atmo.horizon);
      M.imUniforms.uImSunDir.value.copy(skyDome.uniforms.uSunDir.value);
      const treeHexBySeason = { spring: 0x3b7a36, summer: 0x245c2a, autumn: 0x8f6b2e, winter: 0x4c5a46 };
      M.imUniforms.uImTreeCol.value.setHex(treeHexBySeason[runtime.currentSeason] || 0x2d5e2e);
    }
    const glowAmp = Math.max(atmo.nightMix, atmo.duskMix * 0.85);
    glowPointsMat.uniforms.uOpacity.value = glowAmp * 0.92;
    glowPoints.visible = glowAmp > 0.04;

    // Tyndall volumetric god rays during Dawn (07:30-08:30) & Golden Hour Dusk (17:30-18:45)
    let godRayStr = 0.0, godRayHex = 0xffc67a;
    if (runtime.currentHour >= 7.5 && runtime.currentHour <= 8.5) {
      const t = (runtime.currentHour - 7.5) / 1.0;
      godRayStr = Math.sin(Math.min(1, t * 0.82 + 0.18) * Math.PI);
      godRayHex = 0xffd599;
    } else if (runtime.currentHour >= 17.5 && runtime.currentHour <= 18.75) {
      const t = (runtime.currentHour - 17.5) / 1.25;
      godRayStr = Math.sin(t * Math.PI);
      godRayHex = 0xff9a48;
    }
    updateGodRaysOrient(sunOffsetVec, godRayStr * lighting.qualityGodRayScale * .69 * Math.max(0,1-veil*1.4), godRayHex);
    windFlagMat.uniforms.uSunDir.value.copy(skyDome.uniforms.uSunDir.value);
    windFlagMat.uniforms.uSunCol.value.copy(atmo.sun);
    windFlagMat.uniforms.uAmbient.value = 0.58 - atmo.nightMix * 0.26;
    csMat.opacity = 0.77 - atmo.nightMix * 0.29;

    if (M.indoorReflUniforms) {
      M.indoorReflUniforms.uIndoorDayMix.value = +(1.0 - atmo.nightMix).toFixed(4);
      M.indoorReflUniforms.uSkyTint.value.copy(atmo.horizon);
    }
    syncCloudShadowUniforms();

    // Smoothly bucket PMREM environment map updates every 0.5 hour (avoids slider drag stutter)
    const envBucket = Math.round(runtime.currentHour * 2);
    const envKey = [runtime.currentSeason,runtime.currentWeather,envBucket].join("-");
    if (runtime.currentQuality !== 'low' && (!lighting.envRT || envKey !== lighting.lastEnvKey) && document.getElementById("cover").classList.contains("hidden")) {
      lighting.lastEnvKey = envKey;
      scheduleReflection(
        atmo.zenith.getHex(),
        atmo.horizon.getHex(),
        atmo.glow.getHex(),
        atmo.nightMix > 0.65 ? 0x101820 : sm.grass,
        skyDome.uniforms.uSunDir.value,
        atmo.nightMix
      );
    }

    const hh = Math.floor(runtime.currentHour), mm = Math.round((runtime.currentHour - hh) * 60);
    const tStr = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    document.getElementById("time-label").textContent = tStr;
    document.getElementById("season-cn").textContent = sm.cn;
    document.getElementById("loc-meta").textContent = `${sm.full} · ${tStr}`;
  }

  function setSeason(s) {
    if(s!=="spring"&&document.body.classList.contains("spring-posting"))return;
    runtime.currentSeason = s;
    document.querySelectorAll("[data-season]").forEach(b => b.classList.toggle("active", b.dataset.season === s));
    updateAtmosphere();
  }

  return { updateAtmosphere, syncCloudShadowUniforms, setSeason, get snapshot() { return lastAtmoSnapshot; } };
}
