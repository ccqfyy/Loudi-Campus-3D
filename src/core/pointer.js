import * as THREE from 'three';

export function installPointerControls(
  {
    renderer,
    player,
    walking,
    keys,
    $id,
    pressStart,
    inPause,
    pauseRide,
    showActionToast,
    playBell,
    setMode,
    changeCurrentPov,
    toggleMountOrSwap,
    handleCanvasBuildingClick,
    clearPhotoSpotCamera,
    resetToMainRoad,
  },
  runtime,
) {
  const view = {
    orbitAngle: 0.5,
    orbitPitch: 0.45,
    orbitDist: 90,
    chaseCamDist: 5.55,
    sweep: { yaw: 0, pitch: 0, look: 0, tilt: 0 },
  };
  const { sweep } = view;
  function look(dx, dy, touch) {
    if (runtime.camMode === 1) {
      view.orbitAngle -= dx * (touch ? 0.0065 : 0.006);
      view.orbitPitch = THREE.MathUtils.clamp(view.orbitPitch + dy * (touch ? 0.0055 : 0.005), 0.15, 1.35);
      return;
    }
    const sensitivity = (touch ? 0.0045 : 0.004) * (walking.zoom ? .52 : 1);
    if (walking.armed) {
      walking.walkCameraYaw -= dx * sensitivity;
      player.pitch = THREE.MathUtils.clamp(player.pitch - dy * sensitivity, -1.32, 1.32);
      return;
    }
    if (!(runtime.camMode === 4 && runtime.parkAssist && runtime.activeVehicle.userData.type === 'sport')) {
      player.yaw -= dx * sensitivity;
    }
    player.pitch = THREE.MathUtils.clamp(player.pitch - dy * sensitivity, -0.85, 0.85);
  }
  const canvas = renderer.domElement;
  const locked = () => document.pointerLockElement === canvas;
  let wantsLock = false, hadLock = false;
  // Some hosts embed the game without allow-pointer-lock. Ordinary mouse
  // motion and touch still aim in that case. Only request on user gestures.
  function lockAim() {
    if (!walking.armed || !canvas.requestPointerLock || locked() || inPause() ||
        window.matchMedia?.('(any-pointer: fine)').matches === false) return;
    wantsLock = true;
    try {
      canvas.requestPointerLock()?.catch(() => {});
    } catch { /* Cursor motion remains available in embedded browsers. */ }
  }
  function unlockAim() {
    wantsLock = false;
    if (locked()) document.exitPointerLock();
  }
  document.addEventListener?.('pointerlockchange', () => {
    const wasLocked = hadLock;
    hadLock = locked();
    if (hadLock && !wantsLock) unlockAim();
    // Browsers may consume Escape themselves and emit only this event.
    if (wasLocked && !hadLock && wantsLock && walking.armed) {
      wantsLock = false;
      if (runtime.weapons.wheel.open) runtime.weapons.wheel.close();
      else pauseRide();
    }
  });
  let dragging = false,
    lastMX = 0,
    lastMY = 0;
  let downMX = 0,
    downMY = 0;
  let orbitY = 0;
  const canOrbit = () =>
    !walking.armed &&
    !runtime.cinemaActive &&
    ((runtime.camMode === 2 && walking.walkPov === 'third') ||
      (runtime.camMode === 4 &&
        runtime.isMounted &&
        runtime.activeVehicle.userData.type === 'sport' &&
        runtime.ridingPov !== 'fpv')) &&
    !runtime.doorTransit &&
    !runtime.spotCamLock &&
    !runtime.spotCamTransition &&
    !runtime.loop727.onboard;
  renderer.domElement.addEventListener('contextmenu', e => {
    if (walking.armed || canOrbit()) e.preventDefault();
  });
  window.addEventListener('blur', () => {
    walking.orbitDragging = false;
    dragging = false;
  });
  renderer.domElement.addEventListener('mousedown', e => {
    if (walking.armed) {
      e.preventDefault();
      if (runtime.weapons.wheel.open || inPause()) return;
      lockAim();
      if (e.button === 0) runtime.weapons.press();
      else if (e.button === 2) {
        walking.zoom = true;
        lastMX = e.clientX;
        lastMY = e.clientY;
      }
      return;
    }
    if (e.button === 2 && canOrbit()) {
      walking.orbitDragging = true;
      walking.orbitX = e.clientX;
      orbitY = e.clientY;
      e.preventDefault();
      return;
    }
    dragging = true;
    lastMX = downMX = e.clientX;
    lastMY = downMY = e.clientY;
    if (runtime.flyToState) runtime.flyToState = null;
    if (runtime.spotCamLock || runtime.spotCamTransition) clearPhotoSpotCamera();
  });
  window.addEventListener('mouseup', e => {
    if (walking.armed) {
      if (e.button === 0) runtime.weapons.lift();
      if (e.button === 2) walking.zoom = dragging = false;
      return;
    }
    if (e.button === 2) walking.orbitDragging = false;
    if (e.button === 0 && dragging && e.target === renderer.domElement && Math.hypot(e.clientX - downMX, e.clientY - downMY) < 6) {
      handleCanvasBuildingClick(e);
    }
    dragging = false;
  });
  window.addEventListener('mousemove', e => {
    if (walking.orbitDragging && canOrbit()) {
      if (runtime.camMode === 4) {
        const a = sweep.look - (e.clientX - walking.orbitX) * 0.007;
        sweep.look = Math.atan2(Math.sin(a), Math.cos(a));
        sweep.tilt = THREE.MathUtils.clamp(sweep.tilt + (e.clientY - orbitY) * 0.011, -1.38, 3.15);
        walking.orbitX = e.clientX;
        orbitY = e.clientY;
        return;
      }
      const a = walking.orbitYaw - (e.clientX - walking.orbitX) * 0.007;
      walking.orbitX = e.clientX;
      walking.orbitYaw = Math.atan2(Math.sin(a), Math.cos(a));
      return;
    }
    if (walking.armed) {
      if (inPause() || runtime.panel || document.hidden) return;
      const dx = e.movementX || 0, dy = e.movementY || 0;
      if (runtime.weapons.wheel.open) {
        if (locked()) runtime.weapons.wheel.move(dx, dy);
      } else if (locked() || e.target === canvas || walking.zoom) {
        look(dx, dy, false);
      }
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastMX,
      dy = e.clientY - lastMY;
    lastMX = e.clientX;
    lastMY = e.clientY;
    look(dx, dy, false);
  });
  renderer.domElement.addEventListener(
    'wheel',
    e => {
      if (walking.armed && e.deltaY) {
        if (runtime.weapons.wheel.open) return runtime.weapons.wheel.scroll(e.deltaY);
        return runtime.weapons.cycle(Math.sign(e.deltaY));
      }
      if (runtime.camMode === 1) view.orbitDist = Math.max(25, Math.min(320, view.orbitDist + e.deltaY * 0.08));
      else if (runtime.camMode === 4 && runtime.ridingPov !== 'fpv')
        view.chaseCamDist = Math.max(3.2, Math.min(8.8, view.chaseCamDist + e.deltaY * 0.004));
    },
    { passive: true },
  );

  // Multi-Touch Safe Virtual Analog Joystick
  let touchX = 0,
    touchY = 0,
    joyTouchId = null;
  const tPad = document.getElementById('touch-pad'),
    tKnob = document.getElementById('touch-knob');
  function updateJoystickFromPoint(clientX, clientY) {
    const r = tPad.getBoundingClientRect();
    const maxR = 40;
    let dx = clientX - (r.left + r.width / 2);
    let dy = clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    tKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / maxR,
      ny = -dy / maxR;
    touchX = Math.abs(nx) < 0.08 ? 0 : nx;
    touchY = Math.abs(ny) < 0.08 ? 0 : ny;
  }
  function resetJoystick() {
    joyTouchId = null;
    touchX = 0;
    touchY = 0;
    tKnob.style.transform = '';
  }
  tPad.addEventListener(
    'touchstart',
    e => {
      e.preventDefault();
      if (joyTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        updateJoystickFromPoint(t.clientX, t.clientY);
      }
    },
    { passive: false },
  );
  tPad.addEventListener(
    'touchmove',
    e => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === joyTouchId) {
          updateJoystickFromPoint(e.touches[i].clientX, e.touches[i].clientY);
          break;
        }
      }
    },
    { passive: false },
  );
  tPad.addEventListener('touchend', e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        resetJoystick();
        break;
      }
    }
  });
  tPad.addEventListener('touchcancel', resetJoystick);

  // Two-Finger Pinch-to-Zoom & Single-Finger Touch Look on 3D Canvas
  // Joystick and fire-button fingers belong to separate targets. They must
  // not turn a single-finger camera drag into a pinch.
  let touchOrigin = null;
  let canvasTouchMode = null,
    lastTouchX = 0,
    lastTouchY = 0,
    lastPinchDist = 0;
  renderer.domElement.addEventListener(
    'touchstart',
    e => {
      if (walking.armed) e.preventDefault();
      if (runtime.spotCamLock || runtime.spotCamTransition) clearPhotoSpotCamera();
      if (e.targetTouches.length === 2) {
        e.preventDefault();
        canvasTouchMode = 'pinch';
        lastPinchDist = Math.hypot(e.targetTouches[0].clientX - e.targetTouches[1].clientX, e.targetTouches[0].clientY - e.targetTouches[1].clientY);
      } else if (e.targetTouches.length === 1) {
        const t = e.targetTouches[0];
        touchOrigin = [t.clientX, t.clientY, performance.now()];
        canvasTouchMode = 'look';
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
      }
    },
    { passive: false },
  );
  renderer.domElement.addEventListener(
    'touchmove',
    e => {
      if (e.targetTouches.length === 2) {
        e.preventDefault();
        const dist = Math.hypot(e.targetTouches[0].clientX - e.targetTouches[1].clientX, e.targetTouches[0].clientY - e.targetTouches[1].clientY);
        if (lastPinchDist > 10) {
          const delta = lastPinchDist - dist;
          if (runtime.camMode === 1) view.orbitDist = Math.max(25, Math.min(320, view.orbitDist + delta * 0.45));
          else if (runtime.camMode === 4 && runtime.ridingPov !== 'fpv')
            view.chaseCamDist = Math.max(3.2, Math.min(8.8, view.chaseCamDist + delta * 0.015));
        }
        lastPinchDist = dist;
      } else if (canvasTouchMode === 'look' && e.targetTouches.length === 1) {
        e.preventDefault();
        const t = e.targetTouches[0];
        const dx = t.clientX - lastTouchX,
          dy = t.clientY - lastTouchY;
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
        look(dx, dy, true);
      }
    },
    { passive: false },
  );
  renderer.domElement.addEventListener(
    'touchend',
    e => {
      if (
        canvasTouchMode === 'look' &&
        e.targetTouches.length === 0 &&
        touchOrigin &&
        e.changedTouches[0] &&
        performance.now() - touchOrigin[2] < 410
      ) {
        const t = e.changedTouches[0];
        if (Math.hypot(t.clientX - touchOrigin[0], t.clientY - touchOrigin[1]) < 6) {
          e.preventDefault();
          if (!walking.armed) handleCanvasBuildingClick(t);
        }
      }
      touchOrigin = null;
      if (e.targetTouches.length < 2) lastPinchDist = 0;
      if (e.targetTouches.length === 0) {
        canvasTouchMode = null;
      }
    },
    { passive: false },
  );

  // Mobile Action Pad (Hold Space Brake/Drift, POV Toggle, Bell, Mount/Dismount)
  const tBrakeBtn = document.getElementById('t-brake');
  const setMobileBrake = on => {
    keys['Space'] = on;
    tBrakeBtn.classList.toggle('pressed', on);
  };
  tBrakeBtn.addEventListener(
    'touchstart',
    e => {
      e.preventDefault();
      setMobileBrake(true);
    },
    { passive: false },
  );
  tBrakeBtn.addEventListener(
    'touchend',
    e => {
      e.preventDefault();
      setMobileBrake(false);
    },
    { passive: false },
  );
  tBrakeBtn.addEventListener('touchcancel', () => setMobileBrake(false));
  tBrakeBtn.addEventListener('mousedown', () => setMobileBrake(true));
  window.addEventListener('mouseup', () => {
    if (tBrakeBtn.classList.contains('pressed')) setMobileBrake(false);
  });
  document.getElementById('t-pov').onclick = changeCurrentPov;
  document.getElementById('t-bell').onclick = () => playBell(runtime.activeVehicle.userData.type);
  const tResetBtn = document.getElementById('t-reset-road');
  if (tResetBtn) tResetBtn.onclick = () => resetToMainRoad();
  document.getElementById('t-mount').onclick = () => {
    if (runtime.camMode === 3 || runtime.loop727.onboard || inPause() || pressStart() || runtime.doorTransit) return;
    if (runtime.job && runtime.activeVehicle.userData.type === 'sport') {
      showActionToast('本段请用任务按钮上下车。');
      return;
    }
    if (
      !runtime.isMounted &&
      runtime.activeVehicle.userData.type !== 'sport' &&
      Math.hypot(player.x - runtime.activeVehicle.position.x, player.y + runtime.activeVehicle.position.z) > 4.5
    )
      setMode(4);
    else toggleMountOrSwap();
    if (!runtime.doorTransit) document.getElementById('t-mount').textContent = runtime.isMounted ? '下车' : '上车';
  };
  $id('t-mount').addEventListener('pointerdown', e => {
    if (runtime.camMode === 3) {
      keys.ShiftLeft = true;
      e.target.setPointerCapture(e.pointerId);
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    $id('t-mount').addEventListener(type, () => (keys.ShiftLeft = false));
  function release() {
    Object.keys(keys).forEach(k => (keys[k] = false));
    dragging = false;
    resetJoystick();
    setMobileBrake(false);
    canvasTouchMode = null;
  }

  return {
    view,
    release, lockAim, unlockAim,
    get touchX() {
      return touchX;
    },
    get touchY() {
      return touchY;
    },
  };
}
