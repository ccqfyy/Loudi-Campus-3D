import { createRideStatus } from './ui/rideStatus.js';
import { installShaders } from './rendering/shaders.js';
import { createCameraCollision } from './systems/camera.js';
import { createWeather } from './systems/weather.js';
import { createStamps } from './gameplay/stamps.js';
import { createFrameMonitor } from './ui/performance.js';
import { indexBuildings, indexTrees, indexRoads } from './systems/spatial.js';
import * as THREE from 'three';
import DATA from './data/campus.json';
import * as TEX from './rendering/materials.js';
import * as MOD from './world/models.js';
import { mountAll, loadCourier8 } from './world/glb.js';
import { createStreets } from './world/streets.js';
import { createPostFx } from './rendering/postFx.js';
import { createEconomyMaterials } from './rendering/economy.js';
import { QUALITY_PRESETS, filmTier, chooseInitialQuality, createFrameBudget } from './rendering/quality.js';
import { createTerrain } from './world/terrain.js';
import { createCrashes } from './systems/crashes.js';
import { buildCampus } from './world/campus.js';
import { makeGlowTexture } from './rendering/glow.js';
import { createLightsAndPaths } from './world/lights.js';
import { createContacts } from './systems/contacts.js';
import { createTraffic } from './systems/traffic.js';
import { createAudio } from './systems/audio.js';
import { buildVegetation } from './world/vegetation.js';
import { createVehicleRenderer } from './rendering/vehicles.js';
import { paintMinimap } from './ui/minimap.js';
import { createBasketball } from './gameplay/basketball.js';
import { pointInPoly2D, distToPolyEdge } from './world/geometry.js';
import { buildGrass } from './world/grass.js';
import { createRouteSolver } from './systems/routing.js';
import { mergeSolidVertexColored } from './rendering/merge.js';
import { batchCampus } from './rendering/batching.js';
import { createReflections } from './rendering/reflections.js';
import { createVisibility } from './rendering/visibility.js';
import { createCyclist } from './systems/cyclist.js';
import { createBus } from './gameplay/bus.js';
import { createReplay } from './gameplay/replay.js';
import { createFishingRod } from './gameplay/fishing.js';

export async function startGame(models, stage) {
  // Read changing values at use time. Systems register callbacks during
  // construction, before later systems (such as the bus) are initialized.
  const runtime = {
    get renderer() { return renderer; },
    get lastMainSceneDrawCalls() { return lastMainSceneDrawCalls; }, set lastMainSceneDrawCalls(value) { lastMainSceneDrawCalls = value; },
    get lastMainSceneTriangles() { return lastMainSceneTriangles; }, set lastMainSceneTriangles(value) { lastMainSceneTriangles = value; },
    get skyDome() { return skyDome; },
    get filmTier() { return filmTier; },
    get currentQuality() { return currentQuality; },
    get currentHour() { return currentHour; }, set currentHour(value) { currentHour = value; },
    get rideMotionBlur() { return rideMotionBlur; }, set rideMotionBlur(value) { rideMotionBlur = value; },
    get clearWater5() { return clearWater5; },
    get windFlagsMesh() { return windFlagsMesh; },
    get glowSprites() { return glowSprites; },
    get glowPoints() { return glowPoints; },
    get people11() { return people11; },
    get cinemaActive() { return cinemaActive; },
    get activePhotoSpot() { return activePhotoSpot; },
    get parkedVehicles() { return parkedVehicles; },
    get parkedTypeIMs() { return parkedTypeIMs; },
    get camMode() { return camMode; },
    get isMounted() { return isMounted; }, set isMounted(value) { isMounted = value; },
    get staticContactList() { return staticContactList; },
    get CS_DYNAMIC_OFFSET() { return CS_DYNAMIC_OFFSET; },
    get contactShadowIM() { return contactShadowIM; },
    get player() { return player; },
    get activeVehicle() { return activeVehicle; },
    get parkNear() { return parkNear; }, set parkNear(value) { parkNear = value; },
    get doorTransit() { return doorTransit; },
    get loop727() { return loop727; },
    get currentWeather() { return currentWeather; },
    set currentWeather(value) { currentWeather = value; },
    get ambientOn() { return ambientOn; },
    get wingbeat5() { return wingbeat5; },
    get currentSeason() { return currentSeason; },
    get bellTimer() { return bellTimer; },
    get _csDummy() { return _csDummy; },
    get walkRig() { return walkRig; },
    get gait() { return gait; },
    get job() { return job; },
    get isDrifting() { return isDrifting; },
    get driftSlipLat() { return driftSlipLat; },
    get currentIndoorVenue() { return currentIndoorVenue; },
    get ridingPov() { return ridingPov; }, set ridingPov(value) { ridingPov = value; },
    get lastAtmoSnapshot() { return lastAtmoSnapshot; },
    get options10() { return options10; },
    get audioCtx() { return audioCtx; }, set audioCtx(value) { audioCtx = value; },
    get previewScale() { return previewScale; },
    get pedalPhase() { return pedalPhase; },
    get chaseSmoothFov() { return chaseSmoothFov; }, set chaseSmoothFov(value) { chaseSmoothFov = value; },
    get activeNavPath() { return activeNavPath; },
    get flyToState() { return flyToState; }, set flyToState(value) { flyToState = value; },
    get lastMinimapMs() { return lastMinimapMs; }, set lastMinimapMs(value) { lastMinimapMs = value; },
    get journey() { return journey; }, set journey(value) { journey = value; },
    get panel() { return panel; },
    get lastReceipt() { return lastReceipt; }, set lastReceipt(value) { lastReceipt = value; }
  };

  const streets61 = createStreets({ DATA });

  window.addEventListener('error',()=>{
    const c=document.getElementById("cover"),btn=document.getElementById("btn-start");
    if(!c||!btn||!(btn.disabled||c.classList.contains('entering')))return;
    c.classList.remove("hidden","entering");
    document.getElementById("load-note").textContent="校园未能载入，请刷新页面或使用完整离线版。";
    btn.disabled=false;btn.firstElementChild.textContent="重新载入";btn.onclick=()=>location.reload();
  });

  await stage('engine', '正在准备 3D 画面…');
  const wrap = document.getElementById("canvas-wrap");
  const isMobileDevice = window.matchMedia("(max-width: 900px), (pointer: coarse)").matches || /MicroMessenger|Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const economyOption = document.querySelector("#economy");
  const device = {
    mobile: isMobileDevice, cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory,
  };
  let renderer;
  try{renderer=new THREE.WebGLRenderer({antialias:!economyOption.checked && chooseInitialQuality(device) === "high", preserveDrawingBuffer:false,powerPreference:"high-performance"})}
  catch(err){
    document.getElementById('load-note').textContent='无法启动 3D 画面。请用启用硬件加速的 Edge、Chrome 或 Safari 打开。';
    const bt=document.getElementById('btn-start');bt.disabled=false;bt.firstElementChild.textContent='重新尝试';bt.onclick=()=>location.reload();
    return;
  }

  // Allocate the drawing buffer once the quality budget is known.
  Object.assign(renderer.domElement.style,{width:'100%',height:'100%'});
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    const toast=document.getElementById('action-toast');
    toast.textContent='图形资源不足，正在尝试恢复画面。若没有恢复，请重新打开文件。';
    toast.classList.add('show');
  });
  renderer.domElement.addEventListener('webglcontextrestored',()=>{applyQualityTier('low',true);showActionToast('已恢复至流畅画质')});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  wrap.appendChild(renderer.domElement);

  installShaders();

  // === Pure Native WebGL Half-Res Depth SSAO + 2-Pass Separable Bloom + Filmic Post-Processing (High Tier Only) ===
  let lastMainSceneDrawCalls = 0;
  let lastMainSceneTriangles = 0;
  const postFx = createPostFx(runtime);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9bd0f2);
  scene.fog = new THREE.FogExp2(0xc4dff2, 0.00085);

  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.22, 2400);

  // Sky Dome & PMREM Environment Reflections
  const skyDome = TEX.createSkyDome();
  scene.add(skyDome.mesh);

  let pmremGen;
  let envRT = null;
  let lastEnvKey = "";
  const sunOffsetVec = new THREE.Vector3(120, 180, 120);

  let pendingEnv10=0;
  function scheduleEnv10(zenith,sky,sun,ground,dir,night){
    clearTimeout(pendingEnv10);
    const fixed=dir.clone();
    if(!envRT)return refreshEnvReflection(zenith,sky,sun,ground,fixed,night);
    pendingEnv10=setTimeout(()=>{if(!renderer.getContext().isContextLost())refreshEnvReflection(zenith,sky,sun,ground,fixed,night)},235);
  }
  function refreshEnvReflection(zenithHex, skyHex, sunGlowHex, groundHex, sunDir, nightMix) {
    if (currentQuality === 'low') return;
    pmremGen ??= new THREE.PMREMGenerator(renderer);
    const pano = TEX.createEnvPanoramaTexture(zenithHex, skyHex, sunGlowHex, groundHex, sunDir, nightMix);
    const next = pmremGen.fromEquirectangular(pano);
    pano.dispose();
    scene.environment = next.texture;
    if (envRT) envRT.dispose();
    envRT = next;
  }

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4d33, 0.72);
  scene.add(hemiLight);

  // 3-Level Dynamic Cascaded Shadow Maps (three-csm architecture: Near 60m HD / Mid 220m / Far 650m)
  const csmSpecs = [
    { name: "near", halfExtent: 60,  mapSize: isMobileDevice ? 1024 : 1536, weight: 0.58, bias: -0.00022, normalBias: 0.025, lead: 18, near: 10, far: 520 },
    { name: "mid",  halfExtent: 220, mapSize: isMobileDevice ? 768  : 1024, weight: 0.28, bias: -0.00048, normalBias: 0.055, lead: 48, near: 10, far: 760 },
    { name: "far",  halfExtent: 650, mapSize: isMobileDevice ? 0    : 512,  weight: 0.14, bias: -0.00085, normalBias: 0.110, lead: 0,  near: 10, far: 1350 },
  ];
  const sunCascades = csmSpecs.map(cfg => {
    const dl = new THREE.DirectionalLight(0xfff5e4, 1.95 * cfg.weight);
    dl.castShadow = true;
    dl.shadow.mapSize.set(cfg.mapSize || 512, cfg.mapSize || 512);
    dl.shadow.camera.near = cfg.near;
    dl.shadow.camera.far = cfg.far;
    dl.shadow.camera.left = -cfg.halfExtent;
    dl.shadow.camera.right = cfg.halfExtent;
    dl.shadow.camera.top = cfg.halfExtent;
    dl.shadow.camera.bottom = -cfg.halfExtent;
    dl.shadow.bias = cfg.bias;
    dl.shadow.normalBias = cfg.normalBias;
    scene.add(dl);
    scene.add(dl.target);
    return { light: dl, cfg };
  });
  const sunLight = sunCascades[0].light;
  function setSunCascades(totalIntensity, colorHex) {
    for (let i = 0; i < sunCascades.length; i++) {
      sunCascades[i].light.visible = currentQuality !== 'low' || i === 0;
      sunCascades[i].light.intensity = totalIntensity * (currentQuality === 'low' ? 1 : [.67,.24,.09][i]);
      sunCascades[i].light.color.setHex(colorHex);
    }
  }

  const frameLimit=Math.min(renderer.capabilities.maxTextureSize, renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE));
  const softGpu=(()=>{try{
    const gl=renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');
    return e && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(e.UNMASKED_RENDERER_WEBGL));
  }catch{return false}})();
  const defaultQuality = chooseInitialQuality({ ...device, software: softGpu });
  const frameBudget = createFrameBudget();
  let currentQuality = economyOption.checked ? 'low' : defaultQuality;
  let userPickedQuality = economyOption.checked;
  function computeEffectiveDpr(cfg) {
    const large=cfg===QUALITY_PRESETS.uhd||cfg===QUALITY_PRESETS.qhd;
    const raw=large?cfg.dprCap:Math.min(window.devicePixelRatio||1,cfg.dprCap);
    const cssArea = Math.max(1, window.innerWidth * window.innerHeight);
    const budgetDpr = Math.sqrt((cfg.maxPixels || 2304000) / cssArea);
    const limit=frameLimit/Math.max(innerWidth,innerHeight,1);
    return Math.min(raw, budgetDpr+1e-9,limit,softGpu&&currentQuality==="low"?.66:3);
  }
  let previewScale = 1;
  let recordSize=null;
  function applyRenderSize(){
    const w=Math.max(1,window.innerWidth),h=Math.max(1,window.innerHeight);
    const rw=recordSize?.w??w,rh=recordSize?.h??h;
    const nativeDpr = computeEffectiveDpr(QUALITY_PRESETS[currentQuality]);
    // Preserve readability on small screens. The HUD stays at CSS resolution.
    const lowerLimit = Math.min(nativeDpr, 300 / Math.min(w, h));
    const dpr = recordSize ? 1 : Math.max(lowerLimit, nativeDpr * previewScale);
    if(renderer.getPixelRatio()!==dpr||renderer.domElement.width!==Math.floor(rw*dpr)||renderer.domElement.height!==Math.floor(rh*dpr)){
      // One sizing operation; avoid allocating the intermediate full-size buffer.
      renderer.setDrawingBufferSize(rw,rh,dpr);
    }
    const qEl=document.getElementById('quality-label');
    if(qEl)qEl.textContent=QUALITY_PRESETS[currentQuality].label+' · '+renderer.domElement.width+' × '+renderer.domElement.height;
    if(camera.aspect!==rw/rh){camera.aspect=rw/rh;camera.updateProjectionMatrix();}
  }
  applyRenderSize();
  function resetPreviewScale() {
    previewScale = 1;
    frameBudget.reset();
    applyRenderSize();
  }
  function adaptQuality(gap) {
    if (recordSize || document.hidden) return;
    if (activePhotoSpot && !cinemaActive) {
      if (previewScale !== 1) resetPreviewScale();
      return;
    }
    if (userPickedQuality && currentQuality !== 'low') return;
    const change = frameBudget.sample(gap, currentQuality, previewScale, cinemaActive);
    if (!change) return;
    if (change.tier) {
      applyQualityTier(change.tier, true, change.scale);
      showActionToast('已自动切换到' + QUALITY_PRESETS[currentQuality].label + '画质，可在设置里手动调整');
    } else {
      previewScale = change.scale;
      applyRenderSize();
    }
  }
  let qualityGodRayScale = QUALITY_PRESETS[currentQuality].godRayScale;

  let _actionToastTimer = null;
  function showActionToast(msg, ms = 2400) {
    const el = document.getElementById("action-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (_actionToastTimer) clearTimeout(_actionToastTimer);
    _actionToastTimer = setTimeout(() => el.classList.remove("show"), ms);
  }

  function applyQualityTier(tier, silent = false, scale = 1) {
    if (tier === 'auto') {
      tier = defaultQuality;
      userPickedQuality = false;
    } else if (!silent) {
      userPickedQuality = true;
    }
    if (!Object.hasOwn(QUALITY_PRESETS,tier)) tier = "medium";
    if (!silent) {
      economyOption.checked = userPickedQuality && tier === 'low';
      try {
        localStorage.setItem('yuetang.ride.2.economy', economyOption.checked ? '1' : '0');
      } catch {
        // The current session still honors the selection.
      }
    }
    currentQuality = tier;
    previewScale = scale;
    frameBudget.reset();
    const economy = tier === 'low';
    document.body.classList.toggle('economy', economy);
    useEconomyMaterials(economy);
    skyDome.uniforms.uEconomy.value = economy;
    renderer.shadowMap.enabled = !economy;
    if (economy) {
      clearTimeout(pendingEnv10);
      scene.environment = null;
      envRT?.dispose();
      envRT = null;
    }
    const cfg = QUALITY_PRESETS[tier];
    qualityGodRayScale = cfg.godRayScale;

    renderer.shadowMap.type=tier==="low"?THREE.BasicShadowMap:THREE.PCFSoftShadowMap;
    renderer.shadowMap.needsUpdate=true;
    if (typeof M !== 'undefined' && M.imUniforms) M.imUniforms.uImEnabled.value = (tier === 'low') ? 0.0 : 1.0;
    if (typeof window.__syncGrassQuality === 'function') window.__syncGrassQuality(tier);
    if (typeof window.__syncWakeQuality === 'function') window.__syncWakeQuality(tier);
    if (typeof M !== 'undefined' && M.indoorReflUniforms) {
      M.indoorReflUniforms.uIndoorReflQuality.value = filmTier(tier) ? 1.0 : (tier === 'medium' ? 0.5 : 0.25);
    }
    if (typeof M !== 'undefined' && M.vegUniforms) {
      M.vegUniforms.uVegWindAmp.value = tier === 'low' ? 0.35 : (tier === 'medium' ? 0.82 : 1.0);
      M.vegUniforms.uVegSSS.value     = tier === 'low' ? 0.55 : (tier === 'medium' ? 0.88 : 1.0);
    }
    if (!filmTier(tier) && typeof postFx !== 'undefined') postFx.disposeRTs();
    applyRenderSize();
    sunCascades.forEach((c, idx) => {
      const sz = cfg.csmSizes[idx];
      if (sz <= 0) {
        c.light.castShadow = false;
        c.light.shadow.map?.dispose();
        c.light.shadow.map = null;
        shadowCache9[idx] = {};
      } else {
        c.light.castShadow = true;
        if (c.light.shadow.mapSize.x !== sz || c.light.shadow.mapSize.y !== sz) {
          c.light.shadow.mapSize.set(sz, sz);
          if (c.light.shadow.map) {
            c.light.shadow.map.dispose();
            c.light.shadow.map = null;
          }
        }
      }
    });

    document.querySelectorAll("#quality-row .q-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.quality === (userPickedQuality ? tier : "auto"));
      b.setAttribute('aria-pressed',String(b.dataset.quality===(userPickedQuality ? tier : "auto")));
    });
    if (typeof updateAtmosphere === "function") updateAtmosphere();
    if(!silent)showActionToast(document.getElementById("quality-label").textContent+((tier==='uhd'||tier==='qhd')?' · 如有卡顿可切回电影档':''));
  }

  let spotCamTransition=null,spotCamLock=null,groundObservation=null;
  const _shDir = new THREE.Vector3();
  const _shRight = new THREE.Vector3();
  const _shUp = new THREE.Vector3();
  const _shWorldUp = new THREE.Vector3(0, 1, 0);
  const _shAltUp = new THREE.Vector3(0, 0, 1);
  const _shCamFwd = new THREE.Vector3();
  const _shOff = new THREE.Vector3();
  const shadowCache9=[{},{},{}];
  function refresh9(i,light,view,focus,x,y,dir,fwd){
    const layer=light.shadow;
    if (!light.castShadow) return i === 0;
    // Keep the closest moving shadows at full rate on the cinematic tiers.
    if (i === 0 && filmTier(currentQuality)) {
      layer.autoUpdate = true;
      return true;
    }
    const last=shadowCache9[i],now=performance.now();
    const stamp=[currentQuality,currentWeather,currentSeason,layer.mapSize.x].join('/');
    const interval = i === 0 ? (currentQuality === 'low' ? 48 : 32) : (i === 1 ? 76 : 208);
    const distance = i === 0 ? .32 : i === 1 ? 3.5 : 9;
    const update=!!focus||view!==camera||!layer.map||last.stamp!==stamp||last.map!==layer.map||
      Math.hypot(x-last.x,y-last.y)>distance||dir.dot(last.sun||dir)<.999995||
      fwd.dot(last.fwd||fwd)<.982||now-last.at>=interval;
    layer.autoUpdate=false;
    if(!update)return false;
    layer.needsUpdate=true;
    last.x=x;last.y=y;last.at=now;last.map=layer.map;last.stamp=stamp;
    (last.sun??=new THREE.Vector3()).copy(dir);(last.fwd??=new THREE.Vector3()).copy(fwd);
    return true;
  }
  function updateSunShadowFollow(view=camera,observationFocus=null) {
    _shDir.copy(sunOffsetVec).normalize();
    const roaming=cinemaActive||camMode===3||document.body.classList.contains("on727");
    const focus=observationFocus||spotCamLock?.look||spotCamTransition?.l1||(roaming?view.position:null);
    const anchorX=focus?focus.x:player.x,anchorY=focus?-focus.z:player.y;
    const refUp = Math.abs(_shDir.y) > 0.98 ? _shAltUp : _shWorldUp;
    _shRight.crossVectors(refUp, _shDir).normalize();
    _shUp.crossVectors(_shDir, _shRight).normalize();
    view.getWorldDirection(_shCamFwd);
    _shCamFwd.y = 0;
    if (_shCamFwd.lengthSq() > 1e-4) _shCamFwd.normalize(); else _shCamFwd.set(0, 0, -1);

    for (let i = 0; i < sunCascades.length; i++) {
      const { light, cfg } = sunCascades[i];
      if(!refresh9(i,light,view,observationFocus,anchorX,anchorY,_shDir,_shCamFwd))continue;
      const texel = (cfg.halfExtent * 2) / Math.max(1,light.shadow.mapSize.x || 1);
      const rawX = i === 2 ? (anchorX * 0.35 + 90 * 0.65) : (anchorX + _shCamFwd.x * cfg.lead);
      const rawY = 0;
      const rawZ = i === 2 ? (-anchorY * 0.35 - 40 * 0.65) : (-anchorY + _shCamFwd.z * cfg.lead);
      const pR = Math.round((rawX * _shRight.x + rawY * _shRight.y + rawZ * _shRight.z) / texel) * texel;
      const pU = Math.round((rawX * _shUp.x + rawY * _shUp.y + rawZ * _shUp.z) / texel) * texel;
      const pD = rawX * _shDir.x + rawY * _shDir.y + rawZ * _shDir.z;
      light.target.position.set(
        pR * _shRight.x + pU * _shUp.x + pD * _shDir.x,
        pR * _shRight.y + pU * _shUp.y + pD * _shDir.y,
        pR * _shRight.z + pU * _shUp.z + pD * _shDir.z
      );
      light.target.updateMatrixWorld();
      const distMul = i === 2 ? 2.2 : (i === 1 ? 1.35 : 1.0);
      _shOff.copy(sunOffsetVec).multiplyScalar(distMul);
      light.position.copy(light.target.position).add(_shOff);
    }
  }

  await stage('textures', '正在绘制纹理…');
  const M = await TEX.createCampusMaterials(stage);
  const batcher = MOD.createInstancedBatcher();
  // Site registration: Google satellite imagery. Local (260,-98) at the plaza medallion.
  // X east, Y north in metres. Building names are project aliases, acquisition date unavailable.
  // Asset authoring coordinates below are converted with surveyBlock before static batching.

  await stage('campus', '正在搭建校园…');
  const colliders = [];
  const { addBox, addContactAO, addCyl, makeSignPlane, worldGrp, ridge8 } = createTerrain({ DATA, streets61, scene, M, colliders });

  // Outdoor Courts with Crisp Canvas Markings + 3D Hoops & Volleyball Nets!
  const crash12 = createCrashes({ streets61, scene, getGroundHeight, mergeSolidVertexColored }, runtime);

  const bldGrp = new THREE.Group();
  scene.add(bldGrp);
  const minimapBuildings=[], surveyMatrices={};
  // Horizontal registration only. Keep vertical elevations and local facade detail.
  const DORM_BLDG_RECORDS=[];
  function surveyBlock(x,y,X,Y,k=1,h=k,theta=0,tag=''){
    const T=THREE.Matrix4, matrix=new T().makeTranslation(X,0,-Y)
      .multiply(new T().makeRotationY(theta)).multiply(new T().makeScale(k,1,h))
      .multiply(new T().makeTranslation(-x,0,y));
    if(tag)surveyMatrices[tag]=matrix;
    const ca=Math.cos(theta),sa=Math.sin(theta);
    const looseStart12=crash12.catalog.length;
    const groups=[bldGrp,worldGrp], offsets=groups.map(g=>g.children.length);
    const start=colliders.length, base=minimapBuildings.length, dormStart=DORM_BLDG_RECORDS.length;
    const batch=Object.values(batcher.lists),idx=batch.map(b=>b.length);
    function reframe(b,obb){
      const dx=(b.cx-x)*k,dy=(b.cy-y)*h;
      b.cx=X+dx*ca-dy*sa;b.cy=Y+dx*sa+dy*ca;
      const old=obb?Math.atan2(b.sin,b.cos):b.rotZ||0;
      const u=Math.cos(old),v=Math.sin(old),w=Math.hypot(k*u,h*v),d=Math.hypot(k*v,h*u);
      const rot=Math.atan2(h*v,k*u)+theta;
      if(obb){b.hw*=w;b.hd*=d;b.cos=Math.cos(rot);b.sin=Math.sin(rot)}
      else {b.sx*=w;b.sy*=d;b.rotZ=rot}
    }
    return function(){
      groups.forEach((g,j)=>{for(let i=offsets[j];i<g.children.length;i++){
        const m=g.children[i];m.applyMatrix4(matrix);m.matrixAutoUpdate=false;
      }});
      for(let i=looseStart12;i<crash12.catalog.length;i++)crash12.reframe(crash12.catalog[i],matrix,theta);
      batch.forEach((a,j)=>{for(let i=idx[j];i<a.length;i++)a[i].premultiply(matrix)});
      for(let i=start;i<colliders.length;i++)reframe(colliders[i],true);
      for(let i=base;i<minimapBuildings.length;i++)reframe(minimapBuildings[i],false);
      for(let i=dormStart;i<DORM_BLDG_RECORDS.length;i++)reframe(DORM_BLDG_RECORDS[i],false);
    }
  }

  const {
    lakePts, bank6, lotusGrp, flagDefs, windFlagMat, windFlagsMesh, adminZ0, adminH, f1H,
    microPropCount,
  } = buildCampus({
    DATA, streets61, MOD, scene, M, batcher, colliders, addBox, addContactAO, addCyl, makeSignPlane,
    worldGrp, ridge8, crash12, bldGrp, minimapBuildings, DORM_BLDG_RECORDS, surveyBlock,
    pointInPoly2D, distToPolyEdge, mergeSolidVertexColored,
  });
  const buildingsAt = indexBuildings(colliders);

  // === Aesthetic Upgrade: Weather System (Clear / Rain + Wet Reflective Roads / Morning Lake Mist) ===
  let currentWeather = "clear";
  const { setWeather, updateWeatherEffects, rainLines, mistSprites } = createWeather({
    scene, camera, skyDome, M, worldGrp, syncCloudShadowUniforms, updateAtmosphere,
  }, runtime);
  const {
    STAMPS, awardStamp, checkProximityStamps, renderStampPopover,
    updateFireworks, launchFireworksShow, stats: stampStats,
  } = createStamps({ worldGrp, showActionToast, putLocal, refreshStamps }, runtime);

  window.__setWeather = (m) => setWeather(m);
  window.__launchFireworks = () => launchFireworksShow();
  window.__aestheticStats = () => ({
    weather: currentWeather,
    hasEnvMap: Boolean(scene.environment),
    microPropCount,
    rainVisible: rainLines.visible,
    mistCount: mistSprites.length,
    stampsDone: Object.values(STAMPS).filter(s => s.done).length,
    ...stampStats(),
  });

  // Hybrid GLB + Baked-AO Hero Landmarks (South Gate, Rotunda, Gymnasium, Xuehai Pavilion)
  await stage('models', '正在布置地标和行人…');
  mountAll(bldGrp, surveyMatrices, models);

  // === Direction 2: Dusk/Night Warm Glow Sprites + Strolling Campus NPCs + Xuehai Koi ===

  const {
    glowSprites, glowPointsMat, glowPoints, godRayDefs, godRayMat, godRayIM, getGodRayStrength,
    updateGodRaysOrient, koiList, npcList, footways5,
  } = createLightsAndPaths({ DATA, streets61, isMobileDevice, worldGrp, makeGlowTexture, hitsCollider });

  const people11 = createContacts({ npcList, getGroundHeight, parkNeighbourhood, parkObstacleDepth }, runtime);

  const nearbyCars10=[];
  function trafficDepth10(x,y,r,z){
    let depth=0;
    if(job||z>2||loop727.onboard)return 0;
    for(const c of nearbyCars10){if(c.item12?.status)continue;
      if(Math.abs(x-c.cx)>2.45+r||Math.abs(y-c.cy)>2.45+r)continue;
      depth=Math.max(depth,parkBoxDepth(x,y,r,c.cx,c.cy,.9,1.88,c.cs,c.sn));
    }
    return depth;
  }
  function walkBlocked10(x,y,z){
    if(hitsCollider(x,y,z))return true;
    const object=activeVehicle;
    const distance=(px,py)=>{
      let depth=Math.max(trafficDepth10(px,py,.265,z),people11.depths(px,py,z));
      if(z<object.position.y+1.31&&object.visible&&object.userData.type==='sport'){
        const yaw=object.rotation.y;
        depth=Math.max(depth,parkBoxDepth(px,py,.246,object.position.x,-object.position.z,.879,1.78,Math.cos(yaw),Math.sin(yaw)));
      }
      return depth;
    };
    const d=distance(x,y);
    return d>.002&&d>=distance(player.x,player.y)-.0001;
  }
  const stroll5 = createTraffic({
    camera, filmTier, worldGrp, crash12, bank6, npcList, footways5, people11, nearbyCars10,
    getGroundHeight,
  }, runtime);

  function updateLivingCampus(nowSec,dt) {
    // Surface-level fish drive their own wakes.
    for (let i = 0; i < koiList.length; i++) {
      const u = koiList[i];
      const a = nowSec * u.spd + u.phase;
      const nx = u.cx + Math.cos(a) * u.rad;
      const ny = u.cy + Math.sin(a * 1.2) * u.rad * 0.65;
      const dx = -Math.sin(a) * u.rad * u.spd;
      const dy = Math.cos(a * 1.2) * u.rad * 0.65 * u.spd * 1.2;
      M.waterMat.uniforms.uFish5.value[i].set(nx,-ny,Math.atan2(-dy,dx),a);
    }

    stroll5(nowSec,dt);
  }
  // === Direction 2: Web Audio Procedural Spatial Ambient Soundscape ===
  // Five spatial buses share one generated noise buffer. The user's sound switch
  // is opt-in. No microphone, network, samples or independent event timers.
  let ambientOn=false,ac5=null;
  const quiet5=()=>document.hidden||pressStart()||inPause()||$id('letter-modal').classList.contains('show');
  function toggleAmbientAudio(forceState=null){
    const next=forceState===null?!ambientOn:!!forceState;
    if(ambientOn===next)return;
    try{
      if(next){
        if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
        if(audioCtx.state==='suspended')audioCtx.resume();
        ac5=ear5(audioCtx);ambientOn=true;
      }else{
        ambientOn=false;ac5?.close();ac5=null;
      }
    }catch(e){ambientOn=false;ac5=null;showActionToast('当前设备暂时无法播放环境音')}
    for(const id of ['sound5','btn-ambient']){
      const btn=document.getElementById(id);if(!btn)continue;
      btn.classList.toggle('active',ambientOn);btn.setAttribute('aria-pressed',String(ambientOn));
      btn.textContent=ambientOn?'环境音 · 开':'环境音 · 关'
    }
  }
  const ear5 = createAudio({ quiet5, getGroundHeight, transmission9, rpm9 }, runtime);

  const listen5=dt=>ac5?.tick(dt),wingbeat5=()=>ac5?.wing();
  window.__sound5=()=>ac5?.info()||{muted:true,activeNodes:0};
  document.addEventListener('visibilitychange',()=>ac5?.mute(quiet5()));

  // === Direction 3: Cinematic 6-Stop Auto Tour + One-Click Postcard Export ===
  // === Authentic FPV Drone Freestyle / Cinewhoop One-Take (30s Speed-Ramped 3D Spline + Free-Look + 42° Banking + 360° Roll + 94° Ultra-Wide FOV + Motion Blur) ===
  const DRONE_BASE_DUR = 30.0;
  let droneSpeedMult = 1.0;
  const DRONE_WAYPOINTS = [
    { pos: [260, -276, 70],   look: [260, -175, 8],     lookMix: 0.35, spd: 1.45, title: "高空俯冲 · 月塘街南门",       sub: "70m 高空鼻头下压疾速俯冲，飞跃双翼金弧" },
    { pos: [260, -184, 24.5], look: [260, -110, 8],     lookMix: 0.22, spd: 1.60, title: "南门金弧 · 极速贴地",         sub: "掠过南门拱顶，高速压低切入文化广场中轴" },
    { pos: [232, -142, 11.5], look: [185, -88, 12],     lookMix: 0.28, spd: 1.45, title: "文化广场 · 低空大倾角切弯",   sub: "11m 超低空贴地疾驰，左压杆甩向行政综合楼" },
    { pos: [184, -124, 24],   look: [131.5, -78.2, 20], lookMix: 0.85, spd: 1.05, title: "综合楼穹顶 · 压杆侧飞环绕",   sub: "视角自由锁定圆顶，大倾角 270° 绕飞红砖塔楼" },
    { pos: [100, -126, 30],   look: [131.5, -78.2, 20], lookMix: 0.90, spd: 0.95, title: "综合楼穹顶 · 270° 自由环绕",  sub: "贴身绕过圆顶玻璃冠顶，随即拉升冲向北侧" },
    { pos: [74, -32, 42],     look: [155, 65, 16],      lookMix: 0.28, spd: 1.30, title: "林荫拉升 · 锁定田径场",       sub: "高速爬升越过西区教学楼群，准备俯冲运动场" },
    { pos: [158, 76, 40],     look: [236, 175, 4],      lookMix: 0.32, spd: 1.50, title: "400m 田径场 · 极速俯冲",      sub: "大角度俯冲阳光砖红跑道与绿茵足球场" },
    { pos: [238, 148, 13.5],  look: [226, 228, 6],      lookMix: 0.18, spd: 1.72, title: "绿茵草皮 · 7m 超低空疾驰",    sub: "贴地高速穿越足球场中线，广角速度感拉满" },
    { pos: [226, 206, 7.5],   look: [338, 224, 18],     lookMix: 0.32, spd: 1.58, title: "体育馆大拱顶 · 拉起冲天",     sub: "球门前猛拉机头，直冲体育馆钢肋大跨度屋面" },
    { pos: [298, 260, 42],    look: [332, 205, 16],     lookMix: 0.55, spd: 1.15, title: "体育馆上空 · 360° 空中横滚",  sub: "大跨度弧顶上空完成一圈顺滑 FPV 横滚翻滚" },
    { pos: [346, 134, 36],    look: [362, 72, 12],      lookMix: 0.72, spd: 1.28, title: "新图书馆 · 玻璃中庭俯冲",     sub: "视角侧移掠过 2 万㎡ 玻璃幕墙书香中庭" },
    { pos: [490, 14, 38],     look: [541, -56, 5],      lookMix: 0.52, spd: 1.50, title: "东区绿廊 · 俯冲学海湖",       sub: "越过东区楼群，大角度俯冲波光粼粼的学海湖" },
    { pos: [542, -20, 14],    look: [541, -56, 5],      lookMix: 0.80, spd: 1.38, title: "学海湖 · 贴水高速滑翔",       sub: "低空贴近湖面疾驰，视角自由环锁重檐八角亭" },
    { pos: [598, -46, 12],    look: [541, -56, 5],      lookMix: 0.90, spd: 1.12, title: "湖心亭 · 贴水大倾角绕飞",     sub: "贴着东岸水面压杆绕飞湖心亭，倒影流转" },
    { pos: [606, -122, 42],   look: [480, -40, 12],     lookMix: 0.68, spd: 1.00, title: "零重力拉升 · 全景展开",       sub: "高速爬升甩尾，整座湘中校园在脚下铺开" },
    { pos: [432, -242, 92],   look: [255, -24, 10],      lookMix: 0.95, spd: 0.70, title: "娄底职业技术学院 · 史诗全景", sub: "92m 高空减速悬停环视月塘街 727 号四季校园" },
  ];
  const CINEMA_STOPS = DRONE_WAYPOINTS;
  const dronePosCurve = new THREE.CatmullRomCurve3(
    DRONE_WAYPOINTS.map(w => new THREE.Vector3(w.pos[0], w.pos[2], -w.pos[1])), true, "centripetal"
  );
  const droneLookCurve = new THREE.CatmullRomCurve3(
    DRONE_WAYPOINTS.map(w => new THREE.Vector3(w.look[0], w.look[2], -w.look[1])), true, "centripetal"
  );

  // Build speed-ramped time->u lookup table so dives/sprints accelerate and apex reveals float smoothly
  const DRONE_N = 600;
  const droneTimeToU = new Float32Array(DRONE_N + 1);
  (() => {
    const cumT = new Float32Array(DRONE_N + 1);
    const nW = DRONE_WAYPOINTS.length;
    for (let i = 1; i <= DRONE_N; i++) {
      const uMid = (i - 0.5) / DRONE_N;
      const f = uMid * nW;
      const i0 = Math.floor(f) % nW, i1 = (i0 + 1) % nW;
      const frac = f - Math.floor(f);
      const spd = DRONE_WAYPOINTS[i0].spd * (1 - frac) + DRONE_WAYPOINTS[i1].spd * frac;
      cumT[i] = cumT[i - 1] + (1 / Math.max(0.4, spd));
    }
    const totalT = cumT[DRONE_N];
    for (let i = 0; i <= DRONE_N; i++) cumT[i] /= totalT;
    let j = 0;
    for (let k = 0; k <= DRONE_N; k++) {
      const tNorm = k / DRONE_N;
      while (j < DRONE_N - 1 && cumT[j + 1] < tNorm) j++;
      const span = Math.max(1e-6, cumT[j + 1] - cumT[j]);
      const alpha = Math.max(0, Math.min(1, (tNorm - cumT[j]) / span));
      droneTimeToU[k] = (j + alpha) / DRONE_N;
    }
  })();

  function sampleDroneU(tNorm) {
    const x = Math.max(0, Math.min(1, tNorm)) * DRONE_N;
    const i = Math.min(DRONE_N - 1, Math.floor(x));
    return droneTimeToU[i] + (droneTimeToU[i + 1] - droneTimeToU[i]) * (x - i);
  }

  const _drP = new THREE.Vector3(), _drL = new THREE.Vector3(), _drFwdLook = new THREE.Vector3();
  const _drT0 = new THREE.Vector3(), _drT1 = new THREE.Vector3(), _drPrev = new THREE.Vector3();
  let cinemaActive = false, cinemaElapsed = 0, cinemaPrevMs = null, droneSmoothedRoll = 0, droneLastTimeMs = 0, droneSmoothedFov = 78;

  // One-click native MediaRecorder video export (captures pure 3D canvas without HUD!)
  let droneRecorder = null, droneRecActive = false, recordFinalMs = null;
  let lastRecordedFlight = null;
  function pickDroneMimeType() {
    if (typeof MediaRecorder === "undefined") return "";
    for (const m of ["video/mp4;codecs=avc1.42E01E","video/mp4","video/webm;codecs=vp8","video/webm"]) {
      if (MediaRecorder.isTypeSupported(m)) return m;
    }
    return "";
  }
  function getDroneTotalDur() { return DRONE_BASE_DUR / droneSpeedMult; }
  function stopDroneRecording(save = true) {
    if (!droneRecActive) return;
    droneRecActive = false;
    recordFinalMs = null;
    lastRecordedFlight={routeSeconds:cinemaElapsed,totalSeconds:getDroneTotalDur(),...(recordSize??{})};
    const recBtn = document.getElementById("btn-drone-rec");
    recBtn.classList.remove("recording");
    recBtn.textContent = `⏺ 录制完整穿越视频 (${Math.round(getDroneTotalDur())}s)`;
    document.getElementById("btn-drone-speed").disabled=false;
    document.getElementById("btn-drone-motion").disabled=false;
    const r = droneRecorder;
    if(!r)return;
    r.shouldSave = save;
    if (r.state !== "inactive") r.stop();
  }
  function startDroneRecording() {
    if (droneRecActive) { stopDroneRecording(true); return; }
    if (droneRecorder) return; // wait for onstop to finish exporting this session
    if (typeof renderer.domElement.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      showActionToast("当前浏览器不支持网页直接录屏，建议使用 Chrome / Edge 打开", 3200);
      return;
    }
    if (!cinemaActive) toggleCinemaTour(true);
    const canvas=renderer.domElement, w=canvas.width, h=canvas.height;
    const scale=Math.min(1,1280/w,720/h);
    recordSize={w:Math.max(2,2*Math.floor(w*scale/2)),h:Math.max(2,2*Math.floor(h*scale/2))};
    applyRenderSize();
    let mime="";
    const parts=[];
    let stream,rec;
    const releaseCapture=()=>{
      stream?.getTracks().forEach(t => t.stop());
      if(droneRecorder===rec)droneRecorder=null;
      recordSize=null;applyRenderSize();
    };
    try {
      mime=pickDroneMimeType();
      stream=canvas.captureStream(30);
      try{rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:5000000}:{videoBitsPerSecond:5000000});}
      catch(_){rec=new MediaRecorder(stream);}
      droneRecorder=rec;
      rec.shouldSave=true;
      rec.ondataavailable=ev=>{if(ev.data?.size)parts.push(ev.data);};
      rec.onstop=()=>{
        if(droneRecorder===rec&&droneRecActive)stopDroneRecording(rec.shouldSave);
        releaseCapture();
        if(!rec.shouldSave||!parts.length)return;
        const outMime=(rec.mimeType||parts[0].type||mime||"video/webm").split(";")[0];
        const ext=outMime.includes("mp4")?"mp4":"webm";
        const url=URL.createObjectURL(new Blob(parts,{type:outMime}));
        const a=document.createElement("a");
        a.href=url;a.download=`月塘来信_FPV无人机穿越.${ext}`;
        document.body.appendChild(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
        showActionToast(`FPV 穿越视频已导出（${ext.toUpperCase()}）`,4000);
      };
      rec.onerror=()=>{
        rec.shouldSave=false;
        if(droneRecActive)stopDroneRecording(false);
        showActionToast("录制失败，请重试或先降低画质",4000);
      };
      rec.start(250);
    }catch(_){
      releaseCapture();
      showActionToast("当前无法录制，请用 Chrome / Edge 重试",4000);
      return;
    }
    cinemaElapsed=0;cinemaPrevMs=null;droneSmoothedRoll=0;recordFinalMs=null;
    droneRecActive=true;
    const tot=Math.round(getDroneTotalDur());
    const recBtn=document.getElementById("btn-drone-rec");
    recBtn.classList.add("recording");
    recBtn.textContent=`⏹ 录制中 0/${tot}s（点击提前保存）`;
    document.getElementById("btn-drone-speed").disabled=true;
    document.getElementById("btn-drone-motion").disabled=true;
    showActionToast("开始录制：画面尺寸固定，卡顿后将继续飞完路线",3000);
  }

  const motionPreference=window.matchMedia("(prefers-reduced-motion: reduce)");
  let smoothTour=motionPreference.matches,motionPicked=false;
  const motionButton=document.getElementById("btn-drone-motion");
  function setTourMotion(gentle) {
    smoothTour=Boolean(gentle);
    motionButton.textContent=smoothTour?"镜头：平稳":"镜头：FPV";
    motionButton.setAttribute("aria-pressed",String(smoothTour));
    if(smoothTour){droneSmoothedRoll=0;rideMotionBlur=0}
  }
  motionButton.addEventListener("click",()=>{if(!droneRecActive){motionPicked=true;setTourMotion(!smoothTour)}});
  motionPreference.addEventListener?.("change",e=>{if(!motionPicked&&!droneRecActive)setTourMotion(e.matches)});
  function toggleCinemaTour(forceState = null) {
    const next = forceState !== null ? !!forceState : !cinemaActive;
    if (!next && droneRecActive) stopDroneRecording(true);
    cinemaActive = next;
    const btn = document.getElementById("btn-cinema");
    const cap = document.getElementById("cinema-caption");
    btn.classList.toggle("active", cinemaActive);
    btn.textContent = cinemaActive ? "⏹ 退出航拍" : "无人机";
    cap.classList.toggle("show", cinemaActive);
    document.body.classList.toggle("drone-mode", cinemaActive);
    if (cinemaActive) {
      if(!motionPicked)setTourMotion(motionPreference.matches);
      closePanels();release();cinemaElapsed=0;cinemaPrevMs=null;
      droneLastTimeMs=performance.now();
      droneSmoothedRoll = 0;
      droneSmoothedFov = 82;
      _drPrev.copy(dronePosCurve.getPointAt(0));
    } else {
      resetPreviewScale();
      camera.fov = 55;
      camera.updateProjectionMatrix();
      if (typeof rideMotionBlur !== "undefined") rideMotionBlur = 0;
    }
  }

  function updateCinemaCamera(nowMs) {
    if (!cinemaActive) return false;
    const totalDur = getDroneTotalDur();
    const gap=cinemaPrevMs===null?0:Math.max(0,nowMs-cinemaPrevMs);
    cinemaPrevMs=nowMs;
    // Drop excess time rather than jumping camera waypoints after a long stall.
    cinemaElapsed+=Math.min(gap,100)/1000;
    cinemaElapsed=droneRecActive?Math.min(cinemaElapsed,totalDur):cinemaElapsed%totalDur;
    const elapsed=cinemaElapsed;
    const tNorm = elapsed / totalDur;
    const u = sampleDroneU(tNorm);
    const uNext = (u + 0.015) % 1.0;

    dronePosCurve.getPointAt(u, _drP);
    droneLookCurve.getPointAt(u, _drL);
    dronePosCurve.getTangentAt(u, _drT0);
    dronePosCurve.getTangentAt(uNext, _drT1);

    // Smoothly interpolate per-segment free-look mix & speed factor
    const nW = DRONE_WAYPOINTS.length;
    const wf = u * nW;
    const wi0 = Math.floor(wf) % nW, wi1 = (wi0 + 1) % nW;
    const wfrac = wf - Math.floor(wf);
    const w0 = DRONE_WAYPOINTS[wi0], w1 = DRONE_WAYPOINTS[wi1];
    const lookMix = w0.lookMix * (1 - wfrac) + w1.lookMix * wfrac;
    const segSpd = (w0.spd * (1 - wfrac) + w1.spd * wfrac) * droneSpeedMult;

    // Free-look FPV blending: forward nose-camera tangent vs hero landmark lock
    _drFwdLook.copy(_drP).addScaledVector(_drT0, 58);
    // Slight FPV nose-down dive pitch bias when descending rapidly
    _drFwdLook.y += Math.max(-14, Math.min(8, _drT0.y * 22));
    _drL.lerpVectors(_drFwdLook, _drL, lookMix);

    // Aggressive FPV banking roll (up to +/- 42 deg = 0.73 rad) driven by turn curvature & speed
    const turnCrossY = _drT0.x * _drT1.z - _drT0.z * _drT1.x;
    const targetBank = Math.max(-0.73, Math.min(0.73, turnCrossY * 6.2 * Math.min(1.5, segSpd)));
    droneSmoothedRoll += (targetBank - droneSmoothedRoll) * 0.14;

    // Silky 360-degree FPV barrel roll in open sky above the Gymnasium (u in [0.555, 0.615])
    let barrelRoll = 0;
    if (!smoothTour && u >= 0.555 && u <= 0.615) {
      const bt = (u - 0.555) / 0.060;
      const smooth = bt * bt * bt * (bt * (bt * 6 - 15) + 10);
      barrelRoll = -smooth * Math.PI * 2;
    }

    // Ultra-wide GoPro/O3 FPV lens FOV (72° panoramic -> 94° low-altitude high-speed dive!)
    const lowAltBoost = Math.max(0, Math.min(1, 1 - (_drP.y - 8) / 55));
    const speedBoost = Math.max(0, Math.min(1, (segSpd - 0.7) / 1.0));
    const targetFov = smoothTour ? 68 + lowAltBoost * 5 + speedBoost * 2 : 70 + lowAltBoost * 14 + speedBoost * 10;
    droneSmoothedFov += (targetFov - droneSmoothedFov) * 0.12;
    if (Math.abs(camera.fov - droneSmoothedFov) > 0.05) {
      camera.fov = droneSmoothedFov;
      camera.updateProjectionMatrix();
    }

    // Drive edge radial motion blur during fast dives & low-altitude sprints (0 extra draw calls)
    if (typeof rideMotionBlur !== "undefined") {
      const targetMb = (filmTier(currentQuality) && !smoothTour) ? Math.max(0, Math.min(0.92, (speedBoost * 0.65 + lowAltBoost * 0.35) * 0.92)) : 0;
      rideMotionBlur = smoothTour ? 0 : rideMotionBlur + (targetMb - rideMotionBlur) * 0.15;
    }

    camera.position.copy(_drP);
    camera.lookAt(_drL);
    camera.rotateZ(smoothTour ? 0 : droneSmoothedRoll + barrelRoll);

    // Telemetry & progress UI
    const dtFrame = Math.max(0.008, (nowMs - droneLastTimeMs) / 1000);
    const speedKmh = Math.min(148, Math.max(32, Math.round((_drP.distanceTo(_drPrev) / dtFrame) * 3.6)));
    _drPrev.copy(_drP);
    droneLastTimeMs = nowMs;

    document.getElementById("cc-title").textContent = w0.title;
    document.getElementById("cc-sub").textContent = w0.sub;
    const secInt = Math.floor(elapsed);
    const totInt = Math.round(totalDur);
    const pad2 = n => String(n).padStart(2, "0");
    const telemEl = document.getElementById("cc-telem");
    if (telemEl) telemEl.textContent = `ALT ${Math.round(_drP.y)}m · ${speedKmh} km/h · FOV ${Math.round(droneSmoothedFov)}° · 00:${pad2(secInt)} / 00:${pad2(totInt)}`;
    const progEl = document.getElementById("cc-prog-bar");
    if (progEl) progEl.style.width = `${(tNorm * 100).toFixed(1)}%`;
    if (droneRecActive) {
      const recBtn = document.getElementById("btn-drone-rec");
      if (recBtn) recBtn.textContent = `⏹ 录制中 ${secInt}/${totInt}s（点击提前保存）`;
    }
    return true;
  }

  let activePhotoSpot = null;
  function formatHourLabel(h) {
    const hh = Math.floor(h);
    const mm = Math.round((h - hh) * 60);
    const pad2 = n => String(n).padStart(2, "0");
    const period = h < 8.6 ? "清晨" : (h < 11.5 ? "上午" : (h < 14.5 ? "午后" : (h < 17.3 ? "下午" : (h < 19.0 ? "黄昏" : "夜景"))));
    return `${pad2(hh)}:${pad2(mm)} ${period}`;
  }

  function buildPostcardDataUrl(targetW = 1920, targetH = 1080, springEdition = false, rainEdition = "") {
    if(recordSize)return null;
    const prevW = window.innerWidth, prevH = window.innerHeight;
    const prevDpr = renderer.getPixelRatio();
    const prevAspect = camera.aspect;
    const pad = Math.round(targetW * 0.022);
    const footerH = Math.round(targetH * 0.118);
    const imgW = targetW - pad * 2;
    const imgH = targetH - pad - footerH;

    // Render crisp offscreen frame at exact postcard viewport aspect & HD resolution
    renderer.setDrawingBufferSize(imgW,imgH,1);
    camera.aspect = imgW / imgH;
    camera.updateProjectionMatrix();
    streamScenery();
    postFx.render(scene, camera, imgW, imgH);

    const out = document.createElement("canvas");
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext("2d");

    // Warm ivory museum postcard border
    ctx.fillStyle = "#faf6ee";
    ctx.fillRect(0, 0, targetW, targetH);

    // Draw crisp 3D frame into postcard window
    ctx.drawImage(renderer.domElement, 0, 0, renderer.domElement.width, renderer.domElement.height, pad, pad, imgW, imgH);

    // Subtle film vignette & thin inner hairline frame
    const vig = ctx.createRadialGradient(targetW / 2, pad + imgH / 2, imgH * 0.34, targetW / 2, pad + imgH / 2, targetW * 0.62);
    vig.addColorStop(0, "rgba(255, 242, 214, 0.02)");
    vig.addColorStop(1, "rgba(20, 15, 10, 0.22)");
    ctx.fillStyle = vig;
    ctx.fillRect(pad, pad, imgW, imgH);
    ctx.strokeStyle = "rgba(44, 36, 27, 0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, imgW, imgH);

    const paperScale8=targetW/1920;
    ctx.scale(paperScale8,paperScale8);
    {
    const targetW=1920,targetH=1080,footerH=127,pad=42;
    // Editorial footer typography watermark
    const seasonInfo = SEASON_META[currentSeason] || { cn: "春 · 樱雨" };
    const timeBadge = formatHourLabel(currentHour);
    const spotLabel = rainEdition?"月塘街南门 · 雨天回信":springEdition?"新图书馆 · 春日邮差":loop727.onboard?'环校巴士沿线':activePhotoSpot ? activePhotoSpot.name : (document.getElementById("loc-title").textContent || "娄底职业技术学院");
    const weatherMap = { clear: "晴朗", rain: "细雨", mist: "晨雾" };
    const wLabel = weatherMap[currentWeather] || "晴朗";

    ctx.fillStyle = "#241d15";
    ctx.font = "bold 38px 'Songti SC', 'STSong', 'Microsoft YaHei', serif";
    ctx.fillText(`月塘来信 · 娄底职院 · ${seasonInfo.cn.split("·")[0].trim()} / ${timeBadge}`, pad + 8, targetH - footerH + 54);

    ctx.fillStyle = "#6b5740";
    ctx.font = "22px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(`取景机位：${spotLabel}   ·   ${seasonInfo.cn}   ·   ${wLabel}   ·   湖南省娄底市月塘街 727 号`, pad + 8, targetH - footerH + 94);

    if(loop727.onboard){
      ctx.fillStyle="#12635a";ctx.font="bold 30px sans-serif";
      ctx.fillText(loop727.ticket?"727 路   /   环游纪念车票":"727 路   /   校园环线",targetW-pad-535,targetH-footerH+70);
    }else if(lastReceipt && inPause()){
      ctx.fillStyle="#12534b";ctx.font="bold 31px sans-serif";
      ctx.fillText(lastReceipt,targetW-pad-551,targetH-footerH+71);
    }
    // Traditional vermilion square seal stamp on bottom right
    const sealSz = 84;
    const sx = targetW - pad - sealSz - 4;
    const sy = targetH - footerH + Math.round((footerH - sealSz) * 0.5);
    const sealColor=rainEdition?(rainEdition==="bus"?"#215b72":"#32664b"):springEdition?"#9c4262":"#b91c1c";
    ctx.strokeStyle = sealColor;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(sx, sy, sealSz, sealSz);
    ctx.fillStyle = sealColor;
    ctx.font = "bold 24px 'Songti SC', 'STSong', serif";
    ctx.fillText(rainEdition?(rainEdition==="bus"?"车窗":"雨铃"):springEdition?"春日":"月塘", sx + 18, sy + 35);
    ctx.fillText(rainEdition||springEdition?"邮戳":"留念", sx + 18, sy + 67);

    }
    // Restore interactive viewport immediately
    renderer.setDrawingBufferSize(prevW,prevH,prevDpr);
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    streamScenery();postFx.render(scene,camera);

    return out.toDataURL("image/png");
  }

  function exportPostcardPng(springEdition = false, rainEdition = "") {
    springEdition=springEdition===true;
    rainEdition=rainEdition==="ride"||rainEdition==="bus"?rainEdition:"";
    if(recordSize){showActionToast("请先结束录制再保存明信片");return;}
    const w8=currentQuality==='uhd'&&frameLimit>=3840?3840:filmTier(currentQuality)&&currentQuality!=='high'&&frameLimit>=2560?2560:1920;
    const dataUrl = buildPostcardDataUrl(w8,w8*9/16,springEdition,rainEdition);
    const spotTag = rainEdition?(rainEdition==='bus'?'雨天回信_车窗邮戳':'雨天回信_雨铃邮戳'):springEdition?'春日邮差_限定邮戳':loop727.onboard?'环校巴士727':activePhotoSpot ? activePhotoSpot.id : 'roam';
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `月塘来信_娄底职院_${spotTag}_${w8*9/16}p.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showActionToast("已导出明信片 · "+w8+" × "+w8*9/16+" PNG");
    return dataUrl;
  }

  document.getElementById("btn-ambient").addEventListener("click", () => toggleAmbientAudio());
  document.getElementById("btn-cinema").addEventListener("click", () => toggleCinemaTour());
  const btnDroneRec = document.getElementById("btn-drone-rec");
  if (btnDroneRec) btnDroneRec.addEventListener("click", () => startDroneRecording());
  const btnDroneSpeed = document.getElementById("btn-drone-speed");
  if (btnDroneSpeed) {
    const speeds = [1.0, 1.35, 0.75];
    let sIdx = 0;
    btnDroneSpeed.addEventListener("click", () => {
      sIdx = (sIdx + 1) % speeds.length;
      droneSpeedMult = speeds[sIdx];
      btnDroneSpeed.textContent = `⚡ 速度: ${droneSpeedMult.toFixed(droneSpeedMult === 1 ? 1 : 2)}×`;
      if (!droneRecActive) {
        const recBtn = document.getElementById("btn-drone-rec");
        if (recBtn) recBtn.textContent = `⏺ 录制完整穿越视频 (${Math.round(getDroneTotalDur())}s)`;
      }
      if (cinemaActive){cinemaElapsed=0;cinemaPrevMs=null;}
    });
  }
  const btnDroneExit = document.getElementById("btn-drone-exit");
  if (btnDroneExit) btnDroneExit.addEventListener("click", () => toggleCinemaTour(false));
  document.getElementById("btn-postcard").addEventListener("click", () => exportPostcardPng());

  window.__cinemaTour = (on) => toggleCinemaTour(on);
  window.__droneSeekSec = (sec) => { if (droneRecActive) return; if (!cinemaActive) toggleCinemaTour(true); cinemaElapsed=Math.max(0,Number(sec)||0)%getDroneTotalDur(); cinemaPrevMs=null; updateCinemaCamera(performance.now()); };
  window.__capturePostcardDataUrl = () => buildPostcardDataUrl();
  window.__ambientStats = () => ({
    glowCount: glowSprites.length,
    npcCount: npcList.length,
    koiCount: koiList.length,
    cinemaActive,
    ambientOn,
  });

  await stage('trees', '正在种植树木…');
  const {
    vegGrp, TREE_EXCLUSION_BOXES, ginkgoCanopies, cherryCanopies, camTreeObstacles,
    camRailObstacles, PARTICLE_COUNT, pGeo, pVel, pMat, particleSys,
  } = buildVegetation({
    DATA, streets61, MOD, scene, M, batcher, crash12, bldGrp, minimapBuildings, DORM_BLDG_RECORDS,
    lakePts, bank6, adminZ0, adminH, f1H, pointInPoly2D, distToPolyEdge,
  });

  const treesAt = indexTrees(camTreeObstacles);

  // 6. Detailed 25+ Part Swappable Vehicles + Player Vehicle
  await stage('vehicles', '正在准备车辆和骑行路线…');
  const vehGrp = new THREE.Group();
  scene.add(vehGrp);

  const parkedVehicles = [];
  const parkedSpawns = [
    [248, -168.6, "sport"], [252, -168.6, "yellow"], [270, -168.6, "scooter"],
    [380, 44, "sport"], [385, 44, "yellow"], [414, 44, "scooter"],
    [-8, -8, "sport"], [52, -8, "yellow"], [277, 200, "scooter"],
    [480, 92, "sport"], [522, -52, "yellow"], [152, -112, "scooter"],
    [-355, -55, "sport"], [460, 196, "yellow"], [172.5, 256, "sport"], [-510, -100, "scooter"],
    [438, -82, "sport"], [362, 152, "yellow"],
  ];
  // Vertex-colored single-draw-call parked vehicle prototype cache (cuts ~280 draw calls -> 1 per parked bike)
  const parkedVehMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.32 });
  const parkedProtoGeoCache = {};
  function buildMergedVehicleGeo(type) {
    if (parkedProtoGeoCache[type]) return parkedProtoGeoCache[type];
    const tmp = MOD.buildDetailedVehicle(type, M);
    tmp.updateMatrixWorld(true);
    const parts = [];
    tmp.traverse(ch => {
      if (!ch.isMesh || !ch.geometry || ch.userData.doorPane) return;
      const g = ch.geometry.index ? ch.geometry.toNonIndexed() : ch.geometry.clone();
      g.applyMatrix4(ch.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const cnt = g.attributes.position.count;
      const col = (ch.material && ch.material.color) ? ch.material.color : new THREE.Color(0x94a3b8);
      const colors = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) { colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b; }
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      parts.push(g);
    });
    const totalVerts = parts.reduce((s, g) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const colArr = new Float32Array(totalVerts * 3);
    let off = 0;
    parts.forEach(g => {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      norm.set(g.attributes.normal.array, off * 3);
      colArr.set(g.attributes.color.array, off * 3);
      off += c;
      g.dispose();
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    merged.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
    merged.computeBoundingSphere();
    parkedProtoGeoCache[type] = merged;
    return merged;
  }
  const optimizeActiveVehicle = createVehicleRenderer({
    scene, skyDome, minimapBuildings, motionPreference, camTreeObstacles, parkedVehMat,
    transmission9, rpm9,
  }, runtime);

  // Batch all 12 parked campus vehicles into 3 InstancedMeshes (sport / yellow / scooter = 3 Draw Calls total!)
  const parkedTypeIMs = {};
  const _pvDummy = new THREE.Object3D();
  ["sport", "yellow", "scooter"].forEach(t => {
    const im = new THREE.InstancedMesh(buildMergedVehicleGeo(t), parkedVehMat, parkedSpawns.length);
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    im.count = 0;
    vehGrp.add(im);
    parkedTypeIMs[t] = im;
  });
  function syncParkedVehicleInstances(cam=null,forward=null,cos=-1) {
    ["sport", "yellow", "scooter"].forEach(t => { parkedTypeIMs[t].count = 0; });
    parkedVehicles.forEach(pv => {
      if(pv.item12?.status)return;
      if(cam){
        const u=pv.mesh.position.x-cam.x,v=pv.mesh.position.z-cam.z;
        const d=Math.hypot(u,v,cam.y),r=currentQuality==='low'?86:currentQuality==='medium'?132:170;
        if(d>r+1.8*cam.y||u*forward.x+v*forward.z-cam.y*forward.y<d*cos-14)return;
      }
      const im = parkedTypeIMs[pv.type] || parkedTypeIMs.sport;
      const idx = im.count++;
      _pvDummy.position.set(pv.mesh.position.x, 0, pv.mesh.position.z);
      _pvDummy.rotation.set(0, pv.mesh.rotation.y, 0);
      _pvDummy.scale.set(1, 1, 1);
      _pvDummy.updateMatrix();
      im.setMatrixAt(idx, _pvDummy.matrix);
    });
    ["sport", "yellow", "scooter"].forEach(t => {
      parkedTypeIMs[t].instanceMatrix.needsUpdate = true;
      parkedTypeIMs[t].visible = parkedTypeIMs[t].count > 0;
    });
  }
  parkedSpawns.forEach(([x, y, t], idx) => {
    // Lightweight virtual transform holder (0 draw calls; rendered via parkedTypeIMs)
    const holder = { position: new THREE.Vector3(x, 0, -y), rotation: { y: (idx % 4) * 0.45 } };
    parkedVehicles.push({ mesh: holder, type: t });
  });
  syncParkedVehicleInstances();

  // Player & State
  let currentSeason = "spring";
  let currentHour = 9.5;
  let camMode = 4;
  let ridingPov = "chase"; // "chase" | "fpv" (1st-person handlebar cockpit)
  let isMounted = true;
  let uiHidden = false;
  let pedalPhase = 0;
  let bellTimer = 0;
  let distTravelled = 0;
  let bumpZ = 0, bumpVz = 0, bumpPitch = 0, bumpPitchVel = 0, brakeDive = 0;
  let pitchSpring = 0, pitchVel = 0, slopePitch = 0, physAccum = 0;
  let wasOnRoad = true;
  let lastGateSide = 0;
  let lastFrontBumpIdx = -1, lastRearBumpIdx = -1;
  let isDrifting = false, driftSlipLat = 0;
  const trailPts = [];

  // Overdrive-City inspired 60Hz fixed-step vehicle tuning per campus vehicle
  const VEHICLE_SPECS = {
    sport:   { maxSpeed: 12.5, reverseMax: 2.8, accel: 8.5, normalGrip: 15.5, driftGrip: 5.7, handbrakeDecel: 9.2, steerRate: 2.84, maxLean: 0.062, wheelieGain: 0.017, diveGain: 0.027, suspK: 152, suspC: 20, wheelRadius: 0.3081 },
    yellow:  { maxSpeed: 8.4,  reverseMax: 2.6, accel: 7.2,  normalGrip: 14.5, driftGrip: 3.1,  handbrakeDecel: 7.4, steerRate: 2.75, maxLean: 0.32, wheelieGain: 0.036, diveGain: 0.060, suspK: 148, suspC: 16.5, wheelRadius: 0.33 },
    scooter: { maxSpeed: 14.2, reverseMax: 3.5, accel: 12.2, normalGrip: 11.0, driftGrip: 2.15, handbrakeDecel: 7.8, steerRate: 2.25, maxLean: 0.34, wheelieGain: 0.048, diveGain: 0.074, suspK: 110, suspC: 12.8, wheelRadius: 0.27 },
  };
  const FIXED_DT = 1 / 60;
  const SPORT_BOOST_MAX=100/3.6,SPORT_BOOST_ACCEL=12.8,SPORT_BOOST_RELEASE=9.6;
  let sportBoosting=false,sportImpactCount=0;

  // Campus speed bump zones (synced 1:1 with web/campus_models.js)
  const SPEED_BUMPS=[[260,-175,0],[166,-120,Math.PI/2],[167,45,Math.PI/2],[171,225,Math.PI/2],[348,-50,Math.PI/2],[400,65,Math.PI/2],[562,85,Math.PI/2],[-6,-19,0],[58,-18.5,0],[220,9,0],[376,10,0],[420,10,0],[495,10,0],[-122,59,Math.PI/2]].map(([bx,by,ang])=>({bx,by,cos:Math.cos(ang),sin:Math.sin(ang),half:streets61.nearest(bx,by).road.h-.21}));

  // Accurate ground elevation query: Main Teaching Building upper terrace (Z=2.10m),
  // symmetrical left/right sloped ramps (Z=0.14 -> 2.12m), central 3-flight stairs, & speed bumps
  function getGroundHeight(x, y) {
    if(Math.abs(x+85)<3.19&&y>=71.7&&y<=128)return .086;
    if(x>524&&x<648&&y>=-88&&y<4&&!(x<548&&Math.abs(y+56)<7))return bank6.height(x,y);
    if(x>=350.81&&x<=373.19&&y>31.7&&y<84){
      const d=(71-y)/.91-36;
      if(d>1.92)return .056+.045*THREE.MathUtils.smoothstep(y,31.7,36.4928);
      if(d>0)return .10+.246*(Math.abs(x-362)<3.075?1-d/1.92:1-Math.floor(d/.64)/3);
      return .346-.246*THREE.MathUtils.clamp((-d-2.91)/1.99,0,1);
    }
    let z=0;
    if(Math.hypot(x-541,y+56)<6.0)return .55;
    if(x>=524&&x<537&&Math.abs(y+56)<=1.92)return .5*Math.min(1,(x-524)/3);
    if(x>175&&x<337&&y<-28&&y>-70){x=260+(x-255)/1.09;y+=13;}
    // 1. Main Teaching Building Forecourt zone (X: 188..332, Y: -54..-20)
    if (x >= 188 && x <= 332 && y >= -54 && y <= -20) {
      // Upper drop-off terrace apron (X=191..329, Y=-32.2..-20.8, Z=2.10)
      if (x >= 191 && x <= 329 && y >= -32.2 && y <= -20.8) {
        z = Math.max(z, 2.10);
      }
      // Central 3-flight grand ceremonial staircase (X=247..273, Y=-48.5..-31.5)
      if (x >= 246.8 && x <= 273.2 && y >= -48.6 && y <= -31.4) {
        const t = Math.max(0, Math.min(1, (y - (-48.5)) / 17.0));
        // Add subtle step cadence ripple over the 3 flights (flat on landings)
        const onLanding = (y >= -44.0 && y <= -42.2) || (y >= -37.7 && y <= -35.9);
        const ripple = onLanding ? 0 : Math.sin(t * Math.PI * 36) * 0.018;
        z = Math.max(z, 0.05 + t * 2.05 + ripple);
      }
      // Symmetrical Left (side=-1) & Right (side=+1) upward sloped asphalt ramps
      for (let sIdx = 0; sIdx < 2; sIdx++) {
        const side = sIdx === 0 ? -1 : 1;
        const x0 = 260 + side * 58.0, y0 = -48.6;
        const ux = -side * 36.0, uy = 16.8;  // uphill axis (0 -> 1)
        const vx =  side * 8.2,  vy = -3.4;  // width axis (0 -> 1)
        const det = ux * vy - uy * vx;
        const dx = x - x0, dy = y - y0;
        const u = (dx * vy - dy * vx) / det;
        const v = (ux * dy - uy * dx) / det;
        if (u >= -0.05 && u <= 1.06 && v >= -0.08 && v <= 1.08) {
          const uc = Math.max(0, Math.min(1, u));
          z = Math.max(z, 0.14 + uc * (2.12 - 0.14));
        }
        // Triangular sloped green island between staircase and ramp
        const ax = 260 + side * 15.6, ay = -48.4;
        const bx = 260 + side * 55.8, by = -48.4;
        const cx = 260 + side * 15.6, cy = -32.2;
        const d00 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
        const d01 = (bx - ax) * (cx - ax) + (by - ay) * (cy - ay);
        const d11 = (cx - ax) * (cx - ax) + (cy - ay) * (cy - ay);
        const d20 = (x - ax) * (bx - ax) + (y - ay) * (by - ay);
        const d21 = (x - ax) * (cx - ax) + (y - ay) * (cy - ay);
        const denom = d00 * d11 - d01 * d01;
        const bw = (d11 * d20 - d01 * d21) / denom;
        const cw = (d00 * d21 - d01 * d20) / denom;
        if (bw >= -0.02 && cw >= -0.02 && (bw + cw) <= 1.02) {
          z = Math.max(z, 0.18 + Math.max(0, Math.min(1, cw)) * (2.12 - 0.18));
        }
      }
    }
    return z;
  }

  function findSpeedBumpHit(x, y) {
    for (let i = 0; i < SPEED_BUMPS.length; i++) {
      const sb = SPEED_BUMPS[i];
      const dx = x - sb.bx, dy = y - sb.by;
      const lx = dx * sb.cos + dy * sb.sin;
      const ly = -dx * sb.sin + dy * sb.cos;
      if (Math.abs(lx) <= 0.42 && Math.abs(ly) <= sb.half) return i;
    }
    return -1;
  }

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
  let lastSkidX = 1e9, lastSkidY = 1e9;
  for (let i = 0; i < SKID_POOL_MAX; i++) {
    skidIM.setMatrixAt(i, _skidZeroM);
    skidPool.push({ x: 0, y: 0, z: 0, yaw: 0, slope: 0, life: 0, maxLife: 14.0 });
  }
  skidIM.instanceMatrix.needsUpdate = true;
  worldGrp.add(skidIM);

  // =========================================================================
  // 2. 主干道与广场柔和地面接触阴影 (Contact Shadows — 1 Single InstancedMesh!)
  //    索引 0: 车辆，其后按组为行人、鸽群和街旁物件
  // =========================================================================
  const contactShadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, "rgba(10,14,22,0.72)");
    g.addColorStop(0.45, "rgba(10,14,22,0.38)");
    g.addColorStop(0.78, "rgba(10,14,22,0.11)");
    g.addColorStop(1.0, "rgba(10,14,22,0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  const staticContactList = [
    // Parked bikes/scooters (12)
    ...parkedSpawns.map(([x, y]) => [x, y, 0.03, 1.35, 2.25, 0]),
    // Campus benches along plazas & main avenue (13)
    ...[
      [246, -135], [274, -135], [246, -80], [274, -80],
      [343, 19], [376, 19], [408, -96], [445, -96],
      [514, 45], [536, 45], [525, -68], [10, 4.5], [42, 4.5],
    ].map(([x, y]) => [x, y, 0.03, 2.45, 1.15, 0]),
    // Main Avenue, South Gate, Library & Lakefront streetlamps & flagpoles (32)
    ...[
      [247,-163],[247,-123],[247,-83],[247,-103],[247,-143],[273,-163],[273,-123],
      [273,-83],[273,-103],[273,-143],[161,30],[161,56],
      [244,-168],[276,-168],[244,-142],[276,-142],
      [331,17],[331,32],[388,17],[388,32],[179,109],[273,109],
      [257.6,-125],[260,-125],[262.4,-125],
      [245,-92],[275,-92],[140,-135],[525,-48],[525,-64],[340,27],[383,27],

    ].map(([x, y]) => [x, y, 0.03, 1.65, 1.65, 0]),
  ];
  const CS_DYNAMIC_OFFSET = 1 + npcList.length + 32 + 2 + 16 + 24; // vehicle, pedestrians, pigeon banks
  const CS_TOTAL = CS_DYNAMIC_OFFSET + staticContactList.length;
  const csGeo = new THREE.PlaneGeometry(1, 1);
  csGeo.rotateX(-Math.PI / 2);
  const csMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex, transparent: true, opacity: 0.52, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3,
  });
  const contactShadowIM = new THREE.InstancedMesh(csGeo, csMat, CS_TOTAL);
  contactShadowIM.userData.noBatch = true;
  contactShadowIM.frustumCulled = false;
  const _csDummy = new THREE.Object3D();
  staticContactList.forEach(([x, y, zOff, sx, sy, rot], idx) => {
    const gz = getGroundHeight(x, y);
    _csDummy.position.set(x, gz + zOff + .079, -y);
    _csDummy.rotation.set(0, rot, 0);
    _csDummy.scale.set(sx, 1, sy);
    _csDummy.updateMatrix();
    contactShadowIM.setMatrixAt(CS_DYNAMIC_OFFSET + idx, _csDummy.matrix);
  });
  contactShadowIM.instanceMatrix.needsUpdate = true;
  worldGrp.add(contactShadowIM);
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
    if (currentQuality === "low") {
      if (wakeIM.visible) clearWakePool();
      return;
    }
    const speedMag = Math.hypot(player.vx, player.vy);
    const isRain = (currentWeather === "rain");
    const isSpring = (currentSeason === "spring");
    if (camMode === 4 && isMounted && speedMag > 1.8) {
      const rate = (speedMag - 1.5) * (isRain ? 18.0 : 11.5) * (isDrifting ? 1.55 : 1.0);
      wakeEmitAccum = Math.min(8,wakeEmitAccum + rate * dt);
      const rx = player.x + Math.sin(player.yaw) * (activeVehicle.userData.type==='sport'?1.09:.72);
      const ry = player.y - Math.cos(player.yaw) * (activeVehicle.userData.type==='sport'?1.09:.72);
      const rz = Math.max(0, player.z) + 0.05;
      let spawned = 0;
      while (wakeEmitAccum >= 1.0 && spawned < 6) {
        wakeEmitAccum -= 1.0;
        const track=activeVehicle.userData.type==='sport'?((wakeHead%2)?.665:-.665):0;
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

  // =========================================================================
  // 第三人称骑行镜头动力学与防穿墙回拉 (Adaptive FOV + Banking Roll + Anti-Clip)
  // =========================================================================
  let rideMotionBlur = 0.0;
  let chaseSmoothFov = 54.0;
  let chaseSmoothRoll = 0.0;
  let chaseSafeArmDist = 5.55;
  let chaseCamPulledIn = false;
  const _chaseCamGoal = new THREE.Vector3();

  const sportPosePrev={},sportPoseNow={},sportPose={},sportView={ready:false,yaw:0,z:0,fov:54,arm:5.55,hold:0,roll:0};
  const sportEye=new THREE.Vector3(),sportHeading=new THREE.Quaternion();
  const sportYawAxis=new THREE.Vector3(0,1,0);
  const sportMix=(a,b,t)=>a+(b-a)*t;
  const sportEase=(dt,rate)=>1-Math.exp(-rate*dt);
  const sportYawDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function resetSportPresentation(){
    sportView.ready=false;sportPoseNow.x=NaN;
  }
  function saveSportPose(p){
    p.x=player.x;p.y=player.y;p.z=player.z;p.yaw=player.yaw;
    p.heave=bumpZ;p.pitch=slopePitch+pitchSpring+bumpPitch;p.slope=slopePitch;
    p.lean=player.lean;p.steer=player.steer;
  }
  function transmission9(v){return v<24?1:v<44?2:v<68?3:v<89?4:5}
  function rpm9(v){return 920+v*[0,217,119,78,59,47][transmission9(v)]}
  function renderSportDrive(dt,fwd,turn,brake){
    // Interpolation renders car, avatar and camera at the same timestamp. Physics and HUD stay authoritative.
    const jump=!Number.isFinite(sportPoseNow.x)||Math.abs(sportPoseNow.x-player.x)+Math.abs(sportPoseNow.y-player.y)>.002||
      Math.abs(sportYawDelta(sportPoseNow.yaw,player.yaw))>.005;
    if(jump){
      saveSportPose(sportPosePrev);saveSportPose(sportPoseNow);
      sportView.ready=false;physAccum=0;
    }
    physAccum=Math.min(.10,physAccum+dt);
    while(physAccum+1e-9>=FIXED_DT){
      physAccum=Math.max(0,physAccum-FIXED_DT);saveSportPose(sportPosePrev);
      stepVehiclePhysics(FIXED_DT,fwd,turn,brake);
      saveSportPose(sportPoseNow);
    }
    const mix=Math.min(1,physAccum/FIXED_DT);
    for(const k of ['x','y','z','heave','pitch','slope','lean','steer'])sportPose[k]=sportMix(sportPosePrev[k],sportPoseNow[k],mix);
    sportPose.yaw=sportPosePrev.yaw+sportYawDelta(sportPosePrev.yaw,sportPoseNow.yaw)*mix;
    const p=sportPose,v=sportView,isFpv=ridingPov==='fpv',speed=Math.hypot(player.vx,player.vy),reduce=motionPreference.matches;
    activeVehicle.position.set(p.x,Math.max(0,p.z)+Math.max(-.025,p.heave*.58),-p.y);
    activeVehicle.rotation.set(p.slope+(p.pitch-p.slope)*.63,p.yaw,p.lean);
    activeVehicle.userData.steerPivot.rotation.y=p.steer;
    // Four independently damped contact points, isolated from the eye transform.
    const cy9=Math.cos(p.yaw),sy9=Math.sin(p.yaw);
    for(const spin of activeVehicle.userData.carWheelSpins){
      const wp=spin.parent.position,x=wp.x*1.36,z=wp.z*1.48;
      const tx=p.x+x*cy9+z*sy9,ty=p.y+x*sy9-z*cy9;
      const road=getGroundHeight(tx,ty)+(findSpeedBumpHit(tx,ty)>=0?.046:0);
      const extension=road-activeVehicle.position.y+activeVehicle.rotation.x*z-p.lean*x;
      wp.y+=(.239+THREE.MathUtils.clamp(extension/1.3,-.048,.029)-wp.y)*sportEase(dt,21);
    }
    MOD.updateVehicleRig(activeVehicle,p.steer,brake,pedalPhase,bellTimer,player.speed,isFpv);
    showSeatedDriver();
    sportBoosting=!parkAssist&&!job&&!brake&&fwd>.05&&!!(keys.ShiftLeft||keys.ShiftRight);
    const base=isFpv?66:54;
    if(!v.ready){
      v.ready=true;v.yaw=p.yaw;v.z=p.z;v.fov=base;v.arm=chaseCamDist;v.hold=0;v.roll=0;
    }
    v.z+= (p.z-v.z)*sportEase(dt,10);
    v.z=Math.max(p.z-.34,Math.min(p.z+.34,v.z));
    v.yaw+=sportYawDelta(v.yaw,p.yaw)*sportEase(dt,isFpv?20:12);
    v.yaw=p.yaw-Math.max(-.22,Math.min(.22,sportYawDelta(v.yaw,p.yaw)));
    const speedShape=THREE.MathUtils.smoothstep(speed,5,SPORT_BOOST_MAX);
    const target=base+(reduce?0:speedShape*(isFpv?5:11));
    v.fov=reduce?base:v.fov+(target-v.fov)*sportEase(dt,3.5);
    if(Math.abs(camera.fov-v.fov)>.012){camera.fov=v.fov;camera.updateProjectionMatrix();}
    if(isFpv||doorTransit||activePhotoSpot){sweep10.pitch=sweep10.yaw=sweep10.look=sweep10.tilt=0;}
    if(!orbitDrag9){
      const restore=sportEase(dt,speed>1?6:4.9);
      sweep10.look*=1-restore;sweep10.tilt*=1-restore;
    }
    sweep10.yaw+=sportYawDelta(sweep10.yaw,sweep10.look)*sportEase(dt,19);
    sweep10.yaw=Math.atan2(Math.sin(sweep10.yaw),Math.cos(sweep10.yaw));
    sweep10.pitch+=(sweep10.tilt-sweep10.pitch)*sportEase(dt,17);
    const viewYaw10=v.yaw+sweep10.yaw,sn=Math.sin(viewYaw10),cs=Math.cos(viewYaw10);
    const inspection10=Math.min(1,Math.abs(sweep10.yaw)*1.75+Math.abs(sweep10.pitch)*2);

    if(isFpv){
      // Stabilize to a road horizon; don't reuse the wheel-bump or body roll in the eye transform.
      sportHeading.setFromAxisAngle(sportYawAxis,p.yaw);
      sportEye.set(-.263,.829,.045).multiply(activeVehicle.scale).applyQuaternion(sportHeading);
      camera.position.set(p.x+sportEye.x,v.z+sportEye.y+p.heave*.12,-p.y+sportEye.z);
      const eyePitch=player.pitch+(reduce?0:p.slope*.32);
      camera.lookAt(camera.position.x-sn*12,camera.position.y+Math.tan(eyePitch)*12,camera.position.z-cs*12);
      chaseSmoothRoll=0;
    }else{
      const h=v.z+1.89+chaseCamDist*.12+sweep10.pitch;
      const safe=resolveSafeChaseCamDist(p.x,p.y,Math.max(v.z,p.z-.12),viewYaw10,chaseCamDist,h);
      if(safe<v.arm){v.arm=safe;v.hold=.11;}
      else if(v.hold>0)v.hold=Math.max(0,v.hold-dt);
      else v.arm+=(safe-v.arm)*sportEase(dt,5.2);
      chaseSafeArmDist=v.arm;chaseCamPulledIn=chaseCamDist-v.arm>.25;
      camera.position.set(p.x+sn*v.arm,v.z+1.89+v.arm*.12+sweep10.pitch,-p.y+cs*v.arm);
      const lead10=4*(1-inspection10);
      camera.lookAt(p.x-sn*lead10,v.z+THREE.MathUtils.lerp(1.42+player.pitch*2.2,.73,inspection10),-p.y-cs*lead10);
      const targetRoll=reduce?0:Math.max(-.018,Math.min(.018,-p.steer*.032*Math.min(1,speed/6)));
      v.roll=reduce?0:v.roll+(targetRoll-v.roll)*sportEase(dt,7.5);
      chaseSmoothRoll=v.roll;
      if(Math.abs(v.roll)>.0003)camera.rotateZ(v.roll);
    }
    chaseSmoothFov=v.fov;
    rideMotionBlur=0;
  }

  const player = { x: DATA.landmarks[0].x, y: DATA.landmarks[0].y, z: 0, yaw: DATA.landmarks[0].yaw, pitch: -0.06, speed: 0, vx: 0, vy: 0, lean: 0, steer: 0, vz: 0 };
  let activeVehicle = optimizeActiveVehicle(MOD.buildDetailedVehicle("sport", M));
  activeVehicle.rotation.order = "YXZ";
  activeVehicle.position.set(player.x, 0, -player.y);
  vehGrp.add(activeVehicle);

  // Pedestrian rig and camera are deliberately separate from the cyclist and aerial cameras.
  let walkPov="first",walkEffective="first",walkArm=0,walkCameraYaw=0,walkStride=0,walkEffort=0;
  const walkRig=new THREE.Group();walkRig.name="月塘步行信使";walkRig.visible=false;scene.add(walkRig);
  const courier8 = loadCourier8(models.courier);
  models = null;
  walkRig.add(courier8.mesh);
  const {Hips:walkerSpine,Chest:walkerUpper,Neck:walkerNeck,Pack:walkPack9}=courier8.joints;
  let pace9=0,inertia9=0,orbit9=0,orbitDrag9=false,orbitX9=0;
  const walkerLegs=[],walkerArms=[];
  for(const prefix of ['Left','Right']){
    const part=key=>courier8.joints[prefix+key];
    walkerLegs.push({leg:part('Hip'),knee:part('Knee'),shoe:part('Foot')});
    walkerArms.push({arm:part('Shoulder'),elbow:part('Elbow'),clav:part('Clavicle'),wrist:part('Wrist')});
  }
  window.__courierInfo=()=>({bones:courier8.mesh.skeleton.bones.length,vertices:courier8.mesh.geometry.attributes.position.count,visible:walkRig.visible});
  const { resolveSafeChaseCamDist, walkMaxArm } = createCameraCollision({
    buildingsAt, treesAt, camRailObstacles, player, getGroundHeight,
  });
  function setWalkCamera(dt,snap=false){
    const x=player.x,y=player.y,z=player.z;
    // Check the known interior volumes directly; the HUD's venue flag may be one frame behind an entry.
    const sheltered=(Math.abs(x-362)<11&&y>38&&y<83&&z<5)||
      (Math.abs(x-332)<37&&Math.abs(y-205)<28&&z<12)||(x>525&&x<549&&Math.abs(y+56)<5);
    if(snap){walkCameraYaw=player.yaw;orbitDrag9=false;orbit9=0;}
    else{
      if(!orbitDrag9)orbit9*=Math.exp(-6*dt);
      const angle=player.yaw+orbit9-walkCameraYaw;
      walkCameraYaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-12*dt));
    }
    const ideal=sheltered?2.26:3.62;
    const safe=walkPov==='third'?walkMaxArm(walkCameraYaw,ideal):0;
    walkArm=snap?0:walkArm;
    const newArm=snap?safe:Math.min(safe,walkArm+(safe-walkArm)*(1-Math.exp(-9.5*dt)));
    walkArm=walkPov==='third'?newArm:0;
    const visible=walkPov==='third'&&safe>(walkEffective==='third'?.82:1.12);
    walkEffective=visible?'third':'first';
    if(visible&&walkArm<.8)walkArm=Math.min(safe,.82);
    const fov=visible?58:54;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    if(visible){
      camera.position.set(player.x+Math.sin(walkCameraYaw)*walkArm,player.z+1.22+.33*walkArm,-player.y+Math.cos(walkCameraYaw)*walkArm);
      camera.lookAt(player.x-Math.sin(walkCameraYaw)*1.14,player.z+1.38+THREE.MathUtils.clamp(player.pitch,-.55,.5)*1.7,-player.y-Math.cos(walkCameraYaw)*1.14);
    }else{
      camera.position.set(player.x,player.z+1.65,-player.y);
      camera.lookAt(player.x-Math.sin(player.yaw)*6,player.z+1.65+Math.sin(player.pitch)*6,-player.y-Math.cos(player.yaw)*6);
    }
    walkRig.visible=visible&&!cinemaActive&&!loop727.onboard&&!spotCamLock&&!spotCamTransition;
    updatePovButton();
  }
  // Walks are solved from feet on the campus surface, not a sine wave playing over a translating avatar.
  const GAIT_THIGH=.357,GAIT_SHIN=.410,GAIT_SOLE=.064;
  const GAIT_DOWN=new THREE.Vector3(0,-1,0),GAIT_UP=new THREE.Vector3(0,1,0);
  const glocal=new THREE.Vector3(),gdir=new THREE.Vector3(),gknee=new THREE.Vector3(),gshin=new THREE.Vector3(),
        gactual=new THREE.Vector3(),gworld=new THREE.Quaternion(),gsoleQ=new THREE.Quaternion(),gtilt=new THREE.Quaternion();
  const gait={feet:[],swing:null,next:0,pace:0,settle:0,clock:0,yaw:0,x:Infinity,y:Infinity,turn:0,arm:[0,0],trace:[],support:0,sway:0,hip:.79,phase:0,torque:0,chestRoll:0,chestYaw:0,chestPitch:0};
  let walkDrive=0,walkTurnAxis=0;
  const motion10={lift:0,impact:0,wasAir:false,yaw:0,tilt:0,idle:0,air:0};
  const axis10=new THREE.Vector3(1,0,0),hip10=new THREE.Vector3();
  const gaitClamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const gaitAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function gaitFootPoint(side,yaw,ahead=0){
    const sideGap=.105*side;
    return {x:(gait.sampleX??player.x)+sideGap*Math.cos(yaw)-ahead*Math.sin(yaw),
            y:(gait.sampleY??player.y)+sideGap*Math.sin(yaw)+ahead*Math.cos(yaw)};
  }
  function gaitLanding(side,vx,vy,period,dyaw,settle=false){
    const speed=Math.hypot(vx,vy),yaw=player.yaw+gaitClamp(dyaw*period*.43,-.33,.33);
    const foot=gaitFootPoint(side,yaw),catchup=settle?0:period+Math.min(.161,.304/Math.max(.35,speed));
    let x=foot.x+vx*catchup,y=foot.y+vy*catchup,ground=getGroundHeight(x,y);
    // Don't put a foot through a facade or down a ledge simply to finish a visual step.
    for(let i=0;i<5&&(Math.abs(ground-player.z)>.40||hitsCollider(x,y,ground+.10));i++){
      x=(x+foot.x)*.5;y=(y+foot.y)*.5;ground=getGroundHeight(x,y);
    }
    return {x,y,z:ground+GAIT_SOLE,yaw:yaw-side*.055};
  }
  function resetWalkGait(){
    gait.feet=[];gait.swing=null;gait.next=0;gait.pace=0;gait.settle=0;gait.clock=0;gait.turn=0;
    gait.arm[0]=gait.arm[1]=0;gait.trace=[];
    gait.x=Infinity;gait.y=Infinity;gait.yaw=player.yaw;
    gait.sway=gait.phase=gait.support=gait.torque=gait.chestRoll=gait.chestYaw=gait.chestPitch=0;gait.hip=.79;
    Object.assign(motion10,{lift:0,impact:0,wasAir:false,yaw:0,tilt:0,idle:0,air:0});
    for(const b of walkerArms){b.wrist.rotation.set(0,0,0);b.clav.rotation.set(0,0,0);}
    walkPack9.scale.setScalar(1);pace9=inertia9=0;
    walkDrive=0;walkTurnAxis=0;walkEffort=0;
    walkerUpper.rotation.set(0,0,0);walkerNeck.rotation.set(0,0,0);
    for(const leg of walkerLegs)leg.shoe.rotation.set(0,0,0);
  }
  function stepWalkRig(dist,dt,direction,moveX=0,moveY=0,turnRate=0){
    const inv=dt>0?1/dt:0,vx=moveX*inv,vy=moveY*inv,velocity=Math.hypot(vx,vy);
    walkStride+=dist*(direction<0?-1:1)*5.8;
    gait.clock+=dt;gait.pace+=(velocity-gait.pace)*(1-Math.exp(-11*dt));
    gait.turn+=(turnRate-gait.turn)*(1-Math.exp(-9*dt));
    const onGround=player.z<getGroundHeight(player.x,player.y)+.13;
    if(gait.feet.length!==2||Math.hypot(gait.x-player.x,gait.y-player.y)>.95||Math.abs(gaitAngle(player.yaw-gait.yaw))>1.4){
      gait.feet=[gaitLanding(-1,0,0,0,0,true),gaitLanding(1,0,0,0,0,true)];
      gait.swing=null;gait.next=0;gait.settle=0;gait.support=0;
    }
    gait.x=player.x;gait.y=player.y;gait.yaw=player.yaw;
    const advance=velocity>.06,turning=Math.abs(turnRate)>.22,reverse=direction<-.06;
    if(advance||turning)gait.settle=.36;
    else gait.settle=Math.max(0,gait.settle-dt);
    const run=THREE.MathUtils.smoothstep(gait.pace,2.36,3.81);
    const m=motion10;
    if(m.wasAir&&onGround){m.impact=.079;gait.feet=[-1,1].map(a=>gaitLanding(a,0,0,0,0,true));}
    m.wasAir=!onGround;
    m.impact*=Math.exp(-10*dt);
    m.air+=((onGround?0:1)-m.air)*(1-Math.exp(-16*dt));
    m.idle=gait.pace<.09&&Math.abs(turnRate)<.1&&onGround?m.idle+dt:0;
    const active=Math.min(1,gait.pace/1.88);
    if(!onGround){
      gait.swing=null;
      const flight=THREE.MathUtils.clamp((5.4-player.vz)/10.8,0,1);
      const tuck=Math.sin(flight*Math.PI),lead=gait.next===0?-1:1;
      gait.feet=[-1,1].map(side=>{
        const front=side===lead;
        const p=gaitFootPoint(side,player.yaw,(front?.21:-.268)*tuck);
        return {...p,z:player.z+.064+(front?.296:.176)*tuck,yaw:player.yaw,tip:(front?.04:-.55)*tuck};
      });
      gait.settle=.25;
    }else if(dt>0){
      const slices=Math.max(1,Math.ceil(dt/.020)),tick=dt/slices;
      // Advance contacts in small steps even on a slow frame; don't drag a supporting sole for the leftover frame.
      for(let slice=1;slice<=slices;slice++){
      gait.sampleX=player.x-moveX*(1-slice/slices);
      gait.sampleY=player.y-moveY*(1-slice/slices);
      if(gait.support>0)gait.support=Math.max(0,gait.support-tick);
      if(!gait.swing&&gait.support<=1e-5){
        let leg=gait.next;
        let period=gaitClamp(.477-.075*gait.pace+.037*run,.203,.41);
        if(gait.pace<1.12&&Math.abs(direction)>.33&&advance)period=Math.min(period,.273);
        const settle=!advance&&!turning;
        const loose=gait.feet.map((p,i)=>{
          const f=gaitFootPoint(i===0?-1:1,player.yaw,0);
          return Math.hypot(f.x-p.x,f.y-p.y)+Math.abs(gaitAngle(player.yaw-p.yaw))*.24+Math.max(0,p.z-getGroundHeight(p.x,p.y)-GAIT_SOLE)*2;
        });
        if(settle){leg=loose[0]>loose[1]?0:1;period=.24;}
        if((advance||turning)||(gait.settle>.015&&loose[leg]>.12)){
          const side=leg===0?-1:1,from={...gait.feet[leg]};
          gait.swing={leg,from,dest:gaitLanding(side,vx,vy,period,turnRate,settle),time:0,period,settle,
                      lift:settle?.043:.045+active*.034+run*.152};
        }
      }
      if(gait.swing){
        const s=gait.swing;
        const common=gait.feet[1-s.leg],natural=gaitFootPoint(s.leg===0?1:-1,player.yaw);
        const extension=Math.hypot(common.x-natural.x,common.y-natural.y);
        const transferRate=s.settle?1:1+1.28*THREE.MathUtils.smoothstep(extension,.365,.545);
        s.time=Math.min(s.period,s.time+tick*transferRate);
        const t=s.time/s.period,side=s.leg===0?-1:1;
        if(t<.86&&!s.settle){
          const goal=gaitLanding(side,vx,vy,Math.max(.022,s.period-s.time),turnRate,!advance&&!turning);
          const a=1-Math.exp(-(gait.pace<1.7?24:20)*tick);
          s.dest.x+=(goal.x-s.dest.x)*a;s.dest.y+=(goal.y-s.dest.y)*a;
          s.dest.z=getGroundHeight(s.dest.x,s.dest.y)+GAIT_SOLE;
          s.dest.yaw+=gaitAngle(goal.yaw-s.dest.yaw)*a;
        }
        const mid10=t-.073*Math.sin(t*Math.PI)*(1-2*run);
        const blend=mid10*mid10*(3-2*mid10),mixed={x:s.from.x+(s.dest.x-s.from.x)*blend,y:s.from.y+(s.dest.y-s.from.y)*blend};
        const toe=(-(run*.38+.261)*Math.sin(t*Math.PI*1.27)+.058*Math.sin(t*2*Math.PI))*(reverse?-.64:1);
        const stair10=Math.max(0,s.dest.z-s.from.z);
        gait.feet[s.leg]={...mixed,z:Math.max(getGroundHeight(mixed.x,mixed.y)+GAIT_SOLE,
          s.from.z+(s.dest.z-s.from.z)*blend)+(s.lift+stair10*.48)*Math.pow(Math.sin(t*Math.PI),1.26),
          yaw:s.from.yaw+gaitAngle(s.dest.yaw-s.from.yaw)*blend,tip:toe};
        if(t>=1){
          gait.feet[s.leg]={...s.dest};gait.next=1-s.leg;gait.swing=null;
          // A brief overlap in ground contact reads as a walk rather than alternating marching legs.
          const supportGap=Math.hypot(common.x-natural.x,common.y-natural.y);
          gait.support=s.settle?.033:(.033-.017*run)*(1-THREE.MathUtils.smoothstep(supportGap,.35,.54));
        }
      }
      }
      gait.sampleX=gait.sampleY=null;
    }
    walkEffort=active;
    if(!walkRig.visible){gait.trace=[];return;}
    walkRig.position.set(player.x,player.z,-player.y);walkRig.rotation.set(0,player.yaw,0);
    const contact=gait.swing?1-gait.swing.leg:gait.next,side=contact===0?-1:1;
    const stepT=gait.swing?gait.swing.time/gait.swing.period:1;
    const transfer=Math.sin(stepT*Math.PI);
    const stepWave10=side*Math.cos(Math.PI*stepT)*active;
    const rest10=motionPreference.matches?0:THREE.MathUtils.smoothstep(m.idle,.5,2);
    const glance10=rest10*(.23*Math.sin(m.idle*1.11)+.105*Math.sin(m.idle*.41));
    const plant10=1-Math.exp(-dt*16);
    m.yaw+=(stepWave10-m.yaw)*plant10;
    m.tilt+=((1-transfer)*active-m.tilt)*plant10;
    m.lift+=((transfer-.5)*.034*active-m.lift)*plant10;
    const swayTarget=side*(.006+.030*transfer)*active*(1-.38*run);
    gait.sway+=(swayTarget-gait.sway)*(1-Math.exp(-12*dt));
    const pulse=side*Math.sin(Math.PI*(stepT-.12))*active;
    gait.torque+=(pulse-gait.torque)*(1-Math.exp(-13*dt));
    const turn=gaitClamp(gait.turn,-1.5,1.5);
    const desiredHip=.811+m.lift-.038*run+.005*Math.sin(gait.clock*2.65)*(1-active)-m.impact-.037*m.air;
    gait.hip+=(desiredHip-gait.hip)*(1-Math.exp(-14*dt));
    let hip=gait.hip;
    for(let j=0;j<gait.feet.length;j++){
      const f=gait.feet[j],center=gaitFootPoint(j===0?-1:1,player.yaw,0);
      const reach=Math.min(.663,Math.hypot(f.x-center.x-gait.sway*Math.cos(player.yaw),f.y-center.y-gait.sway*Math.sin(player.yaw)));
      const limit=f.z-player.z+Math.sqrt(Math.max(.102,.761*.761-reach*reach));
      hip=Math.min(hip,limit-.004);
    }
    const pitch=(.049*active+.135*run)*(reverse?-.47:1);
    walkerSpine.position.set(gait.sway,gaitClamp(hip-.85,-.221,-.012),-.018*active*(reverse?-.51:1));
    walkerSpine.rotation.set(-pitch*.42,-m.yaw*.094,.044*gait.torque+.018*turn);
    // Rotate around the pelvis instead of swinging the feet around the ground origin.
    hip10.set(0,.85,0).applyQuaternion(walkerSpine.quaternion);
    walkerSpine.position.x-=hip10.x;walkerSpine.position.y+=.85-hip10.y;walkerSpine.position.z-=hip10.z;
    walkerSpine.position.x+=.009*rest10*Math.sin(gait.clock*1.12);
    gait.chestYaw+=(m.yaw*.194+.078*turn-gait.chestYaw)*(1-Math.exp(-10*dt));
    gait.chestRoll+=(-gait.torque*.046+.041*turn-gait.chestRoll)*(1-Math.exp(-9*dt));
    gait.chestPitch+=(-pitch*.53+.024*transfer*active-gait.chestPitch)*(1-Math.exp(-10*dt));
    const accel9=dt>.0001?gaitClamp((gait.pace-pace9)/dt,-5,5):0;
    pace9=gait.pace;inertia9+=(accel9-inertia9)*(1-Math.exp(-7*dt));
    const impulse9=inertia9*.022*(reverse?-1:1);
    walkerUpper.rotation.set(gait.chestPitch-impulse9-.12*m.air-.68*m.impact,gait.chestYaw+glance10*.24,gait.chestRoll+.03*turn*run);
    walkerNeck.position.y=.555+.0025*Math.sin(gait.clock*2.6);
    const lag9=1-Math.exp(-9*dt);
    walkPack9.rotation.x+=(-.018-.11*transfer*active-.8*Math.abs(impulse9)-walkPack9.rotation.x)*lag9;
    walkPack9.rotation.z+=(-.094*gait.torque-.063*turn-walkPack9.rotation.z)*lag9;
    walkPack9.position.y=.374+.018*active*transfer;
    walkPack9.position.z=.123+.013*active;

    const rest8=(1-active)*(motionPreference.matches?0:1);
    walkerUpper.rotation.x+=.009*Math.sin(gait.clock*2.55)*rest8;
    walkerNeck.rotation.set(-gait.chestPitch*.65+.012*rest8*Math.cos(gait.clock*1.36),
       .217*turn-gait.chestYaw*.59+glance10+.036*rest8*Math.sin(gait.clock*.94),-gait.chestRoll*.68);
    walkerSpine.updateWorldMatrix(true,false);
    gait.trace=[];
    for(let j=0;j<2;j++){
      const f=gait.feet[j],{leg,knee,shoe}=walkerLegs[j];
      glocal.set(f.x,f.z,-f.y);walkerSpine.worldToLocal(glocal);glocal.sub(leg.position);
      const length=gaitClamp(glocal.length(),.24,GAIT_THIGH+GAIT_SHIN-.003);
      gdir.copy(glocal).normalize();
      const a=(GAIT_THIGH*GAIT_THIGH+length*length-GAIT_SHIN*GAIT_SHIN)/(2*length);
      const depth=Math.sqrt(Math.max(.0001,GAIT_THIGH*GAIT_THIGH-a*a));
      gknee.set(0,0,-1).addScaledVector(gdir,gdir.z).normalize().multiplyScalar(depth).addScaledVector(gdir,a);
      leg.quaternion.setFromUnitVectors(GAIT_DOWN,gknee.clone().normalize());
      gshin.copy(gdir).multiplyScalar(length).sub(gknee).applyQuaternion(gworld.copy(leg.quaternion).invert()).normalize();
      knee.quaternion.setFromUnitVectors(GAIT_DOWN,gshin);
      knee.updateWorldMatrix(true,false);
      knee.getWorldQuaternion(gworld).invert();gsoleQ.setFromAxisAngle(GAIT_UP,f.yaw);
      if(f.tip)gsoleQ.multiply(gtilt.setFromAxisAngle(axis10,f.tip));
      shoe.quaternion.copy(gworld).multiply(gsoleQ);
      shoe.getWorldPosition(gactual);
      gait.trace.push({planted:onGround&&gait.swing?.leg!==j,anchor:[f.x,f.z,-f.y],ankle:gactual.toArray()});
      const {arm,elbow,wrist,clav}=walkerArms[j],armSide=j===0?-1:1;
      const swing=gaitClamp(glocal.z*(1.15+.75*run)-armSide*gait.torque*.058,-.63,.71)*active*(j===0?1:.94)
        +.048*turn+m.air*armSide*.39;
      gait.arm[j]+=(swing-gait.arm[j])*(1-Math.exp(-18*dt));
      const pend=gait.arm[j],breath=.022*rest8*Math.sin(gait.clock*1.93+j);
      clav.rotation.set(.055*pend,armSide*pend*.24,armSide*(.018+.043*m.tilt+.086*m.air));
      arm.rotation.set(pend-.21*run-.102+breath-.037*inertia9,-armSide*(.048+.078*active)+.07*turn,armSide*(.087+.038*active+.218*m.air)+gait.chestRoll*.37);
      elbow.rotation.set(.232+.51*Math.max(0,pend)+.744*run+.31*m.air+breath,-armSide*(.054+.115*run),0);
      wrist.rotation.set(-.087-.19*pend+.032*Math.sin(gait.clock*2.3+j),armSide*(.143+.094*run),.048*armSide);
    }
  }
  function switchWalkPov(){
    if(camMode!==2||cinemaActive||loop727.onboard)return;
    clearPhotoSpotCamera();walkPov=walkPov==='first'?'third':'first';walkEffective='first';
    setWalkCamera(0,true);stepWalkRig(0,0,0);
    showActionToast(walkPov==='first'?'步行 · 第一人称':
      walkEffective==='third'?'步行 · 按住鼠标右键拖动环视':'步行 · 第三人称已选，狭窄处先用第一人称',2000);
  }
  function changeCurrentPov(){
    if(camMode===2)switchWalkPov();else toggleRidingPov();
  }

  let audioCtx = null;
  function playBell(type) {
    bellTimer = 0.65;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if(audioCtx.state==="suspended")audioCtx.resume();
      const now = audioCtx.currentTime;
      if (type === "scooter" || type === "sport") {
        [0, 0.14].forEach(dt => {
          const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
          osc.type = "triangle"; osc.frequency.setValueAtTime(type==="sport"?360:520, now + dt);
          gain.gain.setValueAtTime(0.18, now + dt); gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.10);
          osc.connect(gain).connect(audioCtx.destination); osc.start(now + dt); osc.stop(now + dt + 0.11);
        });
      } else {
        [0, 0.09].forEach((dt, i) => {
          const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
          osc.type = "sine"; osc.frequency.setValueAtTime(i === 0 ? 2280 : 2840, now + dt);
          gain.gain.setValueAtTime(0.22, now + dt); gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.55);
          osc.connect(gain).connect(audioCtx.destination); osc.start(now + dt); osc.stop(now + dt + 0.58);
        });
      }
    } catch (e) {}
  }

  const SEASON_META = {
    spring: { cn: "春 · 樱雨", full: "春 · 樱雨与新樟", grass: 0x628e48, camphor: 0x4b8a32, ginkgo: 0x629e3a, zenith: 0x2d78c9, sky: 0xaad4f5, fog: 0xc8e1f4, fogD: 0.00105, pCol: 0xf9a8d4, pShow: true },
    summer: { cn: "夏 · 浓荫", full: "夏 · 浓荫与骤雨", grass: 0x467330, camphor: 0x285c1d, ginkgo: 0x326e22, zenith: 0x1b66bd, sky: 0x8cc8f2, fog: 0xb6dbf2, fogD: 0.00095, pCol: 0x86efac, pShow: false },
    autumn: { cn: "秋 · 金桂", full: "秋 · 金桂与银杏", grass: 0x798038, camphor: 0x315c22, ginkgo: 0xf5ab20, zenith: 0x2f68a8, sky: 0xb8cfe0, fog: 0xdfd3be, fogD: 0.00110, pCol: 0xfbbf24, pShow: true },
    winter: { cn: "冬 · 清雾", full: "冬 · 清雾与暖阳", grass: 0x666d46, camphor: 0x2c5224, ginkgo: 0x6e543a, zenith: 0x4e6c8a, sky: 0xc8d4df, fog: 0xcdd8e3, fogD: 0.00190, pCol: 0xe2e8f0, pShow: false },
  };

  function syncCloudShadowUniforms() {
    if (!M.roadPuddleUniforms || !skyDome || !skyDome.uniforms) return;
    const weatherFactor = currentWeather === "clear" ? 1.0 : (currentWeather === "mist" ? 0.16 : 0.0);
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
    const sm = SEASON_META[currentSeason];
    M.grass.color.setHex(sm.grass);
    if (typeof window.__syncGrassSeason === 'function') window.__syncGrassSeason(currentSeason, sm.fog, sm.fogD);
    M.camphorLeaf.color.setHex(sm.camphor);
    M.ginkgoLeaf.color.setHex(sm.ginkgo);
    if (M.osmanthusLeaf) M.osmanthusLeaf.color.setHex(currentSeason === 'autumn' ? 0xc89b2b : sm.camphor);
    if (M.metasequoiaLeaf) M.metasequoiaLeaf.color.setHex(currentSeason === 'autumn' ? 0xb84a22 : (currentSeason === 'winter' ? 0x8a5232 : (currentSeason === 'spring' ? 0x52963c : 0x36722c)));
    ginkgoCanopies.forEach(c => c.visible = (currentSeason !== "winter"));
    cherryCanopies.forEach(c => c.visible = (currentSeason !== "winter"));
    const seasonMap6=currentSeason==='spring'?M.bloomMap6:M.camphorLeaf.map;
    if(M.cherryLeaf.map!==seasonMap6)M.cherryLeaf.map=seasonMap6;
    M.cherryLeaf.color.setHex(currentSeason === "spring" ? 0xf7b2c4 : (currentSeason === "autumn" ? 0xb84822 : 0x397528));
    lotusGrp.visible = (currentSeason !== "winter");
    particleSys.visible = sm.pShow;
    pMat.color.setHex(sm.pCol);

    const tDay = Math.max(0, Math.min(1, (currentHour - 6.0) / 13.0));
    const elev = Math.sin(tDay * Math.PI) * (currentSeason === "summer" ? 1.15 : (currentSeason === "winter" ? 0.52 : 0.85));
    const az = 1.39 - tDay * 2.78;

    const sx = Math.sin(az) * Math.cos(elev) * 260;
    const sy = Math.max(12, Math.sin(elev) * 260);
    const sz = Math.cos(az) * Math.cos(elev) * 260;
    sunOffsetVec.set(sx, sy, sz);
    updateSunShadowFollow();
    skyDome.uniforms.uSunDir.value.set(sx, sy, sz).normalize();
    M.waterMat.uniforms.uSunDir.value.copy(skyDome.uniforms.uSunDir.value);

    // Sample continuous physical atmosphere curve
    const atmo = samplePhysicalAtmo(currentHour, sm, currentSeason);
    const rain=currentWeather==="rain", hazy=currentWeather==="mist", veil=rain?.80:(hazy?.6:0);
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
    M.camphorLeaf.color.multiply(new THREE.Color(.69,.66,.61));M.cherryLeaf.color.multiply(currentSeason==="spring"?new THREE.Color(1.09,.90,.92):new THREE.Color(.72,.82,.72));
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
    hemiLight.intensity = atmo.hemi * (currentQuality === 'low' ? 1.32 : 1);
    M.lampBulb.emissiveIntensity = atmo.lamp;
    M.glassLit.emissiveIntensity = atmo.glassLit;
    M.glassWin.emissiveIntensity = atmo.glassWin;

    // Sync vegetation SSS sunlight tint & Micro-Glint sunlit sparkle
    if (M.vegUniforms) {
      M.vegUniforms.uSunDir.value.copy(skyDome.uniforms.uSunDir.value);
      M.vegUniforms.uSunColor.value.copy(atmo.sun);
      if (M.cherryLeaf && M.cherryLeaf.userData.vegLocal) {
        M.cherryLeaf.userData.vegLocal.uSssTint.value.setHex(
          currentSeason === "spring" ? 0xffb8a6 : (currentSeason === "autumn" ? 0xff9248 : 0x74c64b)
        );
      }
      if (M.ginkgoLeaf && M.ginkgoLeaf.userData.vegLocal) {
        M.ginkgoLeaf.userData.vegLocal.uSssTint.value.setHex(
          currentSeason === "autumn" ? 0xffd24a : 0xa8d846
        );
      }
      if (M.metasequoiaLeaf && M.metasequoiaLeaf.userData.vegLocal) {
        M.metasequoiaLeaf.userData.vegLocal.uSssTint.value.setHex(
          currentSeason === "autumn" ? 0xf08238 : (currentSeason === "winter" ? 0xb07c4a : 0x92cf48)
        );
      }
    }
    if (M.roadPuddleUniforms && M.roadPuddleUniforms.uSunDir) {
      M.roadPuddleUniforms.uSunDir.value.copy(skyDome.uniforms.uSunDir.value);
      const clearSunFactor = (currentWeather === "clear" ? 1.0 : (currentWeather === "mist" ? 0.35 : 0.0));
      M.roadPuddleUniforms.uSunGlint.value = +(clearSunFactor * Math.max(0, 1.0 - atmo.nightMix * 1.25) * Math.min(1.0, atmo.sunI / 1.5)).toFixed(4);
    }

    if (M.imUniforms) {
      const imNight = currentHour >= 18.35 ? Math.min(1.0, (currentHour - 18.35) / 0.85) : 0.0;
      M.imUniforms.uCampusTime5.value=currentHour;M.imUniforms.uImNight.value = imNight;
      M.imUniforms.uImEnabled.value = (currentQuality === "low") ? 0.0 : 1.0;
      M.imUniforms.uImSkyTop.value.copy(atmo.zenith);
      M.imUniforms.uImSkyHor.value.copy(atmo.horizon);
      M.imUniforms.uImSunDir.value.copy(skyDome.uniforms.uSunDir.value);
      const treeHexBySeason = { spring: 0x3b7a36, summer: 0x245c2a, autumn: 0x8f6b2e, winter: 0x4c5a46 };
      M.imUniforms.uImTreeCol.value.setHex(treeHexBySeason[currentSeason] || 0x2d5e2e);
    }
    const glowAmp = Math.max(atmo.nightMix, atmo.duskMix * 0.85);
    glowPointsMat.uniforms.uOpacity.value = glowAmp * 0.92;
    glowPoints.visible = glowAmp > 0.04;

    // Tyndall volumetric god rays during Dawn (07:30-08:30) & Golden Hour Dusk (17:30-18:45)
    let godRayStr = 0.0, godRayHex = 0xffc67a;
    if (currentHour >= 7.5 && currentHour <= 8.5) {
      const t = (currentHour - 7.5) / 1.0;
      godRayStr = Math.sin(Math.min(1, t * 0.82 + 0.18) * Math.PI);
      godRayHex = 0xffd599;
    } else if (currentHour >= 17.5 && currentHour <= 18.75) {
      const t = (currentHour - 17.5) / 1.25;
      godRayStr = Math.sin(t * Math.PI);
      godRayHex = 0xff9a48;
    }
    updateGodRaysOrient(sunOffsetVec, godRayStr * qualityGodRayScale * .69 * Math.max(0,1-veil*1.4), godRayHex);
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
    const envBucket = Math.round(currentHour * 2);
    const envKey = [currentSeason,currentWeather,envBucket].join("-");
    if (currentQuality !== 'low' && (!envRT || envKey !== lastEnvKey) && document.getElementById("cover").classList.contains("hidden")) {
      lastEnvKey = envKey;
      scheduleEnv10(
        atmo.zenith.getHex(),
        atmo.horizon.getHex(),
        atmo.glow.getHex(),
        atmo.nightMix > 0.65 ? 0x101820 : sm.grass,
        skyDome.uniforms.uSunDir.value,
        atmo.nightMix
      );
    }

    const hh = Math.floor(currentHour), mm = Math.round((currentHour - hh) * 60);
    const tStr = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    document.getElementById("time-label").textContent = tStr;
    document.getElementById("season-cn").textContent = sm.cn;
    document.getElementById("loc-meta").textContent = `${sm.full} · ${tStr}`;
  }

  function setSeason(s) {
    if(s!=="spring"&&document.body.classList.contains("spring-posting"))return;
    currentSeason = s;
    document.querySelectorAll("[data-season]").forEach(b => b.classList.toggle("active", b.dataset.season === s));
    updateAtmosphere();
  }
  function updatePovButton() {
    const btn = document.getElementById("pov-btn");
    const walking=camMode===2,car=activeVehicle.userData.type==='sport';
    btn.style.display = (walking || camMode===4&&isMounted) ? "inline-block" : "none";
    const label=walking?(walkPov==="first"?"步行 · 第一人称":walkEffective==="third"?"步行 · 第三人称":"步行 · 收近视角"):
      ridingPov==="fpv"?(car?"驾驶舱视角":"第一人称"):"第三人称";
    if(btn.textContent!==label)btn.textContent=label;
    const direct=document.getElementById("walk-pov-direct"),mobile=document.getElementById("t-pov");
    direct.hidden=!walking;
    const directLabel=label+' [V]';if(direct.textContent!==directLabel)direct.textContent=directLabel;
    const ml=walking?(walkPov==="first"?"步行·一人称":walkEffective==="third"?"步行·三人称":"步行·收近"):"视角";
    if(mobile.textContent!==ml)mobile.textContent=ml;
    const modeButton=document.querySelector('[data-mode="4"]'),modeLabel=car?'驾车':'骑行';if(modeButton.textContent!==modeLabel)modeButton.textContent=modeLabel;
  }
  function toggleRidingPov(forcePov) {
    if(camMode!==4&&!isMounted){
      showActionToast('请先上车，再切换骑行视角。');return;
    }
    clearPhotoSpotCamera();
    ridingPov = forcePov || (ridingPov === "chase" ? "fpv" : "chase");
    if (camMode !== 4 && isMounted) setMode(4);
    updatePovButton();
    if (ridingPov === "fpv") {
      player.pitch = activeVehicle.userData.type==="sport"?-.12:-.26;
      camera.fov = 66;
    } else {
      player.pitch = -0.06;
      camera.fov = 54;
    }
    camera.updateProjectionMatrix();
    snapCameraBehindPlayer();
  }
  const drivingRestrictedHall=(x,y,z)=>(Math.abs(x-362)<11&&y>38&&y<83&&z<5)||
                                        (Math.abs(x-332)<37&&Math.abs(y-205)<28&&z<12);
  function setMode(m) {
    if (typeof clearPhotoSpotCamera === 'function') clearPhotoSpotCamera();
    const insideHall=drivingRestrictedHall(player.x,player.y,player.z);
    if (m === 4 && insideHall) {
      isMounted=false;
      const toast = document.getElementById("prompt-toast");
      toast.textContent = "室内场馆请步行浏览，走出大门后可按 4 / G 骑车";
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 2000);
      return;
    }
    const previous=camMode;camMode = m;
    if(m!==2)walkRig.visible=false;
    else if(previous!==2){walkArm=0;walkEffective='first';walkCameraYaw=player.yaw;resetWalkGait();}
    if (m === 4 && !isMounted) {
      isMounted = true;
      activeVehicle.position.set(player.x, 0, -player.y);
      activeVehicle.rotation.y = player.yaw;
    }
    if(m!==4){player.speed=player.vx=player.vy=0;isDrifting=false;parkAssist=false}
    if (m === 2){isMounted=false;player.z=getGroundHeight(player.x,player.y);}
    if (m===4)player.z=getGroundHeight(player.x,player.y);
    if(m===3)player.z=Math.max(10,player.z);
    if(m!==4 && activeVehicle.userData.riderFpvGrp)activeVehicle.userData.riderFpvGrp.visible=false;
    document.querySelectorAll("[data-mode]").forEach(b => b.classList.toggle("active", Number(b.dataset.mode) === m));
    const names = { 1: "1 环绕鸟瞰", 2: "步行探索", 3: "3 自由飞行", 4: activeVehicle.userData.type==="sport"?"驾车":"骑行" };
    document.getElementById("mode-pill").textContent = names[m];
    updatePovButton();
  }

  document.querySelectorAll("#cover-seasons .pick-btn").forEach(b => b.onclick = () => setSeason(b.dataset.season));
  document.querySelectorAll("#right-panel .s-btn").forEach(b => b.onclick = () => setSeason(b.dataset.season));
  document.querySelectorAll("#cover-vehicles .pick-btn").forEach(b => b.onclick = () => {
    document.querySelectorAll("#cover-vehicles .pick-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    swapActiveVehicleType(b.dataset.veh);putLocal("vehicle.pick",b.dataset.veh);refreshCover();
  });
  document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => Number(b.dataset.mode)===2?manualWalkMode():setMode(Number(b.dataset.mode)));
  function manualWalkMode(){if(camMode===4&&isMounted&&activeVehicle.userData.type==="sport")toggleMountOrSwap();else setMode(2);}
  document.getElementById("time-slider").oninput = e => { currentHour = parseFloat(e.target.value); updateAtmosphere(); };

  function swapActiveVehicleType(type) {
    parkAssist=false;
    const pos = activeVehicle.position.clone();
    const rot = activeVehicle.rotation.y;
    vehGrp.remove(activeVehicle);
    activeVehicle = optimizeActiveVehicle(MOD.buildDetailedVehicle(type, M));
    activeVehicle.rotation.order = "YXZ";
    activeVehicle.position.copy(pos);
    activeVehicle.rotation.y = rot;
    vehGrp.add(activeVehicle);
  }

  document.getElementById("pov-btn").onclick = changeCurrentPov;
  document.getElementById("walk-pov-direct").onclick = switchWalkPov;
  document.getElementById("lm-toggle").onclick = () => {
    const ch = document.getElementById("lm-chips");
    const col = ch.classList.toggle("collapsed");
    document.getElementById("lm-arrow").textContent = col ? "▸" : "▾";
  };

  // Minimap (Pre-rendered Static Campus Map + Live Riding Trail + Directional Arrow) & Collapsible Chips
  const mmCanvas = document.getElementById("minimap");
  const mmCtx = mmCanvas.getContext("2d");
  const mmStaticCanvas = document.createElement("canvas");
  mmStaticCanvas.width = mmCanvas.width;
  mmStaticCanvas.height = mmCanvas.height;
  paintMinimap({ DATA, minimapBuildings, lakePts, mmStaticCanvas });

  const chipsWrap = document.getElementById("lm-chips");
  DATA.landmarks.forEach(lm => {
    const c = document.createElement("button");
    c.className = "lm-chip";
    c.textContent = lm.name.replace("(可进馆)", "");
    c.onclick = () => teleportTo(lm);
    chipsWrap.appendChild(c);
  });

  function snapCameraBehindPlayer() {
    resetSportPresentation();
    if (camMode === 2) {
      setWalkCamera(0,true);stepWalkRig(0,0,0);
    } else if (camMode === 4 && ridingPov === "fpv" && isMounted) {
      if (camera.fov !== 66) { camera.fov = 66; camera.updateProjectionMatrix(); }
      MOD.updateVehicleRig(activeVehicle, player.steer, false, pedalPhase, bellTimer, player.speed, true);
      activeVehicle.updateMatrixWorld();
      const eyeW = (activeVehicle.userData.type==="sport"?new THREE.Vector3(-.263,.829,.045):new THREE.Vector3(0,1.38,.24)).applyMatrix4(activeVehicle.matrixWorld);
      camera.position.copy(eyeW);
      camera.lookAt(player.x - Math.sin(player.yaw) * 8.0, (activeVehicle.userData.type==="sport"?player.z+1.078:1.38) + Math.sin(player.pitch) * 8.0, -(player.y + Math.cos(player.yaw) * 8.0));
    } else {
      if (camera.fov !== 54) { camera.fov = 54; camera.updateProjectionMatrix(); }
      camera.position.set(player.x + Math.sin(player.yaw)*5.55,player.z+2.55,-player.y+Math.cos(player.yaw)*5.55);
      camera.lookAt(player.x - Math.sin(player.yaw) * 4.0, 1.35, -(player.y + Math.cos(player.yaw) * 4.0));
    }
  }

  // === Item 5: Landmark Indoor Interactivity (Gym Shoot-Around + Library Seasonal Letters) ===
  const SEASONAL_LETTERS = {
    spring: {
      kicker: "春 · 樱雨与新樟 · 致初见月塘街727号的你",
      title: "第一封信：春·月塘樱雨",
      body: "三月微风拂过月塘街南门，文化广场两侧的早樱与新樟一齐吐露新芽。\n\n从主教学楼前穿行而过，晨读声与单车铃声在红砖廊柱间回荡。若你在新图书馆落地窗前停驻片刻，刚好能看见淡粉色的花瓣掠过知行广场，落在翻开的书页旁。",
      sign: "—— 写于娄底职业技术学院 · 新图书馆一层阅览大厅 · 仲春"
    },
    summer: {
      kicker: "夏 · 浓荫与荷风 · 致奔跑在湘中盛夏的你",
      title: "第二封信：夏·学海蝉鸣",
      body: "盛夏的学海湖总是校园里最凉爽的去处。湖心亭檐角映在水面，田田荷叶随风轻晃，岸边微起伏的草坡上藏着此起彼伏的蝉鸣。\n\n傍晚七点，400米标准田径场亮起高杆灯，体育馆里的哨声和篮球撞击地板的节奏，拼成了湘中夏夜最热烈的注脚。",
      sign: "—— 写于娄底职业技术学院 · 学海湖畔与新图书馆 · 盛夏"
    },
    autumn: {
      kicker: "秋 · 金桂与银杏 · 致静心沉淀的你",
      title: "第三封信：秋·一教银杏",
      body: "十月下旬，第一教学楼与综合楼沿线的银杏陆续镀上暖金，丹桂香气沿着崇德路与毓秀路一路漫进宿舍区。\n\n斜阳把教学楼长长的影子拉过林荫道，也把技能竞赛备赛灯火映得格外温柔。每一页写满批注的笔记，都在悄悄指向更远的未来。",
      sign: "—— 写于娄底职业技术学院 · 第一教学楼与新图书馆 · 深秋"
    },
    winter: {
      kicker: "冬 · 清雾与暖阳 · 致并肩前行的你",
      title: "第四封信：冬·艺体暖阳",
      body: "冬日清晨的湘中常有薄雾，远山隐在淡青色天幕之后，体育馆弧形银灰屋顶反射着柔和的冬阳。\n\n推门步入新图书馆一层，挑高中庭与暖黄书架灯立刻驱散寒意；或者去体育馆罚球线投出一记漂亮的弧线——四季更迭，月塘街的故事始终热气腾腾。",
      sign: "—— 写于娄底职业技术学院 · 新图书馆与体育馆 · 暖冬"
    }
  };

  // 3D Basketball & Glowing Trajectory Arc inside Gymnasium (gymX=332, gymY=205, East hoop=(345.54, 205, 3.05))
  const { bballGrp, shootState, refreshScoreboard, launchBasketballShot, updateBasketball } = createBasketball({ worldGrp, awardStamp, player }, runtime);

  function openLetterModal(seasonKey) {
    const item = SEASONAL_LETTERS[seasonKey] || SEASONAL_LETTERS.spring;
    document.getElementById("letter-kicker").textContent = item.kicker;
    document.getElementById("letter-title").textContent = item.title;
    document.getElementById("letter-body").textContent = item.body;
    document.getElementById("letter-sign").textContent = item.sign;
    release();document.getElementById("letter-modal").classList.add("show");
    awardStamp("library");
  }
  function closeLetterModal() {
    document.getElementById("letter-modal").classList.remove("show");
  }
  document.getElementById("letter-close").addEventListener("click", closeLetterModal);
  document.getElementById("letter-modal").addEventListener("click", e => {
    if (e.target.id === "letter-modal") closeLetterModal();
  });

  function setIndoorViewpoint(x, y, yaw) {
    isMounted = false;
    setMode(2);
    player.x = x; player.y = y; player.z = getGroundHeight(x, y); player.yaw = yaw; player.speed = 0; player.vx = 0; player.vy = 0;
    updateSunShadowFollow();
    snapCameraBehindPlayer();
  }

  let currentIndoorVenue = null;
  function renderIndoorCard(venue) {
    if (venue === currentIndoorVenue) return;
    currentIndoorVenue = venue;
    const card = document.getElementById("indoor-card");
    const viewsEl = document.getElementById("ic-views");
    const actsEl = document.getElementById("ic-actions");
    const scoreEl = document.getElementById("ic-score");
    if (!venue) {
      card.classList.remove("show");
      return;
    }
    viewsEl.innerHTML = "";
    actsEl.innerHTML = "";
    if (venue === "gym") {
      document.getElementById("ic-title").textContent = "🏟️ 体育馆 · 室内篮球场互动";
      document.getElementById("ic-badge").textContent = "按 E 罚球线投篮";
      scoreEl.style.display = "flex";
      refreshScoreboard();
      [
        ["🏀 罚球线视角", () => setIndoorViewpoint(338, 205, -Math.PI / 2)],
        ["🎯 球场中圈", () => setIndoorViewpoint(332, 205, -Math.PI / 2)],
        ["🪑 看台视角", () => setIndoorViewpoint(332, 221.5, Math.PI)],
      ].forEach(([label, fn]) => {
        const b = document.createElement("button");
        b.className = "ic-btn"; b.textContent = label; b.onclick = fn;
        viewsEl.appendChild(b);
      });
      const shootBtn = document.createElement("button");
      shootBtn.className = "ic-btn primary";
      shootBtn.textContent = "🏀 投出一球 (E)";
      shootBtn.onclick = () => {
        if (Math.hypot(player.x - 339.5, player.y - 205) > 12) setIndoorViewpoint(338, 205, -Math.PI / 2);
        launchBasketballShot();
      };
      actsEl.appendChild(shootBtn);
    } else if (venue === "library") {
      document.getElementById("ic-title").textContent = "📚 新图书馆 · 一层阅览大厅";
      document.getElementById("ic-badge").textContent = "《月塘来信》校史信笺";
      scoreEl.style.display = "none";
      [
        ["📖 中庭书山", () => setIndoorViewpoint(362, 53, 0)],
        ["🪟 落地阅览窗", () => setIndoorViewpoint(369, 66, -Math.PI / 3)],
        ["🏛️ 大厅入口", () => setIndoorViewpoint(362, 41, 0)],
      ].forEach(([label, fn]) => {
        const b = document.createElement("button");
        b.className = "ic-btn"; b.textContent = label; b.onclick = fn;
        viewsEl.appendChild(b);
      });
      [
        ["🌸 春·月塘樱雨", "spring"],
        ["🌿 夏·学海蝉鸣", "summer"],
        ["🍂 秋·一教银杏", "autumn"],
        ["❄️ 冬·艺体暖阳", "winter"],
      ].forEach(([label, key]) => {
        const b = document.createElement("button");
        b.className = "ic-btn"; b.textContent = label;
        b.onclick = () => openLetterModal(key);
        actsEl.appendChild(b);
      });
    }
    const leave=document.createElement("button");
    leave.className="ic-btn";leave.id="exit-hall";leave.textContent="离馆骑行";
    leave.onclick=()=>{teleportTo(DATA.landmarks.find(l=>l.id===venue));setMode(4);};
    actsEl.appendChild(leave);
    card.classList.add("show");
  }

  window.__triggerIndoorAction = (action) => {
    if (action === "view_ft") setIndoorViewpoint(338, 205, -Math.PI / 2);
    else if (action === "view_center") setIndoorViewpoint(332, 205, -Math.PI / 2);
    else if (action === "view_stands") setIndoorViewpoint(332, 221.5, Math.PI);
    else if (action === "shoot") {
      setIndoorViewpoint(338, 205, -Math.PI / 2);
      launchBasketballShot(true);
    }
    else if (action === "lib_atrium") setIndoorViewpoint(362, 53, 0);
    else if (action === "lib_window") setIndoorViewpoint(369, 66, -Math.PI / 3);
    else if (action === "lib_lobby") setIndoorViewpoint(362, 41, 0);
    else if (action.startsWith("letter_")) openLetterModal(action.replace("letter_", ""));
    else if (action === "close_letter") closeLetterModal();
    updateInteriorHUD();
  };
  window.__indoorState = () => ({
    venue: currentIndoorVenue,
    cardVisible: document.getElementById("indoor-card").classList.contains("show"),
    letterOpen: document.getElementById("letter-modal").classList.contains("show"),
    attempts: shootState.attempts,
    made: shootState.made,
    streak: shootState.streak,
    ballActive: shootState.active,
  });

  function updateInteriorHUD() {
    const inLibrary = Math.abs(player.x - 362) < 11 && player.y > 38 && player.y < 83 && player.z < 5;
    const inGym = Math.abs(player.x - 332) < 37 && Math.abs(player.y - 205) < 28 && player.z < 12;
    const venue = inLibrary ? 'library' : inGym ? 'gym' : null;
    if (venue === currentIndoorVenue) return { inLibrary, inGym };
    const intPill = document.getElementById("interior-pill");
    if (inLibrary) {
      intPill.style.display = "inline-block";
      intPill.textContent = "已进入新图书馆一层大厅";
      renderIndoorCard("library");
    } else if (inGym) {
      intPill.style.display = "inline-block";
      intPill.textContent = "已进入体育馆室内篮球场";
      renderIndoorCard("gym");
    } else {
      intPill.style.display = "none";
      intPill.textContent = "";
      renderIndoorCard(null);
    }
    return { inLibrary, inGym };
  }

  function teleportTo(lm,jobReset=false) {
    if(job&&!jobReset)return;
    clearPhotoSpotCamera();flyToState=null;closePanels();
    const bad=hitsCollider(lm.x,lm.y,getGroundHeight(lm.x,lm.y)+.15);
    if(bad){
      let best=null,dist=Infinity;
      for(const n of navNodes){
        const d=Math.hypot(n.x-lm.x,n.y-lm.y);
        if(d<dist && !hitsCollider(n.x,n.y,.15)){dist=d;best=n}
      }
      if(best)lm={...lm,x:best.x,y:best.y};
    }
    clearBuildingHighlight();player.vz=0;player.steer=player.lean=0;isDrifting=false;bumpZ=bumpVz=bumpPitch=bumpPitchVel=0;
    if(camMode===1||camMode===3){isMounted=true;camMode=4;}

    player.x = lm.x; player.y = lm.y; player.z = getGroundHeight(lm.x, lm.y); player.yaw = lm.yaw; player.speed = 0; player.vx = 0; player.vy = 0;
    const insideTarget = (Math.abs(lm.x - 362) < 11 && lm.y > 38 && lm.y < 83) ||
                         (Math.abs(lm.x - 332) < 37 && Math.abs(lm.y - 205) < 28);
    if(insideTarget){setMode(2)}else if(camMode===4){setMode(4)}
    if (!insideTarget && camMode === 2 && !isMounted && lm.id !== "map") {
      isMounted = true;
      setMode(4);
    }
    if (isMounted) {
      activeVehicle.position.set(player.x,player.z,-player.y);
      activeVehicle.rotation.set(0, player.yaw, 0);
    }
    trailPts.length = 0;
    trailPts.push([player.x, player.y]);
    updateSunShadowFollow();
    snapCameraBehindPlayer();
    const { inLibrary, inGym } = updateInteriorHUD();
    bballGrp.visible = inGym || Math.hypot(player.x - 332, player.y - 205) < 85;
    if (inLibrary) document.getElementById("loc-title").textContent = "新图书馆 · 一层阅览大厅";
    else if (inGym) document.getElementById("loc-title").textContent = "体育馆 · 室内篮球场";
    else document.getElementById("loc-title").textContent = lm.name;
  }

  mmCanvas.addEventListener("click", e => {
    if(job||loop727.onboard)return;
    if(atlas.hidden){openPanel('atlas-btn');return}
    const rect = mmCanvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (mmCanvas.width / rect.width);
    const my = (e.clientY - rect.top) * (mmCanvas.height / rect.height);
    const wx = (mx / mmCanvas.width) * 1320 - 580;
    const wy = 340 - (my / mmCanvas.height) * 590;
    teleportTo({ id: "map", name: `校园漫游 (${wx.toFixed(0)}m, ${wy.toFixed(0)}m)`, x: wx, y: wy, yaw: player.yaw });
  });

  function drawMinimap() {
    const w = mmCanvas.width, h = mmCanvas.height;
    const sx = x => (x + 580) / 1320 * w;
    const sy = y => (340 - y) / 590 * h;
    mmCtx.drawImage(mmStaticCanvas, 0, 0);

    loop727.map(mmCtx,sx,sy);if(loop727.onboard)return;
    // Riding trail
    if (trailPts.length >= 2) {
      mmCtx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      mmCtx.lineWidth = 2.2;
      mmCtx.beginPath();
      trailPts.forEach(([tx, ty], i) => i === 0 ? mmCtx.moveTo(sx(tx), sy(ty)) : mmCtx.lineTo(sx(tx), sy(ty)));
      mmCtx.stroke();
    }

    // Active A* Navigation Route on Minimap
    if (activeNavPath.length >= 2) {
      mmCtx.save();
      mmCtx.strokeStyle = "#38bdf8";
      mmCtx.lineWidth = 3.2;
      mmCtx.lineCap = "round";
      mmCtx.lineJoin = "round";
      mmCtx.beginPath();
      activeNavPath.forEach(([nx, ny], i) => i === 0 ? mmCtx.moveTo(sx(nx), sy(ny)) : mmCtx.lineTo(sx(nx), sy(ny)));
      mmCtx.stroke();
      const p0 = activeNavPath[0], p1 = activeNavPath[activeNavPath.length - 1];
      mmCtx.fillStyle = "#10b981"; mmCtx.beginPath(); mmCtx.arc(sx(p0[0]), sy(p0[1]), 4.5, 0, Math.PI * 2); mmCtx.fill();
      mmCtx.fillStyle = "#f59e0b"; mmCtx.beginPath(); mmCtx.arc(sx(p1[0]), sy(p1[1]), 5.2, 0, Math.PI * 2); mmCtx.fill();
      mmCtx.restore();
    }

    // Player FOV cone + chevron
    const px = sx(player.x), py = sy(player.y);
    mmCtx.save();
    mmCtx.translate(px, py);
    mmCtx.rotate(-player.yaw);
    const grad = mmCtx.createRadialGradient(0, 0, 2, 0, 0, 26);
    grad.addColorStop(0, "rgba(251, 191, 36, 0.35)");
    grad.addColorStop(1, "rgba(251, 191, 36, 0.0)");
    mmCtx.fillStyle = grad;
    mmCtx.beginPath(); mmCtx.moveTo(0, 0); mmCtx.arc(0, 0, 26, -Math.PI * 0.72, -Math.PI * 0.28); mmCtx.closePath(); mmCtx.fill();

    mmCtx.fillStyle = "#ffffff";
    mmCtx.strokeStyle = "#0f172a";
    mmCtx.lineWidth = 1.5;
    mmCtx.beginPath(); mmCtx.moveTo(0, -8); mmCtx.lineTo(6, 6); mmCtx.lineTo(0, 3); mmCtx.lineTo(-6, 6); mmCtx.closePath();
    mmCtx.fill(); mmCtx.stroke();
    mmCtx.restore();
  }

  // Input Handling
  const keys = {};
  let orbitAngle = 0.5, orbitPitch = 0.45, orbitDist = 90;
  let dragging = false, lastMX = 0, lastMY = 0;

  window.addEventListener("keydown", e => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
      if (e.code === "Escape") document.activeElement.blur();
      return;
    }
    const k = e.code;
    if (flyToState && ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(k)) flyToState = null;
    if ((spotCamLock || spotCamTransition) && ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Digit1","Digit2","Digit3","Digit4"].includes(k)) clearPhotoSpotCamera();
    keys[k] = true;
    if (k === "Digit1") setMode(1);
    else if (k === "Digit2") manualWalkMode();
    else if (k === "Digit3") setMode(3);
    else if (k === "Digit4") setMode(4);
    else if ((k==="KeyL"||k==="KeyZ")&&!e.repeat&&camMode===4&&activeVehicle.userData.type==="sport") {
      document.getElementById(k==="KeyL"?"lights10":"hazard10").click();
    }
    else if (k === "KeyB") playBell(activeVehicle.userData.type);
    else if (k === "KeyV") changeCurrentPov();
    else if (k === "KeyH") { uiHidden = !uiHidden; document.body.classList.toggle("hud-hidden", uiHidden); }
    else if (k === "KeyR") { clearPhotoSpotCamera(); teleportTo(DATA.landmarks[0]); }
    else if (k === "Backspace") { e.preventDefault(); resetToMainRoad(); }
    else if (k === "KeyG") {
      const insideHall = (Math.abs(player.x - 362) < 11 && player.y > 38 && player.y < 83 && player.z < 5) ||
                         (Math.abs(player.x - 332) < 37 && Math.abs(player.y - 205) < 28 && player.z < 12);
      if (insideHall) {
        const toast = document.getElementById("prompt-toast");
        toast.textContent = "室内场馆请步行浏览，走出大门后按 G 召唤车辆";
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 2000);
        return;
      }
      activeVehicle.position.set(player.x, 0, -player.y);
      activeVehicle.rotation.y = player.yaw;
      isMounted = true; setMode(4);
    }
    else if (k === "KeyX" && !e.repeat) { toggleParking(); }
    else if (k === "KeyF") { toggleMountOrSwap(); }
    else if (k === "KeyE") {
      if (currentIndoorVenue === "gym") launchBasketballShot();
      else if (currentIndoorVenue === "library") openLetterModal(currentSeason || "spring");
    }
    else if (k === "KeyP") { toggleCinemaTour(); }
    else if (k === "Escape") { closeLetterModal(); if (cinemaActive) toggleCinemaTour(false); }
  });
  window.addEventListener("keyup", e => { keys[e.code] = false; });

  let downMX = 0, downMY = 0;
  const sweep10={yaw:0,pitch:0,look:0,tilt:0};
  let orbitY10=0;
  const orbitAllowed9=()=>!cinemaActive&&((camMode===2&&walkPov==='third')||(camMode===4&&isMounted&&activeVehicle.userData.type==='sport'&&ridingPov!=='fpv'))&&!doorTransit&&!spotCamLock&&!spotCamTransition&&!loop727.onboard;
  renderer.domElement.addEventListener('contextmenu',e=>{if(orbitAllowed9())e.preventDefault()});
  window.addEventListener('blur',()=>{orbitDrag9=false;dragging=false});
  renderer.domElement.addEventListener("mousedown", e => {
    if(e.button===2&&orbitAllowed9()){orbitDrag9=true;orbitX9=e.clientX;orbitY10=e.clientY;e.preventDefault();return;}
    dragging = true; lastMX = downMX = e.clientX; lastMY = downMY = e.clientY;
    if (flyToState) flyToState = null;
    if (spotCamLock || spotCamTransition) clearPhotoSpotCamera();
  });
  window.addEventListener("mouseup", e => {
    if(e.button===2)orbitDrag9=false;
    if (dragging && e.target === renderer.domElement && Math.hypot(e.clientX - downMX, e.clientY - downMY) < 6) {
      handleCanvasBuildingClick(e);
    }
    dragging = false;
  });
  window.addEventListener("mousemove", e => {
    if(orbitDrag9&&orbitAllowed9()){
      if(camMode===4){
        const a=sweep10.look-(e.clientX-orbitX9)*.007;
        sweep10.look=Math.atan2(Math.sin(a),Math.cos(a));
        sweep10.tilt=THREE.MathUtils.clamp(sweep10.tilt+(e.clientY-orbitY10)*.011,-1.38,3.15);
        orbitX9=e.clientX;orbitY10=e.clientY;return;
      }
      const a=orbit9-(e.clientX-orbitX9)*.007;orbitX9=e.clientX;
      orbit9=Math.atan2(Math.sin(a),Math.cos(a));return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
    lastMX = e.clientX; lastMY = e.clientY;
    if (camMode === 1) {
      orbitAngle -= dx * 0.006;
      orbitPitch = Math.max(0.15, Math.min(1.35, orbitPitch + dy * 0.005));
    } else {
      if(!(camMode===4&&parkAssist&&activeVehicle.userData.type==='sport'))player.yaw -= dx * 0.004;
      player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch - dy * 0.004));
    }
  });
  let chaseCamDist = 5.55;
  renderer.domElement.addEventListener("wheel", e => {
    if (camMode === 1) orbitDist = Math.max(25, Math.min(320, orbitDist + e.deltaY * 0.08));
    else if (camMode === 4 && ridingPov !== "fpv") chaseCamDist = Math.max(3.2, Math.min(8.8, chaseCamDist + e.deltaY * 0.004));
  }, { passive: true });

  // Mobile Adaptive Control Panel Drawer (starts collapsed on phones / WeChat WebView)
  const rightPanelEl = document.getElementById("right-panel");
  const mobToggleBtn = document.getElementById("mobile-panel-toggle");
  // Multi-Touch Safe Virtual Analog Joystick
  let touchX = 0, touchY = 0, joyTouchId = null;
  const tPad = document.getElementById("touch-pad"), tKnob = document.getElementById("touch-knob");
  function updateJoystickFromPoint(clientX, clientY) {
    const r = tPad.getBoundingClientRect();
    const maxR = 40;
    let dx = clientX - (r.left + r.width / 2);
    let dy = clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    tKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / maxR, ny = -dy / maxR;
    touchX = Math.abs(nx) < 0.08 ? 0 : nx;
    touchY = Math.abs(ny) < 0.08 ? 0 : ny;
  }
  function resetJoystick() {
    joyTouchId = null; touchX = 0; touchY = 0; tKnob.style.transform = "";
  }
  tPad.addEventListener("touchstart", e => {
    e.preventDefault();
    if (joyTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      updateJoystickFromPoint(t.clientX, t.clientY);
    }
  }, { passive: false });
  tPad.addEventListener("touchmove", e => {
    e.preventDefault();
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joyTouchId) {
        updateJoystickFromPoint(e.touches[i].clientX, e.touches[i].clientY);
        break;
      }
    }
  }, { passive: false });
  tPad.addEventListener("touchend", e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) { resetJoystick(); break; }
    }
  });
  tPad.addEventListener("touchcancel", resetJoystick);

  // Two-Finger Pinch-to-Zoom & Single-Finger Touch Look on 3D Canvas
  let touchOrigin=null;
  let canvasTouchMode = null, canvasTouchId = null, lastTouchX = 0, lastTouchY = 0, lastPinchDist = 0;
  renderer.domElement.addEventListener("touchstart", e => {
    if(spotCamLock||spotCamTransition)clearPhotoSpotCamera();
    if (e.touches.length === 2) {
      e.preventDefault();
      canvasTouchMode = "pinch";
      lastPinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    } else if (e.touches.length === 1) {
      const t = e.touches[0];
      touchOrigin=[t.clientX,t.clientY,performance.now()];canvasTouchMode = "look";
      canvasTouchId = t.identifier;
      lastTouchX = t.clientX; lastTouchY = t.clientY;
    }
  }, { passive: false });
  renderer.domElement.addEventListener("touchmove", e => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      if (lastPinchDist > 10) {
        const delta = lastPinchDist - dist;
        if (camMode === 1) orbitDist = Math.max(25, Math.min(320, orbitDist + delta * 0.45));
        else if (camMode === 4 && ridingPov !== "fpv") chaseCamDist = Math.max(3.2, Math.min(8.8, chaseCamDist + delta * 0.015));
      }
      lastPinchDist = dist;
    } else if (canvasTouchMode === "look" && e.touches.length === 1) {
      e.preventDefault();
      const t = e.touches[0];
      const dx = t.clientX - lastTouchX, dy = t.clientY - lastTouchY;
      lastTouchX = t.clientX; lastTouchY = t.clientY;
      if (camMode === 1) {
        orbitAngle -= dx * 0.0065;
        orbitPitch = Math.max(0.15, Math.min(1.35, orbitPitch + dy * 0.0055));
      } else {
        if(!(camMode===4&&parkAssist&&activeVehicle.userData.type==='sport'))player.yaw -= dx * 0.0045;
        player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch - dy * 0.0045));
      }
    }
  }, { passive: false });
  renderer.domElement.addEventListener("touchend", e => {
    if(canvasTouchMode==='look'&&e.touches.length===0&&touchOrigin&&e.changedTouches[0]&&performance.now()-touchOrigin[2]<410){
      const t=e.changedTouches[0];
      if(Math.hypot(t.clientX-touchOrigin[0],t.clientY-touchOrigin[1])<6){e.preventDefault();handleCanvasBuildingClick(t)}
    }
    touchOrigin=null;
    if (e.touches.length < 2) lastPinchDist = 0;
    if (e.touches.length === 0) { canvasTouchMode = null; canvasTouchId = null; }
  }, {passive:false});

  // Mobile Action Pad (Hold Space Brake/Drift, POV Toggle, Bell, Mount/Dismount)
  const tBrakeBtn = document.getElementById("t-brake");
  const setMobileBrake = (on) => { keys["Space"] = on; tBrakeBtn.classList.toggle("pressed", on); };
  tBrakeBtn.addEventListener("touchstart", e => { e.preventDefault(); setMobileBrake(true); }, { passive: false });
  tBrakeBtn.addEventListener("touchend", e => { e.preventDefault(); setMobileBrake(false); }, { passive: false });
  tBrakeBtn.addEventListener("touchcancel", () => setMobileBrake(false));
  tBrakeBtn.addEventListener("mousedown", () => setMobileBrake(true));
  window.addEventListener("mouseup", () => { if (tBrakeBtn.classList.contains("pressed")) setMobileBrake(false); });
  document.getElementById("t-pov").onclick = changeCurrentPov;
  document.getElementById("t-bell").onclick = () => playBell(activeVehicle.userData.type);
  const tResetBtn = document.getElementById("t-reset-road");
  if (tResetBtn) tResetBtn.onclick = () => resetToMainRoad();
  document.getElementById("t-mount").onclick = () => {
    if(camMode===3||loop727.onboard||inPause()||pressStart()||doorTransit)return;
    if(job&&activeVehicle.userData.type==="sport"){showActionToast("本段请用任务按钮上下车。");return;}
    if(!isMounted && activeVehicle.userData.type!=="sport" && Math.hypot(player.x-activeVehicle.position.x,player.y+activeVehicle.position.z)>4.5)setMode(4);
    else toggleMountOrSwap();
    if(!doorTransit)document.getElementById("t-mount").textContent = isMounted ? "下车" : "上车";
  };

  // Parking probes use model-matched bounds and the existing campus collision/terrain data.
  // No map edits, steering automation or raycasting against decorative scene meshes.
  let parkAssist=false,parkLast=-Infinity,parkNear=null,parkReading=[];
  const PARK_MAX=3.05, PARK_STEP=.15, PARK_HALF=.88, PARK_FRONT=1.82, PARK_BACK=1.77;
  const parkCells=[...document.querySelectorAll('[data-park]')];
  const parkBox=document.getElementById('parking-aid'),parkBtn=document.getElementById('park-toggle'),
        parkTouch=document.getElementById('t-park'),parkStatus=document.getElementById('park-status');
  const parkLive=()=>isMounted&&camMode===4&&activeVehicle.userData.type==='sport'&&!loop727.onboard
        &&!cinemaActive&&!pressStart()&&!inPause()&&!spotCamLock&&!spotCamTransition&&!doorTransit;
  const stopSport=()=>{player.speed=player.vx=player.vy=player.vz=0;isDrifting=false;physAccum=0;};
  function parkUi(now){
    const ready=parkLive(),open=ready&&parkAssist;
    if(parkBtn.hidden===ready)parkBtn.hidden=parkTouch.hidden=!ready;
    if(parkBox.hidden===open){parkBox.hidden=!open;document.body.classList.toggle('park-open',open);}
    const label=String(open);
    if(parkBtn.getAttribute('aria-pressed')!==label){
      parkBtn.setAttribute('aria-pressed',label);parkTouch.setAttribute('aria-pressed',label);
      parkTouch.textContent=open?'泊车中':'泊车';
    }
    if(!open||now-parkLast<105)return;
    parkLast=now;
    const {x,y,yaw,z}=player,near=parkNeighbourhood(x,y,z);
    parkReading=[
      parkRange(x,y,yaw,z,near,0),parkRange(x,y,yaw,z,near,1),
      parkRange(x,y,yaw,z,near,2),parkRange(x,y,yaw,z,near,3)
    ];
    for(let i=0;i<4;i++){
      const d=parkReading[i],label='前后左右'[i]+(d>=PARK_MAX?' 3米+':' '+d.toFixed(1)+'米');
      const tone=d<.32?'stop':d<.8?'near':'clear',c=parkCells[i];
      if(c.textContent!==label)c.textContent=label;
      if(c.dataset.near!==tone)c.dataset.near=tone;
    }
    const exit=parkExit(x,y,yaw,z,near);
    const t=job?'任务中请用任务按钮上下车。':Math.hypot(player.vx,player.vy)>.26?'停稳后再下车。':
      !exit?'两侧太窄，挪车后再试。':
      (exit.side<0?'左侧':'右侧')+'可下车 · '+(isMobileDevice?'点「下车」':'按 F');
    if(parkStatus.textContent!==t)parkStatus.textContent=t;
  }
  function toggleParking(){
    if(!parkLive())return;
    parkAssist=!parkAssist;parkLast=-Infinity;parkUi(performance.now());
    showActionToast(parkAssist?'已挂泊车挡 · 前进或倒车时可小幅调整':'已退出泊车挡',1800);
  }
  parkBtn.onclick=parkTouch.onclick=toggleParking;

  function parkNeighbourhood(x,y,z){
    if(parkNear&&Math.abs(parkNear.x-x)<.65&&Math.abs(parkNear.y-y)<.65&&Math.abs(parkNear.z-z)<.28)return parkNear;
    const range=7.4;
    const near={x,y,z,boxes:[],trees:[],rails:[]};
    for(const b of buildingsAt(x, y, range)){
      if(b.maxZ<z-.65)continue;
      const wx=b.hw*Math.abs(b.cos)+b.hd*Math.abs(b.sin);
      const wy=b.hw*Math.abs(b.sin)+b.hd*Math.abs(b.cos);
      if(Math.abs(b.cx-x)<range+wx&&Math.abs(b.cy-y)<range+wy)near.boxes.push(b);
    }
    for(const tr of treesAt(x, y, range))if(Math.abs(tr.x-x)<range&&Math.abs(tr.y-y)<range)near.trees.push(tr);
    for(const r of camRailObstacles)if(x>Math.min(r.x0,r.x1)-range&&x<Math.max(r.x0,r.x1)+range&&
        y>Math.min(r.y0,r.y1)-range&&y<Math.max(r.y0,r.y1)+range)near.rails.push(r);
    parkNear=near;return near;
  }
  function parkBoxDepth(x,y,r,cx,cy,hw,hd,cs,sn){
    const dx=x-cx,dy=y-cy;
    const u=Math.abs(dx*cs+dy*sn)-hw,v=Math.abs(-dx*sn+dy*cs)-hd;
    return r-(Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v)));
  }
  function parkSegmentDist(x,y,rl){
    const vx=rl.x1-rl.x0,vy=rl.y1-rl.y0;
    const t=Math.max(0,Math.min(1,((x-rl.x0)*vx+(y-rl.y0)*vy)/(vx*vx+vy*vy||1)));
    return Math.hypot(x-rl.x0-vx*t,y-rl.y0-vy*t);
  }
  function parkObstacleDepth(x,y,z,r,near,skip=null,driving=false){
    let depth=driving?0:trafficDepth10(x,y,r,z);
    for(const b of near.boxes){
      if(z>=b.maxZ||driving&&b.loose12)continue;
      depth=Math.max(depth,parkBoxDepth(x,y,r,b.cx,b.cy,b.hw,b.hd,b.cos,b.sin));
    }
    if(!driving)for(const t of near.trees){
      if(z<t.maxZ&&Math.abs(x-t.x)<.4+r&&Math.abs(y-t.y)<.4+r)
        depth=Math.max(depth,.36+r-Math.hypot(x-t.x,y-t.y));
    }
    for(const rl of near.rails)if(z<rl.maxZ+.08)depth=Math.max(depth,.10+r-parkSegmentDist(x,y,rl));
    if(!driving)for(const pv of parkedVehicles){
      if(pv===skip||pv.item12?.status)continue;
      const px=pv.mesh.position.x,py=-pv.mesh.position.z;
      if(Math.abs(px-x)>2+r||Math.abs(py-y)>2+r||z>pv.mesh.position.y+1.3)continue;
      const a=pv.mesh.rotation.y,car=pv.type==='sport';
      depth=Math.max(depth,parkBoxDepth(x,y,r,px,py,car?.88:.30,car?1.77:.75,Math.cos(a),Math.sin(a)));
    }
    if(x>528&&x<624&&y>-78&&y<-7){
      const pier=x>=530&&x<=537.5&&Math.abs(y+56)<=1.55-r*.25,pavilion=Math.hypot(x-541,y+56)<=5.55-r*.25;
      if(!pier&&!pavilion){
        const gap=distToPolyEdge(x,y,lakePts);
        depth=Math.max(depth,pointInPoly2D(x,y,lakePts)?r+.39+gap:r+.39-gap);
      }
    }
    return depth;
  }
  function parkRange(x,y,yaw,z,near,axis){
    const rx=Math.cos(yaw),ry=Math.sin(yaw),fx=-ry,fy=rx;
    const forward=axis<2,sign=(axis===1||axis===2)?-1:1;
    const edge=axis===0?PARK_FRONT:axis===1?PARK_BACK:PARK_HALF;
    const parallel=forward?PARK_HALF:1.48;
    for(let d=0;d<PARK_MAX;d+=PARK_STEP){
      const a=sign*(edge+d);
      for(let l=-1;l<=1;l++){
        const b=l*parallel,px=x+(forward?fx*a+rx*b:rx*a+fx*b),py=y+(forward?fy*a+ry*b:ry*a+fy*b);
        if(parkObstacleDepth(px,py,z+.17,.13,near)>.005)return Math.floor(Math.max(0,d-.06)*10)/10;
      }
    }
    return PARK_MAX;
  }
  function parkCarDepth(x,y,yaw,z,near){
    let depth=0;
    const rx=Math.cos(yaw),ry=Math.sin(yaw),fx=-ry,fy=rx;
    for(let a=-1.29;a<=1.30;a+=.43)for(const b of [-.39,.39])
      depth=Math.max(depth,parkObstacleDepth(x+fx*a+rx*b,y+fy*a+ry*b,z+.16,.49,near,null,true));
    return depth;
  }
  const doorReduced=matchMedia('(prefers-reduced-motion: reduce)');
  const doorHint=document.getElementById('door-action');
  const DOOR_MAX=1.03,DOOR_SIDE=.592,DOOR_FRONT=-.48,DOOR_LENGTH=1.04;
  const DOOR_DOWN=new THREE.Vector3(0,-1,0),doorTarget=new THREE.Vector3(),doorLook=new THREE.Vector3(),doorCam=new THREE.Vector3();
  let doorTransit=null;
  const doorEase=(lo,hi,x)=>{const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return t*t*(3-2*t);};
  function doorWorld(x,y,yaw,lateral,longitudinal){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    return [x+lateral*c+longitudinal*s,y+lateral*s-longitudinal*c];
  }
  function doorSweepFits(x,y,yaw,z,side,near,skip=null){
    // Sweep the entire hinged slab. A gap at an endpoint alone is not enough.
    for(let i=1;i<=8;i++){
      const a=DOOR_MAX*i/8,si=Math.sin(a),co=Math.cos(a);
      for(let f=.18;f<DOOR_LENGTH+.015;f+=.14){
        const [px,py]=doorWorld(x,y,yaw,side*(DOOR_SIDE+f*si)*1.36,(DOOR_FRONT+f*co)*1.48);
        if(parkObstacleDepth(px,py,z+.295,.135,near,skip)>.006)return false;
      }
    }
    return true;
  }
  function doorFootPath(ax,ay,bx,by,z,near,skip){
    const count=Math.max(2,Math.ceil(Math.hypot(bx-ax,by-ay)/.14));
    for(let i=0;i<=count;i++){
      const t=i/count,x=ax+(bx-ax)*t,y=ay+(by-ay)*t,ground=getGroundHeight(x,y);
      if(Math.abs(ground-z)>.34||parkObstacleDepth(x,y,ground+.11,.46,near,skip)>.006)return false;
      if(i===count&&hitsCollider(x,y,ground+.10))return false;
    }
    return true;
  }
  function parkExit(x,y,yaw,z,near,sideWanted=0,skip=null){
    const base=getGroundHeight(x,y);
    for(const side of sideWanted?[sideWanted]:[-1,1]){
      const [sx,sy]=doorWorld(x,y,yaw,side*1.86,0);
      const [ox,oy]=doorWorld(x,y,yaw,side*.91,.50);
      const [mx,my]=doorWorld(x,y,yaw,side*1.62,.62);
      if(!doorSweepFits(x,y,yaw,z,side,near,skip))continue;
      if(!doorFootPath(ox,oy,mx,my,base,near,skip)||!doorFootPath(mx,my,sx,sy,base,near,skip))continue;
      return {x:sx,y:sy,z:getGroundHeight(sx,sy),side};
    }
    return null;
  }
  function parkReentry(obj,pv){
    const x=obj.position.x,y=-obj.position.z,z=getGroundHeight(x,y),yaw=obj.rotation.y;
    if(Math.hypot(x-player.x,y-player.y)>2.35||Math.abs(z-player.z)>.4)return null;
    const lateral=(player.x-x)*Math.cos(yaw)+(player.y-y)*Math.sin(yaw);
    // Begin beside the doors, not on top of the sill or diagonally across the fender.
    if(Math.abs(lateral)<1.06)return null;
    const near=parkNeighbourhood(x,y,z),post=parkExit(x,y,yaw,z,near,Math.sign(lateral),pv);
    if(!post||!doorFootPath(player.x,player.y,post.x,post.y,z,near,pv))return null;
    return post;
  }
  function swapToParkedVehicle(pv){
    const oldPos=activeVehicle.position.clone(),oldRot=activeVehicle.rotation.y,oldType=activeVehicle.userData.type||'sport';
    const newPos=pv.mesh.position.clone(),newRot=pv.mesh.rotation.y,newType=pv.type||'sport';
    vehGrp.remove(activeVehicle);
    activeVehicle=optimizeActiveVehicle(MOD.buildDetailedVehicle(newType,M));
    activeVehicle.rotation.order='YXZ';activeVehicle.position.copy(newPos);activeVehicle.rotation.y=newRot;
    vehGrp.add(activeVehicle);
    pv.item12=null;pv.mesh.position.copy(oldPos);pv.mesh.rotation.y=oldRot;pv.type=oldType;syncParkedVehicleInstances();
  }
  function doorUiPhase(text){
    if(doorHint.textContent!==text)doorHint.textContent=text;
    const act=document.getElementById('t-mount');if(act.textContent!==text)act.textContent=text;
  }
  function doorFrame(s,u,h,w){
    const [x,y]=doorWorld(s.x,s.y,s.yaw,u,w);return new THREE.Vector3(x,s.z+h,-y);
  }
  function doorCameraPlan(s){
    const near=parkNeighbourhood(s.x,s.y,s.z),aim=doorFrame(s,s.side*.76,.96,.09);
    for(const [u,h,w] of [[2.83,1.75,1.83],[2.02,1.88,-2.5],[1.60,2.25,2.25],[.90,2.74,1.38]]){
      const goal=doorFrame(s,s.side*u*1.34,h*1.1,w*1.34);
      let clear=true;
      for(let i=1;i<=16;i++){
        const t=i/16,px=aim.x+(goal.x-aim.x)*t,py=-(aim.z+(goal.z-aim.z)*t),pz=aim.y+(goal.y-aim.y)*t;
        if(pz<getGroundHeight(px,py)+.22||parkObstacleDepth(px,py,pz,.16,near)>.006){clear=false;break;}
      }
      if(clear)return [goal,aim];
    }
    return [s.cam0,s.look0];
  }
  function doorTakeShot(s,t,dt){
    if(s.short)return;
    const w=doorEase(0,.27,t);
    const tail=doorEase(s.in?.881:.866,1,t);
    let out=s.cam0,target=s.look0;
    if(tail>0.001){
      if(s.in){
        const d=chaseCamDist, h=s.z+1.89+d*.12;
        if(ridingPov==='fpv'){
          out=doorFrame(s,-.358,1.078,.067);target=doorFrame(s,-.358,1.078+Math.sin(player.pitch)*8,-8);
        }else{
          const free=resolveSafeChaseCamDist(s.x,s.y,s.z,s.yaw,d,h);
          out=doorFrame(s,0,1.89+free*.12,free);target=doorFrame(s,0,1.42+player.pitch*2.2,-4);
        }
      }else{
        const post=s.post,shelter=drivingRestrictedHall(post.x,post.y,post.z)||(post.x>525&&post.x<549&&Math.abs(post.y+56)<5);
        const arm=walkPov==='third'?walkMaxArm(s.yaw,shelter?2.26:3.62,post.x,post.y,post.z):0;
        const near=arm>1.12;
        const sy=Math.sin(s.yaw),cs=Math.cos(s.yaw);
        out=new THREE.Vector3(post.x+sy*(near?arm:0),post.z+(near?1.22+.33*arm:1.65),-post.y+cs*(near?arm:0));
        target=new THREE.Vector3(post.x-sy*(near?1.14:6),post.z+(near?1.38-.08*1.7:1.65+Math.sin(-.08)*6),-post.y-cs*(near?1.14:6));
      }
    }
    doorCam.copy(s.cam0).lerp(s.cam1,w).lerp(out,tail);
    doorLook.copy(s.look0).lerp(s.look1,w).lerp(target,tail);
    // A high curb or wall can sit between two otherwise valid cameras; do not creep its lens through.
    const where=parkNeighbourhood(s.x,s.y,s.z);
    if(parkObstacleDepth(doorCam.x,-doorCam.z,doorCam.y,.11,where)<.007)
      camera.position.copy(doorCam);
    camera.lookAt(doorLook);
    const endFov=s.in?(ridingPov==='fpv'?66:54):(walkPov==='third'?58:54);
    const framing=s.fov+(54-s.fov)*w;camera.fov=framing+(endFov-framing)*tail;camera.updateProjectionMatrix();
  }
  const doorVector=new THREE.Vector3(),doorPole=new THREE.Vector3(),doorLine=new THREE.Vector3(),
        doorFirst=new THREE.Vector3(),doorSecond=new THREE.Vector3(),doorBend=new THREE.Vector3(),doorQuat=new THREE.Quaternion();
  function doorIK(root,joint,at,pole,len1,len2,weight=1){
    const parent=root.parent;
    parent.updateWorldMatrix(true,false);
    doorVector.copy(at);parent.worldToLocal(doorVector);doorVector.sub(root.position);
    const d=Math.max(.058,Math.min(len1+len2-.001,doorVector.length()));
    doorLine.copy(doorVector).normalize();
    parent.getWorldQuaternion(doorQuat).invert();
    doorBend.copy(pole).applyQuaternion(doorQuat).addScaledVector(doorLine,-doorPole.copy(pole).applyQuaternion(doorQuat).dot(doorLine));
    if(doorBend.lengthSq()<1e-6)doorBend.set(1,0,0).addScaledVector(doorLine,-doorLine.x);
    const a=(len1*len1+d*d-len2*len2)/(2*d);
    doorFirst.copy(doorBend).normalize().multiplyScalar(Math.sqrt(Math.max(.000001,len1*len1-a*a))).addScaledVector(doorLine,a);
    doorQuat.setFromUnitVectors(DOOR_DOWN,doorVector.copy(doorFirst).normalize());
    doorSecond.copy(doorLine).multiplyScalar(d).sub(doorFirst).applyQuaternion(doorQuat.clone().invert()).normalize();
    root.quaternion.slerp(doorQuat,weight);
    joint.quaternion.slerp(doorQuat.setFromUnitVectors(DOOR_DOWN,doorSecond),weight);
  }
  const doorRows=[
    // time, hip [outward, back, height], yaw, chest, neck, lead ankle [outward, back, height], trailing ankle.
    [0,    1.18,.38,.65, 1.42,-.49,-.24, 1.036,.29,.066,1.37,.47,.066],
    [.20,  1.037,.355,.468, 1.12,-.77,-.56, .881,.173,.236,1.368,.466,.066],
    [.43,  .818,.303,.341, .73,-.82,-.67, .477,-.136,.328,1.306,.437,.066],
    [.63,  .551,.25,.29, .34,-.792,-.51, .328,-.184,.229,1.001,.252,.186],
    [.82,  .336,.252,.266, .102,-.68,-.272, .308,-.187,.181,.578,-.072,.342],
    [.931,.252,.249,.276, .022,-.56,.235,.322,-.177,.169,.183,-.155,.221],
    [1,    .229,.23,.277, 0,-.384,.335, .319,-.192,.145,.151,-.171,.148]
  ].map(row=>row.map((v,i)=>[1,7,10].includes(i)?v*1.36:[2,8,11].includes(i)?v*1.48:
    i===3?v*1.24+.035:[9,12].includes(i)?.066+(v-.066)*1.21:v));
  function doorMixRow(a,b,w){
    return a.map((v,i)=>v+(b[i]-v)*w);
  }
  function doorRow(r){
    let i=1;while(i<doorRows.length-1&&doorRows[i][0]<r)i++;
    const a=doorRows[i-1],b=doorRows[i],p=doorRows[i-2],q=doorRows[i+1],span=b[0]-a[0];
    const t=THREE.MathUtils.clamp((r-a[0])/span,0,1),u=1-t;
    return a.slice(1).map((v,j)=>{
      const k=j+1,delta=(b[k]-v)/span;
      function tangent(left,right){
        const d=(right[k]-left[k])/(right[0]-left[0]);
        return delta*d>0?2*d*delta/(d+delta):0;
      }
      return v*u*u*(1+2*t)+b[k]*t*t*(1+2*u)+span*t*u*(u*(p?tangent(p,a):0)-t*(q?tangent(b,q):0));
    });
  }
  function doorCabinRow(s,driver){
    const r=doorRows.at(-1).slice(1),goal=(driver?-s.side*.229:.229)*1.36,d=goal-r[0];
    for(const k of [0,6,9])r[k]+=d;
    return r;
  }
  function doorSlideRow(s,toDriver,t){
    const from=doorCabinRow(s,!toDriver),to=doorCabinRow(s,toDriver),p=doorMixRow(from,to,t);
    if(s.side===1){
      const lift=Math.sin(Math.PI*t);
      p[2]+=.041*lift;p[4]-=.13*lift;p[5]-=.085*lift;
      p[7]-=.065*lift;p[10]-=.093*lift;p[8]+=.076*lift;p[11]+=.085*lift;
    }
    return p;
  }
  function doorBaseRow(s,actual){
    const r=doorRows[0].slice(1);
    const u=actual?s.startU*s.side:1.86,w=actual?s.startW:0,z=actual?s.startH:s.post.z-s.z;
    const yaw=actual?s.startAngle*s.side:0,feet=yaw*s.side;
    r[0]=u;r[1]=w;r[2]=z+.83;r[3]=yaw;r[4]=r[5]=0;
    for(const [k,a] of [[6,s.side],[9,-s.side]]){
      r[k]=u+s.side*a*.105*Math.cos(feet);r[k+1]=w-a*.105*Math.sin(feet);r[k+2]=z+.065;
    }
    return r;
  }
  function doorApproachRow(s,t,into){
    const target=doorRow(0),from=doorBaseRow(s,into);
    const p=doorMixRow(from,target,doorEase(0,1,t));
    for(const [k,begin,end] of [[6,.02,.55],[9,.43,.99]]){
      const a=doorEase(begin,end,t);
      p[k]=from[k]+(target[k]-from[k])*a;p[k+1]=from[k+1]+(target[k+1]-from[k+1])*a;
      const step=Math.min(.115,.17*Math.hypot(target[k]-from[k],target[k+1]-from[k+1]));
      p[k+2]=from[k+2]+(target[k+2]-from[k+2])*a+step*Math.sin(Math.PI*a);
    }
    return p;
  }
  function doorActor(s,p,holdDoor=null,grip=0){
    const [u,w,hip,turn,chest,neck,ax,az,ah,bx,bz,bh]=p;
    const angle=turn*s.side,yaw=s.yaw+angle;
    walkRig.position.copy(doorFrame(s,s.side*u,hip-.85,w));
    walkRig.rotation.set(0,yaw,0);walkRig.visible=true;
    walkerSpine.position.set(0,0,0);
    walkerSpine.rotation.set(0,0,0);
    for(const b of walkerArms){b.clav.rotation.set(0,0,0);b.wrist.rotation.set(-.102,0,0);}
    walkPack9.rotation.set(0,0,0);walkPack9.position.set(0,.374,.123);
    walkPack9.scale.set(1,1,.4+.6*doorEase(.41,.61,hip));
    pace9=0;inertia9=0;
    walkerUpper.rotation.set(chest,.035*s.side*Math.min(1,Math.abs(turn)),-.070*s.side*Math.min(1,Math.abs(turn)));
    walkerNeck.rotation.set(neck,-.07*s.side*Math.min(1,Math.abs(turn)),0);
    walkRig.updateWorldMatrix(true,true);
    const seated=doorEase(.73,.406,hip),lead=s.side<0?0:1;
    for(let j=0;j<2;j++){
      const {leg,knee,shoe}=walkerLegs[j],{arm,elbow}=walkerArms[j],a=j===0?-1:1;
      const front=j===lead,isFront=front?[ax,az,ah]:[bx,bz,bh];
      const foot=doorFrame(s,s.side*isFront[0],isFront[2],isFront[1]);
      if(isFront[0]>.845)foot.y=Math.max(foot.y,getGroundHeight(foot.x,-foot.z)+.065);
      leg.rotation.set(0,0,0);knee.rotation.set(0,0,0);
      const outward=.29*a*seated+.14*s.side*Math.sin(turn);
      const kneePole=new THREE.Vector3(-Math.sin(yaw)+outward*Math.cos(yaw),.15+seated*.95,-Math.cos(yaw)-outward*Math.sin(yaw));
      doorIK(leg,knee,foot,kneePole,GAIT_THIGH,GAIT_SHIN);
      knee.updateWorldMatrix(true,false);
      knee.getWorldQuaternion(gworld).invert();
      gsoleQ.setFromAxisAngle(GAIT_UP,s.yaw+angle*(1-seated*.82)-a*.09);
      shoe.quaternion.copy(gworld).multiply(gsoleQ);

      arm.rotation.set(.14+seated*.34,0,a*(.12-.06*seated));
      elbow.rotation.set(.18+.45*seated,0,0);
      if(seated>.08){
        const driver=u*s.side<-.085;
        const angle10=activeVehicle.userData.carWheel.rotation.z;
        const palm=driver?doorFrame(s,-.398+a*.166*Math.cos(angle10),.832+a*.134*Math.sin(angle10),-.322-a*.084*Math.sin(angle10)):
                          doorFrame(s,s.side*u+a*.103,.475,-.074);
        const elbowPole=new THREE.Vector3(a*.52,-.77,.58).applyAxisAngle(GAIT_UP,s.yaw);
        doorIK(arm,elbow,palm,elbowPole,.273,.214,seated);
      }
    }
    if(holdDoor&&grip>.005){
      const j=s.side<0?0:1,{arm,elbow}=walkerArms[j];
      const inner=hip<.436||Math.abs(u)<.88;
      const hand=holdDoor.localToWorld(doorTarget.set(s.side*(inner?-.054:.043),inner?.48:.51,inner?.796:.862));
      const bend=new THREE.Vector3(s.side*.45,-.8,.55).applyAxisAngle(GAIT_UP,s.yaw);
      doorIK(arm,elbow,hand,bend,.273,.214,grip);
    }
  }
  function setDoorPose(s,t){
    // Torso/feet cross only in the full-open interval. Close only after the trailing shoe is inside/outside.
    const open=s.in?doorEase(.18,.365,t)*(1-doorEase(.765,.900,t)):
      doorEase(.19,.375,t)*(1-doorEase(.773,.927,t));
    const door=activeVehicle.userData.carDoors[s.side<0?0:1];
    door.rotation.y=s.side*DOOR_MAX*open;
    let p,grip=0;
    if(s.in){
      if(t<.202)p=doorApproachRow(s,t/.202,true);
      else if(t<.388)p=doorRow(0);
      else if(t<.748)p=doorRow((t-.388)/.360);
      else p=doorSlideRow(s,true,doorEase(.904,1,t));
      grip=.92*doorEase(.135,.185,t)*(1-doorEase(.270,.385,t))+
           .72*doorEase(.819,.86,t)*(1-doorEase(.899,.927,t));
    }else{
      if(t<.39)p=doorSlideRow(s,false,doorEase(0,.18,t));
      else if(t<.757)p=doorRow(1-(t-.39)/.367);
      else p=doorApproachRow(s,1-doorEase(.84,1,t),false);
      grip=.82*doorEase(.200,.241,t)*(1-doorEase(.30,.391,t))+
           .91*doorEase(.761,.795,t)*(1-doorEase(.875,.936,t));
    }
    doorActor(s,p,door,grip);
    const phase=t<.18?(s.in?'就位':'转身'):t<.375?'开门':t<.758?(s.in?'落座':'下车'):t<.929?'关门':'完成';
    doorUiPhase(phase);
    s.phase=phase;s.angle=open*DOOR_MAX;
  }
  function beginCarDoor(enter,post,pv=null){
    clearPhotoSpotCamera();closePanels();release();stopSport();
    const {x,y,z,yaw,pitch}=player,prev={x,y,z,yaw,pitch};
    if(pv)swapToParkedVehicle(pv);
    if(!enter){
      activeVehicle.position.x=x;activeVehicle.position.z=-y;activeVehicle.rotation.y=yaw;
    }
    const cx=activeVehicle.position.x,cy=-activeVehicle.position.z,cz=getGroundHeight(cx,cy),carYaw=activeVehicle.rotation.y;
    const c=Math.cos(carYaw),sn=Math.sin(carYaw),dx=x-cx,dy=y-cy;
    const short=doorReduced.matches;
    const s=doorTransit={
      in:enter,post,side:post.side,pv,x:cx,y:cy,z:cz,yaw:carYaw,prev,startU:dx*c+dy*sn,startW:dx*sn-dy*c,startH:z-cz,
      startAngle:gaitAngle(yaw-carYaw),short,duration:short?1.06:enter?(post.side>0?2.51:2.23):(post.side>0?2.46:2.17),time:0,angle:0,phase:'就位',
      cam0:camera.position.clone(),look0:camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(4)),fov:camera.fov
    };
    [s.cam1,s.look1]=short?[s.cam0,s.look0]:doorCameraPlan(s);
    // Stabilize the parked chassis for the door actor. Wheel pose and original driving physics are reused afterwards.
    activeVehicle.position.y=cz+.018;activeVehicle.rotation.set(0,carYaw,0);activeVehicle.updateMatrixWorld(true);
    bumpZ=bumpVz=bumpPitch=bumpPitchVel=pitchSpring=pitchVel=0;
    document.body.classList.add('door-transit');doorHint.hidden=false;
    document.getElementById('t-mount').setAttribute('aria-disabled','true');
    setDoorPose(s,0);parkUi(performance.now());
  }
  function endCarDoor(cancelled=false){
    const s=doorTransit;if(!s)return;
    for(const d of activeVehicle.userData.carDoors)d.rotation.y=0;
    doorTransit=null;doorHint.hidden=true;document.body.classList.remove('door-transit');
    document.getElementById('t-mount').removeAttribute('aria-disabled');
    release();stopSport();
    walkerSpine.position.set(0,0,0);walkerSpine.rotation.set(0,0,0);resetWalkGait();
    for(const a of walkerArms){a.arm.rotation.set(0,0,0);a.elbow.rotation.set(0,0,0);}
    for(const a of walkerLegs){a.leg.rotation.set(0,0,0);a.knee.rotation.set(0,0,0);}
    if(cancelled){
      if(s.pv)swapToParkedVehicle(s.pv);
      Object.assign(player,s.prev);snapCameraBehindPlayer();parkUi(performance.now());return;
    }
    player.yaw=s.yaw;
    if(s.in){
      player.x=s.x;player.y=s.y;player.z=s.z;isMounted=true;setMode(4);
      chaseSafeArmDist=resolveSafeChaseCamDist(s.x,s.y,s.z,s.yaw,chaseCamDist,s.z+1.89+chaseCamDist*.12);
      chaseSmoothFov=54;
      if(s.short)snapCameraBehindPlayer();
    }else{
      player.x=s.post.x;player.y=s.post.y;player.z=s.post.z;player.pitch=-.08;
      setMode(2);parkAssist=false;setWalkCamera(0,true);stepWalkRig(0,0,0);
      showActionToast(s.side<0?'已从左侧下车':'左侧被挡，已从右侧下车');
    }
    parkUi(performance.now());
  }
  function advanceCarDoor(dt){
    const s=doorTransit;s.time=Math.min(s.duration,s.time+dt);
    const t=s.time/s.duration;
    setDoorPose(s,t);doorTakeShot(s,t,dt);
    if(t>=1)endCarDoor();
  }
  function showSeatedDriver(){
    if(activeVehicle.userData.type!=='sport'||cinemaActive||ridingPov==='fpv'||spotCamLock||spotCamTransition){
      walkRig.visible=false;return;
    }
    const s={x:activeVehicle.position.x,y:-activeVehicle.position.z,z:activeVehicle.position.y,yaw:activeVehicle.rotation.y,side:-1};
    doorActor(s,doorCabinRow(s,true));
    walkerNeck.rotation.y=player.steer*.36;
    walkerUpper.rotation.z=-activeVehicle.rotation.z*.38;
  }
  function toggleMountOrSwap() {
    if(doorTransit)return;
    if (isMounted) {
      if(activeVehicle.userData.type==='sport'&&camMode===4){
        if(job){showActionToast('本段请用任务按钮上下车。');return;}
        if(Math.hypot(player.vx,player.vy)>.26){showActionToast('先刹停，再下车。');return;}
        const exit=parkExit(player.x,player.y,player.yaw,player.z,parkNeighbourhood(player.x,player.y,player.z));
        if(!exit){showActionToast('两侧都挡住了，车门打不开。请往前或往后挪车。',3100);return;}
        beginCarDoor(false,exit);
        return;
      }
      const sign=hitsCollider(player.x-Math.cos(player.yaw)*1.4,player.y+Math.sin(player.yaw)*1.4,player.z+.1)?-1:1;
      isMounted = false; player.speed = 0; player.vx = 0; player.vy = 0; isDrifting = false;
      const tx=player.x-sign*Math.cos(player.yaw)*1.4,ty=player.y+sign*Math.sin(player.yaw)*1.4;
      if(!hitsCollider(tx,ty,player.z+.1)){player.x=tx;player.y=ty}
      setMode(2);
    } else {
      let best = { obj: activeVehicle, d: Math.hypot(player.x - activeVehicle.position.x, player.y + activeVehicle.position.z) };
      parkedVehicles.forEach(pv => {
        if(pv.item12?.status)return;
        const d = Math.hypot(player.x - pv.mesh.position.x, player.y + pv.mesh.position.z);
        // The car the player just parked wins over an adjacent display vehicle.
        if (d < best.d && (best.pv || activeVehicle.userData.type!=='sport' || best.d>2.25)) best = { obj: pv.mesh, d, pv };
      });
      const sport=(best.pv?.type??best.obj.userData.type)==='sport';
      if(sport&&best.d<=2.25&&drivingRestrictedHall(best.obj.position.x,-best.obj.position.z,best.obj.position.y)){
        showActionToast('室内场馆请步行，回到室外后再用车。');return;
      }
      if(sport){
        const post=parkReentry(best.obj,best.pv);
        if(!post){showActionToast(best.d>2.35?'请走到跑车车门旁再上车。':'请从车侧靠近车门；如果门被挡住，绕到另一侧。');return;}
        beginCarDoor(true,post,best.pv);return;
      }
      if(best.d>=4.5)showActionToast(isMobileDevice?'请走近车辆后上车。':'按 G 即可把车召到身边');
      if(best.d<4.5){
        if(best.pv)swapToParkedVehicle(best.pv);
        player.x = activeVehicle.position.x;
        player.y = -activeVehicle.position.z;
        player.yaw = activeVehicle.rotation.y;
        isMounted = true; setMode(4);
      }
    }
  }

  const allRoadSegments = [];
  [...DATA.osm_roads, ...DATA.internal_roads].forEach(r => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      allRoadSegments.push([r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1], r.w * 0.52]);
    }
  });
  const roadsAt = indexRoads(allRoadSegments);
  function isOnPavedRoad(x, y) {
    for (const [x0, y0, x1, y1, hw] of roadsAt(x, y)) {
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)) : 0;
      if (Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)) <= hw) return true;
    }
    return false;
  }

  // === GPU-Driven Near-Field Instanced Grass (42m radius, 3,600 crossed blade tufts, 1 Draw Call) ===
  const GRASS_MAX_COUNT = 3600;
  const GRASS_RADIUS = 42.0;
  const grassUniforms = {
    uTime:       { value: 0.0 },
    uPlayerPos:  { value: new THREE.Vector3(260, 0, 212) },
    uGrassMask:  { value: null },
    uMaskBounds: { value: new THREE.Vector4(-580, -225, 1280, 515) }, // minX, minY, spanX, spanY (campus coords)
    uBaseColor:  { value: new THREE.Color(0x2d6b2b) },
    uTipColor:   { value: new THREE.Color(0x76c74e) },
    uSunDir:     { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
    uFogColor:   { value: new THREE.Color(0xc8dcf0) },
    uFogDensity: { value: 0.0014 },
    uSunBright:  { value: 1.0 },
  };

  let grassIM;
  const createGrass = () => buildGrass({ streets61, scene, DORM_BLDG_RECORDS, lakePts, bank6, TREE_EXCLUSION_BOXES, distToPolyEdge, roadsAt, GRASS_MAX_COUNT, GRASS_RADIUS, grassUniforms });

  const GRASS_SEASON_PALETTE = {
    spring: { base: 0x4b873e, tip: 0x86cf58 }, // 嫩绿
    summer: { base: 0x2d692e, tip: 0x54a846 }, // 浓绿
    autumn: { base: 0x7e6d30, tip: 0xd4b24e }, // 枯黄
    winter: { base: 0x6d5f47, tip: 0xa69370 }, // 浅褐
  };
  window.__syncGrassQuality = (tier) => {
    if (!grassIM && tier !== "low") grassIM = createGrass();
    if (!grassIM) return;
    if (tier === "low") {
      grassIM.visible = false;
      grassIM.count = 0;
    } else if (tier === "medium") {
      grassIM.visible = true;
      grassIM.count = Math.floor(GRASS_MAX_COUNT / 2);
    } else {
      grassIM.visible = true;
      grassIM.count = GRASS_MAX_COUNT;
    }
  };
  window.__syncGrassSeason = (season, fogHex, fogDens) => {
    const pal = GRASS_SEASON_PALETTE[season] || GRASS_SEASON_PALETTE.spring;
    grassUniforms.uBaseColor.value.setHex(pal.base);
    grassUniforms.uTipColor.value.setHex(pal.tip);
    if (typeof fogHex === "number") grassUniforms.uFogColor.value.setHex(fogHex);
    if (typeof fogDens === "number") grassUniforms.uFogDensity.value = fogDens;
  };
  window.__syncGrassQuality(currentQuality);
  window.__syncGrassSeason(currentSeason, SEASON_META[currentSeason].fog, SEASON_META[currentSeason].fogD);
  window.__grassAndPuddleStats = () => ({
    grassVisible: Boolean(grassIM && grassIM.visible),
    grassCount: grassIM ? grassIM.count : 0,
    grassMaxCount: GRASS_MAX_COUNT,
    grassRadius: GRASS_RADIUS,
    grassSeason: currentSeason,
    puddleCompiled: [
      Boolean(M.asphalt && M.asphalt.userData && M.asphalt.userData.roadPuddleCompiled),
      Boolean(M.plazaGranite && M.plazaGranite.userData && M.plazaGranite.userData.roadPuddleCompiled),
    ],
    rainWet: M.roadPuddleUniforms ? M.roadPuddleUniforms.uRainWet.value : -1,
  });

  function hitsCollider(nx, ny, nz, driving=false) {
    if (nz > 2.2) return false;
    const r = 0.52;
    for (const c of buildingsAt(nx, ny, 1)) {
      if (nz >= c.maxZ||driving&&c.loose12) continue;
      const dx = nx - c.cx, dy = ny - c.cy;
      const lx = dx * c.cos + dy * c.sin;
      const ly = -dx * c.sin + dy * c.cos;
      if (Math.abs(lx) < c.hw + r && Math.abs(ly) < c.hd + r) return true;
    }
    // Xuehai Lake shoreline boundary (allow pier & octagonal pavilion deck!)
    if (nx > 528 && nx < 624 && ny > -78 && ny < -7) {
      const onPier = (nx >= 530 && nx <= 537.5 && Math.abs(ny + 56) <= 1.55);
      const onPavilion = (Math.hypot(nx - 541, ny + 56) <= 5.55);
      if (!onPier && !onPavilion) {
        if (pointInPoly2D(nx, ny, lakePts) || distToPolyEdge(nx, ny, lakePts) < 0.75) return true;
      }
    }
    return false;
  }

  // =========================================================================
  // 校园智能导览系统 (参考 sch_city & virtual-campus-guide-threejs)
  // 1) 基于校园真实路网构建 A* 寻路图 + 地面动态流光导航线 + 步行/骑行耗时
  // 2) 鼠标点击任意建筑高亮 3D 描边 + 弹出校园建筑信息卡
  // 3) 右上角极简搜索框 + 平滑飞跃聚焦
  // =========================================================================
  const CAMPUS_BUILDINGS = [
    { id: "main_bldg", name: "主教学楼", zone: "核心教学区", cx: 255, cy: -24, sx: 143, sy: 27, h: 24, ex: 255, ey: -44, desc: "学校中轴线标志性红砖建筑，前设三段式宏阔台阶与左右斜坡车道，直面南门文化广场。" },
    { id: "rotunda", name: "综合楼", zone: "核心教学区", cx: 109, cy: -76, sx: 69, sy: 32, h: 26, ex: 120, ey: -99, desc: "扇形广场西侧，圆形塔楼与斜向侧翼面向小环岛。" },
    { id: "new_library", name: "新图书馆", zone: "文化地标区", cx: 362, cy: 71, sx: 70, sy: 66, h: 24, ex: 352, ey: 25, desc: "田径场东南侧的回字形建筑。由南广场石碑西侧入馆，可在一层阅读《月塘来信》。" },
    { id: "gymnasium", name: "体育馆", zone: "运动文体区", cx: 332, cy: 205, sx: 80, sy: 62, h: 21, ex: 283, ey: 205, desc: "田径场东侧的拱顶场馆，西侧设可进入的球场入口。" },
    { id: "first_teach", name: "第一教学楼", zone: "核心教学区", cx: 30, cy: 38, sx: 75, sy: 53, h: 25, ex: 30, ey: -4, desc: "中区核心 H 形 6 层教学楼，南侧拥有微弧白色柱廊与高耸门厅框架。" },
    { id: "tech_bldg", name: "科技楼", zone: "实训科创区", cx: 359, cy: 141, sx: 60, sy: 13, h: 16, ex: 359, ey: 127, desc: "图书馆以北的深色长屋面，名称沿用原项目。" },
    { id: "new_training", name: "新培训楼·知行广场", angle:0.022,zone: "实训科创区", cx: 420, cy: -39, sx: 112, sy: 72, h: 19, ex: 390, ey: -86, desc: "文化广场以东的围合式院落，南侧为知行广场。" },
    { id: "canteen_main", name: "学生食堂（一、二食堂）", angle:-0.024,zone: "生活服务区", cx: 493, cy: 132, sx: 89, sy: 32, h: 16, ex: 493, ey: 109, desc: "东侧多排球场以南、小圆坪以北的弧面建筑。" },
    { id: "lake_pavilion", name: "学海湖·湖心亭", zone: "景观地标区", cx: 541, cy: -56, sx: 13, sy: 13, h: 9, ex: 526, ey: -56, desc: "从西岸穿过短栈桥到达红檐八角亭。" },
    { id: "track_field", name: "400 米田径场", zone: "运动文体区", cx: 226, cy: 163, sx: 92, sy: 180, h: 3, ex: 172, ey: 163, desc: "南北向运动场，向东连接体育馆，西侧道路通向北门。400 米为原项目名称。" },
    { id: "badminton_hall", name: "风雨操场 / 羽毛球馆", zone: "运动文体区", cx: 211, cy: 54, sx: 76, sy: 21, h: 10, ex: 211, ey: 37, desc: "田径场南侧红顶室内风雨操场，全天候开展羽毛球、乒乓球与体测教学。" },
    { id: "south_gate", name: "南门·文化广场", zone: "校园门户", cx: 260, cy: -187, sx: 48, sy: 13, h: 11, ex: 260, ey: -175, desc: "月塘街 727 号主校门与扇形放射状绿化文化广场，是全校漫游与礼仪迎宾起点。" },
    { id: "north_gate", name: "北门", zone: "校园门户", cx: 171, cy: 260, sx: 18, sy: 7, h: 5.5, ex: 171, ey: 246, desc: "连接校园北侧商业街与田径场北端的便捷出入口。" },
    { id: "nw_gate", name: "西北门", zone: "校园门户", cx: -524, cy: -104, sx: 10, sy: 14, h: 5, ex: -506, ey: -104, desc: "西区生活与教学片区西侧通道，直通周边生活街区。" },
    { id: "east_dorms", name: "东区学生公寓（5–8、12–15 栋）", zone: "生活公寓区", cx: 614, cy: 132, sx: 91, sy: 219, h: 21, ex: 562, ey: 118, desc: "沿东侧道路排列的六排楼及两座窄楼。楼号为原项目分组，尚未逐栋确认。" },
    { id: "center_dorms", name: "中区学生公寓南组", zone: "生活公寓区", cx: 439, cy: 65, sx: 72, sy: 87, h: 21, ex: 400, ey: 64, desc: "图书馆以东的两排公寓。中区楼号待核。" },
    { id: "gym_south_dorms", name: "体育馆南侧红顶楼群", zone: "核心教学区", cx: 298, cy: 85, sx: 43, sy: 76, h: 15, ex: 320, ey: 85, desc: "田径场东南、图书馆以西的短排红屋顶建筑。具体用途待核。" },
    { id: "track_west_dorms", name: "田径场西公寓（10–11栋）", zone: "生活公寓区", cx: 130, cy: 230, sx: 60, sy: 48, h: 21, ex: 171, ey: 230, desc: "田径场西侧、北门以西的两排公寓，楼号沿用原版。" },
    { id: "old_library", name: "旧图书馆", zone: "核心教学区", cx: 130, cy: 180, sx: 58, sy: 16, h: 19, ex: 171, ey: 180, desc: "田径场西侧经典 5 层白灰现代建筑，承载历届学子的备考记忆。" },
    { id: "mfg_red", name: "现代制造实训中心", zone: "实训科创区", cx: -85, cy: 177, sx: 64, sy: 65, h: 11, ex: -43, ey: 175, desc: "驾训场以东的多跨厂房。" },
    { id: "mech_blue", name: "机电工程实训中心", zone: "实训科创区", cx: -85, cy: 119, sx: 64, sy: 55, h: 11, ex: -85, ey: 75, desc: "蓝顶拱形 U 字型机电实训车间，开展自动化、电气与机械装调实训。" },
    { id: "smart_ctrl", name: "智控大楼与实训区", zone: "实训科创区", cx: 26, cy: 131, sx: 90, sy: 90, h: 15, ex: -34, ey: 120, desc: "第一教学楼以北的实训场地，组内各建筑用途待核。" },
    { id: "biz_info", name: "西侧双排实训楼", zone: "实训科创区", cx: -79, cy: 36, sx: 75, sy: 51, h: 15, ex: -34, ey: 38, desc: "第一教学楼西侧的双排厂房，南侧屋面蓝灰相间，原版归于商学院及电子信息实训区。" },
    { id: "canteen_3", name: "第三食堂（南苑食堂）", angle:-0.31,zone: "生活服务区", cx: -275, cy: 15, sx: 53, sy: 14, h: 8, ex: -265, ey: -2, desc: "连接中西校区的斜向特色食堂，服务西区宿舍与实训师生。" },
    { id: "west_oval", name: "西区旧田径场", angle:-0.326,zone: "西区生活区", cx: -370, cy: 42, sx: 138, sy: 50, h: 3, ex: -332, ey: 4, desc: "斜向布置的西区小操场，南侧有两排宿舍楼。" },
    { id: "sw_teach", name: "西南区（第三教学楼/实验楼/19栋）", zone: "西区教学区", cx: -493, cy: -115, sx: 60, sy: 77, h: 19, ex: -452, ey: -115, desc: "西侧入口内三排屋顶。门名、楼名及楼号沿用原版，待核。" },
    {"id":"north_res","name":"中区学生公寓北组","zone":"生活公寓区","cx":439,"cy":213,"sx":74,"sy":94,"h":20,"ex":399,"ey":184,"desc":"体育馆以东、室外球场以西的三排楼。具体楼号待核。"},
    {"id":"court_e","name":"东区室外球场","zone":"运动文体区","cx":521,"cy":220,"sx":65,"sy":98,"h":4,"ex":521,"ey":164,"desc":"食堂北侧多排场地，球种和划线为游戏示意。"},
    {"id":"drive_pad","name":"汽车实训中心·驾训场","zone":"实训科创区","cx":-141,"cy":145,"sx":39,"sy":115,"h":4,"ex":-125,"ey":75,"desc":"制造实训区西侧的长条场地，旧版 S 弯和库位为游戏示意。"},
    {"id":"west_res","name":"西区旧宿舍","zone":"生活公寓区","cx":-354,"cy":-29,"sx":127,"sy":44,"h":20,"ex":-354,"ey":-61,"desc":"西区旧田径场以南的两排长条屋顶。"},
    {"id":"greenhouse","name":"农林实训基地","zone":"实训科创区","cx":29,"cy":204,"sx":89,"sy":61,"h":6,"ex":83,"ey":203,"desc":"北侧成组的条形棚顶，分区名称沿用原项目。"},
    {"id":"courts_w","name":"田径场西侧球场","zone":"运动文体区","cx":131,"cy":119,"sx":55,"sy":32,"h":4,"ex":165,"ey":119,"desc":"北组场地。南侧隔红顶楼另有一组球场。"},
    {"id":"west_art","name":"建筑与艺术设计中心","zone":"实训科创区","cx":-156,"cy":39,"sx":60,"sy":49,"h":12,"ex":-122,"ey":39,"desc":"驾训场以南的双排楼，名称沿用原项目。"},
  ];

  // Authored viewpoints in the *existing* campus coordinate system. Each is a standing-eye view, not an aerial path.
  const GROUND_LOOKS={
    main_bldg:{
      note:'轮廓与朝向沿用本作卫星参考；砖面、窗格等立面细节为模型表现，未逐项实地核查。',
      views:[
        {key:'front',label:'正面',caption:'从校园中轴看模型里的红砖两翼和中央门廊。台阶在门廊正下方。',
          eye:[[255,-137],[252,-116],[259,-121]],target:[255,-37.4,10.2],span:[35,0],width:144},
        {key:'entry',label:'入口侧',caption:'从台阶东侧斜看中央入口。正中是台阶，外侧坡道与入口在模型里分开。',
          eye:[[302,-74],[313,-77],[213,-82]],target:[262,-43.4,5.0],span:[11,0],width:44},
        {key:'back',label:'背面',caption:'从北侧看主楼背面，区别于南面台阶和门廊。只展示已有模型。',
          eye:[[254,38],[246,36],[269,41]],target:[255,-10.5,9.6],span:[30,0],width:105}
      ]
    },
    new_library:{
      note:'楼体位置沿用本作卫星参考；幕墙、石牌与入口以当前模型展示，实景细部待核查。',
      views:[
        {key:'front',label:'正面',caption:'从南广场看竖向立面和下方入口。石牌与窗带是游戏里的辨认线索。',
          eye:[[353,-23],[355,-11],[344,-18]],target:[362,37.9,9.5],span:[20,0],width:72},
        {key:'entry',label:'入口侧',caption:'从石牌西侧看南入口。要进馆，返回原视角后可继续用建筑卡的导航或入口按钮。',
          eye:[[343,14],[340,16],[349,12]],target:[354,37,4.4],span:[6.8,0],width:27},
        {key:'back',label:'背面',caption:'从北侧地面看新图书馆的背立面；南广场入口位于相反方向。',
          eye:[[351,125],[372,124],[392,121]],target:[363,104.1,8.6],span:[20,0],width:60}
      ]
    }
  };
  const groundLookVec=new THREE.Vector3();
  function groundEyeSafe(x,y,z){
    if(hitsCollider(x,y,z+.13))return false;
    for(const [dx,dy] of [[.38,0],[-.38,0],[0,.38],[0,-.38]]){
      const a=x+dx,b=y+dy,h=getGroundHeight(a,b);
      if(Math.abs(h-z)>.24||hitsCollider(a,b,h+.13))return false;
    }
    return parkObstacleDepth(x,y,z+.14,.43,parkNeighbourhood(x,y,z))<.012;
  }
  function groundLookLocalBlockers(eye,aim,d,b){
    const x0=Math.min(eye[0],aim[0]-d[0])-5,x1=Math.max(eye[0],aim[0]+d[0])+5;
    const y0=Math.min(eye[1],aim[1]-d[1])-5,y1=Math.max(eye[1],aim[1]+d[1])+5;
    const boxes=colliders.filter(c=>{
      // The selected structure is the subject, not an obstruction to itself.
      if(Math.abs(c.cx-b.cx)<b.sx/2+1.5&&Math.abs(c.cy-b.cy)<b.sy/2+1.5)return false;
      const r=Math.hypot(c.hw,c.hd);
      return c.cx+r>x0&&c.cx-r<x1&&c.cy+r>y0&&c.cy-r<y1;
    });
    const trees=camTreeObstacles.filter(o=>o.x>x0&&o.x<x1&&o.y>y0&&o.y<y1);
    const rails=camRailObstacles.filter(o=>Math.max(o.x0,o.x1)>x0&&Math.min(o.x0,o.x1)<x1&&Math.max(o.y0,o.y1)>y0&&Math.min(o.y0,o.y1)<y1);
    return {boxes,trees,rails};
  }
  function groundRayOpen(p,q,near){
    for(const c of near.boxes){
      const px=p[0]-c.cx,py=p[1]-c.cy,qx=q[0]-p[0],qy=q[1]-p[1];
      const a=px*c.cos+py*c.sin,b=-px*c.sin+py*c.cos;
      const da=qx*c.cos+qy*c.sin,db=-qx*c.sin+qy*c.cos;
      let lo=.012,hi=.986,miss=false;
      for(const [v,d,r] of [[a,da,c.hw+.18],[b,db,c.hd+.18]]){
        if(Math.abs(d)<1e-7){if(Math.abs(v)>r){miss=true;break;}continue;}
        const u=(-r-v)/d,w=(r-v)/d;
        lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));
        if(lo>hi){miss=true;break;}
      }
      if(!miss&&p[2]+(q[2]-p[2])*lo<c.maxZ+.15)return false;
    }
    const dx=q[0]-p[0],dy=q[1]-p[1],l=dx*dx+dy*dy||1;
    for(const v of near.trees){
      const d=((v.x-p[0])*dx+(v.y-p[1])*dy)/l;
      if(d>.018&&d<.985&&p[2]+(q[2]-p[2])*d<v.maxZ+.15&&Math.hypot(p[0]+d*dx-v.x,p[1]+d*dy-v.y)<v.r+.25)return false;
    }
    for(const rl of near.rails){
      const lx=rl.x1-rl.x0,ly=rl.y1-rl.y0,cross=dx*ly-dy*lx;
      if(Math.abs(cross)<1e-7)continue;
      const bx=rl.x0-p[0],by=rl.y0-p[1];
      const t=(bx*ly-by*lx)/cross,u=(bx*dy-by*dx)/cross;
      if(t>.018&&t<.985&&u>=0&&u<=1&&p[2]+(q[2]-p[2])*t<rl.maxZ+.1)return false;
    }
    return true;
  }
  function groundLookChoices(b){
    const group=GROUND_LOOKS[b.id];if(!group)return [];
    const views=[],aspect=Math.max(.38,camera.aspect);
    for(const def of group.views){
      let best=null;
      for(const [x,y] of def.eye){
        const floor=getGroundHeight(x,y),eye=[x,y,floor+1.64];
        if(!groundEyeSafe(x,y,floor))continue;
        const near=groundLookLocalBlockers(eye,def.target,def.span,b);
        const center=groundRayOpen(eye,def.target,near);if(!center)continue;
        let rays=0;
        for(const m of [-1,0,1])for(const h of [-2.55,2.8]){
          const [px,py,z]=def.target;
          if(groundRayOpen(eye,[px+m*def.span[0],py+m*def.span[1],Math.max(2.1,z+h)],near))rays++;
        }
        if(rays<(def.key==='back'?5:4))continue;
        const d=Math.hypot(x-def.target[0],y-def.target[1]);
        const photo=Math.min(67,Math.max(44,THREE.MathUtils.radToDeg(2*Math.atan(def.width*.40/(Math.max(.65,aspect)*d)))));
        const fits=Math.min(1,d*Math.tan(THREE.MathUtils.degToRad(photo*.5))*aspect/(def.width*.37));
        const quality=rays+fits*(aspect<.83?2:.33);
        if(!best||quality>best.score+.035)best={...def,eye,photo,rays,score:quality};
      }
      if(best)views.push(best);
    }
    return views;
  }

  function showGroundAngle(index,focus=true){
    const s=groundObservation;if(!s||!s.views.length)return;
    s.index=(index%s.views.length+s.views.length)%s.views.length;
    const def=s.views[s.index],shot=s.camera;
    shot.position.set(def.eye[0],def.eye[2],-def.eye[1]);
    shot.aspect=camera.aspect;shot.fov=def.photo;shot.updateProjectionMatrix();
    shot.lookAt(def.target[0],def.target[2],-def.target[1]);
    s.dirty=true;
    const actions=document.getElementById('go-actions');
    for(let i=0;i<actions.children.length;i++)actions.children[i].setAttribute('aria-pressed',String(i===s.index));
    document.getElementById('go-caption').textContent=def.caption;
    if(focus)actions.children[s.index].focus({preventScroll:true});
  }
  function closeGroundLook(){
    const s=groundObservation;if(!s)return;
    groundObservation=null;
    navGrp.visible=s.guide;highlightGrp.visible=s.outline;
    document.body.classList.remove('ground-observing');
    document.getElementById('ground-observe').hidden=true;
    release();
    skyDome.mesh.position.set(player.x,0,-player.y);
    updateSunShadowFollow();
    streamScenery();
    lastT=performance.now();validPreviousFrame=false;
    if(s.opener?.isConnected)s.opener.focus({preventScroll:true});
  }
  function openGroundLook(button){
    if(groundObservation||!selectedBuilding||!GROUND_LOOKS[selectedBuilding.id]||job||doorTransit||
       cinemaActive||loop727.onboard||pressStart()||inPause())return false;
    const inputMoving=keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||Math.abs(touchX)+Math.abs(touchY)>.05;
    if(Math.hypot(player.vx,player.vy)>.03||Math.abs(player.vz)>.03||(camMode===2&&Math.abs(walkDrive)>.03)||inputMoving){
      showActionToast('停稳后再切到建筑观察。');return false;
    }
    const b=selectedBuilding,views=groundLookChoices(b);
    if(!views.length){showActionToast('这座楼当前没有可用的地面机位。');return false;}
    closePanels();release();
    groundObservation={building:b,views,index:0,camera:camera.clone(),dirty:true,opener:button,sized:'',guide:navGrp.visible,outline:highlightGrp.visible};
    navGrp.visible=false;highlightGrp.visible=false;
    document.getElementById('go-name').textContent=b.name;
    const note=GROUND_LOOKS[b.id].note+(views.some(v=>v.key==='back')?'':' 背面暂没有清晰的地面机位。');
    document.getElementById('go-note').textContent=note;
    const actions=document.getElementById('go-actions');actions.replaceChildren();
    views.forEach((item,index)=>{
      const el=document.createElement('button');el.type='button';el.textContent=item.label;
      el.dataset.angle=item.key;el.setAttribute('aria-pressed','false');
      el.onclick=()=>showGroundAngle(index);actions.append(el);
    });
    const sheet=document.getElementById('ground-observe');sheet.hidden=false;
    document.body.classList.add('ground-observing');
    showGroundAngle(0);
    return true;
  }
  function renderGroundLook(){
    const s=groundObservation,v=s.camera,c=renderer.domElement;
    const dims=c.width+'x'+c.height;
    if(!s.dirty&&s.sized===dims)return;
    s.dirty=false;s.sized=dims;
    v.aspect=camera.aspect;v.updateProjectionMatrix();
    const def=s.views[s.index],look=groundLookVec.set(def.target[0],def.target[2],-def.target[1]);
    skyDome.mesh.position.set(v.position.x,0,v.position.z);
    updateSunShadowFollow(v,look);
    streamScenery(v);
    postFx.render(scene,v);
  }

  // Road anchors for safe respawn and heading
  const navNodes = [];
  const navAdj = [];
  (function buildRoadGraph() {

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
    const allRoads = [{pts:[[276.8,-220],[276.8,-187],[279,-175]]},...(DATA.internal_roads || []), ...(DATA.osm_roads || [])];
    allRoads.forEach(r => {
      const pts = r.pts || [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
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
  })();

  // Obstacle-aware A*. Roads are cheapest. A plaza or a short walk can connect an entrance
  // that is not itself part of the street network. Never force a straight line through a wall.
  let routeSolver;
  function runAStar(sx, sy, gx, gy) {
    routeSolver ??= createRouteSolver({ DATA, colliders, camTreeObstacles, allRoadSegments, hitsCollider });
    return routeSolver.solve(sx, sy, gx, gy);
  }
  function refreshDirections(){
    const m=activeNavMeta, path=activeNavPath;
    if(!m||m.startName!=='当前位置'||camMode===1||camMode===3||currentIndoorVenue||cinemaActive||panel==='lens-btn')return;
    const now=performance.now();
    if(m.nextUpdate>now&&Math.hypot(m.x-player.x,m.y-player.y)<4)return;
    m.nextUpdate=now+170;m.x=player.x;m.y=player.y;
    let nearest=Infinity,idx=1,left=0;
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i],dx=u-x,dy=v-y,l=Math.hypot(dx,dy)||.0001;
      const t=THREE.MathUtils.clamp(((player.x-x)*dx+(player.y-y)*dy)/(l*l),0,1);
      const gap=Math.hypot(player.x-x-dx*t,player.y-y-dy*t);
      if(gap<nearest){idx=i;nearest=gap;left=(1-t)*l}
    }
    if(nearest>12&&now>=(m.retryAt||0)){
      m.retryAt=now+1650;
      const rerouted=planCampusRoute('__player__',m.endId);
      if(rerouted){
        rerouted.retryAt=now+1250;rerouted.reroutes=(m.reroutes||0)+1;
        showActionToast('已按你的位置更新路线',1500)
      }else clearBuildingHighlight();
      return
    }
    const span=(i,j)=>Math.hypot(path[i][0]-path[j][0],path[i][1]-path[j][1]);
    const bearing=(i,j)=>Math.atan2(path[i][0]-path[j][0],path[j][1]-path[i][1]);
    const turn=x=>Math.atan2(Math.sin(x),Math.cos(x));
    let remain=left,action='',distance=left;
    const heading=bearing(idx-1,idx),difference=turn(heading-player.yaw);
    if(Math.abs(difference)>2.15)action='↶ 调头';
    else if(Math.abs(difference)>1.03&&left>6)action=difference>0?'↰ 向左转':'↱ 向右转';
    for(let j=idx;j<path.length-1;j++){
      const a=turn(bearing(j,j+1)-heading);
      if(!action&&Math.abs(a)>.63){distance=remain;action=Math.round(distance)+' 米后'+(a>0?'左转':'右转')}
      remain+=span(j,j+1)
    }
    const dist=Math.round(remain+nearest);m.remaining=dist;
    const label=action||'↑ 直行至目的地';
    document.getElementById('nb-title').textContent=m.endName;
    const seconds=Math.max(1,Math.round(dist*60/(camMode===2?80:260)));
    const eta=seconds<60?seconds+' 秒':Math.floor(seconds/60)+' 分'+(seconds%60?seconds%60+' 秒':'钟');
    document.getElementById('nb-meta').innerHTML='<b>'+label+'</b>　余 '+dist+' 米 · '+(camMode===2?'步行':'骑行')+'约 '+eta
  }

  // Animated glowing chevron texture for ground A* navigation ribbon
  const navFlowTex = (function () {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 64;
    const ctx = c.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, "rgba(14,165,233,0.0)");
    grad.addColorStop(0.22, "rgba(14,165,233,0.65)");
    grad.addColorStop(0.5, "rgba(56,189,248,0.95)");
    grad.addColorStop(0.78, "rgba(14,165,233,0.65)");
    grad.addColorStop(1.0, "rgba(14,165,233,0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let x = 26; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x - 14, 16); ctx.lineTo(x + 6, 32); ctx.lineTo(x - 14, 48);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.encoding = THREE.sRGBEncoding;
    return t;
  })();

  const navGrp = new THREE.Group();
  scene.add(navGrp);
  const highlightGrp = new THREE.Group();
  scene.add(highlightGrp);

  let activeNavPath = [];
  let activeNavMeta = null;
  let selectedBuilding = null;
  let chosenStartId = "__player__";
  let flyToState = null;

  function clearNavRoute() {
    while (navGrp.children.length) {
      const ch = navGrp.children[0];
      navGrp.remove(ch);
      if (ch.geometry) ch.geometry.dispose();if(ch.material)ch.material.dispose();
    }
    activeNavPath = [];
    activeNavMeta = null;
    document.getElementById("nav-banner").classList.remove("show");
  }

  function buildGlowingRibbon(pts) {
    // Keep ribbon centre exactly on the validated segments. Linear subdivision also
    // follows the height of the teaching building's upper terrace and steps.
    let totalLen=0;
    const sp=[];
    function at(x,y){sp.push(new THREE.Vector3(x,.23+getGroundHeight(x,y),-y))}
    at(...pts[0]);
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[u,v]=pts[i],len=Math.hypot(x-u,y-v);
      if(len<.001)continue;
      totalLen+=len;
      const n=Math.ceil(len/1.5);for(let j=1;j<=n;j++)at(x+(u-x)*j/n,y+(v-y)*j/n);
    }
    const segs=sp.length-1;
    const halfW = .53;
    const positions = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const indices = [];
    let accLen = 0;
    for (let i = 0; i <= segs; i++) {
      const p = sp[i];
      const pPrev = sp[Math.max(0, i - 1)], pNext = sp[Math.min(segs, i + 1)];
      if (i > 0) accLen += p.distanceTo(pPrev);
      const tx = pNext.x - pPrev.x, tz = pNext.z - pPrev.z;
      const tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      const baseV = i * 2;
      positions[baseV * 3] = p.x + nx * halfW; positions[baseV * 3 + 1] = p.y; positions[baseV * 3 + 2] = p.z + nz * halfW;
      positions[(baseV + 1) * 3] = p.x - nx * halfW; positions[(baseV + 1) * 3 + 1] = p.y; positions[(baseV + 1) * 3 + 2] = p.z - nz * halfW;
      const u = accLen / 6.0;
      uvs[baseV * 2] = u; uvs[baseV * 2 + 1] = 0;
      uvs[(baseV + 1) * 2] = u; uvs[(baseV + 1) * 2 + 1] = 1;
      if (i < segs) {
        const a = baseV, b = baseV + 1, c = baseV + 2, d = baseV + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mat = new THREE.MeshBasicMaterial({
      map: navFlowTex, transparent: true, opacity: 0.94,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 12;
    return { mesh, totalLen };
  }

  function planCampusRoute(startId, endId) {
    const bEnd = CAMPUS_BUILDINGS.find(b => b.id === endId);
    if (!bEnd) return null;
    let sx = player.x, sy = player.y, startName = "当前位置";
    if (startId && startId !== "__player__") {
      const bStart = CAMPUS_BUILDINGS.find(b => b.id === startId);
      if (bStart) { sx = bStart.ex; sy = bStart.ey; startName = bStart.name; }
    }
    clearNavRoute();
    const pts = runAStar(sx, sy, bEnd.ex, bEnd.ey);
    if(pts.length<2){showActionToast("当前地点没有可通行路线，请先回到路面。");return null}
    if(Math.hypot(sx-bEnd.ex,sy-bEnd.ey)<.5){showActionToast("起点和终点在同一位置");return null}
    activeNavPath = pts;
    const { mesh, totalLen } = buildGlowingRibbon(pts);
    mesh.material.blending=THREE.NormalBlending;mesh.material.opacity=.82;
    navGrp.add(mesh);

    // Start (emerald) & Goal (amber) pulsing ground rings + goal vertical light beam
    const mkRing = (x, y, hex) => {
      const rg = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 2.3, 28),
        new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
      );
      rg.rotation.x = -Math.PI / 2;
      rg.position.set(x, getGroundHeight(x,y)+.30, -y);
      rg.userData.pulseRing = true;
      return rg;
    };
    navGrp.add(mkRing(sx, sy, 0x10b981));
    navGrp.add(mkRing(bEnd.ex, bEnd.ey, 0xf59e0b));
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 1.35, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    beam.position.set(bEnd.ex, 9.2+getGroundHeight(bEnd.ex,bEnd.ey), -bEnd.ey);
    navGrp.add(beam);

    const distM = Math.max(1, Math.round(totalLen));
    const walkMin = Math.max(1, Math.round(distM / 80));
    const bikeMin = Math.max(1, Math.round(distM / 260));
    activeNavMeta = { startName, endId, endName: bEnd.name, distM, walkMin, bikeMin, nodes: pts.length };
    document.getElementById("nb-title").textContent = `${startName} → ${bEnd.name}`;
    document.getElementById("nb-meta").textContent = `📏 约 ${distM} m · 🚶 步行约 ${walkMin} 分钟 · 🚲 骑行约 ${bikeMin} 分钟`;
    document.getElementById("nav-banner").classList.add("show");
    return activeNavMeta;
  }

  function clearBuildingHighlight() {
    if(groundObservation)closeGroundLook();
    if(selectedBuilding && !activePhotoSpot && (spotCamLock||spotCamTransition))clearPhotoSpotCamera();
    while (highlightGrp.children.length) {
      const ch = highlightGrp.children[0];
      highlightGrp.remove(ch);
      if (ch.geometry) ch.geometry.dispose();if(ch.material)ch.material.dispose();
    }
    selectedBuilding = null;
    document.getElementById("bld-info-card").classList.remove("show");
  }

  function highlightBuilding(b, openCard = true) {
    clearBuildingHighlight();
    if (!b) return;
    selectedBuilding = b;
    // Glowing 3D wireframe outline wrapping the building footprint
    const boxGeo = new THREE.BoxGeometry(b.sx + 2.4, b.h + 1.6, b.sy + 2.4);
    const edges = new THREE.EdgesGeometry(boxGeo);
    boxGeo.dispose();
    const lineMat = new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.96 });
    const wire = new THREE.LineSegments(edges, lineMat);
    wire.position.set(b.cx, b.h * 0.5 + 0.6, -b.cy);
    wire.rotation.y=b.angle||0;
    wire.userData.highlightPulse = true;
    highlightGrp.add(wire);

    // Translucent cyan-amber base aura on ground
    const aura = new THREE.Mesh(
      new THREE.PlaneGeometry(b.sx + 5.0, b.sy + 5.0),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.set(b.cx, 0.22, -b.cy);
    aura.rotation.order="YXZ";aura.rotation.y=b.angle||0;
    highlightGrp.add(aura);

    if (openCard) {
      document.getElementById("bic-name").textContent = b.name;
      document.getElementById("bic-zone").textContent = b.zone;
      document.getElementById("bic-desc").textContent = b.desc;
      document.getElementById("bic-observe").hidden=!Object.hasOwn(GROUND_LOOKS,b.id);
      document.getElementById("bld-info-card").classList.add("show");
    }
  }

  function flyToBuilding(b) {
    if (!b || job) return;
    if(cinemaActive)toggleCinemaTour(false);
    closePanels();clearBuildingHighlight();clearPhotoSpotCamera();
    const span=Math.max(58, Math.min(165,Math.max(b.sx,b.sy)*1.45));
    const to=new THREE.Vector3(b.cx,Math.max(3,b.h*.36),-b.cy);
    const eye=to.clone().add(new THREE.Vector3(.36,.54,.81).multiplyScalar(span));
    const f=camera.getWorldDirection(new THREE.Vector3());
    spotCamTransition={p0:camera.position.clone(),p1:eye,l0:camera.position.clone().addScaledVector(f,32),l1:to,t:0,dur:.96};
    player.speed=player.vx=player.vy=0;
    highlightBuilding(b,true);
  }

  const _pickRay = new THREE.Raycaster();
  const _pickNdc = new THREE.Vector2();
  function handleCanvasBuildingClick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    _pickNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pickNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _pickRay.setFromCamera(_pickNdc, camera);
    if(job||cinemaActive)return;
    const hits = _pickRay.intersectObjects([bldGrp,worldGrp,batchedStaticGrp], true);
    if (!hits.length) return;
    const pt = hits[0].point;
    const wx = pt.x, wy = -pt.z;
    // Find containing building first, else nearest within 18m
    let best = null, bestScore = 1e9;
    for (const b of CAMPUS_BUILDINGS) {
      const c=Math.cos(b.angle||0),s=Math.sin(b.angle||0),u=wx-b.cx,v=wy-b.cy;
      const dx=Math.max(0,Math.abs(c*u+s*v)-b.sx*.5);
      const dy=Math.max(0,Math.abs(c*v-s*u)-b.sy*.5);

      const d = Math.hypot(dx, dy);
      if (d < 18 && d < bestScore) { bestScore = d; best = b; }
    }
    if (best) highlightBuilding(best, true);
  }

  function updateSmartGuide(dt, tSec) {
    if (activeNavPath.length >= 2) {
      navFlowTex.offset.x -= dt * 2.2;
      navGrp.children.forEach(ch => {
        if (ch.userData && ch.userData.pulseRing) {
          const s = 1.0 + 0.14 * Math.sin(tSec * 4.2);
          ch.scale.set(s, s, 1);
        }
      });
    }
    if (highlightGrp.children.length) {
      highlightGrp.children.forEach(ch => {
        if (ch.userData && ch.userData.highlightPulse && ch.material) {
          ch.material.opacity = 0.72 + 0.28 * Math.sin(tSec * 4.5);
        }
      });
    }
  }

  // Bind Smart Guide Search, Route Drawer & Building Info Card UI
  (function initSmartGuideUI() {
    const oldNames={track_field:'400m 标准田径场 操场 足球场',rotunda:'圆形报告厅',biz_info:'商学院 电子信息 汽车学院',canteen_main:'第一食堂 第二食堂 一食堂 二食堂',court_e:'篮球场 排球场',main_bldg:'主教楼',first_teach:'一教',north_res:'1–4栋 16栋',west_res:'老宿舍区',drive_pad:'实训区 驾校'};
    const fits=(b,key)=>[b.name,b.zone,b.desc,oldNames[b.id]||''].some(t=>t.toLowerCase().includes(key));
    const inp = document.getElementById("guide-input");
    const resBox = document.getElementById("guide-results");
    const drawer = document.getElementById("guide-route-drawer");
    const btnDrawer = document.getElementById("btn-route-drawer");
    const selStart = document.getElementById("route-start");
    const selEnd = document.getElementById("route-end");

    const optCur = document.createElement("option");
    optCur.value = "__player__"; optCur.textContent = "📍 当前所在位置";
    selStart.appendChild(optCur);
    CAMPUS_BUILDINGS.forEach(b => {
      const o1 = document.createElement("option"); o1.value = b.id; o1.textContent = b.name; selStart.appendChild(o1);
      const o2 = document.createElement("option"); o2.value = b.id; o2.textContent = b.name; selEnd.appendChild(o2);
    });
    selStart.value = "__player__";
    selEnd.value = "new_library";

    function renderSearch(q) {
      const kw = (q || "").trim().toLowerCase();
      const list = kw
        ? CAMPUS_BUILDINGS.filter(b=>fits(b,kw)).sort((a,b)=>Number(b.name.includes(kw))-Number(a.name.includes(kw)))
        : CAMPUS_BUILDINGS.slice(0, 8);
      resBox.innerHTML = "";
      if (!list.length) {
        resBox.innerHTML = '<div class="gs-item" style="color:#94a3b8;cursor:default;">未找到匹配建筑</div>';
      } else {
        list.slice(0, 10).forEach(b => {
          const div = document.createElement("button");
          div.type="button";div.className = "gs-item";
          div.innerHTML = `<span>${b.name}</span><span class="gs-zone">${b.zone}</span>`;
          div.addEventListener("click", () => {
            inp.value = b.name;
            resBox.classList.remove("show");
            flyToBuilding(b);
          });
          resBox.appendChild(div);
        });
      }
      resBox.classList.add("show");
    }

    inp.addEventListener("focus", () => renderSearch(inp.value));
    inp.addEventListener("input", () => renderSearch(inp.value));
    inp.addEventListener("blur", () => setTimeout(() => resBox.classList.remove("show"), 160));
    inp.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        const kw = inp.value.trim().toLowerCase();
        const hit=CAMPUS_BUILDINGS.find(b=>b.name.toLowerCase().includes(kw))||CAMPUS_BUILDINGS.find(b=>fits(b,kw));
        if (hit) { inp.value = hit.name; resBox.classList.remove("show"); flyToBuilding(hit); inp.blur(); }
      }
    });

    btnDrawer.addEventListener("click", () => {
      const open = !drawer.classList.contains("show");
      drawer.classList.toggle("show", open);
      btnDrawer.classList.toggle("active", open);
    });
    document.getElementById("btn-route-go").addEventListener("click", () => {
      const meta = planCampusRoute(selStart.value, selEnd.value);
      if (meta) {
        const bEnd = CAMPUS_BUILDINGS.find(b => b.id === selEnd.value);
        if (bEnd) highlightBuilding(bEnd, false);clearPhotoSpotCamera();
        drawer.classList.remove("show");
        btnDrawer.classList.remove("active");
      }
    });
    document.getElementById("btn-route-clear").addEventListener("click", clearNavRoute);
    document.getElementById("nb-close").addEventListener("click", clearNavRoute);
    document.getElementById("bic-close").addEventListener("click", clearBuildingHighlight);
    document.getElementById("bic-nav-here").addEventListener("click", () => {
      if (!selectedBuilding) return;
      planCampusRoute(chosenStartId, selectedBuilding.id);clearPhotoSpotCamera();clearBuildingHighlight();
    });
    document.getElementById("bic-set-start").addEventListener("click", () => {
      if (!selectedBuilding) return;
      chosenStartId = selectedBuilding.id;
      selStart.value = selectedBuilding.id;
      const toast = document.getElementById("prompt-toast");
      toast.textContent = `已将「${selectedBuilding.name}」设为导航起点，点击目标建筑即可一键寻路`;
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 2200);
    });
  })();

  window.__smartGuide = {
    buildingsCount: CAMPUS_BUILDINGS.length,
    roadNodes: navNodes.length,
    planRoute: (a, b) => planCampusRoute(a, b),
    clearRoute: () => clearNavRoute(),
    focusBuilding: (id) => {
      const b = CAMPUS_BUILDINGS.find(x => x.id === id);
      if (b) { flyToBuilding(b); return b.name; }
      return null;
    },
    getState: () => ({
      selected: selectedBuilding ? selectedBuilding.name : null,
      route: activeNavMeta,
      roadNodes: navNodes.length,
      buildings: CAMPUS_BUILDINGS.length,
    }),
  };

  function stepVehiclePhysics(fdt, fwd, turn, brake) {
    const vType = activeVehicle.userData.type || "sport";
    const spec = VEHICLE_SPECS[vType] || VEHICLE_SPECS.sport;
    activeVehicle.rotation.order = "YXZ";
    let onRoadNow = isOnPavedRoad(player.x, player.y);
    const precision=vType==='sport'&&parkAssist&&!cinemaActive;
    const regularSport=vType==='sport'&&!cinemaActive&&!precision;
    const boost=regularSport&&!job&&!brake&&fwd>.05&&(keys.ShiftLeft||keys.ShiftRight);
    if(regularSport)sportBoosting=!!boost;
    const prevYaw=player.yaw;

        // 1. Decompose world velocity into heading-aligned forward & lateral components
        const fx = -Math.sin(player.yaw), fy = Math.cos(player.yaw);
        const rx =  Math.cos(player.yaw), ry = Math.sin(player.yaw);
        let vFwd = player.vx * fx + player.vy * fy;
        let vLat = player.vx * rx + player.vy * ry;
        const prevVFwd = vFwd;

        // 2. Steering with speed-sensitive authority + Space handbrake yaw kick
        const steerTarget = turn * .48*(regularSport?1-.23*THREE.MathUtils.smoothstep(Math.abs(vFwd),11,27):1);
        player.steer += (steerTarget - player.steer) * Math.min(1, 11.5 * fdt);
        const speedFactor = Math.min(1, Math.abs(vFwd) / 2.0) * (vFwd >= -0.05 ? 1 : -1);
        const driftYawBoost = (brake && Math.abs(vFwd) > 2.4 && Math.abs(player.steer) > 0.06) ? 1.32 : 1.0;
        player.yaw += (precision
          ? Math.tan(player.steer) * Math.max(-1.65,Math.min(1.65,vFwd))/2.16
          : player.steer * spec.steerRate * speedFactor * driftYawBoost *
            (regularSport?1/(1+.66*Math.max(0,(vFwd-spec.maxSpeed)/(SPORT_BOOST_MAX-spec.maxSpeed))):1)) * fdt;

        // Recompute basis after yaw step
        const nfx = -Math.sin(player.yaw), nfy = Math.cos(player.yaw);
        const nrx =  Math.cos(player.yaw), nry = Math.sin(player.yaw);
        // Re-project existing world velocity onto new heading (creates natural lateral slip on sharp turns)
        vFwd = player.vx * nfx + player.vy * nfy;
        vLat = player.vx * nrx + player.vy * nry;

        // 3. Longitudinal throttle / coasting / Space handbrake braking + gentle ramp gravity feel
        const slopeGravity = -4.2 * Math.sin(slopePitch);
        if (brake) {
          const decel = spec.handbrakeDecel * (regularSport&&currentWeather==="rain"?.86:1) * (Math.abs(player.steer) > 0.1 ? 0.85 : 1.18);
          if (Math.abs(vFwd) <= decel * fdt) vFwd = 0;
          else vFwd -= Math.sign(vFwd) * decel * fdt;
        } else if (precision) {
          const input=Math.max(-1,Math.min(1,fwd)),target=Math.abs(input)>.07?input*(input<0?1.0:1.5):0;
          const force=target===0?5.2:(Math.abs(vFwd)>Math.abs(target)||vFwd*target<0?4.4:2.9);
          vFwd+=Math.max(-force*fdt,Math.min(force*fdt,target-vFwd));
          if(target===0&&Math.abs(vFwd)<.04)vFwd=0;
        } else if (Math.abs(fwd) > 0.05) {
          const torque = fwd>0?(boost?SPORT_BOOST_ACCEL:spec.accel):spec.accel*.72;
          const next=vFwd+(fwd*torque+slopeGravity)*fdt;
          if(regularSport&&!boost&&vFwd>spec.maxSpeed){
            // Releasing Shift (or reversing the throttle) decelerates, rather than snapping to 45.
            const drop=fwd>0?SPORT_BOOST_RELEASE:spec.handbrakeDecel;
            vFwd=Math.max(spec.maxSpeed,Math.min(next,vFwd-drop*fdt));
          }else vFwd=Math.max(-spec.reverseMax,Math.min(boost?SPORT_BOOST_MAX:spec.maxSpeed,next));
        } else {
          vFwd = (vFwd + slopeGravity * fdt) * Math.exp(-1.95 * fdt);
          if (Math.abs(vFwd) < 0.02) vFwd = 0;
        }

        // 4. Lateral grip decay: exp(-grip * dt) — drops during Space handbrake for controlled tail-slide
        onRoadNow = isOnPavedRoad(player.x, player.y);
        const handbrakeSlip = !precision && brake && Math.abs(vFwd) > 1.8;
        const wetGrip10=regularSport&&currentWeather==='rain'?.79:1;
        const latGrip = precision ? 25 : wetGrip10*(handbrakeSlip ? spec.driftGrip : (onRoadNow ? spec.normalGrip : spec.normalGrip * 0.68));
        vLat *= Math.exp(-latGrip * fdt);
        if(regularSport){
          const speed=Math.hypot(vFwd,vLat);
          if(speed>SPORT_BOOST_MAX){const cap=SPORT_BOOST_MAX/speed;vFwd*=cap;vLat*=cap;}
        }

        // Recombine world velocity & integrate position with collider check
        player.vx = nfx * vFwd + nrx * vLat;
        player.vy = nfy * vFwd + nry * vLat;
        player.speed = vFwd;
        driftSlipLat = vLat;
        isDrifting = (handbrakeSlip && (Math.abs(vFwd) > 2.6 || Math.abs(vLat) > 0.45)) || Math.abs(vLat) > 1.15;

        const nx = player.x + player.vx * fdt;
        const ny = player.y + player.vy * fdt;
        const zTest=player.z+.15;
        let blocked=false;
        if(precision){
          if(Math.abs(nx-player.x)+Math.abs(ny-player.y)+Math.abs(player.yaw-prevYaw)>.00003){
            const near=parkNeighbourhood(player.x,player.y,player.z);
            const depth=parkCarDepth(nx,ny,player.yaw,player.z,near);
            // Allow a driver who enabled the assist too late to back away, never deeper in.
            blocked=depth>.002&&depth>=parkCarDepth(player.x,player.y,prevYaw,player.z,near)-.0001;
          }
        }else blocked=hitsCollider(nx,ny,zTest,true)||(vType==='sport'&&
          (hitsCollider(nx+nfx*.58,ny+nfy*.58,zTest,true)||hitsCollider(nx-nfx*.58,ny-nfy*.58,zTest,true)));
        const sportSweep=regularSport&&!precision&&(Math.abs(vFwd)+Math.abs(vLat)+Math.abs(turn)>.001);
        if(sportSweep&&!blocked){
          // Subdivide the swept footprint (including kerbs, trees, rails and parked vehicles) at speed.
          const near=parkNeighbourhood(player.x,player.y,player.z);
          const depth=parkCarDepth(player.x,player.y,prevYaw,player.z,near);
          const n=Math.max(1,Math.ceil(Math.hypot(nx-player.x,ny-player.y)/.18));
          for(let i=1;i<=n;i++){
            const a=i/n,px=player.x+(nx-player.x)*a,py=player.y+(ny-player.y)*a;
            const d=parkCarDepth(px,py,prevYaw+(player.yaw-prevYaw)*a,player.z,near);
            if(d>.007&&d>=depth-.0003){blocked=true;break;}
          }
        }
        if (!blocked) {
          const movedX11=nx-player.x,movedY11=ny-player.y;
          player.x=nx;player.y=ny;
          people11.sweep(movedX11,movedY11,fdt);crash12.sweep(movedX11,movedY11,fdt);
        } else if(precision||sportSweep){
          player.yaw=prevYaw;player.speed=player.vx=player.vy=0;isDrifting=false;driftSlipLat=0;
          if(sportSweep&&Math.abs(prevVFwd)>3)sportImpactCount++;
        } else {
          player.vx *= -0.25;
          player.vy *= -0.25;
          player.speed *= -0.25;
        }

        // 5. Accurate ground elevation & slope sampling (Main Teaching Building ramps, terrace, stairs)
        const wheelHalfBase = vType==="sport"?1.08:.64;
        const zFront = getGroundHeight(player.x + nfx * wheelHalfBase, player.y + nfy * wheelHalfBase);
        const zRear  = getGroundHeight(player.x - nfx * wheelHalfBase, player.y - nfy * wheelHalfBase);
        const targetGroundZ = (zFront + zRear) * 0.5;
        const targetSlope = Math.max(-0.28, Math.min(0.28, Math.atan2(zFront - zRear, wheelHalfBase * 2.0)));
        // Smooth elevation & slope follow with suspension impulse on sharp slope transitions
        const dzGround = targetGroundZ - player.z;
        if (Math.abs(dzGround) > 0.015) {
          bumpVz += Math.max(-0.55, Math.min(0.55, dzGround * 3.8));
        }
        player.z += dzGround * Math.min(1, 22 * fdt);
        slopePitch += (targetSlope - slopePitch) * Math.min(1, 14 * fdt);

        // 6. Real front/rear wheel speed-bump & curb suspension impulse
        const frontBumpIdx = findSpeedBumpHit(player.x + nfx * wheelHalfBase, player.y + nfy * wheelHalfBase);
        const rearBumpIdx  = findSpeedBumpHit(player.x - nfx * wheelHalfBase, player.y - nfy * wheelHalfBase);
        const absSpd = Math.abs(vFwd);
        if (frontBumpIdx !== -1 && frontBumpIdx !== lastFrontBumpIdx && absSpd > 0.8) {
          const kick = Math.min(1.0, absSpd / 7.5);
          bumpVz += 0.55 + kick * 0.62;
          bumpPitchVel += 0.85 + kick * 0.95; // front wheel lifts nose up
        }
        if (rearBumpIdx !== -1 && rearBumpIdx !== lastRearBumpIdx && absSpd > 0.8) {
          const kick = Math.min(1.0, absSpd / 7.5);
          bumpVz += 0.42 + kick * 0.48;
          bumpPitchVel -= 0.72 + kick * 0.82; // rear wheel kicks tail up (nose dips)
        }
        lastFrontBumpIdx = frontBumpIdx;
        lastRearBumpIdx = rearBumpIdx;

        const gateZone = Math.abs(player.y + 187) < 1.2 || Math.abs(player.y - 260) < 1.2 || Math.abs(player.x + 524) < 1.2 ? 1 : 0;
        if ((onRoadNow !== wasOnRoad && absSpd > 1.2) || (gateZone && !lastGateSide && absSpd > 1.0)) {
          bumpVz += 0.44;
          bumpPitchVel += 0.48;
        }
        wasOnRoad = onRoadNow;
        lastGateSide = gateZone;

        // Damped spring-mass vertical suspension & bump pitch oscillator
        bumpVz += (-bumpZ * spec.suspK - bumpVz * spec.suspC) * fdt;
        bumpZ += bumpVz * fdt;
        bumpZ = Math.max(-0.08, Math.min(0.24, bumpZ));
        bumpPitchVel += (-bumpPitch * 92 - bumpPitchVel * 11.5) * fdt;
        bumpPitch += bumpPitchVel * fdt;

        // 7. Launch squat (起步抬头) & brake nose-dive (刹车前倾) spring-damper attitude
        const longAccel = (vFwd - prevVFwd) / fdt;
        let pitchTarget = 0;
        if (brake && absSpd > 0.6) {
          pitchTarget = -spec.diveGain * Math.min(1.15, absSpd / 5.5);
        } else if (longAccel > 0.8 && vFwd >= 0) {
          pitchTarget = spec.wheelieGain * Math.min(1.2, longAccel / spec.accel);
        } else if (longAccel < -1.2 && vFwd > 0.5) {
          pitchTarget = -spec.diveGain * 0.75 * Math.min(1.1, Math.abs(longAccel) / spec.handbrakeDecel);
        }
        pitchVel += ((pitchTarget - pitchSpring) * 78 - pitchVel * 10.5) * fdt;
        pitchSpring += pitchVel * fdt;
        brakeDive = pitchSpring;

        // 8. Natural banking roll into turns (YXZ order: +Z leans left when steering left)
        const leanTarget = player.steer * Math.min(spec.maxLean, absSpd * 0.036) - Math.max(-0.12, Math.min(0.12, vLat * 0.028));
        player.lean += (leanTarget - player.lean) * Math.min(1, 9.5 * fdt);

        // 9. Spawn ground tire skid marks under rear wheel when drifting or hard Space braking
        if (isDrifting) {
          const rwx = player.x - nfx * wheelHalfBase, rwy = player.y - nfy * wheelHalfBase;
          if (Math.hypot(rwx - lastSkidX, rwy - lastSkidY) >= 0.28) {
            const moveYaw = Math.atan2(-player.vx, player.vy);
            const intensity = Math.min(1.0, (Math.abs(vLat) * 0.55) + (brake ? 0.55 : 0));
            if(vType==='sport'){
              for(const lateral of [-.665,.665])spawnSkidMark(rwx+nrx*lateral,rwy+nry*lateral,zRear+.047,moveYaw,slopePitch,intensity);
            }else spawnSkidMark(rwx,rwy,zRear,moveYaw,slopePitch,intensity);
            lastSkidX = rwx; lastSkidY = rwy;
          }
        }

        // Wheel rotation & pedaling synced to true forward velocity
        distTravelled += absSpd * fdt;
        pedalPhase += vFwd * fdt * 2.6;
        const wheelSpin = (vFwd / spec.wheelRadius) * fdt;
        if(vType==='sport')for(const wheel of activeVehicle.userData.carWheelSpins)wheel.rotation.x-=wheelSpin;
        else{
          activeVehicle.userData.wRear.rotation.x -= wheelSpin;
          activeVehicle.userData.wFront.rotation.x -= wheelSpin;
        }
    return onRoadNow;
  }

  window.__vehiclePhysics = {
    fixedHz: 60,
    getState: () => ({
      type: activeVehicle.userData.type || "sport",
      x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(3),
      yaw: +player.yaw.toFixed(3), speed: +player.speed.toFixed(2),
      vx: +player.vx.toFixed(2), vy: +player.vy.toFixed(2),
      vLat: +driftSlipLat.toFixed(3), drifting: isDrifting,
      lean: +player.lean.toFixed(3), pitchSpring: +pitchSpring.toFixed(4),
      slopePitch: +slopePitch.toFixed(4), bumpZ: +bumpZ.toFixed(4),
      bumpPitch: +bumpPitch.toFixed(4), skidActiveCount,
      groundZ: +getGroundHeight(player.x, player.y).toFixed(3),
    }),
    teleport: (x, y, yaw) => {
      player.x = x; player.y = y; player.z = getGroundHeight(x, y);
      if (typeof yaw === "number") player.yaw = yaw;
      player.vx = 0; player.vy = 0; player.speed = 0;
      activeVehicle.position.set(player.x, player.z, -player.y);
      activeVehicle.rotation.set(0, player.yaw, 0);
    },
    setType: (t) => swapActiveVehicleType(t),
    setInputs: (w, s, a, d, space) => {
      keys["KeyW"] = !!w; keys["KeyS"] = !!s;
      keys["KeyA"] = !!a; keys["KeyD"] = !!d;
      keys["Space"] = !!space;
    },
    step: (seconds, fwd, turn, brake) => {
      const steps = Math.max(1, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < steps; i++) {
        stepVehiclePhysics(FIXED_DT, fwd, turn, brake);
      }
      const totalPitch = slopePitch + pitchSpring + bumpPitch;
      activeVehicle.position.set(player.x, Math.max(0, player.z) + Math.max(-0.03, bumpZ), -player.y);
      activeVehicle.rotation.set(totalPitch, player.yaw, player.lean);
      activeVehicle.userData.steerPivot.rotation.y = player.steer;
      const camDist = 4.8, camH = player.z + 2.2;
      camera.position.set(player.x + Math.sin(player.yaw) * camDist, camH, -player.y + Math.cos(player.yaw) * camDist);
      camera.lookAt(player.x - Math.sin(player.yaw) * 4.0, player.z + 1.25, -(player.y + Math.cos(player.yaw) * 4.0));
      renderer.render(scene, camera);
      return window.__vehiclePhysics.getState();
    },
    getGroundHeight,
  };

  await stage('batch', '正在整理场景…');
  const { perfBatchStats, batchedStaticGrp } = batchCampus({ scene, M, worldGrp, bldGrp, lotusGrp, vegGrp });

  window.__cinematicStats = () => ({
    hour: currentHour,
    godRayStrength: +getGodRayStrength().toFixed(3),
    godRayVisible: godRayIM.visible,
    interiorMappingEnabled: M.imUniforms ? (M.imUniforms.uImEnabled.value > 0.5) : false,
    interiorMappingNight: M.imUniforms ? M.imUniforms.uImNight.value : 0,
    godRayCount: godRayDefs.length,
    contactShadowCount: CS_TOTAL,
    windFlagCount: flagDefs.length,
    lampHaloCount: glowSprites.length,
    lampHaloVisible: glowPoints.visible,
    drawCalls: renderer.info.render.calls,
  });

  window.__perfAudit = () => {
    let meshCount = 0, instancedCount = 0, spriteCount = 0;
    scene.traverse(o => {
      if (o.isInstancedMesh && o.visible) instancedCount++;
      else if (o.isMesh && o.visible) meshCount++;
      else if (o.isSprite && o.visible) spriteCount++;
    });
    return {
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      visibleMeshes: meshCount,
      visibleInstancedMeshes: instancedCount,
      visibleSprites: spriteCount,
      batching: perfBatchStats,
      isMobileDevice,
      pixelRatio: renderer.getPixelRatio(),
      chaseCamDist: +chaseCamDist.toFixed(2),
      byParent: (() => {
        const c = {};
        scene.traverse(o => {
          if ((o.isMesh || o.isInstancedMesh) && o.visible) {
            let p = o;
            while (p.parent && p.parent !== scene) p = p.parent;
            const name = p === batchedStaticGrp ? "batchedStaticGrp" : (p === worldGrp ? "worldGrp" : (p === bldGrp ? "bldGrp" : (p === vegGrp ? "vegGrp" : (p === vehGrp ? "vehGrp" : (p.name || p.type)))));
            c[name] = (c[name] || 0) + 1;
          }
        });
        return c;
      })(),
    };
  };

  // Keep static instances in cells. Detailed branches and metal fittings are
  // only submitted where their silhouettes can actually be seen.
  const clearWater5 = createReflections({
    DATA, camera, skyDome, filmTier, M, minimapBuildings, lakePts, glowSprites, npcList,
    ginkgoCanopies, cherryCanopies, camTreeObstacles, batchedStaticGrp,
  }, runtime);

  window.__reflections=()=>clearWater5.stats;

  const streamScenery = createVisibility({
    scene, camera, filmTier, M, worldGrp, crash12, bldGrp, vegGrp, camTreeObstacles,
    syncParkedVehicleInstances, batchedStaticGrp,
  }, runtime);

  const useEconomyMaterials = createEconomyMaterials(batchedStaticGrp, M);
  const { makeCourier, cyclePose, updateForecourt } = createCyclist({ scene, crash12, glowSprites, player, mergeSolidVertexColored }, runtime);

  let lastT = performance.now(), validPreviousFrame=false;
  let lastRenderedFrame=null,longestFrame=null,longFrames=0,contextLosses=0,contextUnavailable=false,nextDiagRefresh=0;
  renderer.domElement.addEventListener("webglcontextlost",()=>{contextLosses++;contextUnavailable=true;validPreviousFrame=false;});
  renderer.domElement.addEventListener("webglcontextrestored",()=>{contextUnavailable=false;});
  const frameMonitor = createFrameMonitor(renderer);
  const updateRideStatus = createRideStatus(player, DATA.landmarks, CAMPUS_BUILDINGS);
  let minimapVisible = true;
  if ('IntersectionObserver' in window) {
    const mapObserver = new IntersectionObserver(entries => {
      minimapVisible = entries.at(-1).isIntersecting;
    });
    mapObserver.observe(mmCanvas);
  }
  const diagPanel=document.getElementById("frame-diagnostics"),diagLabel=document.getElementById("frame-diagnostics-text");
  function describeFrameDiagnostics(){
    const p=longestFrame;
    diagLabel.textContent=`长帧（≥250 毫秒）：${longFrames}　WebGL 中断：${contextLosses}`
      +(p?`\n最长 ${Math.round(p.gap)} 毫秒，${p.mode}，镜头 (${p.x}, ${p.y}, ${p.z})\n湖面/雨天倒影：${p.reflection?"有":"无"}；上帧 CPU 更新 ${p.updateMs.toFixed(1)} / 绘制提交 ${p.submitMs.toFixed(1)} 毫秒`:"\n还没有记录到长帧。");
  }
  diagPanel.addEventListener("toggle",()=>{if(diagPanel.open)describeFrameDiagnostics();});
  window.__frameDiagnostics=()=>({...frameMonitor.stats(),longFrames,contextLosses,longestFrame:longestFrame&&{...longestFrame},previewScale,cinemaElapsed,recording:droneRecActive,lastRecordedFlight:lastRecordedFlight&&{...lastRecordedFlight}});
  let lastMinimapMs = 0;
  function updateRideContactShadow(){
    // Update dynamic ground contact shadow under activeVehicle (instance 0)
    {
      const vx = activeVehicle.position.x, vz = activeVehicle.position.z;
      const gz = getGroundHeight(vx, -vz);
      const lift = Math.max(0, activeVehicle.position.y - gz);
      const shrink = Math.max(0.55, 1.0 - lift * 0.45);
      _csDummy.position.set(vx, gz + 0.112, vz);
      _csDummy.rotation.order = "YXZ";
      _csDummy.rotation.set(slopePitch, activeVehicle.rotation.y, 0);
      const car=activeVehicle.userData.type==="sport";
      _csDummy.scale.set((car?2.72:1.65) * shrink, 1, (car?4.52:2.72) * shrink);
      _csDummy.updateMatrix();
      contactShadowIM.setMatrixAt(0, _csDummy.matrix);
      contactShadowIM.instanceMatrix.needsUpdate = true;
    }
  }
  function animate(now) {
    requestAnimationFrame(animate);
    if (ambientOn&&quiet5())ac5?.mute(true);
    if (document.hidden || contextUnavailable || pressStart() || inPause() || $id('letter-modal').classList.contains('show')) {
      lastT=now;validPreviousFrame=false;cinemaPrevMs=null;return;
    }
    if(groundObservation){renderGroundLook();lastT=now;validPreviousFrame=false;return;}
    const gap=validPreviousFrame?Math.max(0,now-lastT):0;
    const dt=Math.min(.10,gap/1000);
    lastT=now;validPreviousFrame=true;
    if(gap>=250&&lastRenderedFrame){
      longFrames++;
      if(!longestFrame||gap>longestFrame.gap)longestFrame={gap,...lastRenderedFrame};
    }
    if(diagPanel.open&&now>=nextDiagRefresh){nextDiagRefresh=now+500;describeFrameDiagnostics();}
    const updateStart=performance.now();
    flow10(dt);
    adaptQuality(gap);

    const nowSec = now * 0.001;
    M.waterMat.uniforms.uTime.value = nowSec;
    if (M.roadPuddleUniforms) M.roadPuddleUniforms.uRoadTime.value = nowSec;
    if (M.vegUniforms) M.vegUniforms.uVegTime.value = nowSec;
    if (grassIM && grassIM.visible) {
      grassUniforms.uTime.value = nowSec;
      const gx = (camMode === 2 || camMode === 4) ? player.x : camera.position.x;
      const gz = (camMode === 2 || camMode === 4) ? -player.y : camera.position.z;
      grassUniforms.uPlayerPos.value.set(gx, 0, gz);
      const dayLit = Math.max(0.28, Math.min(1.08, 0.32 + Math.max(0, Math.sin(((currentHour - 6.0) / 13.0) * Math.PI)) * 0.78));
      grassUniforms.uSunBright.value = dayLit;
    }
    windFlagMat.uniforms.uTime.value = nowSec;
    if (godRayIM.visible) godRayMat.uniforms.uTime.value = nowSec;
    if (glowPoints.visible) glowPointsMat.uniforms.uTime.value = nowSec;
    if(!(camMode===4&&isMounted&&activeVehicle.userData.type==='sport'&&!cinemaActive&&!doorTransit&&!loop727.onboard))updateRideContactShadow();

    let fwd = (keys["KeyW"] || keys["ArrowUp"] ? 1 : 0) - (keys["KeyS"] || keys["ArrowDown"] ? 1 : 0) + touchY;
    let turn = (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - touchX;
    let brake = !!keys["Space"];
    loop727.tick(dt);
    if(job)[fwd,turn,brake]=steerJob(fwd,turn,brake,dt);
    if(cinemaActive){fwd=0;turn=0;brake=true}
    if((spotCamLock||spotCamTransition)&&(fwd||turn||brake))clearPhotoSpotCamera();
    if (bellTimer > 0) bellTimer = Math.max(0, bellTimer - dt);

    updateSkidMarks(dt);
    updateWheelWake(dt);

    sportBoosting=false;
    if(doorTransit){resetSportPresentation();rideMotionBlur=0;physAccum=0;advanceCarDoor(dt);}
    else if(loop727.onboard){rideMotionBlur=0;physAccum=0}
    else if (camMode === 4 && isMounted) {
      const vType = activeVehicle.userData.type || "sport";
      const spec = VEHICLE_SPECS[vType] || VEHICLE_SPECS.sport;
      activeVehicle.rotation.order = "YXZ";

      if(vType==='sport'&&!cinemaActive){
        renderSportDrive(dt,fwd,turn,brake);
        updateRideContactShadow();
      }else{
        resetSportPresentation();
      // Fixed 60Hz physics step accumulator (overdrive-city model)
      physAccum = Math.min(0.1, physAccum + dt);
      let onRoadNow = isOnPavedRoad(player.x, player.y);
      while (physAccum >= FIXED_DT) {
        physAccum -= FIXED_DT;
        onRoadNow = stepVehiclePhysics(FIXED_DT, fwd, turn, brake);
      }

      const microBounce = Math.sin(distTravelled * (onRoadNow ? 2.4 : 4.5)) * (onRoadNow ? 0.004 : 0.015) * Math.min(1, Math.abs(player.speed) / 4);
      const totalPitch = slopePitch + pitchSpring + bumpPitch;

      activeVehicle.position.set(player.x, Math.max(0, player.z) + Math.max(-0.03, bumpZ + microBounce), -player.y);
      activeVehicle.rotation.set(totalPitch, player.yaw, player.lean);
      activeVehicle.userData.steerPivot.rotation.y = player.steer;

      const isFpv = ridingPov === "fpv";
      MOD.updateVehicleRig(activeVehicle, player.steer, brake, pedalPhase, bellTimer, player.speed, isFpv);
      showSeatedDriver();

      if (isFpv) {
        if (camera.fov !== 66) { camera.fov = 66; camera.updateProjectionMatrix(); }
        activeVehicle.updateMatrixWorld();
        const eyeW = (vType==="sport"?new THREE.Vector3(-.263,.829,.045):new THREE.Vector3(0,1.38,.24)).applyMatrix4(activeVehicle.matrixWorld);
        camera.position.copy(eyeW);
        camera.lookAt(
          player.x - Math.sin(player.yaw) * 8.0,
          player.z + (vType==="sport"?1.078:1.38) + Math.sin(player.pitch + totalPitch * 0.9) * 8.0,
          -(player.y + Math.cos(player.yaw) * 8.0)
        );
        camera.rotateZ(player.lean * 0.38);
      } else {
        const speedMag = Math.hypot(player.vx, player.vy);
        // 1) Adaptive FOV smoothly widening with cycling speed (54 deg -> up to 61.5 deg)
        const speedFrac = Math.min(1, Math.max(0, (speedMag - 1.5) / 12.5));
        const targetFov = 54.0 + speedFrac * 7.5;
        chaseSmoothFov += (targetFov - chaseSmoothFov) * Math.min(1, 5.5 * dt);
        if (Math.abs(camera.fov - chaseSmoothFov) > 0.02) {
          camera.fov = chaseSmoothFov;
          camera.updateProjectionMatrix();
        }
        // 2) Anti-clipping camera pull-in (fast pull-in on obstacles, smooth recovery when clear)
        const desiredH = player.z + 1.89 + chaseCamDist * 0.12;
        const safeDist = resolveSafeChaseCamDist(player.x, player.y, player.z, player.yaw, chaseCamDist, desiredH);
        const pullRate = safeDist < chaseSafeArmDist ? 22.0 : 5.2;
        chaseSafeArmDist += (safeDist - chaseSafeArmDist) * Math.min(1, pullRate * dt);
        chaseCamPulledIn = (chaseCamDist - chaseSafeArmDist) > 0.25;

        const camDist = chaseSafeArmDist;
        const camH = player.z + 1.89 + camDist * 0.12;
        const cx = player.x + Math.sin(player.yaw) * camDist;
        const cz = -player.y + Math.cos(player.yaw) * camDist;
        _chaseCamGoal.set(cx, camH, cz);
        const posLerp = chaseCamPulledIn ? Math.min(1, 18.0 * dt) : Math.min(1, 9.0 * dt);
        camera.position.lerp(_chaseCamGoal, posLerp);
        camera.lookAt(player.x - Math.sin(player.yaw) * 4.0, player.z + 1.42 + player.pitch * 2.2, -(player.y + Math.cos(player.yaw) * 4.0));

        // 3) Smooth lateral camera banking / roll when turning at speed (subtle <= 4.5 deg)
        const turnSpeedGain = Math.min(1, speedMag / 5.5);
        const targetRoll = THREE.MathUtils.clamp(-player.steer * 0.145 * turnSpeedGain - player.lean * 0.12, -0.078, 0.078);
        chaseSmoothRoll += (targetRoll - chaseSmoothRoll) * Math.min(1, 7.2 * dt);
        if (Math.abs(chaseSmoothRoll) > 0.0005) camera.rotateZ(chaseSmoothRoll);
      }
      // Speed-driven radial motion blur factor for high-tier postFx composite
      {
        const spdNow = Math.hypot(player.vx, player.vy);
        if (!cinemaActive) {
        const targetBlur = (filmTier(currentQuality) && !activePhotoSpot)
          ? Math.min(1, Math.max(0, (spdNow - 4.8) / 8.8))
          : 0.0;
        rideMotionBlur += (targetBlur - rideMotionBlur) * Math.min(1, 6.5 * dt);
        }
        if (rideMotionBlur < 0.001) rideMotionBlur = 0.0;
      }
      }
    } else if (camMode === 2) {
      rideMotionBlur = 0.0;
      chaseSmoothRoll = 0.0;
      chaseSmoothFov = 54.0;
      MOD.updateVehicleRig(activeVehicle, 0, false, pedalPhase, 0, 0, false);
      walkTurnAxis+=(gaitClamp(turn,-1,1)-walkTurnAxis)*(1-Math.exp(-15.5*dt));
      const strideTurn=walkTurnAxis*(1.80+.24*Math.min(1,Math.abs(walkDrive)));
      player.yaw += strideTurn * dt;
      const oldX=player.x,oldY=player.y;
      const input=gaitClamp(fwd,-1,1);
      const brisk=keys.ShiftLeft||keys.ShiftRight;
      const onPier=player.x>525&&player.x<548.5&&Math.abs(player.y+56)<2.35;
      const inside=drivingRestrictedHall(player.x,player.y,player.z);
      const base=onPier?2.02:inside?2.14:2.42;
      const target=input*(input<0?1.4:brisk?4.28:base)*(1-.25*Math.abs(walkTurnAxis));
      const force=Math.abs(target)>Math.abs(walkDrive)&&target*walkDrive>=0?7.15:8.8;
      walkDrive+=gaitClamp(target-walkDrive,-force*dt,force*dt);
      const nx=player.x-Math.sin(player.yaw)*walkDrive*dt;
      const ny=player.y+Math.cos(player.yaw)*walkDrive*dt;
      const groundZ = getGroundHeight(nx, ny);
      if(!walkBlocked10(nx,ny,Math.max(player.z,groundZ)+.10)){player.x=nx;player.y=ny;}
      else walkDrive=0;
      const curGround = getGroundHeight(player.x, player.y);
      if (brake && !gait.jumpHeld && player.z <= curGround + 0.02) player.vz = 5.4;
      gait.jumpHeld=!!brake;
      player.vz -= 15.0 * dt;
      player.z = Math.max(curGround, player.z + player.vz * dt);
      if (player.z <= curGround + 0.001) player.vz = 0;

      setWalkCamera(dt);const dx=player.x-oldX,dy=player.y-oldY;
      stepWalkRig(Math.hypot(dx,dy),dt,Math.abs(input)>.04?input:Math.sign(walkDrive)*.01,dx,dy,strideTurn);
    } else if (camMode === 3) {
      rideMotionBlur = 0.0;
      chaseSmoothRoll = 0.0;
      player.yaw += turn * 1.8 * dt;
      const flySpd = 28.0;
      player.x -= Math.sin(player.yaw) * fwd * flySpd * dt;
      player.y += Math.cos(player.yaw) * fwd * flySpd * dt;
      if (keys["Space"]) player.z += 16 * dt;
      if (keys["ShiftLeft"]) player.z = Math.max(1.5, player.z - 16 * dt);
      player.z = Math.max(2.0, player.z);
      camera.position.set(player.x, player.z, -player.y);
      camera.lookAt(player.x - Math.sin(player.yaw) * 10, player.z + Math.sin(player.pitch) * 10, -(player.y + Math.cos(player.yaw) * 10));
    } else {
      rideMotionBlur = 0.0;
      chaseSmoothRoll = 0.0;
      orbitAngle += turn * 0.9 * dt;
      camera.position.set(
        player.x + Math.sin(orbitAngle) * Math.cos(orbitPitch) * orbitDist,
        Math.sin(orbitPitch) * orbitDist + 6,
        -player.y + Math.cos(orbitAngle) * Math.cos(orbitPitch) * orbitDist
      );
      camera.lookAt(player.x, 4, -player.y);
    }

    if (particleSys.visible) {
      const posAttr = pGeo.attributes.position;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        let px = posAttr.array[i * 3] + pVel[i].vx * dt;
        let py = posAttr.array[i * 3 + 1] + pVel[i].vy * dt;
        let pz = posAttr.array[i * 3 + 2] + pVel[i].vz * dt;
        if (py < 0.05) { py = 13.5; px = player.x + (Math.random() - 0.5) * 160; pz = -player.y + (Math.random() - 0.5) * 160; }
        posAttr.array[i * 3] = px; posAttr.array[i * 3 + 1] = py; posAttr.array[i * 3 + 2] = pz;
      }
      posAttr.needsUpdate = true;
    }

    const { inLibrary, inGym } = updateInteriorHUD();
    // The same rig serves pedestrians, animated entry/exit and the seated driver.
    const riderInCabin=camMode===4&&isMounted&&activeVehicle.userData.type==='sport'&&ridingPov!=='fpv';
    if(spotCamLock||spotCamTransition||cinemaActive||loop727.onboard||(!doorTransit&&camMode!==2&&!riderInCabin))walkRig.visible=false;

    const velocity = camMode === 2 ? Math.abs(walkDrive) :
      camMode === 3 ? Math.abs(fwd) * 28 : Math.hypot(player.vx, player.vy);
    const venue = inLibrary ? '新图书馆 · 一层阅览大厅' : inGym ? '体育馆 · 室内篮球场' : '';
    updateRideStatus(now, velocity, isDrifting, sportBoosting, activePhotoSpot?.name || venue, currentQuality === 'low');

    const toast = document.getElementById("prompt-toast");
    const nearSport=activeVehicle.userData.type==="sport";
    if (!isMounted && Math.hypot(player.x - activeVehicle.position.x, player.y + activeVehicle.position.z) < (nearSport?2.35:4.5)) {
      toast.textContent = nearSport?"靠近车门后按 F 上车":"按 F 骑上车辆";
      toast.classList.add("show");
    } else if (isMounted && (Math.hypot(player.x - 362, player.y - 28) < 15 || Math.hypot(player.x - 289, player.y - 205) < 14 || Math.hypot(player.x - 330, player.y - 169) < 14)) {
      toast.textContent = "按 F 下车，可直接步行进入场馆内部";
      toast.classList.add("show");
    } else {
      toast.classList.remove("show");
    }

    if (!loop727.onboard&&(!trailPts.length || Math.hypot(player.x - trailPts[trailPts.length - 1][0], player.y - trailPts[trailPts.length - 1][1]) > 2.5)) {
      trailPts.push([player.x, player.y]);
      if (trailPts.length > 180) trailPts.shift();
    }

    rainLines.visible=currentWeather==='rain'&&!(job?.r.rain&&currentIndoorVenue==='library');
    updateWeatherEffects(now * 0.001);
    updateLivingCampus(now * 0.001,dt);
    updateFireworks();
    if(!loop727.onboard&&(camMode===2||camMode===4))checkProximityStamps();
    if(ambientOn)listen5(dt);
    updateBasketball(dt);
    updateSmartGuide(dt, now * 0.001);
    leisure10(dt,nowSec);
    if (!updateCinemaCamera(now)) updatePhotoSpotCamera(dt);
    skyDome.mesh.position.copy(camera.position);
    updateSunShadowFollow();
    if (minimapVisible && !loop727.onboard && now - lastMinimapMs >= (currentQuality === "low" ? 150 : 80)) { drawMinimap(); lastMinimapMs = now; }
    parkUi(now);
    if(!loop727.onboard)tickInterface(now);
    streamScenery();
    cyclePose(nowSec);updateForecourt(nowSec);
    motors10();
    if(activeVehicle.userData.type==='sport')activeVehicle.userData.sampleLight8(nowSec);
    const interior8=activeVehicle.userData.type==='sport'&&camMode===4&&isMounted&&ridingPov==='fpv'&&!doorTransit&&!activePhotoSpot&&!cinemaActive&&!loop727.onboard;
    const clip8=interior8?.044:.22;
    if(camera.near!==clip8){camera.near=clip8;camera.updateProjectionMatrix()}
    const submitStart=performance.now();
    postFx.render(scene, camera);
    lastRenderedFrame={
      x:Math.round(camera.position.x),y:Math.round(camera.position.y),z:Math.round(camera.position.z),
      reflection:clearWater5.stats.pass>0,mode:droneRecActive?"航拍录制":cinemaActive?"航拍预览":"游玩",
      updateMs:submitStart-updateStart,submitMs:performance.now()-submitStart
    };
    frameMonitor.sample(now, gap, lastRenderedFrame, currentQuality, lastMainSceneDrawCalls, lastMainSceneTriangles);
    if(droneRecActive&&cinemaElapsed>=getDroneTotalDur()){
      // Give the canvas capture track a chance to observe the rendered last frame.
      if(recordFinalMs===null)recordFinalMs=now;
      else if(now-recordFinalMs>=65)stopDroneRecording(true);
    }
    if(firstCampusFrame){
      performance.mark("campus:first-frame");
      firstCampusFrame=false;
      coverEl.classList.remove('entering');
      frameBudget.reset();
    }
  }

  window.addEventListener("resize", () => {
    applyRenderSize();
  });

  // =========================================================================
  // 画质档位、回到主路 (Backspace)、10处精选打卡机位与 URL Hash 视角分享
  // (参考 gxu-campus-3d & hnust-campus-3d 传播体验设计)
  // =========================================================================
  const PHOTO_SPOTS = [
    { id: "main_plaza",      name: "主教楼正面广场", tag: "中轴地标 · 上午",   pos: [260, -102, 6.2],  look: [260, -24, 11.9],  season: "spring", hour: 10.0 },
    { id: "lake_dusk",       name: "学海湖黄昏",     tag: "丁达尔光 · 黄昏",   pos: [558, -73, 3.75],  look: [538, -54, 3.30],  season: "autumn", hour: 18.0 },
    { id: "lib_atrium",      name: "图书馆正门",     tag: "窗影与石刻 · 清晨", pos: [358, 3, 2.6], look: [362, 39, 10.5],  season: "spring", hour: 8.0  },
    { id: "sakura_ave",      name: "樱花大道",       tag: "春日落英 · 晨光",   pos: [165.25, -121, 1.85], look: [166, -77, 4.80],  season: "spring", hour: 9.5  },
    { id: "south_gate",      name: "月塘街南门",     tag: "文化广场 · 晴昼",   pos: [260, -236, 10.5], look: [260, -170, 6.5], season: "summer", hour: 15.5 },
    { id: "rotunda_crown",   name: "综合楼圆顶",     tag: "报告厅冠顶 · 晚霞", pos: [192, -120, 16.5], look: [109, -77, 13.0], season: "autumn", hour: 17.7 },
    { id: "gym_steps",       name: "体育馆大台阶",   tag: "拱形屋面 · 傍晚",   pos: [286, 162, 15.0],  look: [332, 205, 10.5], season: "summer", hour: 17.8 },
    { id: "track_sunset",    name: "田径场斜阳",     tag: "400m跑道 · 长影",   pos: [162, 108, 22.0],  look: [226, 163, 3.0],  season: "autumn", hour: 17.9 },
    { id: "first_teach",     name: "第一教学楼柱廊", tag: "微弧门厅 · 清爽",   pos: [30, -26, 11.0],   look: [30, 38, 11.5],   season: "spring", hour: 10.5 },
    { id: "campus_birdseye", name: "全校鸟瞰全景",   tag: "纵览全校 · 晴空",   pos: [260, -242, 132],  look: [260, 42, 8.0],   season: "spring", hour: 15.0 },
  ];

  function clearPhotoSpotCamera() {
    spotCamTransition = null;
    spotCamLock = null;
    activePhotoSpot = null;
    document.querySelectorAll("#pd-grid .pd-spot").forEach(b => b.classList.remove("active"));
  }

  function updatePhotoSpotCamera(dt) {
    if (cinemaActive) return false;
    if (spotCamTransition) {
      spotCamTransition.t += dt / spotCamTransition.dur;
      const u = Math.min(1, spotCamTransition.t);
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const cx = spotCamTransition.p0.x + (spotCamTransition.p1.x - spotCamTransition.p0.x) * e;
      const cy = spotCamTransition.p0.y + (spotCamTransition.p1.y - spotCamTransition.p0.y) * e;
      const cz = spotCamTransition.p0.z + (spotCamTransition.p1.z - spotCamTransition.p0.z) * e;
      const lx = spotCamTransition.l0.x + (spotCamTransition.l1.x - spotCamTransition.l0.x) * e;
      const ly = spotCamTransition.l0.y + (spotCamTransition.l1.y - spotCamTransition.l0.y) * e;
      const lz = spotCamTransition.l0.z + (spotCamTransition.l1.z - spotCamTransition.l0.z) * e;
      camera.position.set(cx, cy, cz);
      camera.lookAt(lx, ly, lz);
      if (u >= 1) {
        spotCamLock = { pos: spotCamTransition.p1.clone(), look: spotCamTransition.l1.clone() };
        spotCamTransition = null;
      }
      return true;
    }
    if (spotCamLock) {
      if(camera.fov!==54){camera.fov=54;camera.updateProjectionMatrix()}
      camera.position.copy(spotCamLock.pos);
      camera.lookAt(spotCamLock.look);
      return true;
    }
    return false;
  }

  function goToPhotoSpot(spotId, instant = false) {
    const spot = PHOTO_SPOTS.find(s => s.id === spotId);
    if (!spot) return false;
    if (cinemaActive) toggleCinemaTour(false);
    flyToState = null;
    activePhotoSpot = spot;
    if(spotId==='lake_dusk'&&currentQuality!=='low')clearWater5.prepare();

    // Apply spot's curated season & time-of-day for maximum postcard atmosphere
    if (spot.season && SEASON_META[spot.season]) setSeason(spot.season);
    if (typeof spot.hour === "number") {
      currentHour = Math.max(7.5, Math.min(23.0, spot.hour));
      document.getElementById("time-slider").value = currentHour;
      updateAtmosphere();
    }

    // Center CSM shadow follow near the photo spot target
    // A photo never moves the rider or awards a stamp.
    player.speed = 0; player.vx = 0; player.vy = 0;
    updateSunShadowFollow();

    const p1 = new THREE.Vector3(spot.pos[0], spot.pos[2], -spot.pos[1]);
    const l1 = new THREE.Vector3(spot.look[0], spot.look[2], -spot.look[1]);
    if (instant) {
      camera.fov=54;camera.updateProjectionMatrix();
      spotCamTransition = null;
      spotCamLock = { pos: p1, look: l1 };
      camera.position.copy(p1);
      camera.lookAt(l1);
    } else {
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      const l0 = camera.position.clone().addScaledVector(fwd, 32);
      spotCamLock = null;
      spotCamTransition = { p0: camera.position.clone(), p1, l0, l1, t: 0, dur: 1.05 };
    }
    document.getElementById("loc-title").textContent = spot.name;
    document.querySelectorAll("#pd-grid .pd-spot").forEach(b => b.classList.toggle("active", b.dataset.spot === spot.id));
    showActionToast(`📷 已切换机位：${spot.name}`);
    return true;
  }

  function resetToMainRoad() {
    if(job){rewindJob();return;}

    clearPhotoSpotCamera();
    if (cinemaActive) toggleCinemaTour(false);
    flyToState = null;
    if (!navNodes || !navNodes.length) {
      teleportTo(DATA.landmarks[0]);
      return { x: player.x, y: player.y };
    }
    let bestIdx = 0, bestD = 1e9;
    for (let i = 0; i < navNodes.length; i++) {
      const d = Math.hypot(navNodes[i].x - player.x, navNodes[i].y - player.y);
      if (d < bestD && !hitsCollider(navNodes[i].x,navNodes[i].y,.15)) { bestD = d; bestIdx = i; }
    }
    const nd = navNodes[bestIdx];
    let roadYaw = player.yaw;
    if (navAdj[bestIdx] && navAdj[bestIdx].length) {
      const nb = navNodes[navAdj[bestIdx][0].to];
      roadYaw = Math.atan2(-(nb.x - nd.x), nb.y - nd.y);
    }
    const gz = getGroundHeight(nd.x, nd.y);
    player.x = nd.x;
    player.y = nd.y;
    player.z = gz;
    player.yaw = roadYaw;
    player.speed = 0; player.vx = 0; player.vy = 0; player.vz = 0;
    isDrifting = false;
    if (isMounted) {
      activeVehicle.position.set(nd.x, Math.max(0, gz), -nd.y);
      activeVehicle.rotation.set(0, roadYaw, 0);
    }
    updateSunShadowFollow();
    snapCameraBehindPlayer();
    showActionToast("↩ 已安全回到最近主干道");
    return { x: nd.x, y: nd.y, z: gz, distMoved: bestD };
  }

  function buildShareViewHash() {
    const p = camera.position;
    let l;
    if (spotCamLock) {
      l = spotCamLock.look;
    } else if (spotCamTransition) {
      l = spotCamTransition.l1;
    } else {
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      l = p.clone().addScaledVector(fwd, 30);
    }
    const f = n => Number(n).toFixed(2);
    const params = new URLSearchParams();
    params.set("view", [f(p.x), f(p.y), f(p.z), f(l.x), f(l.y), f(l.z)].join(","));
    params.set("s", currentSeason);
    params.set("t", currentHour.toFixed(2));
    params.set("w", currentWeather);
    params.set("q", currentQuality);
    if (activePhotoSpot) params.set("spot", activePhotoSpot.id);
    return "#" + params.toString();
  }

  function shareCurrentView() {
    const hash = buildShareViewHash();
    try {
      window.history.replaceState(null, "", hash);
    } catch (e) {
      window.location.hash = hash;
    }
    const fullUrl = window.location.href;
    if(location.protocol==='file:'){
      const clean=hash.slice(1);
      if(navigator.clipboard?.writeText)navigator.clipboard.writeText(clean).then(()=>showActionToast('视角码已复制，可在同版文件的取景面板导入')).catch(()=>prompt('复制视角码',clean));
      else prompt('复制视角码',clean);
      return {hash,url:hash};
    }
    const copyFallback = () => {
      try {
        const ta = document.createElement("textarea");
        ta.value = fullUrl;
        ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      } catch (_) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullUrl).catch(copyFallback);
    } else {
      copyFallback();
    }
    showActionToast("🔗 视角链接已复制，打开即可还原当前机位与光影");
    return { hash, url: fullUrl };
  }

  function applyViewFromHash(hashStr) {
    if(groundObservation)return false;
    const raw = (hashStr || window.location.hash || "").replace(/^#/, "");
    if (!raw || (!raw.includes("view=") && !raw.includes("spot="))) return false;
    const hp = new URLSearchParams(raw);
    const q = hp.get("q");
    if (q && Object.hasOwn(QUALITY_PRESETS,q)) applyQualityTier(q, true);
    const s = hp.get("s");
    if (s && Object.hasOwn(SEASON_META,s)) setSeason(s);
    const t = hp.get("t");
    if (t !== null) {
      const h = parseFloat(t);
      if (!isNaN(h)) {
        currentHour = Math.max(7.5, Math.min(23.0, h));
        document.getElementById("time-slider").value = currentHour;
        updateAtmosphere();
      }
    }
    const w = hp.get("w");
    if (w && ["clear", "rain", "mist"].includes(w)) setWeather(w);

    const viewStr = hp.get("view");
    const spotId = hp.get("spot");
    if (viewStr) {
      const nums = viewStr.split(",").map(Number);
      if (nums.length === 6 && nums.every(v => Number.isFinite(v) && Math.abs(v)<10000)) {
        const [cx, cy, cz, tx, ty, tz] = nums;
        if (cinemaActive) toggleCinemaTour(false);
        flyToState = null;
        spotCamTransition = null;
        spotCamLock = { pos: new THREE.Vector3(cx, cy, cz), look: new THREE.Vector3(tx, ty, tz) };
        camera.position.set(cx, cy, cz);
        camera.lookAt(tx, ty, tz);
        // Keep rider on the last safe point.
        player.speed = 0; player.vx = 0; player.vy = 0;
        if (spotId) {
          const sp = PHOTO_SPOTS.find(x => x.id === spotId);
          if (sp) {
            activePhotoSpot = sp;
            document.getElementById("loc-title").textContent = sp.name;
            document.querySelectorAll("#pd-grid .pd-spot").forEach(b => b.classList.toggle("active", b.dataset.spot === sp.id));
          }
        }
        updateSunShadowFollow();
        // Auto-dismiss cover so shared links open straight into the framed scene
        const cv = document.getElementById("cover");
        if (cv) { cv.classList.add("hidden"); cv.style.display = "none"; }
        return true;
      }
    } else if (spotId) {
      const ok = goToPhotoSpot(spotId, true);
      if (ok) {
        const cv = document.getElementById("cover");
        if (cv) { cv.classList.add("hidden"); cv.style.display = "none"; }
      }
      return ok;
    }
    return false;
  }

  // Bind Quality Buttons, Photo Drawer, Share & Reset-to-Road UI
  (function initShareQualityUI() {
    document.querySelectorAll("#quality-row .q-btn").forEach(btn => {
      btn.addEventListener("click", () => applyQualityTier(btn.dataset.quality));
    });
    const drawer = document.getElementById("photo-drawer");
    const grid = document.getElementById("pd-grid");
    PHOTO_SPOTS.forEach(sp => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pd-spot";
      btn.dataset.spot = sp.id;
      btn.innerHTML = `<span class="pd-spot-name">${sp.name}</span><span class="pd-spot-meta">${sp.tag}</span>`;
      btn.addEventListener("click", () => goToPhotoSpot(sp.id, false));
      grid.appendChild(btn);
    });
    document.getElementById("btn-photo-spots").addEventListener("click", () => {
      drawer.classList.toggle("show");
    });
    document.getElementById("pd-close").addEventListener("click", () => drawer.classList.remove("show"));
    document.getElementById("pd-export-hd").addEventListener("click", () => exportPostcardPng());
    document.getElementById("pd-share-link").addEventListener("click", () => shareCurrentView());
    document.getElementById("btn-share-view").addEventListener("click", () => shareCurrentView());
    document.getElementById("btn-reset-road").addEventListener("click", () => resetToMainRoad());
    window.addEventListener("hashchange", () => applyViewFromHash(window.location.hash));
    // The cover can be used while the scene is still being assembled.
    economyOption.addEventListener('change', () => applyQualityTier(economyOption.checked ? 'low' : 'auto'));
    userPickedQuality = economyOption.checked;
    applyQualityTier(userPickedQuality ? 'low' : defaultQuality, true);
  })();

  window.__setQualityTier = (tier) => applyQualityTier(tier, true);
  window.__getQualityState = () => ({
    tier: currentQuality,
    auto: !userPickedQuality,
    dpr: renderer.getPixelRatio(),
    dprCap: QUALITY_PRESETS[currentQuality].dprCap,
    csmCast: sunCascades.map(c => c.light.castShadow),
    csmSizes: sunCascades.map(c => c.light.castShadow ? c.light.shadow.mapSize.x : 0),
    godRayScale: qualityGodRayScale,
    godRayVisible: godRayIM.visible,
    interiorMappingEnabled: M.imUniforms ? (M.imUniforms.uImEnabled.value > 0.5) : false,
    interiorMappingNight: M.imUniforms ? M.imUniforms.uImNight.value : 0,
    imCompiled: [M.glassBlue, M.glassWin, M.glassLit].map(m => Boolean(m && m.userData && m.userData.imCompiled)),
  });
  window.__resetToMainRoad = () => resetToMainRoad();
  window.__photoSpots = PHOTO_SPOTS;
  window.__goToPhotoSpot = (id, instant = false) => goToPhotoSpot(id, instant);
  window.__clearPhotoSpot = () => clearPhotoSpotCamera();
  window.__shareCurrentView = () => shareCurrentView();
  window.__applyViewHash = (h) => applyViewFromHash(h);
  window.__postFxStats = () => postFx.stats();
  window.__cyclingFeelStats = () => ({
    fov: +camera.fov.toFixed(2),
    rollDeg: +(THREE.MathUtils.radToDeg(chaseSmoothRoll)).toFixed(2),
    targetArmDist: +chaseCamDist.toFixed(2),
    safeArmDist: +chaseSafeArmDist.toFixed(2),
    camPulledIn: chaseCamPulledIn,
    motionBlur: +rideMotionBlur.toFixed(3),
    wakeVisible: Boolean(wakeIM && wakeIM.visible),
    wakeActive: wakeActiveCount,
    wakeMode: wakeLastMode,
    treeObstacles: camTreeObstacles.length,
    railObstacles: camRailObstacles.length,
    quality: currentQuality,
  });
  window.__testRideCamera = (opts = {}) => {
    if (typeof opts.x === "number") player.x = opts.x;
    if (typeof opts.y === "number") player.y = opts.y;
    if (typeof opts.z === "number") player.z = opts.z;
    if (typeof opts.yaw === "number") player.yaw = opts.yaw;
    if (typeof opts.speed === "number") {
      const fx = -Math.sin(player.yaw), fy = Math.cos(player.yaw);
      player.vx = fx * opts.speed;
      player.vy = fy * opts.speed;
      player.speed = opts.speed;
    }
    if (typeof opts.steer === "number") {
      player.steer = opts.steer;
      player.lean = -opts.steer * 0.35;
    }
    if (typeof opts.mode === "number") {
      camMode = opts.mode;
      if (opts.mode === 4) { isMounted = true; ridingPov = "chase"; }
    }
    const desiredH = player.z + 1.55 + chaseCamDist * 0.12;
    const safeD = resolveSafeChaseCamDist(player.x, player.y, player.z, player.yaw, chaseCamDist, desiredH);
    return {
      safeDist: +safeD.toFixed(2),
      targetDist: +chaseCamDist.toFixed(2),
      pulledIn: (chaseCamDist - safeD) > 0.25,
    };
  };
  window.__indoorReflStats = () => ({
    quality: M.indoorReflUniforms ? M.indoorReflUniforms.uIndoorReflQuality.value : -1,
    dayMix: M.indoorReflUniforms ? M.indoorReflUniforms.uIndoorDayMix.value : -1,
    compiled: {
      libraryMarblePlaza: Boolean(M.plazaGranite && M.plazaGranite.userData && M.plazaGranite.userData.indoorBoxReflCompiled),
      woodFloor: Boolean(M.woodFloor && M.woodFloor.userData && M.woodFloor.userData.indoorBoxReflCompiled),
      indoorCourtMarked: Boolean(M.indoorCourtMarked && M.indoorCourtMarked.userData && M.indoorCourtMarked.userData.indoorBoxReflCompiled),
    },
  });
  window.__hdrAndTimeStats = () => {
    const ps = postFx.stats();
    return {
      hdrFloatActive: ps.hdrFloatActive,
      rtTypeName: ps.rtTypeName,
      unifiedAcesInComposite: ps.unifiedAcesInComposite,
      hour: currentHour,
      phaseLabel: lastAtmoSnapshot.phaseLabel,
      sunElevDeg: lastAtmoSnapshot.sunElevDeg,
      nightMix: lastAtmoSnapshot.nightMix,
      duskMix: lastAtmoSnapshot.duskMix,
      lampIntensity: lastAtmoSnapshot.lampIntensity,
      sunGlint: M.roadPuddleUniforms && M.roadPuddleUniforms.uSunGlint ? M.roadPuddleUniforms.uSunGlint.value : -1,
      glintCompiled: [
        Boolean(M.asphalt && M.asphalt.userData && M.asphalt.userData.microGlintCompiled),
        Boolean(M.plazaGranite && M.plazaGranite.userData && M.plazaGranite.userData.microGlintCompiled),
      ],
    };
  };
  window.__skyAndShadowStats = () => ({
    skyUpgraded: Boolean(skyDome && skyDome.mesh && skyDome.mesh.material && skyDome.mesh.material.userData && skyDome.mesh.material.userData.isUpgradedSkyDome),
    poissonShadowPatched: Boolean(window.__poissonSoftShadowPatched),
    cloudShadowCompiled: {
      grass: Boolean(M.grass && M.grass.userData && M.grass.userData.cloudShadowCompiled),
      asphalt: Boolean(M.asphalt && M.asphalt.userData && M.asphalt.userData.cloudShadowCompiled),
      plaza: Boolean(M.plazaGranite && M.plazaGranite.userData && M.plazaGranite.userData.cloudShadowCompiled),
    },
    cloudShadowAmp: M.roadPuddleUniforms ? M.roadPuddleUniforms.uCloudShadowAmp.value : -1,
    cloudCover: M.roadPuddleUniforms ? M.roadPuddleUniforms.uCloudCover.value : -1,
    weather: currentWeather,
    hour: currentHour,
  });
  window.__waterShaderStats = () => ({
    upgraded: Boolean(M.waterMat && M.waterMat.userData && M.waterMat.userData.isUpgradedLakeWater),
    duskMix: M.waterMat && M.waterMat.uniforms.uDuskMix ? M.waterMat.uniforms.uDuskMix.value : -1,
    rainWet: M.waterMat && M.waterMat.uniforms.uRainWet ? M.waterMat.uniforms.uRainWet.value : -1,
    nightMix: M.waterMat && M.waterMat.uniforms.uNightMix ? M.waterMat.uniforms.uNightMix.value : -1,
  });
  window.__vegShaderStats = () => ({
    compiled: {
      bark: Boolean(M.bark && M.bark.userData && M.bark.userData.vegShaderCompiled),
      camphor: Boolean(M.camphorLeaf && M.camphorLeaf.userData && M.camphorLeaf.userData.vegShaderCompiled),
      ginkgo: Boolean(M.ginkgoLeaf && M.ginkgoLeaf.userData && M.ginkgoLeaf.userData.vegShaderCompiled),
      cherry: Boolean(M.cherryLeaf && M.cherryLeaf.userData && M.cherryLeaf.userData.vegShaderCompiled),
      metasequoia: Boolean(M.metasequoiaLeaf && M.metasequoiaLeaf.userData && M.metasequoiaLeaf.userData.vegShaderCompiled),
    },
    windAmp: M.vegUniforms ? M.vegUniforms.uVegWindAmp.value : -1,
    sssScale: M.vegUniforms ? M.vegUniforms.uVegSSS.value : -1,
    season: currentSeason,
  });
  window.__renderStats = () => ({
    drawCalls: lastMainSceneDrawCalls || renderer.info.render.calls,
    triangles: lastMainSceneTriangles || renderer.info.render.triangles,
    camPos: camera.position.toArray(),
    season: currentSeason,
    hour: currentHour,
    weather: currentWeather,
  });

  const $id=id=>document.getElementById(id);
  const coverEl=$id('cover'), modal=$id('pause-screen'), atlas=$id('atlas');
  const mapWrap=$id('minimap-wrap'), photos=$id('photo-drawer'), routeEl=$id('delivery');
  let journey='free', panel='', job=null, lastReceipt=null, assists=true, storageOK=true, mapView=null;
  const pressStart=()=>!coverEl.classList.contains('hidden'),inPause=()=>!modal.hidden;
  function getLocal(key){
    try{return localStorage.getItem('yuetang.ride.2.'+key)}catch{storageOK=false;return null}
  }
  function putLocal(key,x){
    try{localStorage.setItem('yuetang.ride.2.'+key,x)}catch{storageOK=false}
  }
  const loop727 = createBus({
    scene, camera, showActionToast, crash12, formatHourLabel, exportPostcardPng, trailPts, csMat,
    player, playBell, updateAtmosphere, setMode, snapCameraBehindPlayer, teleportTo, clearNavRoute,
    clearBuildingHighlight, clearPhotoSpotCamera, $id, getLocal, putLocal, release, closePanels,
    paper, resume, home, startJourney, leaveRainBus,
  }, runtime);

  function refreshStamps(){
    const count=Object.values(STAMPS).filter(s=>s.done).length;
    $id('stamp-pill').textContent='集章 '+count+'/5';renderStampPopover();
  }
  for(const k of Object.keys(STAMPS)) STAMPS[k].done=getLocal('stamp.'+k)==='1';
  refreshStamps();
  const splitBase=[
    [276.8,-220],[276.8,-188],[277,-177,'南门入口'],[283,-174],[304,-172,'文化广场东侧'],
    [320,-166],[338,-151],[346,-138],[348,-122,'东侧林荫道']

  ];
  // The spring letter uses the existing surveyed road, lake approach and bridge.
  // Stage interactions are game fiction, not changes to the campus map.
  const springPoints=[
    [276.8,-220,'月塘街南门','letter'],
    ...splitBase.slice(1).map(p=>p.slice(0,2)),
    [348,-95],[352,-89],[360,-87],[391,-87],[505,-87],[516,-78],[518,-64],[518,-56],
    [524,-56,'学海湖西岸','park'],[531,-56],[536,-56],
    [541,-56,'学海湖 · 湖心亭','stamp'],[536,-56],[531,-56],
    [524,-56,'学海湖西岸','bike'],[518,-56],[518,-64],[516,-78],[505,-87],[391,-87],
    [360,-87],[352,-87],[348,-76],[348,-24],[348,4],[350,10],
    [352,26,'新图书馆南入口','lobby'],[362,48,'新图书馆阅览大厅','deliver']
  ];
  const springStages={
    letter:{title:'领一封信',tap:'领取春日信封',help:'带上未盖戳的信封，沿校内道路骑向学海湖。',range:3.1},
    park:{title:'停在西岸',tap:'停车，步行上栈桥',help:'先沿金线到西岸，再步行穿过栈桥。',range:1.65},
    stamp:{title:'盖亭章',tap:'在湖心亭盖章',help:'沿栈桥走进湖心亭，把亭章盖在信封上。',range:1.5},
    bike:{title:'回岸取车',tap:'取车，骑往图书馆',help:'原路走回西岸停车点。',range:1.65},
    lobby:{title:'到新图书馆',tap:'下车，进入阅览大厅',help:'骑到新图书馆南入口。',range:3.5},
    deliver:{title:'送出回信',tap:'交信，领取春日邮戳',help:'盖过亭章的信已送抵，现在可以交信。',range:4}
  };
  let springCollected=getLocal("spring.postmark")==="1";
  const rainBook=[362,48], rainDoor=[352,26],
    rainMailbox=[276.8,-207],rainLibraryStop=2;
  // Reuse the on-map library access, main road and the south gate approach.
  // The postal interactions and rewards are narrative layers, not real signs.
  const rainRoadRide=[rainDoor,[350,10],[348,4],[348,-24],[348,-73],[348,-95],
    [348,-122],[346,-138],[338,-151],[320,-166],[304,-172]];
  const rainRoadGate=[[304,-172],[283,-174],[277,-177],[276.8,-188],rainMailbox];
  const rainMarks={ride:{label:'雨铃邮戳',receipt:'骑行 · 雨铃邮戳',body:'“刚过文化广场，有人在雨里摇了一下铃。我没看清是谁，但知道信已经快到了。”'},
    bus:{label:'车窗邮戳',receipt:'727 · 车窗邮戳',body:'“一路上车窗都蒙着水汽。经过综合楼时，我在雾里画了一个月亮。南门见。”'}};
  const rainCollected={ride:getLocal('rain.mark.ride')==='1',bus:getLocal('rain.mark.bus')==='1'};
  let rainSceneBefore=null;
  // Existing mapped outdoor entrances: delivery checkpoints don't create real POIs.
  const bagSites={
    L:{name:'新图书馆',short:'图书馆',p:[352,26],icon:'▤',item:'夹页的书签',
       recipient:'阅览室值班同学',reply:'我把一张书签夹在你借的那一页。下回路过，记得把没读完的那段读完。'},
    G:{name:'体育馆西门',short:'体育馆',p:[283,205],icon:'◎',item:'手写记分条',
       recipient:'球场记分员',reply:'给你留了最后一节的记分条。末尾那一分，是你上次没看完的那场。'},
    H:{name:'学海湖西岸',short:'学海湖',p:[518,-56],icon:'≈',item:'蓝色纸船',
       recipient:'等风的同学',reply:'把那张旧草稿折成了一只纸船，没有放进湖里。现在它和回信一起，交给你。'}
  };
  const bagIds=Object.keys(bagSites),bagStorageKey='yuetang.ride.2.bag.v1';
  let bagCanSave=true,bagMemory=null;
  function validBag(x){
    if(!x||x.v!==1||!Array.isArray(x.done)||x.done.length>3||
       x.done.some(a=>!Object.hasOwn(bagSites,a))||new Set(x.done).size!==x.done.length||
       (x.target!==null&&(!Object.hasOwn(bagSites,x.target)||x.done.includes(x.target))))return null;
    return {v:1,done:[...x.done],target:x.target};
  }
  function readBag(){
    try{
      const prior=localStorage.getItem(bagStorageKey);
      if(prior)bagMemory=validBag(JSON.parse(prior));
    }catch(e){if(e?.name!=='SyntaxError')bagCanSave=false;}
    try{
      localStorage.setItem(bagStorageKey+'.probe','1');localStorage.removeItem(bagStorageKey+'.probe');
    }catch{bagCanSave=false;}
  }
  readBag();
  function saveBag(){
    try{localStorage.setItem(bagStorageKey,JSON.stringify(bagMemory));bagCanSave=true;}
    catch{bagCanSave=false;}
    $id('bag-storage-indicator').dataset.manual=String(!bagCanSave);
    $id('bag-storage-indicator').textContent=bagCanSave?'进度已记住 · 从最近交信点续送':'浏览器不能自动保存 · 暂停可查看进度码';
  }
  function bagCode(){
    return bagMemory?'YT65-'+(bagMemory.done.join('')||'0')+'-'+(bagMemory.target||'0'):'';
  }
  function decodeBag(raw){
    const m=String(raw).trim().toUpperCase().match(/^YT65-(0|[LGH]{1,3})-(0|[LGH])$/);
    return m?validBag({v:1,done:m[1]==='0'?[]:[...m[1]],target:m[2]==='0'?null:m[2]}):null;
  }
  const bagStatus=()=>bagCanSave?'本地存档 · 重开同一份文件可续送。':'浏览器不能自动保存。关页前请记下进度码。';
  function drawBagHome(){
    $id('bag-home').hidden=journey!=='bag';
    const code=bagCode();
    $id('bag-home-code-row').hidden=!code;$id('bag-home-code').value=code;
    $id('bag-save-home').textContent=bagStatus();
    const list=$id('bag-home-letters');list.replaceChildren();
    for(const id of bagMemory?.done??[]){
      const v=bagSites[id],li=document.createElement('li');
      const b=document.createElement('strong');b.textContent=v.item+' · '+v.name;
      li.append(b,document.createTextNode('：'+v.reply));list.append(li);
    }
  }
  $id('bag-import').onclick=()=>{
    if(journey!=='bag'||!pressStart())return;
    const code=decodeBag($id('bag-import-code').value);
    if(!code){
      $id('bag-import-status').textContent='进度码无效；当前邮袋没变。';
      return;
    }
    bagMemory=code;saveBag();refreshCover();
    $id('bag-import-status').textContent='已导入 · 已送 '+code.done.length+'/3'+
      (bagCanSave?'':' · 仅本页，关闭请保留进度码');
  };
  $id('bag-import-code').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$id('bag-import').click()}});
  $id('bag-home-code').onclick=e=>e.target.select();
  const roads={
    bag:{label:'校园邮袋',points:[],bag:true,brief:'领三封信，自选图书馆、体育馆、学海湖的投递顺序。'},
    rainpost:{label:'雨天回信',points:[],rain:true,brief:'在新图书馆领信；自己骑，或搭游戏内 727 到南门。两种走法各有一枚邮戳。'},
    springpost:{label:'春日邮差',points:springPoints,spring:true,brief:'从南门领信，步行至湖心亭盖章，再送到新图书馆。不计时。'}
  };
  for(const r of Object.values(roads)){
    r.total=0;r.stops=[];
    r.points.forEach((a,i)=>{if(i){const p=r.points[i-1];r.total+=Math.hypot(a[0]-p[0],a[1]-p[1])}if(a[2])r.stops.push(i)});
  }
  const legacyVehicle='blue';
  function vehicleFromSaved(id){
    return id===legacyVehicle?'sport':['sport','yellow','scooter'].includes(id)?id:null;
  }
  function migrateLegacyVehicleRecords(){
    for(const route of ['lake','books'])for(const slot of ['best.','echo.']){
      const shared=slot+'survey4.'+route+'.',old=getLocal(shared+legacyVehicle),next=getLocal(shared+'sport');
      if(old!=null&&next==null)putLocal(shared+'sport',old);
    }
    if(getLocal('vehicle.pick')===legacyVehicle)putLocal('vehicle.pick','sport');
  }
  migrateLegacyVehicleRecords();
  const bestKey=()=>'survey4.'+journey+'.'+activeVehicle.userData.type;
  const timeLabel=ms=> Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+Math.floor(ms%1000/100);
  // One ride file per route & vehicle. Keep raw elapsed milliseconds (penalties included).
  const replay = createReplay({
    scene, buildMergedVehicleGeo, getGroundHeight, player, makeCourier, $id, getLocal, putLocal,
    bestKey, timeLabel,
  }, runtime);

  $id('sound5').onclick=()=>toggleAmbientAudio();
  document.querySelectorAll('[data-moment]').forEach(b=>b.onclick=()=>{
    currentHour=+b.dataset.moment;$id('time-slider').value=currentHour;
    setWeather(currentHour===12?'rain':'clear');refreshCover();
  });
  function refreshCover(){
    const r=roads[journey],best=Number(getLocal('best.'+bestKey()));
    for(const b of document.querySelectorAll('[data-moment]'))b.classList.toggle('active',+b.dataset.moment===currentHour && currentWeather===(+b.dataset.moment===12?'rain':'clear'));
    document.querySelectorAll('[data-tour]').forEach(b=>b.classList.toggle('active',b.dataset.tour===journey));
    for(const b of document.querySelectorAll('#cover-seasons button'))b.disabled=!!r?.spring;
    document.querySelectorAll('#cover button:not(#btn-start)').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
    $id('tour-tip').textContent=r?r.brief+' 共 '+r.stops.length+' 站。':(currentWeather==='rain'?'看同学撑伞经过，听雨落在学海湖上。':currentHour>=19?'骑过亮灯的宿舍楼，到湖心亭看夜色。':(isMobileDevice?'在南门点车铃，看鸽群飞过金色门拱。':'在南门按 B 响铃，看鸽群起飞。'));
    $id('best-time').textContent=r?(best?'最佳 '+timeLabel(best)+' · ':'')+Math.round(r.total)+' 米':'已收集 '+Object.values(STAMPS).filter(x=>x.done).length+' / 5 枚印章';
    $id('btn-start').disabled=false;
    $id('btn-start').firstElementChild.textContent=r?'开始投递':activeVehicle.userData.type==='sport'?'开跑车出发':'骑车出发';
    if(r?.bag){
      const done=bagMemory?.done.length??0;
      $id('best-time').textContent='已送 '+done+'/3';
      $id('tour-tip').textContent=r.brief+(done&&done<3?' 从最近已送入口续上。':'');
      $id('btn-start').firstElementChild.textContent=done===3?'重新领取三封信':bagMemory?'继续校园邮袋':'领取三封信';
    }
    $id('rain-bike').textContent=activeVehicle.userData.type==='sport'?'开车送回信':'骑车送回信';
    if(r?.rain){
      $id('best-time').textContent='雨天邮戳 '+(Number(rainCollected.ride)+Number(rainCollected.bus))+'/2';
      $id('tour-tip').textContent=r.brief;
      $id('btn-start').firstElementChild.textContent='去图书馆取回信';
    }
    if(r?.spring){
      $id('best-time').textContent=springCollected?'春日邮戳已收集 ✓':'限定春日邮戳';
      $id('tour-tip').textContent=r.brief;
      $id('btn-start').firstElementChild.textContent='开启春日路线';
    }
    $id('load-note').textContent=r?.bag?(bagCanSave?'不限时 · 可切换目标 · 本地续送':'不能自动保存 · 请保留邮袋进度码'):r?.rain?'从午雨出发 · 不限时 · 两种走法可重玩':r?.spring?'固定为春季 · 不限时 · 随时可回到上一步':r?(isMobileDevice?'推住摇杆向前，自动转弯 · 起步开始计时':'按住 W 前进，自动转弯 · 起步开始计时'):(isMobileDevice?'左手摇杆移动 · 右手滑动看风景':'W A S D 移动   ·   鼠标拖动转向   ·   Esc 暂停');
    const bus=journey==='bus';
    $id('cover-vehicles').hidden=bus;$id('bus-choice').hidden=!bus;$id('vtitle').textContent=bus?'观光车票':'挑一辆车';
    drawBagHome();
    if(r&&!r.rain&&!r.bag&&getLocal('echo.'+bestKey()))$id('tour-tip').textContent='纪录影子已就位。再骑一次，看看哪一段能更快。';
    if(bus){
      $id('ticket-note').textContent=loop727.ticket?'已集齐一圈 ✓':'环游一圈领票';
      $id('best-time').textContent='全程 '+(loop727.dist/1000).toFixed(2)+' 公里';
      $id('tour-tip').textContent='自动行驶，站站停靠。点站名可跳站，下车后接着骑。';
      $id('btn-start').firstElementChild.textContent='乘车出发';
      $id('load-note').textContent='跟车、前排、鸟瞰三种视角 · 游戏观光线路';
    }
  }
  document.querySelectorAll('[data-tour]').forEach(b=>b.onclick=()=>{journey=b.dataset.tour;if(journey==='springpost')setSeason('spring');$id('bag-import-status').textContent='';refreshCover()});
  coverEl.addEventListener('click',e=>{if(e.target.closest('.pick-btn'))refreshCover()});
  function release(){
    Object.keys(keys).forEach(k=>keys[k]=false);
    dragging=false;resetJoystick();setMobileBrake(false);canvasTouchMode=null;
  }
  function closePanels(){
    panel='';atlas.hidden=true;rightPanelEl.classList.add('mobile-collapsed');photos.classList.remove('show');
    $id('stamp-popover').classList.remove('open');$id('guide-results').classList.remove('show');
    if(mapWrap.parentNode!==document.body)document.body.insertBefore(mapWrap,$id('prompt-toast'));
    $id('floating-nav').appendChild($id('nav-banner'));
    document.querySelectorAll('#dock button').forEach(b=>b.setAttribute('aria-expanded','false'));
    $id('lm-chips').classList.add('collapsed');$id('lm-arrow').textContent='▸';
  }
  function openPanel(id){
    const was=panel;closePanels();$id("action-toast").classList.remove("show");
    if(was===id||cinemaActive||inPause()||pressStart()||(job&&id!=='mobile-panel-toggle'))return;
    panel=id;$id(id).setAttribute('aria-expanded','true');
    if(id==='mobile-panel-toggle')rightPanelEl.classList.remove('mobile-collapsed');
    if(id==='lens-btn')photos.classList.add('show');
    if(id==='atlas-btn'){
      atlas.hidden=false;
      $id('atlas-map').appendChild(mapWrap);
      $id('guide-search-wrap').appendChild($id('nav-banner'));
      drawMinimap();
    }
  }
  $id('atlas-guide').appendChild($id('guide-search-wrap'));
  $id('atlas-places').append(...Array.from($id('lm-chips').children));
  document.querySelector('.atlas-x').onclick=closePanels;
  ['atlas-btn','lens-btn','mobile-panel-toggle'].forEach(id=>$id(id).onclick=()=>openPanel(id));
  $id('pd-close').onclick=closePanels;
  $id('lm-toggle').onclick=()=>openPanel('atlas-btn');
  $id('btn-cinema').addEventListener('click',closePanels);
  $id('btn-reset-road').addEventListener('click',closePanels);
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',closePanels));
  $id('pd-grid').addEventListener('click',e=>{if(e.target.closest('.pd-spot'))closePanels()});
  renderer.domElement.addEventListener('pointerdown',()=>{if(panel)closePanels()});
  $id('btn-route-go').addEventListener('click',()=>{if(activeNavMeta)closePanels()});
  $id('return-view').onclick=()=>{clearPhotoSpotCamera();snapCameraBehindPlayer();closePanels()};
  $id('bic-observe').onclick=e=>openGroundLook(e.currentTarget);
  $id('go-close').onclick=closeGroundLook;
  $id('here-button').onclick=()=>{if(!selectedBuilding)return;const b=selectedBuilding;teleportTo({x:b.ex,y:b.ey,yaw:Math.atan2(b.ex-b.cx,b.cy-b.ey),name:b.name,id:b.id});setMode(4);clearBuildingHighlight()};
  function paper(type,title,copy,buttons){
    closePanels();release();modal.hidden=false;parkUi(performance.now());
    $id('post-type').textContent=type;$id('pause-heading').textContent=title;
    $id('pause-copy').innerHTML=copy;
    const list=$id('paper-buttons'); list.replaceChildren();
    for(const [text,fn] of buttons){
      const b=document.createElement('button');b.textContent=text;b.onclick=fn;list.append(b);
    }
    list.firstElementChild.focus({preventScroll:true});
  }
  function resume(){
    modal.hidden=true;lastT=performance.now();frameBudget.reset();
    if(job?.start&&job.paused){job.start+=performance.now()-job.paused;job.paused=0}
    release();
  }
  function pauseRide(){
    if(pressStart()||cinemaActive||inPause())return;
    if(loop727.onboard){loop727.pause();return}
    if(job?.r.bag){bagReview();return;}
    if(job?.start)job.paused=performance.now();
    const txt=job?.r.rain?'沿指引送回信，不计时。到达后点操作按钮或按 E。迷路时可回到本段起点；改乘可从图书馆重选。':job?.r.spring?'这是不限时的春日投递。沿金线前进；到达后点提示按钮或按 E。错过路口可用「回上一步」返回上一个已经完成的点。':job?'经过金色路标即可投递。'+(isMobileDevice?'推住摇杆向前':'按住 W')+' 时，辅助转向会沿路线行驶。手动转向可随时接管。\n回到上一站会加时 3 秒。\n完成后会在本机保存骑行影子，再次用同一车型出发可挑战纪录。':
      isMobileDevice?'左侧摇杆控制方向，拖动画面转动视角。点「地图」找楼栋或传送，点「设置」更换季节与天气。开跑车时可在设置里换车漆、切换远近光或开启双闪，点「泊车」可慢速微调。\n\n步行上跑道可记录圈速，在学海湖栈桥可抛竿。':
      '<b>W / S</b> 前进与后退　 <b>A / D</b> 转向\n<b>空格</b> 刹车或跳跃　 <b>V</b> 切换视角\n<b>W＋Shift</b> 自由漫游中的跑车加速，最高 100 km/h\n<b>F</b> 上下车（跑车先停稳）　 <b>G</b> 召唤车辆　 <b>B</b> 车铃\n<b>X</b> 泊车　<b>L</b> 车灯　<b>Z</b> 双闪　<b>鼠标右键</b> 第三人称环视\n<b>步行</b> Shift 奔跑　跑道自动计圈　学海湖栈桥按 E 钓鱼\n<b>1–4</b> 鸟瞰、步行、飞行、使用车辆\n<b>飞行</b> 空格上升，Shift 下降\n<b>M</b> 地图　 <b>H</b> 隐藏界面　 <b>P</b> 航拍\n<b>R</b> 回南门　 <b>退格</b> 回主路';
    const buttons=[['继续旅程',resume]];
    if(job)buttons.push(['重新投递',startJourney]);
    buttons.push([job?'放弃投递，返回首页':'返回首页',home]);
    paper('月塘来信',job?'投递已暂停':'旅途小憩',txt,buttons);
  }
  $id('hold-btn').onclick=pauseRide;
  function home(){
    loop727.leave();
    resume();endJob();restoreRainScene();closePanels();clearPhotoSpotCamera();$id("action-toast").classList.remove("show");clearBuildingHighlight();clearNavRoute();flyToState=null;
    coverEl.style.display='';coverEl.classList.remove('entering','hidden');
    document.body.classList.remove('hud-hidden');uiHidden=false;parkAssist=false;parkUi(performance.now());
    if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    document.querySelectorAll('#cover-vehicles button').forEach(b=>b.classList.toggle('active',b.dataset.veh===activeVehicle.userData.type));
    refreshCover();coverEl.scrollTop=0;
  }
  function endJob(){
    if(job)clearNavRoute();
    replay.hide();job=null;routeEl.hidden=true;routeEl.classList.remove('spring-run');$id('spring-act').hidden=true;
    routeEl.classList.remove('rain-run');
    $id('rain-actions').hidden=$id('rain-bus-note').hidden=true;
    routeEl.classList.remove('bag-run');$id('bag-controls').hidden=true;
    document.body.classList.remove('on-job','spring-posting','rain-posting','bag-posting');marker.visible=false;
    for(const b of document.querySelectorAll('#weather-row .w-btn'))b.disabled=false;
    $id('t-reset-road').textContent='回主路';$id('btn-reset-road').textContent='回主路';
  }
  let firstCampusFrame=true;
  function startJourney(){
    loop727.leave();
    $id("action-toast").classList.remove("show");
    resume();closePanels();endJob();restoreRainScene();clearNavRoute();clearBuildingHighlight();clearPhotoSpotCamera();
    lastReceipt=null;flyToState=null;player.pitch=-.06;player.lean=player.steer=0;
    ridingPov='chase';isMounted=true;teleportTo(DATA.landmarks[0]);setMode(4);snapCameraBehindPlayer();
    coverEl.classList.add('hidden');
    if(firstCampusFrame){
      coverEl.classList.add('entering');
      $id('btn-start').firstElementChild.textContent='正在进入校园…';
      $id('load-note').textContent='首次绘制需要一点时间';
    }

    updateAtmosphere();
    const r=roads[journey];
    if(journey==='bus')loop727.boardAt(0);
    if(r?.bag){beginBag();lastT=performance.now();lastMinimapMs=0;return;}
    if(r?.rain){beginRain();lastT=performance.now();lastMinimapMs=0;return;}
    if(r){
      job={r,idx:0,cursor:r.spring?0:1,start:0,penalty:0,paused:0,elapsed:0};
      routeEl.hidden=false;document.body.classList.add('on-job');assists=true;
      if(r.spring){
        setSeason('spring');
        routeEl.classList.add('spring-run');document.body.classList.add('spring-posting');
        $id('auto-turn').textContent='转向辅助 · 开';
        $id('t-reset-road').textContent=$id('btn-reset-road').textContent='回上一步';
        showSpringStage();
        lastT=performance.now();lastMinimapMs=0;
        return;
      }
      replay.start();
      $id('auto-turn').textContent='转向辅助 · 开';
      $id('t-reset-road').textContent='回上一站 +3 秒';$id('btn-reset-road').textContent='回上一站';
      activeNavPath=r.points.map(a=>a.slice(0,2));
      const {mesh}=buildGlowingRibbon(activeNavPath);
      mesh.material.blending=THREE.NormalBlending;mesh.material.opacity=.84;
      navGrp.add(mesh);nextMark();rideProgress(performance.now());
    }
    lastT=performance.now();lastMinimapMs=0;
  }
  $id('btn-start').onclick=startJourney;
  $id('auto-turn').onclick=()=>{assists=!assists;$id('auto-turn').textContent='转向辅助 · '+(assists?'开':'关')};
  const marker=new THREE.Group();marker.visible=false;scene.add(marker);
  const gold=new THREE.MeshBasicMaterial({color:0xffab31,toneMapped:false});
  const hoop=new THREE.Mesh(new THREE.TorusGeometry(3.05,.085,6,56,Math.PI),gold);marker.add(hoop);
  const floorMark=new THREE.Mesh(new THREE.RingGeometry(2.82,3.1,48),gold);floorMark.rotation.x=-Math.PI/2;marker.add(floorMark);
  const postCanvas=document.createElement('canvas');postCanvas.width=postCanvas.height=256;
  const pen=postCanvas.getContext('2d');pen.fillStyle='#ffbc53';pen.beginPath();pen.arc(128,128,120,0,Math.PI*2);pen.fill();
  pen.fillStyle='#114e47';pen.beginPath();pen.arc(128,128,105,0,Math.PI*2);pen.fill();
  pen.strokeStyle='#fff5d9';pen.lineWidth=10;pen.lineJoin='round';pen.strokeRect(64,84,128,88);
  pen.beginPath();pen.moveTo(64,84);pen.lineTo(128,136);pen.lineTo(192,84);pen.stroke();
  const badgeMap=new THREE.CanvasTexture(postCanvas);badgeMap.encoding=THREE.sRGBEncoding;
  const badge=new THREE.Sprite(new THREE.SpriteMaterial({map:badgeMap,transparent:true,toneMapped:false,depthWrite:false}));
  marker.add(badge);
  function nextMark(){
    const {r,idx}=job,i=r.stops[idx],dest=r.points[i],p=r.points[i-1];
    marker.visible=true;marker.position.set(dest[0],.21,-dest[1]);marker.rotation.y=Math.atan2(p[0]-dest[0],dest[1]-p[1]);
    $id('stop-label').textContent=(idx+1)+' / '+r.stops.length+' · '+dest[2];
    $id('meter').style.width=(idx/r.stops.length*100)+'%';
  }
  function springStage(){
    return springStages[job.r.points[job.r.stops[job.idx]][3]];
  }
  function springStop(){
    return job.r.points[job.r.stops[job.idx]];
  }
  function springDistance(){
    const [x,y]=springStop();
    return Math.hypot(player.x-x,player.y-y);
  }
  function springReady(){
    return springDistance()<=springStage().range&&(camMode===2||camMode===4)&&
      (camMode!==4||Math.abs(player.speed)<1.7);
  }
  function showSpringStage(){
    clearNavRoute();
    const {r,idx}=job,i=r.stops[idx],dest=r.points[i],from=idx?r.stops[idx-1]:0;
    const stage=springStage();
    marker.visible=idx>0&&dest[3]!=='deliver';
    marker.position.set(dest[0],.21+getGroundHeight(dest[0],dest[1]),-dest[1]);
    const p=r.points[i-1];
    if(p)marker.rotation.y=Math.atan2(p[0]-dest[0],dest[1]-p[1]);
    $id('stop-label').textContent=(idx+1)+' / '+r.stops.length+' · '+stage.title;
    $id('spring-act').textContent=(activeVehicle.userData.type==='sport'?stage.tap.replace('骑往','前往'):stage.tap)+(isMobileDevice?'':'  [E]');
    $id('spring-act').hidden=true;
    $id('meter').style.width=(idx/r.stops.length*100)+'%';
    if(i>from&&dest[3]!=='deliver'){
      activeNavPath=r.points.slice(from,i+1).map(a=>a.slice(0,2));
      const {mesh}=buildGlowingRibbon(activeNavPath);
      mesh.material.blending=THREE.NormalBlending;mesh.material.opacity=.84;navGrp.add(mesh);
    }
  }
  function springProgress(now){
    const stage=springStage(),dist=springDistance(),ready=springReady(),motor=activeVehicle.userData.type==='sport';
    const aim=routeTarget();
    document.querySelector('.direction svg').style.transform='rotate('+((dist<.2?0:-directionTo(aim)))+'rad)';
    let hint='';
    if(ready)hint=motor?stage.help.replaceAll('骑向','驶向').replaceAll('骑到','到达'):stage.help;
    else if(dist<=stage.range)hint=isMobileDevice?'停稳后可操作。':'松开 W 或按空格停稳。';
    else hint=Math.ceil(dist)+' 米 · '+(camMode===2?'步行':motor?'驾车':'骑行')+' · '+(assists?'沿金线':'手动转向');
    const h=$id('stop-hint');if(h.textContent!==hint)h.textContent=hint;
    $id('spring-act').hidden=!ready;
    const size=Math.max(.75,Math.min(4.1,dist*.055));
    badge.scale.setScalar(size);badge.position.y=2.65+size*.5+.10*Math.sin(now*.0035);
  }
  function springAction(){
    if(!job?.r.spring||inPause()||panel||!springReady())return;
    const dest=springStop(),action=dest[3];
    release();player.speed=player.vx=player.vy=player.vz=0;
    if(action==='letter')showActionToast('已领取信封 · 下一站：学海湖西岸',3500);
    if(action==='park'){
      // Park on shore. A compact car stays on the same approach; put the walker at the bridge centerline.
      setMode(2);
      if(activeVehicle.userData.type==='sport'&&!hitsCollider(524,-56,.15)){player.x=524;player.y=-56;player.z=getGroundHeight(524,-56);}
      player.pitch=-.08;snapCameraBehindPlayer();
      showActionToast('车留在西岸 · 走过栈桥，到亭内盖章',3500);
    }
    if(action==='stamp'){
      awardStamp('lake');
      showActionToast('亭章盖好了 · 原路步行返回西岸取车',4000);
    }
    if(action==='bike'){setMode(4);snapCameraBehindPlayer();showActionToast('下一站：新图书馆南入口',3500);}
    if(action==='lobby'){setIndoorViewpoint(362,48,0);updateInteriorHUD();showActionToast('带盖戳信封走进大厅 · 现在可以交信',3500);}
    if(action==='deliver'){
      const first=!springCollected;
      springCollected=true;putLocal('spring.postmark','1');awardStamp('library');
      lastReceipt='学海湖心亭　/　春日邮差';
      endJob();
      paper('月塘来信  /  春日邮差','这封信，送到了。','<b>春日邮戳已收集</b> · 南门领信 → 学海湖心亭 → 新图书馆\n\n“今天的风把湖面吹皱了。等你回娄底，我们一起走过那座小桥。”\n\n'+(first?'给这一趟留一张带春日邮戳的明信片。':'春日邮戳可以再次保存。')+(storageOK?'':'\n本页仍可下载，浏览器没有保存邮戳进度。'),[
        ['保存春日邮戳明信片',()=>exportPostcardPng(true)],['继续自由漫游',()=>{journey='free';resume()}],
        ['再送一封',startJourney],['返回首页',home]
      ]);
      return;
    }
    job.idx++;job.cursor=job.r.stops[job.idx-1]+1;showSpringStage();springProgress(performance.now());
  }
  $id('spring-act').onclick=springAction;
  function rewindSpring(){
    const {r,idx}=job,k=idx?r.stops[idx-1]:0,a=r.points[k],b=r.points[k+1];
    job.cursor=idx?k+1:0;release();
    if(a[3]==='lobby')setIndoorViewpoint(362,48,0);
    else{
      const walk=a[3]==='park'||a[3]==='stamp';
      const yaw=Math.atan2(a[0]-b[0],b[1]-a[1]);
      if(walk)setIndoorViewpoint(a[0],a[1],yaw);
      else{teleportTo({x:a[0],y:a[1],yaw,name:a[2]},true);setMode(4);}
    }
    player.vz=0;showSpringStage();springProgress(performance.now());showActionToast('已回到上一步，已完成的邮路保留');
  }
  function restoreRainScene(){
    if(!rainSceneBefore)return;
    const prev=rainSceneBefore;rainSceneBefore=null;
    currentHour=prev.hour;$id('time-slider').value=currentHour;setWeather(prev.weather);
  }
  const rainStageMeta={
    pickup:{n:1,title:'图书馆 · 领取回信',help:'信封已经备好。决定骑行，还是搭 727 走一段。',reach:4.3},
    square:{n:2,title:'文化广场 · 雨铃',help:'停稳后在广场留一声车铃。',reach:3.2,action:'留下一声车铃'},
    board:{n:2,title:'新图书馆 · 727 站',help:'从图书馆南入口走到路边的新图书馆站。',reach:3.1,action:'在新图书馆站上车'},
    reboard:{n:2,title:'回到 727 车上',help:'信还在。回到这站的下车点重新乘车。',reach:4,action:'从本站重新上车'},
    deliver:{n:3,title:'月塘街南门 · 交回信',help:'沿指引到南门回信点。',reach:3,action:'交回信，领取邮戳'}
  };
  function rainPose(p,next,mode){
    release();
    const yaw=next?Math.atan2(p[0]-next[0],next[1]-p[1]):0;
    if(mode===2)setIndoorViewpoint(p[0],p[1],yaw);
    else{teleportTo({x:p[0],y:p[1],yaw,name:'雨天回信'},true);setMode(4);}
    player.pitch=-.07;player.speed=player.vx=player.vy=player.vz=0;
    snapCameraBehindPlayer();updateInteriorHUD();
  }
  function beginRain(){
    rainSceneBefore={weather:currentWeather,hour:currentHour};
    currentHour=12;$id('time-slider').value=12;setWeather('rain');
    document.body.classList.add('on-job','rain-posting');
    for(const b of document.querySelectorAll('#weather-row .w-btn'))b.disabled=b.dataset.weather!=='rain';
    routeEl.hidden=false;routeEl.classList.add('rain-run');assists=true;
    $id('auto-turn').textContent='转向辅助 · 开';
    $id('t-reset-road').textContent=$id('btn-reset-road').textContent='回本段起点';
    job={r:roads.rainpost,rain:{branch:null,stage:'pickup',path:[rainBook],index:0,mode:2,board:rainLibraryStop,station:''}};
    rainPose(rainBook,null,2);showRainStage();
  }
  function rainLeg(stage,path,mode,board){
    const d=job.rain;Object.assign(d,{stage,path,index:path.length>1?1:0,mode,board:board??d.board});
    showRainStage();
  }
  function showRainStage(){
    const d=job.rain,m=rainStageMeta[d.stage];
    routeEl.hidden=false;
    clearNavRoute();
    const goal=d.path[d.path.length-1],prev=d.path.at(-2);
    marker.visible=d.stage!=='pickup';
    marker.position.set(goal[0],getGroundHeight(...goal)+.18,-goal[1]);
    marker.rotation.y=prev?Math.atan2(prev[0]-goal[0],goal[1]-prev[1]):0;
    $id('stop-label').textContent=m.n+' / 3 · '+(d.stage==='reboard'?d.station+' · 回到车上':m.title);
    $id('meter').style.width=((m.n-1)*100/3)+'%';
    if(d.path.length>1){
      activeNavPath=d.path;
      const {mesh}=buildGlowingRibbon(activeNavPath);
      mesh.material.blending=THREE.NormalBlending;mesh.material.opacity=.86;navGrp.add(mesh);
    }
    rainProgress(performance.now());
  }
  function rainRange(d){
    const [x,y]=d.path.at(-1);return Math.hypot(player.x-x,player.y-y);
  }
  function rainReady(d,dist=rainRange(d)){
    return dist<=rainStageMeta[d.stage].reach&&(camMode!==4||Math.abs(player.speed)<1.7);
  }
  function rainTarget(d){
    const lead=camMode===2?1.2:Math.max(3,Math.abs(player.speed)*.63);
    let a=d.path[d.index];
    while(d.index<d.path.length-1&&Math.hypot(player.x-a[0],player.y-a[1])<lead)a=d.path[++d.index];
    return a;
  }
  function rainSteer(fwd,turn,brake){
    const d=job.rain;
    if(loop727.onboard||d.stage==='pickup'||d.stage==='reboard'||!assists||Math.abs(turn)>.28||brake)return [fwd,turn,brake];
    if(camMode===4&&rainRange(d)<rainStageMeta[d.stage].reach&&fwd>=0)return [0,0,true];
    if(fwd<=.05)return [fwd,turn,brake];
    const a=rainTarget(d),delta=directionTo(a),dist=Math.hypot(player.x-a[0],player.y-a[1]);
    if(camMode===2)return [Math.abs(delta)>.65||rainReady(d)?0:fwd,THREE.MathUtils.clamp(delta*2.3,-1,1),brake];
    const desired=Math.abs(delta)>.58?3:(dist<9?4.05:9.1);
    const speed=Math.max(0,player.speed);
    return [speed>desired+.4?0:fwd,THREE.MathUtils.clamp(delta*2.45,-1,1),speed>desired+1];
  }
  function rainProgress(now){
    const d=job.rain,m=rainStageMeta[d.stage],dist=rainRange(d),ready=rainReady(d,dist);
    const aim=rainTarget(d);
    document.querySelector('.direction svg').style.transform='rotate('+(dist<.2?0:-directionTo(aim))+'rad)';
    const hint=ready?m.help:dist<=m.reach?'先停稳，再继续。':
      Math.ceil(dist)+' 米 · '+(d.mode===2?'步行':activeVehicle.userData.type==='sport'?'驾车':'骑行')+' · '+(assists?'沿金线':'手动转向');
    const h=$id('stop-hint');if(h.textContent!==hint)h.textContent=hint;
    $id('rain-actions').hidden=!ready;
    const picking=d.stage==='pickup';$id('rain-bike').hidden=$id('rain-bus').hidden=!picking;
    const a=$id('rain-act');a.hidden=picking;
    const lbl=picking?'':m.action+(isMobileDevice?'':'  [E]');if(a.textContent!==lbl)a.textContent=lbl;
    const size=Math.max(.75,Math.min(4.1,dist*.055));
    badge.scale.setScalar(size);badge.position.y=2.72+size*.5+.09*Math.sin(now*.0031);
  }
  function chooseRain(branch){
    if(!job?.r.rain||job.rain.stage!=='pickup'||inPause()||panel||!rainReady(job.rain))return;
    const d=job.rain;d.branch=branch;
    if(branch==='ride'){
      rainPose(rainRoadRide[0],rainRoadRide[1],4);
      rainLeg('square',rainRoadRide,4);
      showActionToast('回信已装好 · 沿金线前往文化广场',3300);
    }else{
      const stop=loop727.point(loop727.stops[rainLibraryStop].s);
      const path=[rainDoor,[352,18],[356,13],[stop.x,-stop.z]];
      rainPose(path[0],path[1],2);
      rainLeg('board',path,2,rainLibraryStop);
      showActionToast('回信已装好 · 沿金线步行到 727 站',3300);
    }
  }
  function rainDo(){
    if(!job?.r.rain||inPause()||panel||loop727.onboard||!rainReady(job.rain))return;
    const d=job.rain;
    release();player.speed=player.vx=player.vy=player.vz=0;
    if(d.stage==='square'){
      if(ambientOn)playBell(activeVehicle.userData.type);
      rainLeg('deliver',rainRoadGate,4);
      showActionToast('已记下广场的车铃声 · 继续到南门',3600);
    }else if(d.stage==='board'||d.stage==='reboard'){
      routeEl.hidden=true;marker.visible=false;
      $id('rain-bus-note').hidden=false;
      loop727.boardAt(d.board);
    }else if(d.stage==='deliver'){
      const kind=d.branch,mark=rainMarks[kind];
      if(!mark)return;
      rainCollected[kind]=true;putLocal('rain.mark.'+kind,'1');
      lastReceipt=mark.receipt;endJob();
      const total=Number(rainCollected.ride)+Number(rainCollected.bus);
      paper('月塘来信  /  雨天回信','南门收到回信了。','<div class="rain-ends"><b>'+mark.label+'已收集</b> · 雨天邮戳 '+total+'/2</div>'+
        mark.body+'\n\n'+(total===2?'这两条走法的邮戳都找齐了。':'换一种走法，再收另一枚雨天邮戳。')+
        (storageOK?'':'\n浏览器未保存进度，仍可下载这次的明信片。'),[
          ['保存'+mark.label+'明信片',()=>exportPostcardPng(false,kind)],['改走另一条路',startJourney],
          ['继续自由漫游',()=>{journey='free';restoreRainScene();resume()}],['返回首页',home]
        ]);
    }
  }
  function leaveRainBus(index,st){
    const [x,y]=st.drop;
    $id('rain-bus-note').hidden=true;
    if(index===0){
      const path=[[x,y],[276.8,-214],rainMailbox];rainPose(path[0],path[1],2);
      rainLeg('deliver',path,2);showActionToast('在南门正确下车 · 剩下一小段步行',3400);
    }else{
      job.rain.station=st.name;
      const path=[[x,y]];rainPose(path[0],null,2);
      rainLeg('reboard',path,2,index);showActionToast('这是'+st.name+'，回信还在 · 可从本站重新上车',4300);
    }
  }
  $id('rain-bike').onclick=()=>chooseRain('ride');
  $id('rain-bus').onclick=()=>chooseRain('bus');
  $id('rain-act').onclick=rainDo;
  function beginBag(){
    if(!bagMemory||bagMemory.done.length===3)bagMemory={v:1,done:[],target:null};
    job={r:roads.bag,bag:{path:[],index:0,nextPlan:0,routeError:false,uiKey:''}};
    routeEl.hidden=false;routeEl.classList.add('bag-run');
    document.body.classList.add('on-job','bag-posting');$id('bag-controls').hidden=false;
    assists=true;
    $id('auto-turn').textContent='转向辅助 · 开';
    $id('t-reset-road').textContent=$id('btn-reset-road').textContent='回上次交信点';
    const previous=bagSites[bagMemory.done.at(-1)];
    if(previous)bagRestorePose();
    else bagPlan();
    saveBag();bagProgress(performance.now());
    if(previous)showActionToast('已从'+previous.name+'继续这袋信 · 已送 '+bagMemory.done.length+'/3',3100);
  }
  function bagRestorePose(){
    const p=bagSites[bagMemory.done.at(-1)]?.p??[276.8,-220];
    let next;
    if(bagMemory.target)next=runAStar(...p,...bagSites[bagMemory.target].p).find(a=>Math.hypot(a[0]-p[0],a[1]-p[1])>2);
    const yaw=next?Math.atan2(p[0]-next[0],next[1]-p[1]):0;
    teleportTo({x:p[0],y:p[1],yaw,name:bagSites[bagMemory.done.at(-1)]?.name??'月塘街南门'},true);
    setMode(4);snapCameraBehindPlayer();bagPlan();
  }
  function bagPlan(){
    const d=job.bag,goal=bagSites[bagMemory.target];
    clearNavRoute();marker.visible=!!goal;
    d.path=[];d.index=0;d.routeError=false;d.nextPlan=performance.now()+1700;
    if(!goal)return;
    const p=goal.p,raw=runAStar(player.x,player.y,...p);
    d.path=raw.filter((a,i)=>!i||Math.hypot(a[0]-raw[i-1][0],a[1]-raw[i-1][1])>.12);
    d.index=d.path.length>1?1:0;
    d.routeError=d.path.length<2&&Math.hypot(player.x-p[0],player.y-p[1])>3.8;
    const prev=d.path.at(-2);
    marker.position.set(p[0],getGroundHeight(...p)+.2,-p[1]);
    marker.rotation.y=prev?Math.atan2(prev[0]-p[0],p[1]-prev[1]):0;
    if(d.path.length>1){
      activeNavPath=d.path;
      const {mesh}=buildGlowingRibbon(activeNavPath);
      mesh.material.blending=THREE.NormalBlending;mesh.material.opacity=.87;navGrp.add(mesh);
    }
  }
  function bagAim(){
    const d=job.bag,p=d.path;
    if(!p.length)return null;
    let a=p[d.index];
    // Follow intermediate waypoints closely enough to respect narrow paths.
    const lead=Math.max(1.7,Math.min(3.8,Math.abs(player.speed)*.51));
    while(d.index<p.length-1&&Math.hypot(a[0]-player.x,a[1]-player.y)<lead)a=p[++d.index];
    return a;
  }
  function bagReady(){
    const p=bagSites[bagMemory.target]?.p;
    return !!p&&Math.hypot(player.x-p[0],player.y-p[1])<3.8&&(camMode!==4||Math.abs(player.speed)<1.8);
  }
  function bagSteer(fwd,turn,brake,dt){
    if(!assists||!bagMemory.target||Math.abs(turn)>.28||brake)return [fwd,turn,brake];
    const p=bagSites[bagMemory.target].p,gap=Math.hypot(player.x-p[0],player.y-p[1]);
    if(gap<3.8&&fwd>=0)return [0,0,true];
    if(fwd<=.05)return [fwd,turn,brake];
    const a=bagAim();
    if(!a||job.bag.routeError)return [fwd,turn,brake];
    const delta=directionTo(a),angle=Math.abs(delta),d=Math.hypot(player.x-a[0],player.y-a[1]);
    const speed=Math.abs(player.speed);
    if(angle>1.02&&speed<1.4){
      // Low-speed shuffle to face a newly selected route, only while holding forward.
      player.yaw+=Math.sign(delta)*Math.min(angle,2.25*dt);
      return [0,0,true];
    }
    const desired=angle>.55?3.0:gap<9?3.8:d<8?4.8:8.8;
    return [speed>desired+.4?0:fwd,THREE.MathUtils.clamp(delta*2.35,-1,1),speed>desired+1.05];
  }
  function bagProgress(now){
    const d=job.bag,v=bagSites[bagMemory.target],done=bagMemory.done.length;
    const key=bagMemory.done.join('')+'/'+bagMemory.target;
    if(d.uiKey!==key){
      d.uiKey=key;
      for(const b of document.querySelectorAll('#bag-destinations button')){
        const id=b.dataset.bag,isDone=bagMemory.done.includes(id);
        b.dataset.done=String(isDone);b.setAttribute('aria-pressed',String(id===bagMemory.target));
        b.textContent=(isDone?'✓ ':id===bagMemory.target?'● ':'○ ')+bagSites[id].short;
        b.setAttribute('aria-label',bagSites[id].name+(isDone?' · 已送达，读回信':id===bagMemory.target?' · 当前目标':' · 待投递'));
      }
      $id('stop-label').textContent=done+' / 3 封 · '+(v?'去'+v.name:'选下一封要送的信');
      $id('meter').style.width=(done*100/3)+'%';
    }
    const ready=bagReady();
    $id('bag-deliver').hidden=!ready;
    const hint=$id('stop-hint');
    if(!v){
      hint.textContent='绿色为当前目标，打勾的可以重读回信。';
      document.querySelector('.direction svg').style.transform='';
      return;
    }
    let a=bagAim(),gap=Math.hypot(player.x-v.p[0],player.y-v.p[1]);
    if(a&&now>=d.nextPlan&&!ready){
      const prev=d.path[Math.max(0,d.index-1)],x=a[0]-prev[0],y=a[1]-prev[1],n=x*x+y*y||1;
      const t=THREE.MathUtils.clamp(((player.x-prev[0])*x+(player.y-prev[1])*y)/n,0,1);
      if(Math.hypot(player.x-prev[0]-t*x,player.y-prev[1]-t*y)>16){bagPlan();a=bagAim();}
    }
    let rem=a?Math.hypot(player.x-a[0],player.y-a[1]):gap;
    for(let i=d.index+1;i<d.path.length;i++)rem+=Math.hypot(d.path[i][0]-d.path[i-1][0],d.path[i][1]-d.path[i-1][1]);
    const msg=ready?'已到收件点 · '+v.recipient:
      gap<3.8?'先停稳，再交信。':d.routeError?'当前没有可通行的指路；回到路面后重选，或回上次交信点。':
      '沿路约 '+Math.max(1,Math.ceil(rem))+' 米 · '+(assists?'辅助转向':'手动转向');
    if(hint.textContent!==msg)hint.textContent=msg;
    document.querySelector('.direction svg').style.transform=!a||ready?'':'rotate('+(-directionTo(a))+'rad)';
    const size=Math.max(.85,Math.min(4.4,gap*.05));badge.scale.setScalar(size);badge.position.y=3+size*.4+.11*Math.sin(now*.003);
  }
  function bagLetter(id){
    const v=bagSites[id];
    return '<div class="bag-paper tone-'+id+'"><b>'+v.icon+' '+v.item+' · '+v.name+'</b><br>'+v.recipient+'：'+v.reply+'</div>';
  }
  function bagCopyLine(){
    return '<div class="bag-paper"><label>邮袋进度码 <input id="bag-pause-code" readonly value="'+bagCode()+'" spellcheck="false"></label><br>'+
      (bagCanSave?'换文件、浏览器或设备时可以手动带走进度。':'本浏览器不能自动保存。请把进度码复制下来，下次在首页导入。')+'</div>';
  }
  function bagPauseCopy(){
    const i=$id('bag-pause-code');if(i)i.onclick=()=>i.select();
  }
  function bagReview(){
    const n=bagMemory.done.length;
    paper('校园邮袋  /  '+n+' 封已送',n===3?'三封信，都有人接住。':'邮袋里的信与回信',
      n+'/3 封 · '+(bagMemory.target?'当前目标：'+bagSites[bagMemory.target].name:n===3?'三处的回信都在这里。':'可以从三个收件点里任选下一站。')+
      bagMemory.done.map(bagLetter).join('')+bagCopyLine(),
      n===3?[['再领三封',startJourney],['自由漫游',()=>{journey='free';resume()}],['返回首页',home]]:
      [['继续这一袋',resume],['返回首页，保留这一袋',home]]);
    bagPauseCopy();
  }
  function bagSelect(id){
    if(!job?.r.bag||inPause()||panel||!Object.hasOwn(bagSites,id))return;
    if(bagMemory.done.includes(id)){
      paper('校园邮袋  /  回信',bagSites[id].item,bagLetter(id),[['收好回信',resume],['查看这一袋',bagReview]]);
      return;
    }
    bagMemory.target=id;saveBag();bagPlan();bagProgress(performance.now());
  }
  function bagDeliver(){
    if(!job?.r.bag||inPause()||panel||!bagReady())return;
    const id=bagMemory.target,v=bagSites[id];
    bagMemory.done.push(id);bagMemory.target=null;
    release();player.speed=player.vx=player.vy=player.vz=0;
    saveBag();
    if(bagMemory.done.length===3){endJob();bagReview();return;}
    bagPlan();bagProgress(performance.now());
    paper('校园邮袋  /  '+bagMemory.done.length+' 封已送',v.item,bagLetter(id)+bagCopyLine(),
       [['收好回信，选下一站',resume],['查看这一袋',bagReview],['返回首页，保留这一袋',home]]);
    bagPauseCopy();
  }
  document.querySelectorAll('#bag-destinations button').forEach(b=>b.onclick=()=>bagSelect(b.dataset.bag));
  $id('bag-deliver').textContent=isMobileDevice?'交出这封信':'交出这封信  [E]';
  $id('bag-deliver').onclick=bagDeliver;
  function rewindJob(){
    if(!job)return;
    if(job.r.bag){bagRestorePose();showActionToast('回到上次交信点 · 已送的信保留');return;}
    if(job.r.rain){
      const d=job.rain;d.index=d.path.length>1?1:0;
      rainPose(d.path[0],d.path[1],d.mode);showRainStage();showActionToast('已回本段起点 · 信封和走法保留');
      return;
    }
    if(job.r.spring){rewindSpring();return;}
    const {r,idx}=job,k=idx?r.stops[idx-1]:0,a=r.points[k],b=r.points[k+1];
    if(job.start){replay.record(true);job.penalty+=3000}
    job.cursor=k+1;
    teleportTo({x:a[0],y:a[1],yaw:Math.atan2(a[0]-b[0],b[1]-a[1]),name:a[2]||'南门入口'},true);
    player.steer=player.lean=0;
    showActionToast(job.start?'已返回上一站，用时增加 3 秒':'已回到起点');
  }
  function routeTarget(){
    const {r,idx}=job,i=r.stops[idx];
    let a=r.points[job.cursor];
    const dist=a=>Math.hypot(a[0]-player.x,a[1]-player.y);
    const lead=job.r.spring?(camMode===2?1.15:Math.max(3,Math.abs(player.speed)*.63)):Math.max(4.6,Math.abs(player.speed)*.89);
    while(job.cursor<i&&dist(a)<lead)a=r.points[++job.cursor];
    return a;
  }
  function directionTo(dest){
    const diff=Math.atan2(player.x-dest[0],dest[1]-player.y)-player.yaw;
    return Math.atan2(Math.sin(diff),Math.cos(diff));
  }
  function steerJob(fwd,turn,brake,dt){
    if(job?.r.bag)return bagSteer(fwd,turn,brake,dt);
    if(job?.r.rain)return rainSteer(fwd,turn,brake);
    if(job?.r.spring&&camMode===4&&springDistance()<springStage().range&&fwd>=0&&
       Math.abs(turn)<.28&&assists)return [0,0,true];
    if(!job||!assists||fwd<=.05||Math.abs(turn)>.28||brake)return [fwd,turn,brake];
    const a=routeTarget(),delta=directionTo(a),d=Math.hypot(player.x-a[0],player.y-a[1]);
    if(job.r.spring){
      if(camMode===2)return [Math.abs(delta)>.65||springReady()?0:fwd,THREE.MathUtils.clamp(delta*2.3,-1,1),brake];
      const desired=Math.abs(delta)>.58?3:(d<9?4.1:10);
      const speed=Math.max(0,player.speed);
      return [speed>desired+.4?0:fwd,THREE.MathUtils.clamp(delta*2.45,-1,1),speed>desired+1];
    }
    const near=job.cursor<job.r.points.length-1 && d<21;
    const slow=Math.abs(delta)>.46?4.5:(near?7.7:15);
    const speed=Math.max(player.speed,0);
    if(speed>slow+.5)fwd=0;
    return [fwd,THREE.MathUtils.clamp(delta*2.25,-1,1),speed>slow+2.5];
  }
  function rideProgress(now){
    if(!job)return;
    if(job.r.bag){bagProgress(now);return;}
    if(job.r.rain){rainProgress(now);return;}
    if(job.r.spring){springProgress(now);return;}
    const {r,idx}=job,stop=r.stops[idx],dest=r.points[stop];
    if(!job.start&&Math.hypot(player.x-276.8,player.y+220)>.08)job.start=now;
    job.elapsed=job.start?Math.max(0,now-job.start+job.penalty):0;
    replay.tick(now);
    const dist=Math.hypot(dest[0]-player.x,dest[1]-player.y);
    if(dist<(stop===r.points.length-1?5.4:7.75)&&job.start){
      replay.split();job.idx++;job.cursor=stop+1;
      if(job.idx===r.stops.length){finishRide();return}
      if(ambientOn)playBell(activeVehicle.userData.type);
      nextMark();return;
    }
    const t=routeTarget();
    document.querySelector('.direction svg').style.transform='rotate('+(-directionTo(t))+'rad)';
    $id('stop-hint').textContent=job.start?Math.ceil(dist)+' 米 · '+(assists?'辅助转向':'手动转向'):(isMobileDevice?'推住摇杆向前出发':'按住 W 出发')+' · 起步计时';
    $id('stop-time').textContent=timeLabel(job.elapsed);
    const size=Math.max(1.12,Math.min(6,dist*.052));
    badge.scale.setScalar(size);badge.position.y=3.87+size*.45+.16*Math.sin(now*.0035);
  }
  function finishRide(){
    const {elapsed,r}=job, key='best.'+bestKey(),old=+getLocal(key),record=!old||elapsed<old;
    if(record)putLocal(key,Math.round(elapsed));
    const splitSheet=replay.save();
    lastReceipt=r.label+'   /   '+timeLabel(elapsed);
    player.speed=player.vx=player.vy=0;
    endJob();
    const result='<b>'+timeLabel(elapsed)+'</b>　'+(record?(old?'刷新纪录':'首次送达'):'最佳 '+timeLabel(old))+'　·　'+Math.round(r.total)+' 米';
    paper('投递完成  /  '+r.label,r.title,result+splitSheet+r.letter+(storageOK?'':'\n当前浏览器无法保存纪录。'),[
      ['继续自由漫游',resume],['保存投递明信片',()=>{exportPostcardPng()}],[storageOK?'挑战纪录影子':'再骑一次',startJourney],['返回首页',home]
    ]);
  }
  $id('visit').onclick=()=>{
    if($id('visit').dataset.venue==='gym')setIndoorViewpoint(324,205,-Math.PI/2);
    else setIndoorViewpoint(362,48,0);
    closePanels();clearPhotoSpotCamera();clearBuildingHighlight();clearNavRoute();
    player.vx=player.vy=player.speed=0;
  };
  function tickInterface(now){
    $id('return-view').hidden=!(spotCamLock||spotCamTransition)||!!selectedBuilding;
    const m=$id('t-mount'),label=camMode===3?'下降':isMounted?'下车':'上车';if(!doorTransit&&m.textContent!==label)m.textContent=label;
    const brake=$id('t-brake'),action=camMode===3?'上升':camMode===2?'跳跃':'刹车';if(brake.textContent!==action)brake.textContent=action;
    if(job)rideProgress(now);
    const libraryDist=Math.hypot(player.x-358,player.y-28),gymDist=Math.min(Math.hypot(player.x-286,player.y-205),Math.hypot(player.x-330,player.y-169));
    const visit=$id('visit'), lib=libraryDist<gymDist;
    visit.hidden=!!job||!!currentIndoorVenue||cinemaActive||!!spotCamLock||!!spotCamTransition||camMode===1||camMode===3||Math.min(libraryDist,gymDist)>18;
    if(!visit.hidden){
      visit.dataset.venue=lib?'lib':'gym';visit.textContent=lib?'进入图书馆 · 读信':'进入体育馆 · 投篮';
      $id('prompt-toast').classList.remove('show');
    }

    if(job||camMode===3||camMode===1||activePhotoSpot)$id('prompt-toast').classList.remove('show');
    if(isMobileDevice&&$id('prompt-toast').classList.contains('show'))$id('prompt-toast').textContent=isMounted?'点「下车」可步行进馆':'点「上车」继续骑行';
    if(activeNavMeta && activeNavPath.length){
      const last=activeNavPath[activeNavPath.length-1], d=Math.hypot(player.x-last[0],player.y-last[1]);
      if(d<6&&activeNavMeta.startName==='当前位置'&&camMode!==1&&camMode!==3){
        showActionToast('已到达'+activeNavMeta.endName);clearNavRoute();clearBuildingHighlight();
      }else refreshDirections()
    }

  }
  function onBlur(){
    release();
    if((job||loop727.onboard)&&!inPause())pauseRide();
  }
  window.addEventListener('blur',onBlur);
  document.addEventListener('visibilitychange',()=>{validPreviousFrame=false;cinemaPrevMs=null;lastT=performance.now();if(document.hidden)onBlur();});
  document.addEventListener('keydown',e=>{
    const k=e.code;
    const stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
    if(groundObservation){
      const s=groundObservation;
      if(k==='Escape'){stop();closeGroundLook();return;}
      if(k==='ArrowLeft'||k==='ArrowRight'){stop();if(!e.repeat)showGroundAngle(s.index+(k==='ArrowRight'?1:-1));return;}
      const focusables=Array.from($id('ground-observe').querySelectorAll('button'));
      if(k==='Tab'){
        const index=focusables.indexOf(document.activeElement);
        stop();focusables[(index+(e.shiftKey?-1:1)+focusables.length)%focusables.length].focus({preventScroll:true});
        return;
      }
      if((k==='Space'||k==='Enter')&&focusables.includes(document.activeElement))return;
      stop();return;
    }
    if(coverEl.classList.contains('entering')){stop();return}
    if(loop727.onboard&&!inPause()){if(!e.repeat)loop727.key(k);stop();return}
    if(pressStart()){
      if(e.target.closest?.('#bag-home'))return;
      if(k==='Enter'&&document.activeElement.tagName!=='BUTTON'){stop();startJourney()}else e.stopImmediatePropagation();
      return;
    }
    if(inPause()){
      if(k==='Escape'){stop();resume()}else e.stopImmediatePropagation();
      return;
    }
    if($id('letter-modal').classList.contains('show')){if(k==='Escape')closeLetterModal();stop();return}
    if(cinemaActive){if(['KeyP','Escape'].includes(k))toggleCinemaTour(false);stop();return}
    if(doorTransit){stop();if(k==='Escape'&&!e.repeat){endCarDoor(true);pauseRide();}return;}
    if(k==='Escape'){
      stop();
      if(uiHidden){document.body.classList.remove('hud-hidden');uiHidden=false}
      else if(panel)closePanels();
      else if(spotCamLock||spotCamTransition)clearPhotoSpotCamera();
      else if(selectedBuilding)clearBuildingHighlight();
      else pauseRide();
      return;
    }
    if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    if(k==='KeyE'&&!$id('cast10').hidden&&!$id('outdoor10').hidden){
      stop();if(!e.repeat)cast10();return;
    }
    if(job?.r.bag&&k==='KeyE'){stop();if(!e.repeat)bagDeliver();return;}
    if(job?.r.rain&&k==='KeyE'){stop();if(!e.repeat)rainDo();return;}
    if(job?.r.spring&&k==='KeyE'){stop();if(!e.repeat)springAction();return;}
    if(job&&['KeyR','KeyG','KeyP','KeyF','Digit1','Digit2','Digit3','Digit4','KeyH'].includes(k)){stop();return}
    if(k==='KeyM'){stop();openPanel('atlas-btn');return}
    if(k==='KeyO'&&!e.repeat&&selectedBuilding&&GROUND_LOOKS[selectedBuilding.id]&&!job){stop();openGroundLook($id('bic-observe'));return;}
    if(k==='KeyH')closePanels();
    if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
    if(e.repeat&&['KeyX','KeyF','KeyP','KeyV','KeyH','Backspace','KeyB','KeyR'].includes(k))stop();
  },true);
  $id('t-mount').addEventListener('pointerdown',e=>{if(camMode===3){keys.ShiftLeft=true;e.target.setPointerCapture(e.pointerId)}});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])$id('t-mount').addEventListener(type,()=>keys.ShiftLeft=false);
  document.addEventListener('click',e=>{
    if(!e.target.closest('#ground-observe,#bic-observe,#go-close')&&e.target.closest('button')&&document.activeElement.tagName==='BUTTON')document.activeElement.blur();
  });
  refreshCover();closePanels();

  $id('import-view').onclick=()=>{
    const v=prompt('粘贴另一位同学复制的视角码');
    if(!v)return;
    const hash=v.trim().split('#').pop();
    if(hash.length>480||!applyViewFromHash(hash))showActionToast('无法识别此视角码');
    else closePanels();
  };
  updateAtmosphere();
  updatePovButton();
  const qp = new URLSearchParams(window.location.search);
  // Removed cover journeys do not reopen from older URLs. Their records are deliberately untouched.
  if(['lake','books'].includes(qp.get('tour')||qp.get('journey')||qp.get('route')))journey='free';
  const paints10=[
    ['赤霞红','#bd1d24'],['月光银','#d3d6db'],['松石青','#18817e'],
    ['靛海蓝','#164ea0'],['暮金橙','#ee8621'],['曜石黑','#242735']
  ];
  const options10={coat:THREE.MathUtils.clamp(parseInt(getLocal('coat10'))||0,0,5),beam:0,hazard:false};
  function paint10(i,save){
    options10.coat=i;
    if(save)putLocal('coat10',String(i));
    $id('finish10').textContent=paints10[i][0];
    Array.from($id('palette10').children).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    if(activeVehicle.userData.paint)activeVehicle.userData.paint.color.set(paints10[i][1]).convertSRGBToLinear();
  }
  for(const [i,[title,coat]] of paints10.entries()){
    const b=document.createElement('button');b.title=title;b.type='button';b.setAttribute('aria-label',title);
    b.style.setProperty('--coat',coat);b.onclick=()=>paint10(i,true);$id('palette10').append(b);
  }
  paint10(options10.coat,false);
  $id('lights10').onclick=()=>{
    const mode=options10.beam=(options10.beam+1)%4;
    const label=['自动','近光','远光','关闭'][mode];
    $id('lights10').textContent='车灯 · '+label+' L';showActionToast('车灯 · '+label,1250);
  };
  $id('hazard10').onclick=()=>{
    const on=options10.hazard=!options10.hazard;
    $id('hazard10').setAttribute('aria-pressed',String(on));
    $id('hazard10').textContent='双闪 · '+(on?'开':'关')+' Z';showActionToast('双闪已'+(on?'开启':'关闭'),1250);
  };
  function motors10(){
    const ud=activeVehicle.userData,lights=M.roadPuddleUniforms;
    if(ud.type!=='sport'||!activeVehicle.visible||!isMounted||camMode!==4||cinemaActive||loop727.onboard||doorTransit){
      lights.uBeam10.value.w=0;return;
    }
    if(ud.finish10!==options10.coat){
      ud.finish10=options10.coat;ud.paint.color.set(paints10[ud.finish10][1]).convertSRGBToLinear();
    }
    ud.hazards10=options10.hazard;
    const {x,z}=activeVehicle.position,yaw=activeVehicle.rotation.y,m=options10.beam;
    const dark=THREE.MathUtils.smoothstep(lastAtmoSnapshot.nightMix,0,.63);
    const intensity=m===0?Math.max(dark,currentWeather==='clear'?0:.61):m===3?0:m===1?.93:1.36;
    ud.beam10=intensity;
    lights.uAxle10.value.set(x,z,-Math.sin(yaw),-Math.cos(yaw));
    lights.uBeam10.value.set(intensity,m===2?1:0,ud.carBrake.emissiveIntensity>.5?.53:.055*dark,.43+.57*dark);
  }
  const life10={clock:false,weather:false,tick:0,age:0,next:90};
  function toggleLife10(k,enabled){
    const b=$id(k==='clock'?'clock10':'sky10');
    life10[k]=enabled;
    b.setAttribute('aria-pressed',String(enabled));b.textContent=(k==='clock'?'时光流动':'天气变化')+' · '+(enabled?'开':'关');
    if(k==='clock'&&enabled&&currentHour>=23){currentHour=7.5;$id('time-slider').value=currentHour;updateAtmosphere();}
    if(k==='weather')life10.age=0;
  }
  $id('clock10').onclick=()=>toggleLife10('clock',!life10.clock);
  $id('sky10').onclick=()=>toggleLife10('weather',!life10.weather);
  function flow10(dt){
    if(job||cinemaActive||activePhotoSpot||spotCamLock||spotCamTransition||doorTransit||loop727.onboard||groundObservation||recordSize)return;
    if(life10.clock){
      life10.tick+=dt;
      if(life10.tick>=1){
        life10.tick-=1;currentHour=Math.min(23,(Math.round(currentHour*60)+1)/60);
        $id('time-slider').value=currentHour;updateAtmosphere();
        if(currentHour>=23){toggleLife10('clock',false);showActionToast('夜深了 · 再次开启时光流动，从清晨出发');}
      }
    }
    if(life10.weather){
      life10.age+=dt;
      if(life10.age>life10.next){
        life10.age=0;life10.next=78+Math.random()*79;
        const next=currentWeather==='rain'?'mist':currentWeather==='mist'?'clear':currentHour<8.5?'mist':'rain';
        setWeather(next);showActionToast({rain:'开始下雨了，路面会变滑',mist:'薄雾漫过校园',clear:'云开了，天气转晴'}[next]);
      }
    }
  }
  // The two straight segments and semicircular bends share the painted lane centres.
  const outing10={progress:0,best:+getLocal('oval.best10')||0,laps:0,time:0,last:null,active:false};
  const fishing10={state:0,age:0,wait:0,fish:'',count:+getLocal('xuehai.catch10')||0,x:0,y:0};
  const fmt10=sec=>Math.floor(sec/60)+'′'+String(Math.floor(sec)%60).padStart(2,'0')+'″'+Math.floor(sec*10)%10;
  function track10(x,y){
    const h=84.4,r=37.175,H=h+Math.PI*r,dx=x-226,dy=y-163;
    const offset=Math.max(0,Math.abs(dy)-h/2),radius=Math.hypot(dx,offset);
    if(radius<36.27||radius>44.9)return null;
    let s=dx>=0?dy+h/2:H+h/2-dy;
    if(dy>h/2)s=h+r*Math.atan2(offset,dx);
    else if(dy< -h/2)s=H+h+r*Math.atan2(offset,-dx);
    return s/(2*H);
  }
  function trackTime10(progress,dt){
    const l=outing10;
    let delta=l.last===null?0:progress-l.last;delta-=Math.round(delta);
    if(Math.abs(delta)>.004){l.time=l.progress=delta=0;l.active=false;}
    if(Math.abs(delta)>.000001)l.active=true;
    l.last=progress;
    if(l.active){l.time+=dt;l.progress+=delta;}
    if(Math.abs(l.progress)>=.99995){
      const save=!l.best||l.time<l.best;
      if(save&&l.time>0){l.best=l.time;putLocal('oval.best10',String(l.best));}
      l.laps++;showActionToast((save?'个人最佳':'完成一圈')+'　'+fmt10(l.time),3200);
      l.progress-=Math.sign(l.progress);l.time=0;l.active=false;
    }
    const m=Math.floor(Math.abs(l.progress)*400);
    const title10='田径场　'+m+' / 400 m　'+fmt10(l.time);
    if($id('venue10').textContent===title10)return;
    $id('venue10').textContent=title10;
    $id('note10').textContent='按内圈折算 · 已跑 '+l.laps+' 圈　'+(l.best?'最佳 '+fmt10(l.best):'沿跑道前进，自动计时');
  }
  const tackle10 = createFishingRod({ scene, camera, player, walkRig, walkerArms });

  function fishPlace10(){
    return camMode===2&&!isMounted&&player.x>=532&&player.x<=545.7&&Math.abs(player.y+56)<(player.x<536?1.47:4.54)&&!job&&!loop727.onboard&&!doorTransit&&!cinemaActive&&!activePhotoSpot;
  }
  function cast10(){
    if(!fishPlace10())return;
    const f=fishing10;
    if(!f.state){
      release();closePanels();f.state=1;f.x=player.x;f.y=player.y;
      f.side=player.y>=-56?1:-1;
      if(player.x<535)f.side=1;
      player.yaw=Math.atan2(-Math.max(0,536.2-f.x),7*f.side);
      walkCameraYaw=player.yaw;orbit9=0;resetWalkGait();
      f.age=0;f.wait=1.92+Math.random()*(currentWeather==='rain'?2.36:4.01);
    }else{
      if(f.state===2){
        const n=Math.random();
        f.fish=n<(currentHour>17?.30:.12)?'锦鲤':n<.56?'鲫鱼':'草鱼';
        f.count++;putLocal('xuehai.catch10',String(f.count));
        showActionToast('钓到'+f.fish+' · 已放回学海湖',2800);
      }else showActionToast('收竿早了，等浮漂下沉再试',2200);
      f.state=0;tackle10(null);
    }
  }
  $id('cast10').onclick=cast10;
  function leisure10(dt,t){
    const f=fishing10,l=outing10,card=$id('outdoor10'),btn=$id('cast10');
    const play=camMode===2&&!job&&!isMounted&&!cinemaActive&&!loop727.onboard&&!doorTransit&&!activePhotoSpot&&!groundObservation&&!spotCamLock&&!spotCamTransition&&!panel;
    const pos=play?track10(player.x,player.y):null;
    const pier=play&&fishPlace10();
    if(pos===null){l.last=null;l.time=l.progress=0;l.active=false;}
    if(!pier||Math.hypot(player.x-f.x,player.y-f.y)>.34||Math.abs(player.vz)>.1)f.state=0;
    if(f.state){
      f.age+=dt;
      if(f.age>=f.wait+1.65){f.state=0;showActionToast('鱼游走了，可以再抛一次',1900);}
      else if(f.age>=f.wait)f.state=2;
    }
    tackle10(f.state?f:null,t);
    card.hidden=!pier&&pos===null;btn.hidden=!pier;
    if(card.hidden)return;
    if(pier){
      btn.classList.toggle('bite10',f.state===2);
      const label10=['抛竿 E','收线 E','提竿 E'][f.state];
      if(btn.textContent===label10&&$id('venue10').textContent.startsWith('学海湖')&&f.state===0)return;
      btn.textContent=label10;
      $id('venue10').textContent=['学海湖 · 垂钓','留意浮漂','咬钩了，快提竿！'][f.state];
      $id('note10').textContent=f.state?'走动可收竿 · 等浮漂下沉':'已放流 '+f.count+' 尾'+(f.fish?'　上次钓到'+f.fish:'');
    }else trackTime10(pos,dt);
  }
  const fabrics10=[['松绿',0x236454],['月白',0xd7d8cb],['靛蓝',0x2e5286],['枣红',0x963841],['炭灰',0x393c42]];
  const fabricBuffer10=courier8.mesh.geometry.attributes.color,baseShades10=fabricBuffer10.array.slice();
  let outfit10=THREE.MathUtils.clamp(parseInt(getLocal('outfit10'))||0,0,4);
  function changeOutfit10(){
    const [label,tint]=fabrics10[outfit10],col=new THREE.Color(tint).convertSRGBToLinear();
    const buf=fabricBuffer10.array;
    for(let j=0;j<buf.length;j+=fabricBuffer10.itemSize){
      const a=baseShades10[j],b=baseShades10[j+1],c=baseShades10[j+2];
      if(b>1.9*a&&b>c*1.15&&c>a*1.35){
        const factor=b/33;
        buf[j]=outfit10?Math.min(255,Math.round(col.r*255*factor)):a;
        buf[j+1]=outfit10?Math.min(255,Math.round(col.g*255*factor)):b;
        buf[j+2]=outfit10?Math.min(255,Math.round(col.b*255*factor)):c;
      }
    }
    fabricBuffer10.needsUpdate=true;$id('coat10').textContent='夹克 · '+label;
  }
  changeOutfit10();
  $id('coat10').onclick=()=>{
    outfit10=(outfit10+1)%fabrics10.length;putLocal('outfit10',String(outfit10));changeOutfit10();
    showActionToast('信使夹克 · '+fabrics10[outfit10][0]+'　步行第三人称可查看',1800);
  };
  $id('rear10').onclick=()=>{
    const enabled=options10.mirror=!options10.mirror;
    $id('rear10').textContent='后视镜 · '+(enabled?'开':'关');
    $id('rear10').setAttribute('aria-pressed',String(enabled));
    showActionToast(enabled?'跑车驾驶舱后视镜已开启 · V 切换视角':'驾驶舱后视镜已关闭',2100);
  };
  const loadedVehicle=vehicleFromSaved(qp.get("veh"))??vehicleFromSaved(getLocal('vehicle.pick'));
  if(loadedVehicle&&loadedVehicle!==activeVehicle.userData.type)swapActiveVehicleType(loadedVehicle);
  if(loadedVehicle)document.querySelectorAll("#cover-vehicles .pick-btn").forEach(x=>x.classList.toggle("active",x.dataset.veh===loadedVehicle));
  updatePovButton();
  if (qp.get("season") && Object.hasOwn(SEASON_META,qp.get("season"))) setSeason(qp.get("season"));
  if (qp.get("hour")) {
    const h = parseFloat(qp.get("hour"));
    if (!isNaN(h)) { currentHour = Math.max(7.5, Math.min(23.0, h)); document.getElementById("time-slider").value = currentHour; updateAtmosphere(); }
  }
  if (qp.get("loc")) {
    const found = DATA.landmarks.find(l => l.id === qp.get("loc"));
    if (found) teleportTo(found);
  }
  if (qp.get("pov") === "fpv") toggleRidingPov("fpv");
  if (qp.get("autostart") === "1") {
    const cv = document.getElementById("cover");
    cv.classList.add("hidden");
    cv.style.display = "none";
  }
  window.__campusState = () => ({
    x: player.x, y: player.y, z: player.z, yaw: player.yaw, speed: player.speed,
    pov: ridingPov, mode: camMode, veh: activeVehicle.userData.type,
    sunTarget: sunLight.target.position.toArray(),
    walkView:camMode===2?walkPov:null,walkEffective:camMode===2?walkEffective:null,
    walkArm:camMode===2?walkArm:0,walkAvatar:walkRig.visible,walkStride,
    gait:camMode===2&&!doorTransit?{pace:gait.pace,swing:gait.swing?.leg??null,drive:walkDrive,pelvis:walkerSpine.position.toArray(),arm:gait.arm.slice(),feet:gait.trace}:null,
    cameraPosition:camera.position.toArray(),cameraQuaternion:camera.quaternion.toArray(),cameraFov:camera.fov,
    walkingVelocity:camMode===2?walkDrive:null,
    sportDrive:camMode===4&&activeVehicle.userData.type==='sport'?{
      kmh:Math.hypot(player.vx,player.vy)*3.6,boost:sportBoosting,
      visual:activeVehicle.position.toArray(),yaw:activeVehicle.rotation.y,
      impacts:sportImpactCount,roll:chaseSmoothRoll,blur:rideMotionBlur
    }:null,
    spotCameraMoving:!!spotCamTransition,
    groundLook:groundObservation?{
      id:groundObservation.building.id,angle:groundObservation.views[groundObservation.index].key,
      choices:groundObservation.views.map(v=>({key:v.key,eye:v.eye,rays:v.rays})),
      eye:groundObservation.camera.position.toArray(),fov:groundObservation.camera.fov
    }:null,
    observationEnvironment:{season:currentSeason,weather:currentWeather,hour:currentHour},
    parking:parkLive()&&parkAssist,parkingReading:parkAssist?[...parkReading]:[],
    carPosition:[activeVehicle.position.x,-activeVehicle.position.z],
    door:doorTransit?{phase:doorTransit.phase,progress:doorTransit.time/doorTransit.duration,angle:doorTransit.angle,side:doorTransit.side,enter:doorTransit.in,reduced:doorTransit.short}:null,
    doorAngles:activeVehicle.userData.carDoors?.map(d=>d.rotation.y)??[],
    doorAvatar:doorTransit?walkRig.position.toArray():null,
    springStage:job?.r.spring?springStop()[3]:null,
    springTarget:job?.r.spring?job.r.points[job.cursor].slice(0,2):null,
    rainStage:job?.r.rain?job.rain.stage:null,
    rainBranch:job?.r.rain?job.rain.branch:null,
    rainTarget:job?.r.rain?job.rain.path[job.rain.index].slice(0,2):null,
    bagOrder:job?.r.bag?[...bagMemory.done]:null,
    bagCurrent:job?.r.bag?bagMemory.target:null,
    bagWaypoint:job?.r.bag?job.bag.path[job.bag.index]?.slice():null,
  });
  window.__setCampusPose = (x, y, yaw, spd = 0) => {
    clearPhotoSpotCamera();
    player.x = x; player.y = y; player.z = 0; player.yaw = yaw; player.speed = spd;
    if(camMode===2)resetWalkGait();
    if (isMounted) {
      activeVehicle.position.set(x, 0, -y);
      activeVehicle.rotation.set(0, yaw, 0);
    }
    updateSunShadowFollow();
    snapCameraBehindPlayer();
  };
  snapCameraBehindPlayer();
  applyViewFromHash(window.location.hash);
  performance.mark("campus:ready");
  refreshCover();
  if(!pressStart())updateAtmosphere();
  requestAnimationFrame(animate);
}
