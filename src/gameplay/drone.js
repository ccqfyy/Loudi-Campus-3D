import * as THREE from 'three';
import { filmTier } from '../rendering/quality.js';

export function createDroneTour({
  renderer, camera, motionPreference, applyRenderSize, resetPreviewScale, showActionToast, release, closePanels,
}, runtime) {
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
  let cinemaElapsed = 0, cinemaPrevMs = null, droneSmoothedRoll = 0, droneLastTimeMs = 0, droneSmoothedFov = 78;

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
    lastRecordedFlight={routeSeconds:cinemaElapsed,totalSeconds:getDroneTotalDur(),...(runtime.recordSize??{})};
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
    if (!runtime.cinemaActive) toggleCinemaTour(true);
    const canvas=renderer.domElement, w=canvas.width, h=canvas.height;
    const scale=Math.min(1,1280/w,720/h);
    runtime.recordSize={w:Math.max(2,2*Math.floor(w*scale/2)),h:Math.max(2,2*Math.floor(h*scale/2))};
    applyRenderSize();
    let mime="";
    const parts=[];
    let stream,rec;
    const releaseCapture=()=>{
      stream?.getTracks().forEach(t => t.stop());
      if(droneRecorder===rec)droneRecorder=null;
      runtime.recordSize=null;applyRenderSize();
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

  let smoothTour=motionPreference.matches,motionPicked=false;
  const motionButton=document.getElementById("btn-drone-motion");
  function setTourMotion(gentle) {
    smoothTour=Boolean(gentle);
    motionButton.textContent=smoothTour?"镜头：平稳":"镜头：FPV";
    motionButton.setAttribute("aria-pressed",String(smoothTour));
    if(smoothTour){droneSmoothedRoll=0;runtime.rideMotionBlur=0}
  }
  motionButton.addEventListener("click",()=>{if(!droneRecActive){motionPicked=true;setTourMotion(!smoothTour)}});
  motionPreference.addEventListener?.("change",e=>{if(!motionPicked&&!droneRecActive)setTourMotion(e.matches)});
  function toggleCinemaTour(forceState = null) {
    const next = forceState !== null ? !!forceState : !runtime.cinemaActive;
    if (!next && droneRecActive) stopDroneRecording(true);
    runtime.cinemaActive = next;
    const btn = document.getElementById("btn-cinema");
    const cap = document.getElementById("cinema-caption");
    btn.classList.toggle("active", runtime.cinemaActive);
    btn.textContent = runtime.cinemaActive ? "⏹ 退出航拍" : "无人机";
    cap.classList.toggle("show", runtime.cinemaActive);
    document.body.classList.toggle("drone-mode", runtime.cinemaActive);
    if (runtime.cinemaActive) {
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
      if (typeof runtime.rideMotionBlur !== "undefined") runtime.rideMotionBlur = 0;
    }
  }

  function updateCinemaCamera(nowMs) {
    if (!runtime.cinemaActive) return false;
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
    if (typeof runtime.rideMotionBlur !== "undefined") {
      const targetMb = (filmTier(runtime.currentQuality) && !smoothTour) ? Math.max(0, Math.min(0.92, (speedBoost * 0.65 + lowAltBoost * 0.35) * 0.92)) : 0;
      runtime.rideMotionBlur = smoothTour ? 0 : runtime.rideMotionBlur + (targetMb - runtime.rideMotionBlur) * 0.15;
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
      if (runtime.cinemaActive){cinemaElapsed=0;cinemaPrevMs=null;}
    });
  }
  const btnDroneExit = document.getElementById("btn-drone-exit");
  if (btnDroneExit) btnDroneExit.addEventListener("click", () => toggleCinemaTour(false));
  window.__cinemaTour = (on) => toggleCinemaTour(on);
  window.__droneSeekSec = (sec) => { if (droneRecActive) return; if (!runtime.cinemaActive) toggleCinemaTour(true); cinemaElapsed=Math.max(0,Number(sec)||0)%getDroneTotalDur(); cinemaPrevMs=null; updateCinemaCamera(performance.now()); };

  function afterRender(now) {
    if(droneRecActive&&cinemaElapsed>=getDroneTotalDur()){
      // Give the canvas capture track a chance to observe the rendered last frame.
      if(recordFinalMs===null)recordFinalMs=now;
      else if(now-recordFinalMs>=65)stopDroneRecording(true);
    }
  }
  return {
    toggleCinemaTour, updateCinemaCamera, afterRender,
    resetClock() { cinemaPrevMs = null; },
    get recording() { return droneRecActive; },
    diagnostics() {
      return { cinemaElapsed, recording: droneRecActive, lastRecordedFlight: lastRecordedFlight && { ...lastRecordedFlight } };
    },
  };
}
