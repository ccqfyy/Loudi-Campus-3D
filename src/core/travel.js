import { stopHorizontal } from './state.js';

// Orbit and free flight suspend movement without changing which vehicle was
// parked. Walking and driving establish a definite mount state.
export function enterMode(runtime, mode, ground, chase = false) {
  if (![1, 2, 3, 4].includes(mode)) return false;
  const { player } = runtime;
  runtime.camMode = mode;
  if (mode !== 4) {
    stopHorizontal(player);
    runtime.parkAssist = false;
  }
  if (mode === 2 || mode === 4) {
    runtime.isMounted = mode === 4;
    player.z = ground;
  } else if (mode === 3) player.z = Math.max(10, player.z);
  if (chase) runtime.ridingPov = 'chase';
  return true;
}

export function createTravelControls({
  $id, camera, pedestrian, vehiclePhysics, getGroundHeight, drivingRestrictedHall,
  clearPhotoSpotCamera, showActionToast, toggleMountOrSwap, snapCameraBehindPlayer,
}, runtime) {
  const { player } = runtime;
  const { walking, walkRig, resetWalkGait, switchWalkPov } = pedestrian;
  const btn = $id('pov-btn'), direct = $id('walk-pov-direct'), mobile = $id('t-pov');
  const modeButtons = document.querySelectorAll('[data-mode]');
  const modeButton = document.querySelector('[data-mode="4"]');
  function changeCurrentPov() {
    if (runtime.camMode === 2) switchWalkPov();
    else toggleRidingPov();
  }
  function updatePovButton() {
    const { activeVehicle } = runtime;
    const onFoot=runtime.camMode===2,car=activeVehicle.userData.type==='sport';
    btn.style.display = (onFoot || runtime.camMode===4&&runtime.isMounted) ? "inline-block" : "none";
    const label=onFoot?(walking.walkPov==="first"?"步行 · 第一人称":walking.walkEffective==="third"?"步行 · 第三人称":"步行 · 收近视角"):
      runtime.ridingPov==="fpv"?(car?"驾驶舱视角":"第一人称"):"第三人称";
    if(btn.textContent!==label)btn.textContent=label;
    direct.hidden=!onFoot;
    const directLabel=label+' [V]';if(direct.textContent!==directLabel)direct.textContent=directLabel;
    const ml = walking.armed ? (walking.walkEffective === 'first' ? '第一人称' : '第三人称') : onFoot?(walking.walkPov==="first"?"步行·一人称":walking.walkEffective==="third"?"步行·三人称":"步行·收近"):"视角";
    if(mobile.textContent!==ml)mobile.textContent=ml;
    const modeLabel=car?'驾车':'骑行';if(modeButton.textContent!==modeLabel)modeButton.textContent=modeLabel;
  }
  function toggleRidingPov(forcePov) {
    if(runtime.camMode!==4&&!runtime.isMounted){
      showActionToast('请先上车，再切换骑行视角。');return;
    }
    clearPhotoSpotCamera();
    runtime.ridingPov = forcePov || (runtime.ridingPov === "chase" ? "fpv" : "chase");
    if (runtime.camMode !== 4 && runtime.isMounted) setMode(4);
    updatePovButton();
    if (runtime.ridingPov === "fpv") {
      player.pitch = runtime.activeVehicle.userData.type==="sport"?-.12:-.26;
      camera.fov = 66;
    } else {
      player.pitch = -0.06;
      camera.fov = 54;
    }
    camera.updateProjectionMatrix();
    snapCameraBehindPlayer();
  }

  function setMode(mode, { alignVehicle = !runtime.isMounted, chase = false } = {}) {
    const { activeVehicle, camMode } = runtime;
    if (mode === 4 && drivingRestrictedHall(player.x, player.y, player.z)) {
      showActionToast('室内场馆请步行浏览，走出大门后可按 4 / G 骑车');
      return false;
    }
    const ground = mode === 2 || mode === 4 ? getGroundHeight(player.x, player.y) : player.z;
    if (!enterMode(runtime, mode, ground, chase)) return false;
    if (mode !== 2) runtime.weapons?.holster();
    clearPhotoSpotCamera();
    if (mode !== 2) walkRig.visible = false;
    else if (camMode !== 2) {
      walking.walkArm = 0;
      walking.walkEffective = 'first';
      walking.walkCameraYaw = player.yaw;
      resetWalkGait();
    }
    if (mode === 4 && alignVehicle) {
      activeVehicle.position.set(player.x, ground, -player.y);
      activeVehicle.rotation.y = player.yaw;
    }
    if (mode !== 4) {
      vehiclePhysics.isDrifting = false;
      if (activeVehicle.userData.riderFpvGrp) activeVehicle.userData.riderFpvGrp.visible = false;
    }
    for (const button of modeButtons) button.classList.toggle('active', Number(button.dataset.mode) === mode);
    updatePovButton();
    $id('mode-pill').textContent = ['','1 环绕鸟瞰','步行探索','3 自由飞行',modeButton.textContent][mode];
    return true;
  }

  function manualWalkMode() {
    if (runtime.camMode === 4 && runtime.isMounted && runtime.activeVehicle.userData.type === 'sport') toggleMountOrSwap();
    else setMode(2);
  }
  function summonVehicle() {
    setMode(4, { alignVehicle: true });
  }
  for (const button of modeButtons) {
    const mode = Number(button.dataset.mode);
    button.onclick = mode === 2 ? manualWalkMode : () => setMode(mode);
  }
  btn.onclick = changeCurrentPov;
  direct.onclick = switchWalkPov;
  return { setMode, updatePovButton, toggleRidingPov, changeCurrentPov, manualWalkMode, summonVehicle };
}
