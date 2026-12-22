import * as THREE from 'three';
import { filmTier, QUALITY_PRESETS } from '../rendering/quality.js';
import { SEASON_META } from '../rendering/atmosphere.js';
import { stopHorizontal } from '../core/state.js';

export function formatHourLabel(h) {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  const pad2 = n => String(n).padStart(2, "0");
  const period = h < 8.6 ? "清晨" : (h < 11.5 ? "上午" : (h < 14.5 ? "午后" : (h < 17.3 ? "下午" : (h < 19.0 ? "黄昏" : "夜景"))));
  return `${pad2(hh)}:${pad2(mm)} ${period}`;
}

export function createPhotography({
  renderer, postFx, scene, camera, frameLimit, showActionToast, streamScenery, inPause, player,
  applyQualityTier, updateSunShadowFollow, setWeather, toggleCinemaTour, updateAtmosphere, setSeason, resetToMainRoad,
}, runtime) {
  function buildPostcardDataUrl(targetW = 1920, targetH = 1080, springEdition = false, rainEdition = "") {
    if(runtime.recordSize)return null;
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
    const seasonInfo = SEASON_META[runtime.currentSeason] || { cn: "春 · 樱雨" };
    const timeBadge = formatHourLabel(runtime.currentHour);
    const spotLabel = rainEdition?"月塘街南门 · 雨天回信":springEdition?"新图书馆 · 春日邮差":runtime.loop727.onboard?'环校巴士沿线':runtime.activePhotoSpot ? runtime.activePhotoSpot.name : (document.getElementById("loc-title").textContent || "娄底职业技术学院");
    const weatherMap = { clear: "晴朗", rain: "细雨", mist: "晨雾" };
    const wLabel = weatherMap[runtime.currentWeather] || "晴朗";

    ctx.fillStyle = "#241d15";
    ctx.font = "bold 38px 'Songti SC', 'STSong', 'Microsoft YaHei', serif";
    ctx.fillText(`月塘来信 · 娄底职院 · ${seasonInfo.cn.split("·")[0].trim()} / ${timeBadge}`, pad + 8, targetH - footerH + 54);

    ctx.fillStyle = "#6b5740";
    ctx.font = "22px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(`取景机位：${spotLabel}   ·   ${seasonInfo.cn}   ·   ${wLabel}   ·   湖南省娄底市月塘街 727 号`, pad + 8, targetH - footerH + 94);

    if(runtime.loop727.onboard){
      ctx.fillStyle="#12635a";ctx.font="bold 30px sans-serif";
      ctx.fillText(runtime.loop727.ticket?"727 路   /   环游纪念车票":"727 路   /   校园环线",targetW-pad-535,targetH-footerH+70);
    }else if(runtime.lastReceipt && inPause()){
      ctx.fillStyle="#12534b";ctx.font="bold 31px sans-serif";
      ctx.fillText(runtime.lastReceipt,targetW-pad-551,targetH-footerH+71);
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
    if(runtime.recordSize){showActionToast("请先结束录制再保存明信片");return;}
    const w8=runtime.currentQuality==='uhd'&&frameLimit>=3840?3840:filmTier(runtime.currentQuality)&&runtime.currentQuality!=='high'&&frameLimit>=2560?2560:1920;
    const dataUrl = buildPostcardDataUrl(w8,w8*9/16,springEdition,rainEdition);
    const spotTag = rainEdition?(rainEdition==='bus'?'雨天回信_车窗邮戳':'雨天回信_雨铃邮戳'):springEdition?'春日邮差_限定邮戳':runtime.loop727.onboard?'环校巴士727':runtime.activePhotoSpot ? runtime.activePhotoSpot.id : 'roam';
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `月塘来信_娄底职院_${spotTag}_${w8*9/16}p.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showActionToast("已导出明信片 · "+w8+" × "+w8*9/16+" PNG");
    return dataUrl;
  }
  document.getElementById("btn-postcard").addEventListener("click", () => exportPostcardPng());
  window.__capturePostcardDataUrl = () => buildPostcardDataUrl();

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
    runtime.spotCamTransition = null;
    runtime.spotCamLock = null;
    runtime.activePhotoSpot = null;
    document.querySelectorAll("#pd-grid .pd-spot").forEach(b => b.classList.remove("active"));
  }

  function updatePhotoSpotCamera(dt) {
    if (runtime.cinemaActive) return false;
    if (runtime.spotCamTransition) {
      runtime.spotCamTransition.t += dt / runtime.spotCamTransition.dur;
      const u = Math.min(1, runtime.spotCamTransition.t);
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const cx = runtime.spotCamTransition.p0.x + (runtime.spotCamTransition.p1.x - runtime.spotCamTransition.p0.x) * e;
      const cy = runtime.spotCamTransition.p0.y + (runtime.spotCamTransition.p1.y - runtime.spotCamTransition.p0.y) * e;
      const cz = runtime.spotCamTransition.p0.z + (runtime.spotCamTransition.p1.z - runtime.spotCamTransition.p0.z) * e;
      const lx = runtime.spotCamTransition.l0.x + (runtime.spotCamTransition.l1.x - runtime.spotCamTransition.l0.x) * e;
      const ly = runtime.spotCamTransition.l0.y + (runtime.spotCamTransition.l1.y - runtime.spotCamTransition.l0.y) * e;
      const lz = runtime.spotCamTransition.l0.z + (runtime.spotCamTransition.l1.z - runtime.spotCamTransition.l0.z) * e;
      camera.position.set(cx, cy, cz);
      camera.lookAt(lx, ly, lz);
      if (u >= 1) {
        runtime.spotCamLock = { pos: runtime.spotCamTransition.p1.clone(), look: runtime.spotCamTransition.l1.clone() };
        runtime.spotCamTransition = null;
      }
      return true;
    }
    if (runtime.spotCamLock) {
      if(camera.fov!==54){camera.fov=54;camera.updateProjectionMatrix()}
      camera.position.copy(runtime.spotCamLock.pos);
      camera.lookAt(runtime.spotCamLock.look);
      return true;
    }
    return false;
  }

  function goToPhotoSpot(spotId, instant = false) {
    const spot = PHOTO_SPOTS.find(s => s.id === spotId);
    if (!spot) return false;
    if (runtime.cinemaActive) toggleCinemaTour(false);
    runtime.flyToState = null;
    runtime.activePhotoSpot = spot;
    if(spotId==='lake_dusk'&&runtime.currentQuality!=='low')runtime.clearWater5.prepare();

    // Apply spot's curated season & time-of-day for maximum postcard atmosphere
    if (spot.season && SEASON_META[spot.season]) setSeason(spot.season);
    if (typeof spot.hour === "number") {
      runtime.currentHour = Math.max(7.5, Math.min(23.0, spot.hour));
      document.getElementById("time-slider").value = runtime.currentHour;
      updateAtmosphere();
    }

    // Center CSM shadow follow near the photo spot target
    // A photo never moves the rider or awards a stamp.
    stopHorizontal(player);
    updateSunShadowFollow();

    const p1 = new THREE.Vector3(spot.pos[0], spot.pos[2], -spot.pos[1]);
    const l1 = new THREE.Vector3(spot.look[0], spot.look[2], -spot.look[1]);
    if (instant) {
      camera.fov=54;camera.updateProjectionMatrix();
      runtime.spotCamTransition = null;
      runtime.spotCamLock = { pos: p1, look: l1 };
      camera.position.copy(p1);
      camera.lookAt(l1);
    } else {
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      const l0 = camera.position.clone().addScaledVector(fwd, 32);
      runtime.spotCamLock = null;
      runtime.spotCamTransition = { p0: camera.position.clone(), p1, l0, l1, t: 0, dur: 1.05 };
    }
    document.getElementById("loc-title").textContent = spot.name;
    document.querySelectorAll("#pd-grid .pd-spot").forEach(b => b.classList.toggle("active", b.dataset.spot === spot.id));
    showActionToast(`📷 已切换机位：${spot.name}`);
    return true;
  }

  function buildShareViewHash() {
    const p = camera.position;
    let l;
    if (runtime.spotCamLock) {
      l = runtime.spotCamLock.look;
    } else if (runtime.spotCamTransition) {
      l = runtime.spotCamTransition.l1;
    } else {
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      l = p.clone().addScaledVector(fwd, 30);
    }
    const f = n => Number(n).toFixed(2);
    const params = new URLSearchParams();
    params.set("view", [f(p.x), f(p.y), f(p.z), f(l.x), f(l.y), f(l.z)].join(","));
    params.set("s", runtime.currentSeason);
    params.set("t", runtime.currentHour.toFixed(2));
    params.set("w", runtime.currentWeather);
    params.set("q", runtime.currentQuality);
    if (runtime.activePhotoSpot) params.set("spot", runtime.activePhotoSpot.id);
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
    if(runtime.groundObservation)return false;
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
        runtime.currentHour = Math.max(7.5, Math.min(23.0, h));
        document.getElementById("time-slider").value = runtime.currentHour;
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
        if (runtime.cinemaActive) toggleCinemaTour(false);
        runtime.flyToState = null;
        runtime.spotCamTransition = null;
        runtime.spotCamLock = { pos: new THREE.Vector3(cx, cy, cz), look: new THREE.Vector3(tx, ty, tz) };
        camera.position.set(cx, cy, cz);
        camera.lookAt(tx, ty, tz);
        // Keep rider on the last safe point.
        stopHorizontal(player);
        if (spotId) {
          const sp = PHOTO_SPOTS.find(x => x.id === spotId);
          if (sp) {
            runtime.activePhotoSpot = sp;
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
  window.__photoSpots = PHOTO_SPOTS;
  window.__goToPhotoSpot = (id, instant = false) => goToPhotoSpot(id, instant);
  window.__clearPhotoSpot = () => clearPhotoSpotCamera();
  window.__shareCurrentView = () => shareCurrentView();
  window.__applyViewHash = (h) => applyViewFromHash(h);

  return { clearPhotoSpotCamera, updatePhotoSpotCamera, exportPostcardPng, applyViewFromHash };
}
