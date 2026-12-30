import * as THREE from 'three';

import { createWeapons } from './gameplay/weapons.js';
import { createStructures } from './world/structures.js';
import { installKeyboard } from './core/input.js';
import { installPointerControls } from './core/pointer.js';
import { createSession, relocatePlayer, stopHorizontal } from './core/state.js';

import DATA from './data/campus.json';
import { CAMPUS_BUILDINGS, GROUND_LOOKS } from './data/guide.js';

import { buildCampus } from './world/campus.js';
import { createElevation } from './world/elevation.js';
import { pointInPoly2D, distToPolyEdge } from './world/geometry.js';
import { mountAll, loadCourier8 } from './world/glb.js';
import { createGrass } from './world/grass.js';
import { createLightsAndPaths } from './world/lights.js';
import * as MOD from './world/models.js';
import { createStreets } from './world/streets.js';
import { createTerrain } from './world/terrain.js';
import { buildVegetation } from './world/vegetation.js';

import { createAtmosphere, SEASON_META } from './rendering/atmosphere.js';
import { batchCampus } from './rendering/batching.js';
import { createEconomyMaterials } from './rendering/economy.js';
import * as TEX from './rendering/materials.js';
import { mergeSolidVertexColored, mergeVehicleGeometry } from './rendering/merge.js';
import { createPostFx } from './rendering/postFx.js';
import { filmTier, chooseInitialQuality } from './rendering/quality.js';
import { createQualitySettings } from './rendering/qualitySettings.js';
import { createReflections } from './rendering/reflections.js';
import { installShaders } from './rendering/shaders.js';
import { createVehicleRenderer } from './rendering/vehicles.js';
import { createVisibility } from './rendering/visibility.js';
import { createSkidMarks, createWheelWake } from './rendering/wheelEffects.js';

import { createAudio } from './systems/audio.js';
import { createCameraCollision } from './systems/camera.js';
import { createCarDoorAnimation } from './systems/carDoor.js';
import { createContacts } from './systems/contacts.js';
import { createCrashes } from './systems/crashes.js';
import { createCyclist } from './systems/cyclist.js';
import { createParking, parkBoxDepth, PARK_MAX } from './systems/parking.js';
import { indexBuildings, indexTrees } from './systems/spatial.js';
import { createTraffic } from './systems/traffic.js';
import { createTravelView } from './systems/travelView.js';
import { createTravelControls } from './core/travel.js';
import { createVehiclePhysics, FIXED_DT } from './systems/vehiclePhysics.js';
import { createWalking } from './systems/walking.js';
import { createWeather } from './systems/weather.js';

import { createBasketball } from './gameplay/basketball.js';
import { createBus } from './gameplay/bus.js';
import { steerDelivery } from './gameplay/deliveryRoute.js';
import { createDroneTour } from './gameplay/drone.js';
import { createMissions } from './gameplay/missions.js';
import { createNavigation } from './gameplay/navigation.js';
import { createOutdoorActivities } from './gameplay/outdoors.js';
import { createPhotography, formatHourLabel } from './gameplay/photography.js';
import { createStamps } from './gameplay/stamps.js';

import { createCover } from './ui/cover.js';
import { createIndoorUI } from './ui/indoor.js';
import { createMinimap } from './ui/minimap.js';
import { createPanels } from './ui/panels.js';
import { createFrameMonitor } from './ui/performance.js';
import { createRideStatus } from './ui/rideStatus.js';

const vehicleTypes = ['sport', 'yellow', 'scooter'];

export async function startGame(models, stage) {
  // Read changing values at use time. Systems register callbacks during
  // construction, before later systems (such as the bus) are initialized.
  const runtime = {
    ...createSession(),
    get renderer() { return renderer; },
    get lastMainSceneDrawCalls() { return lastMainSceneDrawCalls; }, set lastMainSceneDrawCalls(value) { lastMainSceneDrawCalls = value; },
    get lastMainSceneTriangles() { return lastMainSceneTriangles; }, set lastMainSceneTriangles(value) { lastMainSceneTriangles = value; },
    get skyDome() { return skyDome; },
    get filmTier() { return filmTier; },
    get currentQuality() { return quality.tier; },
    get clearWater5() { return clearWater5; },
    get windFlagsMesh() { return windFlagsMesh; },
    get glowSprites() { return glowSprites; },
    get glowPoints() { return glowPoints; },
    get pedestrianContacts() { return pedestrianContacts; },
    get parkedVehicles() { return parkedVehicles; },
    get parkedTypeIMs() { return parkedTypeIMs; },
    get staticContactList() { return staticContactList; },
    get CS_DYNAMIC_OFFSET() { return CS_DYNAMIC_OFFSET; },
    get contactShadowIM() { return contactShadowIM; },
    get player() { return player; },
    get activeVehicle() { return activeVehicle; },
    get boostHeld() { return keys.ShiftLeft || keys.ShiftRight; },
    get parkNear() { return parkNear; }, set parkNear(value) { parkNear = value; },
    get doorTransit() { return doorTransit; },
    get loop727() { return loop727; },
    get ambientOn() { return ambientOn; },
    get wingbeat5() { return wingbeat5; },
    get bellTimer() { return bellTimer; },
    get _csDummy() { return _csDummy; },
    get walkRig() { return walkRig; },
    get gait() { return gait; },
    get isDrifting() { return vehiclePhysics.isDrifting; },
    get driftSlipLat() { return vehiclePhysics.driftSlipLat; },
    get lastAtmoSnapshot() { return atmosphere.snapshot; },
    get options10() { return options10; },
    get audioCtx() { return audioCtx; }, set audioCtx(value) { audioCtx = value; },
    get previewScale() { return quality.scale; },
    get pedalPhase() { return vehiclePhysics.pedalPhase; },
  };

  const $id=id=>document.getElementById(id);
  const coverEl=$id('cover'), modal=$id('pause-screen'), atlas=$id('atlas');
  const routeEl = $id('delivery');
  const pressStart=()=>!coverEl.classList.contains('hidden'),inPause=()=>!modal.hidden;

  const streets61 = createStreets({ DATA });
  const { isOnPavedRoad, pavedSegments: allRoadSegments } = streets61;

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
  catch{
    document.getElementById('load-note').textContent='无法启动 3D 画面。请用启用硬件加速的 Edge、Chrome 或 Safari 打开。';
    const bt=document.getElementById('btn-start');bt.disabled=false;bt.firstElementChild.textContent='重新尝试';bt.onclick=()=>location.reload();
    return;
  }

  let validPreviousFrame = false, contextLosses = 0, contextUnavailable = false;
  Object.assign(renderer.domElement.style,{width:'100%',height:'100%'});
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    contextLosses++;
    contextUnavailable = true;
    validPreviousFrame = false;
    const toast = $id('action-toast');
    toast.textContent='图形资源不足，正在尝试恢复画面。若没有恢复，请重新打开文件。';
    toast.classList.add('show');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextUnavailable = false;
    applyQualityTier('low', true);
    showActionToast('已恢复至流畅画质');
  });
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
  function scheduleReflection(zenith,sky,sun,ground,dir,night){
    clearTimeout(pendingEnv10);
    const fixed=dir.clone();
    if(!envRT)return refreshEnvReflection(zenith,sky,sun,ground,fixed,night);
    pendingEnv10=setTimeout(()=>{if(!renderer.getContext().isContextLost())refreshEnvReflection(zenith,sky,sun,ground,fixed,night)},235);
  }
  function refreshEnvReflection(zenithHex, skyHex, sunGlowHex, groundHex, sunDir, nightMix) {
    if (quality.tier === 'low') return;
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
      sunCascades[i].light.visible = quality.tier !== 'low' || i === 0;
      sunCascades[i].light.intensity = totalIntensity * (quality.tier === 'low' ? 1 : [.67,.24,.09][i]);
      sunCascades[i].light.color.setHex(colorHex);
    }
  }

  const quality = createQualitySettings({
    renderer, camera, economyOption, device, applyPreset, showActionToast,
  }, runtime);
  const { applyRenderSize, resetPreviewScale, applyQualityTier, frameLimit } = quality;

  let _actionToastTimer = null;
  function showActionToast(msg, ms = 2400) {
    const el = document.getElementById("action-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (_actionToastTimer) clearTimeout(_actionToastTimer);
    _actionToastTimer = setTimeout(() => el.classList.remove("show"), ms);
  }

  function applyPreset(tier, cfg) {
    const economy = tier === 'low';
    useEconomyMaterials(economy);
    skyDome.uniforms.uEconomy.value = economy;
    renderer.shadowMap.enabled = !economy;
    if (economy) {
      clearTimeout(pendingEnv10);
      scene.environment = null;
      envRT?.dispose();
      envRT = null;
      pmremGen?.dispose();
      pmremGen = null;
    }

    renderer.shadowMap.type=tier==="low"?THREE.BasicShadowMap:THREE.PCFSoftShadowMap;
    renderer.shadowMap.needsUpdate=true;
    if (M.imUniforms) M.imUniforms.uImEnabled.value = (tier === 'low') ? 0.0 : 1.0;
    grass.setQuality(tier);
    if (economy) wake.clearWakePool();
    if (M.indoorReflUniforms) {
      M.indoorReflUniforms.uIndoorReflQuality.value = filmTier(tier) ? 1.0 : (tier === 'medium' ? 0.5 : 0.25);
    }
    if (M.vegUniforms) {
      M.vegUniforms.uVegWindAmp.value = tier === 'low' ? 0.35 : (tier === 'medium' ? 0.82 : 1.0);
      M.vegUniforms.uVegSSS.value     = tier === 'low' ? 0.55 : (tier === 'medium' ? 0.88 : 1.0);
    }
    if (!filmTier(tier)) postFx.disposeRTs();
    sunCascades.forEach((c, idx) => {
      const sz = cfg.csmSizes[idx];
      if (sz <= 0) {
        c.light.castShadow = false;
        c.light.shadow.map?.dispose();
        c.light.shadow.map = null;
        shadowCache[idx] = {};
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

    updateAtmosphere();
  }

  const _shDir = new THREE.Vector3();
  const _shRight = new THREE.Vector3();
  const _shUp = new THREE.Vector3();
  const _shWorldUp = new THREE.Vector3(0, 1, 0);
  const _shAltUp = new THREE.Vector3(0, 0, 1);
  const _shCamFwd = new THREE.Vector3();
  const _shOff = new THREE.Vector3();
  const shadowCache=[{},{},{}];
  function refresh9(i,light,view,focus,x,y,dir,fwd){
    const layer=light.shadow;
    if (!light.castShadow) return i === 0;
    // Keep the closest moving shadows at full rate on the cinematic tiers.
    if (i === 0 && filmTier(quality.tier)) {
      layer.autoUpdate = true;
      return true;
    }
    const last=shadowCache[i],now=performance.now();
    const stamp=[quality.tier,runtime.currentWeather,runtime.currentSeason,layer.mapSize.x].join('/');
    const interval = i === 0 ? (quality.tier === 'low' ? 48 : 32) : (i === 1 ? 76 : 208);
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
    const roaming=runtime.cinemaActive||runtime.camMode===3||document.body.classList.contains("on727");
    const focus=observationFocus||runtime.spotCamLock?.look||runtime.spotCamTransition?.l1||(roaming?view.position:null);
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
  const M = await TEX.createCampusMaterials(stage, renderer.capabilities);
  const batcher = MOD.createInstancedBatcher();
  // Site registration: Google satellite imagery. Local (260,-98) at the plaza medallion.
  // X east, Y north in metres. Building names are project aliases, acquisition date unavailable.
  // Asset authoring coordinates below are converted with surveyBlock before static batching.

  await stage('campus', '正在搭建校园…');
  const colliders = [];
  const { addBox, addContactAO, addCyl, makeSignPlane, worldGrp, ridge8 } = createTerrain({ DATA, streets61, scene, M, colliders });

  const { getGroundHeight: terrain, findSpeedBumpHit } = createElevation(streets61, (x, y) => bank6.height(x, y));
  function getGroundHeight(x,y) {
    return runtime.weapons ? runtime.weapons.height(x,y) : terrain(x,y);
  }
  const crash12 = createCrashes({ streets61, scene, getGroundHeight, mergeSolidVertexColored }, runtime);

  const bldGrp = new THREE.Group();
  scene.add(bldGrp);
  const minimapBuildings=[], surveyMatrices={};
  const structures = runtime.structures = createStructures(bldGrp, colliders, batcher, minimapBuildings);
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
    structures, worldGrp, ridge8, crash12, bldGrp, minimapBuildings, DORM_BLDG_RECORDS, surveyBlock,
    pointInPoly2D, distToPolyEdge, mergeSolidVertexColored,
  });
  const buildingsAt = indexBuildings(colliders);

  // === Aesthetic Upgrade: Weather System (Clear / Rain + Wet Reflective Roads / Morning Lake Mist) ===
  const { setWeather, updateWeatherEffects, rainLines, mistSprites } = createWeather({
    scene, camera, skyDome, M, worldGrp,
    syncCloudShadowUniforms: () => atmosphere.syncCloudShadowUniforms(),
    updateAtmosphere: () => updateAtmosphere(),
  }, runtime);
  const {
    STAMPS, awardStamp, checkProximityStamps, renderStampPopover,
    updateFireworks, launchFireworksShow, stats: stampStats,
  } = createStamps({ worldGrp, showActionToast, putLocal, refreshStamps }, runtime);

  window.__setWeather = (m) => setWeather(m);
  window.__launchFireworks = () => launchFireworksShow();
  window.__aestheticStats = () => ({
    weather: runtime.currentWeather,
    hasEnvMap: Boolean(scene.environment),
    microPropCount,
    rainVisible: rainLines.visible,
    mistCount: mistSprites.length,
    stampsDone: Object.values(STAMPS).filter(s => s.done).length,
    ...stampStats(),
  });

  // Hybrid GLB + Baked-AO Hero Landmarks (South Gate, Rotunda, Gymnasium, Xuehai Pavilion)
  await stage('models', '正在布置地标和行人…');
  mountAll(bldGrp, surveyMatrices, models, structures);

  // === Direction 2: Dusk/Night Warm Glow Sprites + Strolling Campus NPCs + Xuehai Koi ===

  const {
    glowSprites, glowPointsMat, glowPoints, godRayDefs, godRayMat, godRayIM, getGodRayStrength,
    updateGodRaysOrient, koiList, npcList, footways5,
  } = createLightsAndPaths({ DATA, streets61, isMobileDevice, worldGrp, hitsCollider });

  const parking = createParking({
    buildingsAt, lakePts, getGroundHeight, hitsCollider, trafficDepth,
    // Contact callbacks are registered before vegetation is built.
    get treesAt() { return treesAt; },
    get rails() { return camRailObstacles; },
  }, runtime);
  const { parkNeighbourhood, parkObstacleDepth, parkCarDepth, parkRange, parkExit, parkReentry } = parking;

  const pedestrianContacts = createContacts({ npcList, getGroundHeight, parkNeighbourhood, parkObstacleDepth }, runtime);

  const nearbyCars=[];
  function trafficDepth(x,y,r,z){
    let depth=0;
    if(runtime.job||z>2||loop727.onboard)return 0;
    for(const c of nearbyCars){if(c.item12?.status)continue;
      if(Math.abs(x-c.cx)>2.45+r||Math.abs(y-c.cy)>2.45+r)continue;
      depth=Math.max(depth,parkBoxDepth(x,y,r,c.cx,c.cy,.9,1.88,c.cs,c.sn));
    }
    return depth;
  }
  function isWalkBlocked(x,y,z){
    if(hitsCollider(x,y,z))return true;
    const object=activeVehicle;
    const distance=(px,py)=>{
      let depth=Math.max(trafficDepth(px,py,.265,z),pedestrianContacts.depths(px,py,z));
      if(z<object.position.y+1.31&&object.visible&&object.userData.type==='sport'){
        const yaw=object.rotation.y;
        depth=Math.max(depth,parkBoxDepth(px,py,.246,object.position.x,-object.position.z,.879,1.78,Math.cos(yaw),Math.sin(yaw)));
      }
      return depth;
    };
    const d=distance(x,y);
    return d>.002&&d>=distance(player.x,player.y)-.0001;
  }
  const updateTraffic = createTraffic({
    camera, filmTier, worldGrp, crash12, bank6, npcList, footways5, pedestrianContacts, nearbyCars,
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

    updateTraffic(nowSec,dt);
  }
  // === Direction 2: Web Audio Procedural Spatial Ambient Soundscape ===
  // Five spatial buses share one generated noise buffer. The user's sound switch
  // is opt-in. No microphone, network, samples or independent event timers.
  let ambientOn=false,ambientSound=null;
  const shouldMute=()=>document.hidden||pressStart()||inPause()||$id('letter-modal').classList.contains('show');
  function toggleAmbientAudio(forceState=null){
    const next=forceState===null?!ambientOn:!!forceState;
    if(ambientOn===next)return;
    try{
      if(next){
        if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
        if(audioCtx.state==='suspended')audioCtx.resume();
        ambientSound=startAudio(audioCtx);ambientOn=true;
      }else{
        ambientOn=false;ambientSound?.close();ambientSound=null;
      }
    }catch(e){ambientOn=false;ambientSound=null;showActionToast('当前设备暂时无法播放环境音')}
    for(const id of ['sound5','btn-ambient']){
      const btn=document.getElementById(id);if(!btn)continue;
      btn.classList.toggle('active',ambientOn);btn.setAttribute('aria-pressed',String(ambientOn));
      btn.textContent=ambientOn?'环境音 · 开':'环境音 · 关'
    }
  }
  const startAudio = createAudio({ shouldMute, getGroundHeight }, runtime);

  const updateAudio=dt=>ambientSound?.tick(dt),wingbeat5=()=>ambientSound?.wing();
  window.__sound5=()=>ambientSound?.info()||{muted:true,activeNodes:0};

  const panels = createPanels({
    $id, modal, atlas, pressStart, inPause, drawMinimap: () => minimap.draw(), parkUi, release, renderer,
  }, runtime);
  const { openPanel, closePanels, paper } = panels;
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const drone = createDroneTour({
    renderer, camera, motionPreference, applyRenderSize, resetPreviewScale, showActionToast, release, closePanels,
  }, runtime);
  const { toggleCinemaTour, updateCinemaCamera } = drone;

  $id('btn-ambient').onclick = $id('sound5').onclick = () => toggleAmbientAudio();
  window.__ambientStats = () => ({
    glowCount: glowSprites.length,
    npcCount: npcList.length,
    koiCount: koiList.length,
    cinemaActive: runtime.cinemaActive,
    ambientOn,
  });

  await stage('trees', '正在种植树木…');
  const {
    vegGrp, TREE_EXCLUSION_BOXES, ginkgoCanopies, cherryCanopies, camTreeObstacles,
    camRailObstacles, PARTICLE_COUNT, pGeo, pVel, pMat, particleSys,
  } = buildVegetation({
    structures, DATA, streets61, MOD, scene, M, batcher, crash12, bldGrp, minimapBuildings, DORM_BLDG_RECORDS,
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
  // Each vehicle type shares a single merged geometry across all parked instances.
  const parkedVehMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.32 });
  function buildMergedVehicleGeo(type) {
    const tmp = MOD.buildDetailedVehicle(type, M);
    tmp.updateMatrixWorld(true);
    const parts = [];
    tmp.traverse(ch => {
      if (!ch.isMesh || !ch.geometry || ch.userData.doorPane) return;
      parts.push(ch);
    });
    return mergeVehicleGeometry(parts);
  }
  const { prepareVehicle, disposeVehicle } = createVehicleRenderer({
    scene, skyDome, minimapBuildings, motionPreference, camTreeObstacles, parkedVehMat, M,
  }, runtime);

  const parkedTypeIMs = {};
  const _pvDummy = new THREE.Object3D();
  vehicleTypes.forEach(t => {
    const im = new THREE.InstancedMesh(buildMergedVehicleGeo(t), parkedVehMat, parkedSpawns.length);
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    im.count = 0;
    vehGrp.add(im);
    parkedTypeIMs[t] = im;
  });
  function syncParkedVehicleInstances(cam=null,forward=null,cos=-1) {
    vehicleTypes.forEach(t => { parkedTypeIMs[t].count = 0; });
    parkedVehicles.forEach(pv => {
      if(pv.item12?.status)return;
      if(cam){
        const u=pv.mesh.position.x-cam.x,v=pv.mesh.position.z-cam.z;
        const d=Math.hypot(u,v,cam.y),r=quality.tier==='low'?86:quality.tier==='medium'?132:170;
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
    vehicleTypes.forEach(t => {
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
  let uiHidden = false;
  let bellTimer = 0;

  const skidMarks = createSkidMarks(worldGrp);
  const { spawnSkidMark, updateSkidMarks } = skidMarks;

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
  contactShadowIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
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
  const wake = createWheelWake(worldGrp, runtime);
  const { updateWheelWake } = wake;

  const player = { x: DATA.landmarks[0].x, y: DATA.landmarks[0].y, z: 0, yaw: DATA.landmarks[0].yaw, pitch: -0.06, speed: 0, vx: 0, vy: 0, lean: 0, steer: 0, vz: 0 };
  let activeVehicle;
  function replaceActiveVehicle(type, position, yaw) {
    const next = prepareVehicle(MOD.buildDetailedVehicle(type, M));
    next.rotation.order = 'YXZ';
    next.position.copy(position);
    next.rotation.y = yaw;
    const previous = activeVehicle;
    activeVehicle = next;
    vehGrp.add(next);
    if (previous) {
      vehGrp.remove(previous);
      disposeVehicle(previous, next);
    }
  }
  replaceActiveVehicle('sport', new THREE.Vector3(player.x, 0, -player.y), 0);

  const courier8 = loadCourier8(models.courier);
  models = null;
  const standing = id => !structures.buildings.get(id).destroyed;
  function venueAt(x, y, z) {
    if (Math.abs(x - 362) < 11 && y > 38 && y < 83 && z < 5 && standing('library')) return 'library';
    if (Math.abs(x - 332) < 37 && Math.abs(y - 205) < 28 && z < 12 && standing('hero_gymnasium')) return 'gym';
    return null;
  }
  const drivingRestrictedHall = (x, y, z) => venueAt(x, y, z) !== null;
  const { resolveSafeChaseCamDist, walkMaxArm } = createCameraCollision({
    buildingsAt, treesAt, camRailObstacles, player, getGroundHeight,
  });
  const pedestrian = createWalking({
    courier8, scene, camera, player, getGroundHeight, walkMaxArm, motionPreference, hitsCollider,
    updatePovButton: () => updatePovButton(), showActionToast, clearPhotoSpotCamera: () => clearPhotoSpotCamera(),
    drivingRestrictedHall, isWalkBlocked,
  }, runtime);
  const {
    walking, walkRig, walkerArms, walkerSpine, gait, gaitAngle,
    setWalkCamera, stepWalkRig, resetWalkGait,
  } = pedestrian;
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

  document.querySelectorAll("#right-panel .s-btn").forEach(b => b.onclick = () => setSeason(b.dataset.season));
  document.getElementById("time-slider").oninput = e => { runtime.currentHour = parseFloat(e.target.value); updateAtmosphere(); };

  function swapActiveVehicleType(type) {
    runtime.parkAssist=false;
    replaceActiveVehicle(type, activeVehicle.position, activeVehicle.rotation.y);
  }

  const minimap = createMinimap({
    DATA, minimapBuildings, lakePts, structures, canvas: $id('minimap'), atlas, openPanel, teleportTo,
  }, runtime);
  const places = $id('atlas-places');
  for (const landmark of DATA.landmarks) {
    const button = document.createElement('button');
    button.className = 'lm-chip';
    button.textContent = landmark.name.replace('(可进馆)', '');
    button.onclick = () => teleportTo(landmark);
    places.append(button);
  }

  const basketball = createBasketball({ worldGrp, awardStamp, player }, runtime);
  const { bballGrp, shootState, launchBasketballShot, updateBasketball } = basketball;
  const { updateInteriorHUD, openLetterModal, closeLetterModal } = createIndoorUI({
    $id, release, awardStamp, venueAt, setIndoorViewpoint, basketball,
    leaveVenue(id) {
      teleportTo(DATA.landmarks.find(l => l.id === id));
    },
  }, runtime);

  function setIndoorViewpoint(x, y, yaw) {
    setMode(2);
    player.x = x; player.y = y; player.z = getGroundHeight(x, y); player.yaw = yaw; stopHorizontal(player);
    updateSunShadowFollow();
    snapCameraBehindPlayer();
  }

  function teleportTo(lm, { jobReset = false, chase = false } = {}) {
    if(runtime.job&&!jobReset)return;
    runtime.flyToState = null;
    closePanels();
    if (hitsCollider(lm.x, lm.y, getGroundHeight(lm.x, lm.y) + .15)) {
      const road = nearestRoad(lm.x, lm.y);
      if (road) lm = { ...lm, x: road.x, y: road.y };
    }
    clearBuildingHighlight();
    player.steer = player.lean = 0;
    vehiclePhysics.isDrifting = false;
    vehiclePhysics.resetSuspension();
    relocatePlayer(player, lm.x, lm.y, getGroundHeight(lm.x, lm.y), lm.yaw);
    const walk = drivingRestrictedHall(lm.x, lm.y, 0) || (runtime.camMode === 2 && lm.id === 'map');
    setMode(walk ? 2 : 4, { alignVehicle: false, chase });
    if (runtime.isMounted) {
      activeVehicle.position.set(player.x,player.z,-player.y);
      activeVehicle.rotation.set(0, player.yaw, 0);
    }
    minimap.resetTrail(player);
    updateSunShadowFollow();
    snapCameraBehindPlayer();
    $id('loc-title').textContent = updateInteriorHUD() || lm.name;
    bballGrp.visible = standing('hero_gymnasium') && Math.hypot(player.x - 332, player.y - 205) < 85;
  }

  // Input Handling
  const keys = {};

  const pointer = installPointerControls({
    renderer, player, walking, keys, $id, pressStart, inPause, showActionToast, playBell, setMode: mode => setMode(mode),
    changeCurrentPov: () => changeCurrentPov(), toggleMountOrSwap, resetToMainRoad, pauseRide,
    handleCanvasBuildingClick: event => guide.handleCanvasBuildingClick(event),
    clearPhotoSpotCamera: () => clearPhotoSpotCamera(),
  }, runtime);
  const { view: cameraInput } = pointer;
  function release() { pointer.release(); runtime.weapons?.release(); }

  let parkLast=-Infinity,parkNear=null,parkReading=[];
  const parkCells=[...document.querySelectorAll('[data-park]')];
  const parkBox=document.getElementById('parking-aid'),parkBtn=document.getElementById('park-toggle'),
        parkTouch=document.getElementById('t-park'),parkStatus=document.getElementById('park-status');
  const parkLive=()=>runtime.isMounted&&runtime.camMode===4&&activeVehicle.userData.type==='sport'&&!loop727.onboard
        &&!runtime.cinemaActive&&!pressStart()&&!inPause()&&!runtime.spotCamLock&&!runtime.spotCamTransition&&!doorTransit;
  const stopSport=()=>{stopHorizontal(player); player.vz = 0;vehiclePhysics.isDrifting=false;travelView.resetPhysicsClock();};
  function parkUi(now){
    const ready=parkLive(),open=ready&&runtime.parkAssist;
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
    const t=runtime.job?'任务中请用任务按钮上下车。':Math.hypot(player.vx,player.vy)>.26?'停稳后再下车。':
      !exit?'两侧太窄，挪车后再试。':
      (exit.side<0?'左侧':'右侧')+'可下车 · '+(isMobileDevice?'点「下车」':'按 F');
    if(parkStatus.textContent!==t)parkStatus.textContent=t;
  }
  function toggleParking(){
    if(!parkLive())return;
    runtime.parkAssist=!runtime.parkAssist;parkLast=-Infinity;parkUi(performance.now());
    showActionToast(runtime.parkAssist?'已挂泊车挡 · 前进或倒车时可小幅调整':'已退出泊车挡',1800);
  }
  parkBtn.onclick=parkTouch.onclick=toggleParking;

  const doorReduced=matchMedia('(prefers-reduced-motion: reduce)');
  const doorHint=document.getElementById('door-action');
  let doorTransit=null;
  function swapToParkedVehicle(pv){
    const oldPos=activeVehicle.position.clone(),oldRot=activeVehicle.rotation.y,oldType=activeVehicle.userData.type||'sport';
    replaceActiveVehicle(pv.type || 'sport', pv.mesh.position, pv.mesh.rotation.y);
    pv.item12=null;pv.mesh.position.copy(oldPos);pv.mesh.rotation.y=oldRot;pv.type=oldType;syncParkedVehicleInstances();
  }
  function doorUiPhase(text){
    if(doorHint.textContent!==text)doorHint.textContent=text;
    const act=document.getElementById('t-mount');if(act.textContent!==text)act.textContent=text;
  }
  const { doorCameraPlan, doorTakeShot, setDoorPose, poseSeatedDriver } = createCarDoorAnimation({
    parking, camera, player, getGroundHeight, resolveSafeChaseCamDist, walkMaxArm,
    drivingRestrictedHall, onPhase: doorUiPhase,
    walker: pedestrian.driver,
  });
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
    vehiclePhysics.resetSuspension(true);
    document.body.classList.add('door-transit');doorHint.hidden=false;
    document.getElementById('t-mount').setAttribute('aria-disabled','true');
    setDoorPose(s, 0, activeVehicle);
    parkUi(performance.now());
  }
  function endCarDoor(cancelled=false){
    const s=doorTransit;if(!s)return;
    for(const d of activeVehicle.userData.carDoors)d.rotation.y=0;
    doorTransit=null;doorHint.hidden=true;document.body.classList.remove('door-transit');
    document.getElementById('t-mount').removeAttribute('aria-disabled');
    release();stopSport();
    pedestrian.resetDriverPose();
    if(cancelled){
      runtime.weapons.holster();
      if(s.pv)swapToParkedVehicle(s.pv);
      Object.assign(player,s.prev);snapCameraBehindPlayer();parkUi(performance.now());return;
    }
    player.yaw=s.yaw;
    if(s.in){
      player.x=s.x;player.y=s.y;player.z=s.z;setMode(4, { alignVehicle: false });
      runtime.chaseSafeArmDist=resolveSafeChaseCamDist(s.x,s.y,s.z,s.yaw,cameraInput.chaseCamDist,s.z+1.89+cameraInput.chaseCamDist*.12);
      runtime.chaseSmoothFov=54;
      if(s.short)snapCameraBehindPlayer();
    }else{
      player.x=s.post.x;player.y=s.post.y;player.z=s.post.z;player.pitch=-.08;
      setMode(2);setWalkCamera(0,true);stepWalkRig(0,0,0);
      showActionToast(s.side<0?'已从左侧下车':'左侧被挡，已从右侧下车');
    }
    parkUi(performance.now());
  }
  function advanceCarDoor(dt){
    const s=doorTransit;s.time=Math.min(s.duration,s.time+dt);
    const t=s.time/s.duration;
    setDoorPose(s, t, activeVehicle);
    doorTakeShot(s, t, cameraInput.chaseCamDist, runtime.ridingPov, walking.walkPov);
    if(t>=1)endCarDoor();
  }
  function showSeatedDriver(){
    if(activeVehicle.userData.type!=='sport'||runtime.cinemaActive||runtime.ridingPov==='fpv'||runtime.spotCamLock||runtime.spotCamTransition){
      walkRig.visible=false;return;
    }
    poseSeatedDriver(activeVehicle);
  }
  function toggleMountOrSwap() {
    if(doorTransit)return;
    if (runtime.isMounted) {
      if(activeVehicle.userData.type==='sport'&&runtime.camMode===4){
        if(runtime.job){showActionToast('本段请用任务按钮上下车。');return;}
        if(Math.hypot(player.vx,player.vy)>.26){showActionToast('先刹停，再下车。');return;}
        const exit=parkExit(player.x,player.y,player.yaw,player.z,parkNeighbourhood(player.x,player.y,player.z));
        if(!exit){showActionToast('两侧都挡住了，车门打不开。请往前或往后挪车。',3100);return;}
        beginCarDoor(false,exit);
        return;
      }
      const sign=hitsCollider(player.x-Math.cos(player.yaw)*1.4,player.y+Math.sin(player.yaw)*1.4,player.z+.1)?-1:1;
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
        setMode(4, { alignVehicle: false });
      }
    }
  }

  const grass = createGrass({ streets61, scene, DORM_BLDG_RECORDS, lakePts, bank6, TREE_EXCLUSION_BOXES, distToPolyEdge });

  const atmosphere = createAtmosphere({
    renderer, scene, skyDome, sunOffsetVec, scheduleReflection, hemiLight, setSunCascades,
    updateSunShadowFollow, M, lotusGrp, windFlagMat, glowPointsMat, glowPoints, updateGodRaysOrient,
    ginkgoCanopies, cherryCanopies, pMat, particleSys, csMat, grass,
    lighting: {
      get envRT() { return envRT; },
      get lastEnvKey() { return lastEnvKey; },
      set lastEnvKey(value) { lastEnvKey = value; },
      get qualityGodRayScale() { return quality.preset.godRayScale; },
    },
  }, runtime);
  const { setSeason, updateAtmosphere } = atmosphere;
  window.__grassAndPuddleStats = () => ({
    ...grass.stats(),
    grassSeason: runtime.currentSeason,
    puddleCompiled: [
      Boolean(M.asphalt && M.asphalt.userData && M.asphalt.userData.roadPuddleCompiled),
      Boolean(M.plazaGranite && M.plazaGranite.userData && M.plazaGranite.userData.roadPuddleCompiled),
    ],
    rainWet: M.roadPuddleUniforms ? M.roadPuddleUniforms.uRainWet.value : -1,
  });

  function hitsCollider(nx, ny, nz, driving=false) {
    const r = 0.52;
    for (const c of buildingsAt(nx, ny, 1)) {
      if (nz >= c.maxZ || (nz > 2.2 && !c.isOpen) || (driving && c.loose12)) continue;
      const dx = nx - c.cx, dy = ny - c.cy;
      const lx = dx * c.cos + dy * c.sin;
      const ly = -dx * c.sin + dy * c.cos;
      if (Math.abs(lx) < c.hw + r && Math.abs(ly) < c.hd + r &&
          !c.isOpen?.(nx, ny, nz, driving ? 1.35 : 1.54, r)) return true;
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

  const guide = createNavigation({
    DATA, renderer, postFx, scene, camera, skyDome, showActionToast, updateSunShadowFollow, colliders, worldGrp,
    bldGrp, toggleCinemaTour, camTreeObstacles, camRailObstacles, getGroundHeight, player, walking, keys,
    parkNeighbourhood, parkObstacleDepth, allRoadSegments, hitsCollider, pressStart, inPause, release, closePanels,
    getBatchedGroup: () => batchedStaticGrp,
    streamScenery: view => streamScenery(view),
    clearPhotoSpotCamera: () => clearPhotoSpotCamera(),
    isTouchMoving: () => Math.abs(pointer.touchX) + Math.abs(pointer.touchY) > .05,
    resetFrameClock() { lastT = performance.now(); validPreviousFrame = false; },
  }, runtime);
  const {
    nearestRoad, clearNavRoute, refreshDirections, showGroundAngle, closeGroundLook, openGroundLook,
    renderGroundLook, clearBuildingHighlight, updateSmartGuide,
  } = guide;

  const vehiclePhysics = createVehiclePhysics({
    player, isOnPavedRoad, getGroundHeight, findSpeedBumpHit, spawnSkidMark,
    hitsCollider, parkNeighbourhood, parkCarDepth,
    sweepContacts(dx, dy, dt) {
      pedestrianContacts.sweep(dx, dy, dt);
      crash12.sweep(dx, dy, dt);
    },
  }, runtime);

  const travelView = createTravelView({
    camera, cameraInput, player, keys, vehiclePhysics, pedestrian, motionPreference,
    resolveSafeChaseCamDist, getGroundHeight, findSpeedBumpHit, isOnPavedRoad,
    showSeatedDriver, advanceCarDoor, updateRideContactShadow,
  }, runtime);
  const { snapCameraBehindPlayer } = travelView;
  const { setMode, updatePovButton, changeCurrentPov, toggleRidingPov, manualWalkMode, summonVehicle } = createTravelControls({
    $id, camera, pedestrian, vehiclePhysics, getGroundHeight, drivingRestrictedHall,
    clearPhotoSpotCamera: () => clearPhotoSpotCamera(), showActionToast, toggleMountOrSwap, snapCameraBehindPlayer,
  }, runtime);

  window.__vehiclePhysics = {
    fixedHz: 1 / FIXED_DT,
    getState: () => ({
      type: activeVehicle.userData.type || "sport",
      x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(3),
      yaw: +player.yaw.toFixed(3), speed: +player.speed.toFixed(2),
      vx: +player.vx.toFixed(2), vy: +player.vy.toFixed(2),
      vLat: +vehiclePhysics.driftSlipLat.toFixed(3), drifting: vehiclePhysics.isDrifting,
      lean: +player.lean.toFixed(3), pitchSpring: +vehiclePhysics.pitchSpring.toFixed(4),
      slopePitch: +vehiclePhysics.slopePitch.toFixed(4), bumpZ: +vehiclePhysics.bumpZ.toFixed(4),
      bumpPitch: +vehiclePhysics.bumpPitch.toFixed(4), skidActiveCount: skidMarks.count,
      groundZ: +getGroundHeight(player.x, player.y).toFixed(3),
    }),
    teleport: (x, y, yaw) => {
      player.x = x; player.y = y; player.z = getGroundHeight(x, y);
      if (typeof yaw === "number") player.yaw = yaw;
      stopHorizontal(player);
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
        vehiclePhysics.step(fwd, turn, brake);
      }
      const totalPitch = vehiclePhysics.totalPitch;
      activeVehicle.position.set(player.x, Math.max(0, player.z) + Math.max(-0.03, vehiclePhysics.bumpZ), -player.y);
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
  const { perfBatchStats, batchedStaticGrp } = batchCampus({ scene, M, worldGrp, bldGrp, lotusGrp, vegGrp, indexed: renderer.capabilities.isWebGL2 });

  structures.bind(batchedStaticGrp);
  const arsenal = runtime.weapons = createWeapons({
    scene, camera, walking, walkerArms, terrain, motionPreference, toggleMountOrSwap, setWalkCamera,
    closePanels, clearBuildingHighlight, showActionToast, sound: (kind, gain) => ambientSound?.weapon(kind, gain),
    pressStart, inPause, pointer, $id,
  }, runtime);
  window.__weaponState = arsenal.stats;

  window.__cinematicStats = () => ({
    hour: runtime.currentHour,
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
      chaseCamDist: +cameraInput.chaseCamDist.toFixed(2),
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
  const { cyclePose, updateForecourt } = createCyclist({ scene, crash12, glowSprites, player, mergeSolidVertexColored }, runtime);

  let lastT = performance.now();
  let lastRenderedFrame=null,longestFrame=null,longFrames=0,nextDiagRefresh=0;
  const frameMonitor = createFrameMonitor(renderer);
  const updateRideStatus = createRideStatus(player, DATA.landmarks, CAMPUS_BUILDINGS);
  const diagPanel=document.getElementById("frame-diagnostics"),diagLabel=document.getElementById("frame-diagnostics-text");
  function describeFrameDiagnostics(){
    const p=longestFrame;
    diagLabel.textContent=`长帧（≥250 毫秒）：${longFrames}　WebGL 中断：${contextLosses}`
      +(p?`\n最长 ${Math.round(p.gap)} 毫秒，${p.mode}，镜头 (${p.x}, ${p.y}, ${p.z})\n湖面/雨天倒影：${p.reflection?"有":"无"}；上帧 CPU 更新 ${p.updateMs.toFixed(1)} / 绘制提交 ${p.submitMs.toFixed(1)} 毫秒`:"\n还没有记录到长帧。");
  }
  diagPanel.addEventListener("toggle",()=>{if(diagPanel.open)describeFrameDiagnostics();});
  window.__frameDiagnostics=()=>({...frameMonitor.stats(),longFrames,contextLosses,longestFrame:longestFrame&&{...longestFrame},previewScale:quality.scale,...drone.diagnostics()});
  function updateRideContactShadow(){
    // Update dynamic ground contact shadow under activeVehicle (instance 0)
    {
      const vx = activeVehicle.position.x, vz = activeVehicle.position.z;
      const gz = getGroundHeight(vx, -vz);
      const lift = Math.max(0, activeVehicle.position.y - gz);
      const shrink = Math.max(0.55, 1.0 - lift * 0.45);
      _csDummy.position.set(vx, gz + 0.112, vz);
      _csDummy.rotation.order = "YXZ";
      _csDummy.rotation.set(vehiclePhysics.slopePitch, activeVehicle.rotation.y, 0);
      const car=activeVehicle.userData.type==="sport";
      _csDummy.scale.set((car?2.72:1.65) * shrink, 1, (car?4.52:2.72) * shrink);
      _csDummy.updateMatrix();
      contactShadowIM.setMatrixAt(0, _csDummy.matrix);
    }
  }
  function animate(now) {
    requestAnimationFrame(animate);
    if (ambientOn&&shouldMute())ambientSound?.mute(true);
    if (document.hidden || contextUnavailable || pressStart() || inPause() || $id('letter-modal').classList.contains('show')) {
      lastT=now;validPreviousFrame=false;drone.resetClock();return;
    }
    if(runtime.groundObservation){renderGroundLook();lastT=now;validPreviousFrame=false;return;}
    const gap=validPreviousFrame?Math.max(0,now-lastT):0;
    const dt = Math.min(.10, gap/1000) * (arsenal.wheel.open ? .2 : 1);
    lastT=now;validPreviousFrame=true;
    if(gap>=250&&lastRenderedFrame){
      longFrames++;
      if(!longestFrame||gap>longestFrame.gap)longestFrame={gap,...lastRenderedFrame};
    }
    if(diagPanel.open&&now>=nextDiagRefresh){nextDiagRefresh=now+500;describeFrameDiagnostics();}
    const updateStart=performance.now();
    updateEnvironment(dt);
    quality.adaptQuality(gap);

    const nowSec = now * 0.001;
    M.waterMat.uniforms.uTime.value = nowSec;
    if (M.roadPuddleUniforms) M.roadPuddleUniforms.uRoadTime.value = nowSec;
    if (M.vegUniforms) M.vegUniforms.uVegTime.value = nowSec;
    windFlagMat.uniforms.uTime.value = nowSec;
    if (godRayIM.visible) godRayMat.uniforms.uTime.value = nowSec;
    if (glowPoints.visible) glowPointsMat.uniforms.uTime.value = nowSec;
    if(!(runtime.camMode===4&&runtime.isMounted&&activeVehicle.userData.type==='sport'&&!runtime.cinemaActive&&!doorTransit&&!loop727.onboard))updateRideContactShadow();

    let fwd = (keys["KeyW"] || keys["ArrowUp"] ? 1 : 0) - (keys["KeyS"] || keys["ArrowDown"] ? 1 : 0) + pointer.touchY;
    let turn = (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - pointer.touchX;
    let brake = !!keys["Space"];
    loop727.tick(dt);
    if (runtime.job) [fwd, turn, brake] = steerDelivery(runtime, fwd, turn, brake, dt);
    if(runtime.cinemaActive){fwd=0;turn=0;brake=true}
    if((runtime.spotCamLock||runtime.spotCamTransition)&&(fwd||turn||brake))clearPhotoSpotCamera();
    if (bellTimer > 0) bellTimer = Math.max(0, bellTimer - dt);

    updateSkidMarks(dt);
    updateWheelWake(dt);

    travelView.advance(dt, fwd, turn, brake);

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

    arsenal.update(dt);
    const venue = updateInteriorHUD();
    if (!standing('hero_gymnasium')) {
      bballGrp.visible = false;
      shootState.active = false;
    } else if (runtime.currentIndoorVenue === 'gym') bballGrp.visible = true;
    // The same rig serves pedestrians, animated entry/exit and the seated driver.
    const riderInCabin=runtime.camMode===4&&runtime.isMounted&&activeVehicle.userData.type==='sport'&&runtime.ridingPov!=='fpv';
    if(runtime.spotCamLock||runtime.spotCamTransition||runtime.cinemaActive||loop727.onboard||(!doorTransit&&runtime.camMode!==2&&!riderInCabin))walkRig.visible=false;

    const velocity = runtime.camMode === 2 ? Math.hypot(walking.walkDrive, walking.strafe) :
      runtime.camMode === 3 ? Math.abs(fwd) * 28 : Math.hypot(player.vx, player.vy);
    updateRideStatus(now, velocity, vehiclePhysics.isDrifting, vehiclePhysics.sportBoosting, runtime.activePhotoSpot?.name || venue, quality.tier === 'low');

    rainLines.visible=runtime.currentWeather==='rain'&&!(runtime.job?.r.rain&&runtime.currentIndoorVenue==='library');
    updateWeatherEffects(nowSec);
    updateLivingCampus(nowSec,dt);
    arsenal.drawSight();
    updateFireworks();
    if(!loop727.onboard&&(runtime.camMode===2||runtime.camMode===4))checkProximityStamps();
    if(ambientOn)updateAudio(dt);
    updateBasketball(dt);
    updateSmartGuide(dt, nowSec);
    outdoors.update(dt,nowSec);
    if (!updateCinemaCamera(now)) updatePhotoSpotCamera(dt);
    grass.update(nowSec, runtime, camera);
    skyDome.mesh.position.copy(camera.position);
    updateSunShadowFollow();
    minimap.update(now);
    parkUi(now);
    if(!loop727.onboard)tickInterface(now);
    streamScenery();
    cyclePose(nowSec);updateForecourt();
    updateVehicleLights();
    if(activeVehicle.userData.type==='sport')activeVehicle.userData.sampleLight8(nowSec);
    const interior8=activeVehicle.userData.type==='sport'&&runtime.camMode===4&&runtime.isMounted&&runtime.ridingPov==='fpv'&&!doorTransit&&!runtime.activePhotoSpot&&!runtime.cinemaActive&&!loop727.onboard;
    const clip8 = (interior8 || walking.armed) ? .044 : .22;
    if(camera.near!==clip8){camera.near=clip8;camera.updateProjectionMatrix()}
    const submitStart=performance.now();
    postFx.render(scene, camera);
    lastRenderedFrame={
      x:Math.round(camera.position.x),y:Math.round(camera.position.y),z:Math.round(camera.position.z),
      reflection:clearWater5.stats.pass>0,mode:drone.recording?"航拍录制":runtime.cinemaActive?"航拍预览":"游玩",
      updateMs:submitStart-updateStart,submitMs:performance.now()-submitStart
    };
    frameMonitor.sample(now, gap, lastRenderedFrame, quality.tier, lastMainSceneDrawCalls, lastMainSceneTriangles);
    drone.afterRender(now);
    if(firstCampusFrame){
      performance.mark("campus:first-frame");
      firstCampusFrame=false;
      coverEl.classList.remove('entering');
      quality.resetTiming();
    }
  }

  const { clearPhotoSpotCamera, updatePhotoSpotCamera, exportPostcardPng, applyViewFromHash } = createPhotography({
    renderer, postFx, scene, camera, frameLimit, showActionToast, streamScenery, inPause, player,
    applyQualityTier, updateSunShadowFollow, setWeather, toggleCinemaTour, updateAtmosphere, setSeason, resetToMainRoad,
  }, runtime);

  function resetToMainRoad() {
    if(runtime.job){rewindJob();return;}

    clearPhotoSpotCamera();
    if (runtime.cinemaActive) toggleCinemaTour(false);
    runtime.flyToState = null;
    const road = nearestRoad(player.x, player.y);
    if (!road) {
      teleportTo(DATA.landmarks[0]);
      return { x: player.x, y: player.y };
    }
    relocatePlayer(player, road.x, road.y, getGroundHeight(road.x, road.y), road.yaw);
    vehiclePhysics.isDrifting = false;
    if (runtime.isMounted) {
      activeVehicle.position.set(player.x, Math.max(0, player.z), -player.y);
      activeVehicle.rotation.set(0, player.yaw, 0);
    }
    updateSunShadowFollow();
    snapCameraBehindPlayer();
    showActionToast("↩ 已安全回到最近主干道");
    return { x: player.x, y: player.y, z: player.z, distMoved: road.distance };
  }

  quality.connect();
  window.__setQualityTier = (tier) => applyQualityTier(tier, true);
  window.__getQualityState = () => ({
    tier: quality.tier,
    auto: quality.automatic,
    dpr: renderer.getPixelRatio(),
    dprCap: quality.preset.dprCap,
    csmCast: sunCascades.map(c => c.light.castShadow),
    csmSizes: sunCascades.map(c => c.light.castShadow ? c.light.shadow.mapSize.x : 0),
    godRayScale: quality.preset.godRayScale,
    godRayVisible: godRayIM.visible,
    interiorMappingEnabled: M.imUniforms ? (M.imUniforms.uImEnabled.value > 0.5) : false,
    interiorMappingNight: M.imUniforms ? M.imUniforms.uImNight.value : 0,
    imCompiled: [M.glassBlue, M.glassWin, M.glassLit].map(m => Boolean(m && m.userData && m.userData.imCompiled)),
  });
  window.__resetToMainRoad = () => resetToMainRoad();
  window.__postFxStats = () => postFx.stats();
  window.__cyclingFeelStats = () => ({
    fov: +camera.fov.toFixed(2),
    rollDeg: +(THREE.MathUtils.radToDeg(runtime.chaseSmoothRoll)).toFixed(2),
    targetArmDist: +cameraInput.chaseCamDist.toFixed(2),
    safeArmDist: +runtime.chaseSafeArmDist.toFixed(2),
    camPulledIn: runtime.chaseCamPulledIn,
    motionBlur: +runtime.rideMotionBlur.toFixed(3),
    ...wake.stats(),
    treeObstacles: camTreeObstacles.length,
    railObstacles: camRailObstacles.length,
    quality: quality.tier,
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
      setMode(opts.mode, { chase: opts.mode === 4, alignVehicle: false });
    }
    const desiredH = player.z + 1.55 + cameraInput.chaseCamDist * 0.12;
    const safeD = resolveSafeChaseCamDist(player.x, player.y, player.z, player.yaw, cameraInput.chaseCamDist, desiredH);
    return {
      safeDist: +safeD.toFixed(2),
      targetDist: +cameraInput.chaseCamDist.toFixed(2),
      pulledIn: (cameraInput.chaseCamDist - safeD) > 0.25,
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
      hour: runtime.currentHour,
      phaseLabel: atmosphere.snapshot.phaseLabel,
      sunElevDeg: atmosphere.snapshot.sunElevDeg,
      nightMix: atmosphere.snapshot.nightMix,
      duskMix: atmosphere.snapshot.duskMix,
      lampIntensity: atmosphere.snapshot.lampIntensity,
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
    weather: runtime.currentWeather,
    hour: runtime.currentHour,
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
    season: runtime.currentSeason,
  });
  window.__renderStats = () => ({
    drawCalls: lastMainSceneDrawCalls || renderer.info.render.calls,
    triangles: lastMainSceneTriangles || renderer.info.render.triangles,
    camPos: camera.position.toArray(),
    season: runtime.currentSeason,
    hour: runtime.currentHour,
    weather: runtime.currentWeather,
  });

  function getLocal(key){
    try{return localStorage.getItem('yuetang.ride.2.'+key)}catch{runtime.storageOK=false;return null}
  }
  function putLocal(key,x){
    try{localStorage.setItem('yuetang.ride.2.'+key,x)}catch{runtime.storageOK=false}
  }
  const loop727 = createBus({
    scene, camera, showActionToast, crash12, formatHourLabel, exportPostcardPng, resetTrail: minimap.resetTrail, csMat,
    player, playBell, updateAtmosphere, setMode, teleportTo, clearNavRoute,
    clearBuildingHighlight, clearPhotoSpotCamera, $id, getLocal, putLocal, release, closePanels,
    paper, resume, home, startJourney, leaveRainBus: (...args) => missions.leaveRainBus(...args),
  }, runtime);

  function refreshStamps(){
    const count=Object.values(STAMPS).filter(s=>s.done).length;
    $id('stamp-pill').textContent='集章 '+count+'/5';renderStampPopover();
  }
  for(const k of Object.keys(STAMPS)) STAMPS[k].done=getLocal('stamp.'+k)==='1';
  refreshStamps();
  function vehicleFromSaved(id) {
    if (id === 'blue') return 'sport';
    return vehicleTypes.includes(id) ? id : null;
  }
  const savedVehicle = getLocal('vehicle.pick');
  if (savedVehicle === 'blue') putLocal('vehicle.pick', 'sport');

  const missions = createMissions({
    scene, player, isMobileDevice, showActionToast, setWeather, awardStamp, exportPostcardPng,
    getGroundHeight, playBell, setSeason, setMode, snapCameraBehindPlayer, setIndoorViewpoint,
    updateInteriorHUD, teleportTo, hitsCollider, guide, $id, routeEl, pressStart, inPause, getLocal,
    putLocal, refreshCover: () => refreshCover(), release, paper, resume, home, startJourney,
  }, runtime);
  const {
    endJob, rewindJob, rideProgress, springAction, restoreRainScene, rainDo, bagReview, bagDeliver,
  } = missions;
  const refreshCover = createCover({
    $id, coverEl, isMobileDevice, missions, stamps: STAMPS, setSeason, setWeather, swapActiveVehicleType, putLocal,
  }, runtime);
  panels.bind();
  $id('return-view').onclick=()=>{clearPhotoSpotCamera();snapCameraBehindPlayer();closePanels()};
  $id('bic-observe').onclick=e=>openGroundLook(e.currentTarget);
  $id('go-close').onclick=closeGroundLook;
  $id('here-button').onclick = () => {
    const b = guide.selectedBuilding;
    if (b) teleportTo({ x: b.ex, y: b.ey, yaw: Math.atan2(b.ex - b.cx, b.cy - b.ey), name: b.name, id: b.id });
  };
  function resume(){
    modal.hidden=true;lastT=performance.now();quality.resetTiming();
    release();
    if (walking.armed) pointer.lockAim();
  }
  function pauseRide(){
    if(pressStart()||runtime.cinemaActive||inPause())return;
    if(loop727.onboard){loop727.pause();return}
    if(runtime.job?.r.bag){bagReview();return;}
    const txt=runtime.job?.r.rain?'沿指引送回信，不计时。到达后点操作按钮或按 E。迷路时可回到本段起点；改乘可从图书馆重选。':runtime.job?.r.spring?'这是不限时的春日投递。沿金线前进；到达后点提示按钮或按 E。错过路口可用「回上一步」返回上一个已经完成的点。':
      isMobileDevice?'左侧摇杆控制方向，拖动画面转动视角。点「地图」找楼栋或传送，点「设置」更换季节与天气。点准星按钮装备或收起，拖动画面自由转向，点「瞄准」放大，点武器名称换枪，点弹量装填。RPG 可以多次击穿同一栋楼的不同位置。开跑车时可在设置里换车漆、切换远近光或开启双闪，点「泊车」可慢速微调。\n\n步行上跑道可记录圈速，在学海湖栈桥可抛竿。':
      '<b>W / S</b> 前进与后退　 <b>A / D</b> 转向\n<b>空格</b> 刹车或跳跃　 <b>V</b> 切换视角\n<b>W＋Shift</b> 自由漫游中的跑车加速，最高 100 km/h\n<b>F</b> 上下车（跑车先停稳）　 <b>G</b> 召唤车辆　 <b>B</b> 车铃\n<b>X</b> 泊车　<b>L</b> 车灯　<b>Z</b> 双闪　<b>鼠标右键</b> 第三人称环视\n<b>步行</b> Shift 奔跑　跑道自动计圈　学海湖栈桥按 E 钓鱼\n<b>1–4</b> 鸟瞰、步行、飞行、使用车辆\n<b>飞行</b> 空格上升，Shift 下降\n<b>M</b> 地图　 <b>H</b> 隐藏界面　 <b>P</b> 航拍\n<b>Q</b> 武器／收起　<b>5 / 6 / 7</b> 手枪、步枪、RPG\n<b>按住 Tab</b> 打开轮盘，鼠标或方向键选择，松开确认\n<b>持枪</b> 移动鼠标转向，A / D 横移，V 切换人称\n<b>按住右键</b> 放大瞄准　<b>左键</b> 射击　<b>滚轮 / C</b> 换枪\n<b>R</b> 持枪时装填，平时回南门　<b>退格</b> 回主路\nRPG 可在同一栋楼打出多个缺口。枪声会惊动行人。';
    const buttons=[['继续旅程',resume]];
    if(arsenal.damaged) buttons.push(['复原场景并回南门', () => {
      arsenal.reset();
      resume();
      teleportTo(DATA.landmarks[0]);
    }]);
    if(runtime.job)buttons.push(['重新投递',startJourney]);
    buttons.push([runtime.job?'放弃投递，返回首页':'返回首页',home]);
    paper('月塘来信',runtime.job?'投递已暂停':'旅途小憩',txt,buttons);
  }
  $id('hold-btn').onclick=pauseRide;
  function resetJourney() {
    arsenal.reset();
    loop727.leave();
    resume();
    if (runtime.job) endJob();
    else clearNavRoute();
    restoreRainScene();
    closePanels();
    clearPhotoSpotCamera();
    clearBuildingHighlight();
    $id('action-toast').classList.remove('show');
    runtime.flyToState = null;
  }
  function home(){
    resetJourney();
    coverEl.style.display='';coverEl.classList.remove('entering','hidden');
    document.body.classList.remove('hud-hidden');uiHidden=false;runtime.parkAssist=false;parkUi(performance.now());
    if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    refreshCover();coverEl.scrollTop=0;
  }
  let firstCampusFrame=true;
  function startJourney(){
    resetJourney();
    runtime.lastReceipt = null;
    player.pitch = -.06;
    teleportTo(DATA.landmarks[0], { chase: true });
    coverEl.classList.add('hidden');
    if(firstCampusFrame){
      coverEl.classList.add('entering');
      $id('btn-start').firstElementChild.textContent='正在进入校园…';
      $id('load-note').textContent='首次绘制需要一点时间';
    }

    updateAtmosphere();
    if (runtime.journey === 'bus') loop727.boardAt(0);
    else missions.startMission();
    lastT = performance.now();
  }
  $id('btn-start').onclick=startJourney;
  const visit = $id('visit'), promptToast = $id('prompt-toast');
  visit.onclick = () => {
    if (visit.dataset.venue === 'gym') setIndoorViewpoint(324, 205, -Math.PI / 2);
    else setIndoorViewpoint(362, 48, 0);
    closePanels();
    clearBuildingHighlight();
    clearNavRoute();
  };

  function updateProximityPrompt() {
    const { x, y } = player;
    const { isMounted, camMode, job, currentIndoorVenue, cinemaActive, spotCamLock, spotCamTransition } = runtime;
    const roaming = !job && camMode !== 1 && camMode !== 3;
    let entrance = '';
    if (roaming && !walking.armed && !currentIndoorVenue && !cinemaActive && !spotCamLock && !spotCamTransition) {
      const library = Math.hypot(x - 358, y - 28);
      const gym = Math.min(Math.hypot(x - 286, y - 205), Math.hypot(x - 330, y - 169));
      if (library <= 18 && standing('library')) entrance = 'lib';
      else if (gym <= 18 && standing('hero_gymnasium')) entrance = 'gym';
    }
    if (visit.hidden !== !entrance) visit.hidden = !entrance;
    if (entrance && visit.dataset.venue !== entrance) {
      visit.dataset.venue = entrance;
      visit.textContent = entrance === 'lib' ? '进入图书馆 · 读信' : '进入体育馆 · 投篮';
    }

    let message = '';
    if (roaming && !entrance && !runtime.activePhotoSpot) {
      if (!isMounted) {
        const sport = activeVehicle.userData.type === 'sport';
        const distance = Math.hypot(x - activeVehicle.position.x, y + activeVehicle.position.z);
        if (distance < (sport ? 2.35 : 4.5)) message = sport ? '靠近车门后按 F 上车' : '按 F 骑上车辆';
      } else if ((standing('library') && Math.hypot(x - 362, y - 28) < 15) ||
          (standing('hero_gymnasium') && (Math.hypot(x - 289, y - 205) < 14 || Math.hypot(x - 330, y - 169) < 14))) {
        message = '按 F 下车，可直接步行进入场馆内部';
      }
      if (message && isMobileDevice) message = isMounted ? '点「下车」可步行进馆' : '点「上车」继续骑行';
    }
    if (message && promptToast.textContent !== message) promptToast.textContent = message;
    promptToast.classList.toggle('show', !!message);
  }
  function tickInterface(now){
    $id('return-view').hidden=!(runtime.spotCamLock||runtime.spotCamTransition)||!!guide.selectedBuilding;
    const m=$id('t-mount'),label=runtime.camMode===3?'下降':runtime.isMounted?'下车':'上车';if(!doorTransit&&m.textContent!==label)m.textContent=label;
    const brake=$id('t-brake'),action=runtime.camMode===3?'上升':runtime.camMode===2?'跳跃':'刹车';if(brake.textContent!==action)brake.textContent=action;
    if(runtime.job)rideProgress(now);
    updateProximityPrompt();
    if(guide.route && runtime.activeNavPath.length){
      const last=runtime.activeNavPath[runtime.activeNavPath.length-1], d=Math.hypot(player.x-last[0],player.y-last[1]);
      if(d<6&&guide.route.startName==='当前位置'&&runtime.camMode!==1&&runtime.camMode!==3){
        showActionToast('已到达'+guide.route.endName);clearNavRoute();clearBuildingHighlight();
      }else refreshDirections()
    }

  }
  function onBlur(){
    release();
    if((runtime.job||loop727.onboard)&&!inPause())pauseRide();
  }
  window.addEventListener('blur',onBlur);
  document.addEventListener('visibilitychange', () => {
    validPreviousFrame = false;
    drone.resetClock();
    quality.resetTiming();
    lastT = performance.now();
    ambientSound?.mute(shouldMute());
    if (document.hidden) onBlur();
  });
  installKeyboard(document, keys, runtime, {
    pressStart, inPause, startJourney, resume, pauseRide, closeLetterModal, toggleCinemaTour, endCarDoor,
    get observation() { return runtime.groundObservation; },
    get canObserve() { return guide.selectedBuilding && GROUND_LOOKS[guide.selectedBuilding.id]; },
    get selectedBuilding() { return guide.selectedBuilding; },
    get photoActive() { return runtime.spotCamLock || runtime.spotCamTransition; },
    get hudHidden() { return uiHidden; },
    toggleHud() {
      uiHidden = !uiHidden;
      document.body.classList.toggle("hud-hidden", uiHidden);
    },
    openGroundLook, showGroundAngle, closeGroundLook, clearBuildingHighlight, clearPhotoSpotCamera,
    openPanel, closePanels, resetToMainRoad, returnToGate() { teleportTo(DATA.landmarks[0]); },
    manualWalkMode, setMode, playBell, changeCurrentPov, summonVehicle, toggleParking, toggleMountOrSwap,
    cast: () => outdoors.cast(), bagDeliver, rainDo, springAction, launchBasketballShot, openLetterModal,
  });
  document.addEventListener('click',e=>{
    if(!e.target.closest('#ground-observe,#bic-observe,#go-close')&&e.target.closest('button')&&document.activeElement.tagName==='BUTTON')document.activeElement.blur();
  });
  closePanels();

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
  const paints=[
    ['赤霞红','#bd1d24'],['月光银','#d3d6db'],['松石青','#18817e'],
    ['靛海蓝','#164ea0'],['暮金橙','#ee8621'],['曜石黑','#242735']
  ];
  const options10={coat:THREE.MathUtils.clamp(parseInt(getLocal('coat10'))||0,0,5),beam:0,hazard:false};
  function applyPaint(i,save){
    options10.coat=i;
    if(save)putLocal('coat10',String(i));
    $id('finish10').textContent=paints[i][0];
    Array.from($id('palette10').children).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    if(activeVehicle.userData.paint)activeVehicle.userData.paint.color.set(paints[i][1]).convertSRGBToLinear();
  }
  for(const [i,[title,coat]] of paints.entries()){
    const b=document.createElement('button');b.title=title;b.type='button';b.setAttribute('aria-label',title);
    b.style.setProperty('--coat',coat);b.onclick=()=>applyPaint(i,true);$id('palette10').append(b);
  }
  applyPaint(options10.coat,false);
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
  function updateVehicleLights(){
    const ud=activeVehicle.userData,lights=M.roadPuddleUniforms;
    if(ud.type!=='sport'||!activeVehicle.visible||!runtime.isMounted||runtime.camMode!==4||runtime.cinemaActive||loop727.onboard||doorTransit){
      lights.uBeam10.value.w=0;return;
    }
    if(ud.finish10!==options10.coat){
      ud.finish10=options10.coat;ud.paint.color.set(paints[ud.finish10][1]).convertSRGBToLinear();
    }
    ud.hazards10=options10.hazard;
    const {x,z}=activeVehicle.position,yaw=activeVehicle.rotation.y,m=options10.beam;
    const dark=THREE.MathUtils.smoothstep(atmosphere.snapshot.nightMix,0,.63);
    const intensity=m===0?Math.max(dark,runtime.currentWeather==='clear'?0:.61):m===3?0:m===1?.93:1.36;
    ud.beam10=intensity;
    lights.uAxle10.value.set(x,z,-Math.sin(yaw),-Math.cos(yaw));
    lights.uBeam10.value.set(intensity,m===2?1:0,ud.carBrake.emissiveIntensity>.5?.53:.055*dark,.43+.57*dark);
  }
  const environmentCycle={clock:false,weather:false,tick:0,age:0,next:90};
  function toggleCycle(k,enabled){
    const b=$id(k==='clock'?'clock10':'sky10');
    environmentCycle[k]=enabled;
    b.setAttribute('aria-pressed',String(enabled));b.textContent=(k==='clock'?'时光流动':'天气变化')+' · '+(enabled?'开':'关');
    if(k==='clock'&&enabled&&runtime.currentHour>=23){runtime.currentHour=7.5;$id('time-slider').value=runtime.currentHour;updateAtmosphere();}
    if(k==='weather')environmentCycle.age=0;
  }
  $id('clock10').onclick=()=>toggleCycle('clock',!environmentCycle.clock);
  $id('sky10').onclick=()=>toggleCycle('weather',!environmentCycle.weather);
  function updateEnvironment(dt){
    if(runtime.job||runtime.cinemaActive||runtime.activePhotoSpot||runtime.spotCamLock||runtime.spotCamTransition||doorTransit||loop727.onboard||runtime.groundObservation||runtime.recordSize)return;
    if(environmentCycle.clock){
      environmentCycle.tick+=dt;
      if(environmentCycle.tick>=1){
        environmentCycle.tick-=1;runtime.currentHour=Math.min(23,(Math.round(runtime.currentHour*60)+1)/60);
        $id('time-slider').value=runtime.currentHour;updateAtmosphere();
        if(runtime.currentHour>=23){toggleCycle('clock',false);showActionToast('夜深了 · 再次开启时光流动，从清晨出发');}
      }
    }
    if(environmentCycle.weather){
      environmentCycle.age+=dt;
      if(environmentCycle.age>environmentCycle.next){
        environmentCycle.age=0;environmentCycle.next=78+Math.random()*79;
        const next=runtime.currentWeather==='rain'?'mist':runtime.currentWeather==='mist'?'clear':runtime.currentHour<8.5?'mist':'rain';
        setWeather(next);showActionToast({rain:'开始下雨了，路面会变滑',mist:'薄雾漫过校园',clear:'云开了，天气转晴'}[next]);
      }
    }
  }
  const outdoors = createOutdoorActivities({
    scene, camera, player, walking, walkRig, walkerArms, resetWalkGait,
    $id, getLocal, putLocal, release, closePanels, showActionToast,
  }, runtime);
  const fabrics=[['松绿',0x236454],['月白',0xd7d8cb],['靛蓝',0x2e5286],['枣红',0x963841],['炭灰',0x393c42]];
  const fabricColors=courier8.mesh.geometry.attributes.color,baseShades=fabricColors.array.slice();
  let outfit10=THREE.MathUtils.clamp(parseInt(getLocal('outfit10'))||0,0,4);
  function changeOutfit(){
    const [label,tint]=fabrics[outfit10],col=new THREE.Color(tint).convertSRGBToLinear();
    const buf=fabricColors.array;
    for(let j=0;j<buf.length;j+=fabricColors.itemSize){
      const a=baseShades[j],b=baseShades[j+1],c=baseShades[j+2];
      if(b>1.9*a&&b>c*1.15&&c>a*1.35){
        const factor=b/33;
        buf[j]=outfit10?Math.min(255,Math.round(col.r*255*factor)):a;
        buf[j+1]=outfit10?Math.min(255,Math.round(col.g*255*factor)):b;
        buf[j+2]=outfit10?Math.min(255,Math.round(col.b*255*factor)):c;
      }
    }
    fabricColors.needsUpdate=true;$id('coat10').textContent='夹克 · '+label;
  }
  changeOutfit();
  $id('coat10').onclick=()=>{
    outfit10=(outfit10+1)%fabrics.length;putLocal('outfit10',String(outfit10));changeOutfit();
    showActionToast('信使夹克 · '+fabrics[outfit10][0]+'　步行第三人称可查看',1800);
  };
  $id('rear10').onclick=()=>{
    const enabled=options10.mirror=!options10.mirror;
    $id('rear10').textContent='后视镜 · '+(enabled?'开':'关');
    $id('rear10').setAttribute('aria-pressed',String(enabled));
    showActionToast(enabled?'跑车驾驶舱后视镜已开启 · V 切换视角':'驾驶舱后视镜已关闭',2100);
  };
  const loadedVehicle = vehicleFromSaved(qp.get('veh')) ?? vehicleFromSaved(savedVehicle);
  if (loadedVehicle && loadedVehicle !== activeVehicle.userData.type) swapActiveVehicleType(loadedVehicle);
  updatePovButton();
  if (qp.get("season") && Object.hasOwn(SEASON_META,qp.get("season"))) setSeason(qp.get("season"));
  if (qp.get("hour")) {
    const h = parseFloat(qp.get("hour"));
    if (!isNaN(h)) { runtime.currentHour = Math.max(7.5, Math.min(23.0, h)); document.getElementById("time-slider").value = runtime.currentHour; updateAtmosphere(); }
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
    pov: runtime.ridingPov, mode: runtime.camMode, veh: activeVehicle.userData.type,
    sunTarget: sunLight.target.position.toArray(),
    walkView:runtime.camMode===2?walking.walkPov:null,walkEffective:runtime.camMode===2?walking.walkEffective:null,
    walkArm:runtime.camMode===2?walking.walkArm:0,walkAvatar:walkRig.visible,walkStride: walking.walkStride,
    gait:runtime.camMode===2&&!doorTransit?{pace:gait.pace,swing:gait.swing?.leg??null,drive:walking.walkDrive,pelvis:walkerSpine.position.toArray(),arm:gait.arm.slice(),feet:gait.trace}:null,
    cameraPosition:camera.position.toArray(),cameraQuaternion:camera.quaternion.toArray(),cameraFov:camera.fov,
    walkingVelocity:runtime.camMode===2?walking.walkDrive:null,
    sportDrive:runtime.camMode===4&&activeVehicle.userData.type==='sport'?{
      kmh:Math.hypot(player.vx,player.vy)*3.6,boost:vehiclePhysics.sportBoosting,
      visual:activeVehicle.position.toArray(),yaw:activeVehicle.rotation.y,
      impacts:vehiclePhysics.sportImpactCount,roll:runtime.chaseSmoothRoll,blur:runtime.rideMotionBlur
    }:null,
    spotCameraMoving:!!runtime.spotCamTransition,
    groundLook:runtime.groundObservation?{
      id:runtime.groundObservation.building.id,angle:runtime.groundObservation.views[runtime.groundObservation.index].key,
      choices:runtime.groundObservation.views.map(v=>({key:v.key,eye:v.eye,rays:v.rays})),
      eye:runtime.groundObservation.camera.position.toArray(),fov:runtime.groundObservation.camera.fov
    }:null,
    observationEnvironment:{season:runtime.currentSeason,weather:runtime.currentWeather,hour:runtime.currentHour},
    parking:parkLive()&&runtime.parkAssist,parkingReading:runtime.parkAssist?[...parkReading]:[],
    carPosition:[activeVehicle.position.x,-activeVehicle.position.z],
    door:doorTransit?{phase:doorTransit.phase,progress:doorTransit.time/doorTransit.duration,angle:doorTransit.angle,side:doorTransit.side,enter:doorTransit.in,reduced:doorTransit.short}:null,
    doorAngles:activeVehicle.userData.carDoors?.map(d=>d.rotation.y)??[],
    doorAvatar:doorTransit?walkRig.position.toArray():null,
    ...missions.stats(),
  });
  window.__setCampusPose = (x, y, yaw, spd = 0) => {
    clearPhotoSpotCamera();
    player.x = x; player.y = y; player.z = 0; player.yaw = yaw; player.speed = spd;
    if(runtime.camMode===2)resetWalkGait();
    if (runtime.isMounted) {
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
