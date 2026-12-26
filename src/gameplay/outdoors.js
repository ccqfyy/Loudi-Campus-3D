import { createFishingRod } from './fishing.js';

export function createOutdoorActivities(
  {
    scene,
    camera,
    player,
    walking,
    walkRig,
    walkerArms,
    resetWalkGait,
    $id,
    getLocal,
    putLocal,
    release,
    closePanels,
    showActionToast,
  },
  runtime,
) {
  // The two straight segments and semicircular bends share the painted lane centres.
  const lap = { progress: 0, best: +getLocal('oval.best10') || 0, laps: 0, time: 0, last: null, active: false };
  const fishing = { state: 0, age: 0, wait: 0, fish: '', count: +getLocal('xuehai.catch10') || 0, x: 0, y: 0 };
  const formatLapTime = sec =>
    Math.floor(sec / 60) + '′' + String(Math.floor(sec) % 60).padStart(2, '0') + '″' + (Math.floor(sec * 10) % 10);
  function trackProgress(x, y) {
    const h = 84.4,
      r = 37.175,
      H = h + Math.PI * r,
      dx = x - 226,
      dy = y - 163;
    const offset = Math.max(0, Math.abs(dy) - h / 2),
      radius = Math.hypot(dx, offset);
    if (radius < 36.27 || radius > 44.9) return null;
    let s = dx >= 0 ? dy + h / 2 : H + h / 2 - dy;
    if (dy > h / 2) s = h + r * Math.atan2(offset, dx);
    else if (dy < -h / 2) s = H + h + r * Math.atan2(offset, -dx);
    return s / (2 * H);
  }
  function updateLap(progress, dt) {
    const l = lap;
    let delta = l.last === null ? 0 : progress - l.last;
    delta -= Math.round(delta);
    if (Math.abs(delta) > 0.004) {
      l.time = l.progress = delta = 0;
      l.active = false;
    }
    if (Math.abs(delta) > 0.000001) l.active = true;
    l.last = progress;
    if (l.active) {
      l.time += dt;
      l.progress += delta;
    }
    if (Math.abs(l.progress) >= 0.99995) {
      const save = !l.best || l.time < l.best;
      if (save && l.time > 0) {
        l.best = l.time;
        putLocal('oval.best10', String(l.best));
      }
      l.laps++;
      showActionToast((save ? '个人最佳' : '完成一圈') + '　' + formatLapTime(l.time), 3200);
      l.progress -= Math.sign(l.progress);
      l.time = 0;
      l.active = false;
    }
    const m = Math.floor(Math.abs(l.progress) * 400);
    const title10 = '田径场　' + m + ' / 400 m　' + formatLapTime(l.time);
    if ($id('venue10').textContent === title10) return;
    $id('venue10').textContent = title10;
    $id('note10').textContent =
      '按内圈折算 · 已跑 ' + l.laps + ' 圈　' + (l.best ? '最佳 ' + formatLapTime(l.best) : '沿跑道前进，自动计时');
  }
  const updateRod = createFishingRod({ scene, camera, player, walkRig, walkerArms });

  function canFish() {
    return (
      runtime.camMode === 2 && !walking.armed &&
      !runtime.isMounted &&
      player.x >= 532 &&
      player.x <= 545.7 &&
      Math.abs(player.y + 56) < (player.x < 536 ? 1.47 : 4.54) &&
      !runtime.job &&
      !runtime.loop727.onboard &&
      !runtime.doorTransit &&
      !runtime.cinemaActive &&
      !runtime.activePhotoSpot
    );
  }
  function cast() {
    if (!canFish()) return;
    const f = fishing;
    if (!f.state) {
      release();
      closePanels();
      f.state = 1;
      f.x = player.x;
      f.y = player.y;
      f.side = player.y >= -56 ? 1 : -1;
      if (player.x < 535) f.side = 1;
      player.yaw = Math.atan2(-Math.max(0, 536.2 - f.x), 7 * f.side);
      walking.walkCameraYaw = player.yaw;
      walking.orbitYaw = 0;
      resetWalkGait();
      f.age = 0;
      f.wait = 1.92 + Math.random() * (runtime.currentWeather === 'rain' ? 2.36 : 4.01);
    } else {
      if (f.state === 2) {
        const n = Math.random();
        f.fish = n < (runtime.currentHour > 17 ? 0.3 : 0.12) ? '锦鲤' : n < 0.56 ? '鲫鱼' : '草鱼';
        f.count++;
        putLocal('xuehai.catch10', String(f.count));
        showActionToast('钓到' + f.fish + ' · 已放回学海湖', 2800);
      } else showActionToast('收竿早了，等浮漂下沉再试', 2200);
      f.state = 0;
      updateRod(null);
    }
  }
  $id('cast10').onclick = cast;
  function updateOutdoors(dt, t) {
    const f = fishing,
      l = lap,
      card = $id('outdoor10'),
      btn = $id('cast10');
    const play =
      runtime.camMode === 2 &&
      !runtime.job &&
      !runtime.isMounted &&
      !runtime.cinemaActive &&
      !runtime.loop727.onboard &&
      !runtime.doorTransit &&
      !runtime.activePhotoSpot &&
      !runtime.groundObservation &&
      !runtime.spotCamLock &&
      !runtime.spotCamTransition &&
      !runtime.panel;
    const pos = play ? trackProgress(player.x, player.y) : null;
    const pier = play && canFish();
    if (pos === null) {
      l.last = null;
      l.time = l.progress = 0;
      l.active = false;
    }
    if (!pier || Math.hypot(player.x - f.x, player.y - f.y) > 0.34 || Math.abs(player.vz) > 0.1) f.state = 0;
    if (f.state) {
      f.age += dt;
      if (f.age >= f.wait + 1.65) {
        f.state = 0;
        showActionToast('鱼游走了，可以再抛一次', 1900);
      } else if (f.age >= f.wait) f.state = 2;
    }
    updateRod(f.state ? f : null, t);
    card.hidden = !pier && pos === null;
    btn.hidden = !pier;
    if (card.hidden) return;
    if (pier) {
      btn.classList.toggle('bite10', f.state === 2);
      const label10 = ['抛竿 E', '收线 E', '提竿 E'][f.state];
      if (btn.textContent === label10 && $id('venue10').textContent.startsWith('学海湖') && f.state === 0) return;
      btn.textContent = label10;
      $id('venue10').textContent = ['学海湖 · 垂钓', '留意浮漂', '咬钩了，快提竿！'][f.state];
      $id('note10').textContent = f.state
        ? '走动可收竿 · 等浮漂下沉'
        : '已放流 ' + f.count + ' 尾' + (f.fish ? '　上次钓到' + f.fish : '');
    } else updateLap(pos, dt);
  }

  return { cast, update: updateOutdoors };
}
