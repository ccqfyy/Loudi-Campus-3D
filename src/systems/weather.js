import * as THREE from 'three';
import { makeGlowTexture } from '../rendering/glow.js';

export function createWeather({ scene, camera, skyDome, M, worldGrp, syncCloudShadowUniforms, updateAtmosphere }, runtime) {
  const RAIN_COUNT = 2100;
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  const rainSeeds = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = (Math.random() - 0.5) * 84;
    const ry = Math.random() * 44;
    const rz = (Math.random() - 0.5) * 110;
    rainSeeds.push([rx, ry, rz, 26 + Math.random() * 14]);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xcbe4ff, transparent: true, depthWrite:false, opacity: 0.29 });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  rainLines.frustumCulled = false;
  scene.add(rainLines);

  // Floating lakeside morning mist ribbons
  const mistTex = makeGlowTexture("rgba(236,244,252,0.52)", "rgba(218,232,246,0.22)");
  const mistSprites = [];
  [[541, -52, 2.8, 38], [585, -36, 3.2, 42], [602, -62, 2.6, 36], [538, -68, 2.4, 34], [250, -145, 3.0, 44], [332, 178, 3.2, 40]].forEach(([mx, my, mz, ms], idx) => {
    const sm = new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.0, depthWrite: false });
    const sp = new THREE.Sprite(sm); sp.visible = false;
    sp.position.set(mx, mz, -my);
    sp.scale.set(ms, ms * 0.34, 1);
    sp.userData = { bx: mx, by: my, phase: idx * 1.1 };
    worldGrp.add(sp);
    mistSprites.push(sp);
  });

  function setWeather(mode) {
    if(mode!=="rain"&&document.body.classList.contains("rain-posting"))return;
    if (!["clear", "rain", "mist"].includes(mode)) mode = "clear";
    runtime.currentWeather = mode;
    document.querySelectorAll("#weather-row .w-btn").forEach(b => b.classList.toggle("active", b.dataset.weather === mode));
    rainLines.visible = (mode === "rain");
    if (skyDome && skyDome.uniforms && skyDome.uniforms.uCloudCover) {
      skyDome.uniforms.uCloudCover.value = mode === "rain" ? 0.90 : (mode === "mist" ? 0.66 : 0.46);
    }
    // World-space FBM roughness + Rain Puddle Mask & Ripples on asphalt & plaza stone!
    const _wetVal = mode === "rain" ? 1.0 : (mode === "mist" ? 0.25 : 0.0);
    if (M.roadPuddleUniforms) {
      M.roadPuddleUniforms.uRainWet.value = _wetVal;
      if (typeof syncCloudShadowUniforms === "function") syncCloudShadowUniforms();
    }
    if (M.waterMat && M.waterMat.uniforms && M.waterMat.uniforms.uRainWet) M.waterMat.uniforms.uRainWet.value = _wetVal;
    if (M.asphalt) {
      M.asphalt.roughness = mode === "rain" ? 0.46 : 0.86;
      M.asphalt.metalness = mode === "rain" ? 0.04 : 0.03;
      M.asphalt.envMapIntensity = mode === "rain" ? .21 : 0.68;
      // Scalar surface values are uniforms. Keep compiled material programs.
    }
    if (M.plazaGranite) {
      M.plazaGranite.roughness = mode === "rain" ? 0.42 : 0.68;
      M.plazaGranite.envMapIntensity = mode === "rain" ? .36 : 0.62;

    }
    mistSprites.forEach(sp => { const op = mode === "mist" ? 0.68 : (mode === "rain" ? 0.22 : 0.0); sp.material.opacity = op; sp.visible = op > 0.01; });
    updateAtmosphere();
  }
  document.querySelectorAll("#weather-row .w-btn").forEach(b => {
    b.addEventListener("click", () => setWeather(b.dataset.weather));
  });

  function updateWeatherEffects(nowSec) {
    if (skyDome && skyDome.uniforms && skyDome.uniforms.uTime) {
      skyDome.uniforms.uTime.value = nowSec;
    }
    if (runtime.currentWeather === "rain") {
      const cx = camera.position.x, cz = camera.position.z;
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const s = rainSeeds[i];
        const y = ((s[1] - nowSec * s[3]) % 44 + 44) % 44;
        const x = cx + s[0]+.95*Math.sin(.51*nowSec+s[3]+y*.14), z = cz + s[2];
        const roof5=(Math.abs(x-362)<34&&Math.abs(z+71)<32)||(Math.abs(x-332)<39&&Math.abs(z+205)<31)||Math.hypot(x-541,z-56)<5.65;
        if(roof5&&y<(z>0?9:24)){arr.fill(0,i*6,i*6+6);continue}
        const o = i * 6;
        arr[o] = x; arr[o + 1] = y; arr[o + 2] = z;
        arr[o + 3] = x + .065; arr[o + 4] = y - s[3]*.016; arr[o + 5] = z + 0.036;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (runtime.currentWeather === "mist" || runtime.currentWeather === "rain") {
      mistSprites.forEach(sp => {
        sp.position.x = sp.userData.bx + Math.sin(nowSec * 0.25 + sp.userData.phase) * 6.5;
      });
    }
  }
  return { setWeather, updateWeatherEffects, rainLines, mistSprites };
}
