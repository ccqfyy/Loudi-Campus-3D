function journeyInfo(runtime, missions, stamps, mobile) {
  const { journey, loop727, currentWeather, currentHour, activeVehicle } = runtime;
  switch (journey) {
    case 'bus':
      return {
        status: '全程 ' + (loop727.dist / 1000).toFixed(2) + ' 公里',
        tip: '自动行驶，站站停靠。点站名可跳站，下车后接着骑。',
        action: '乘车出发',
        note: '跟车、前排、鸟瞰三种视角 · 游戏观光线路',
      };
    case 'springpost':
      return {
        status: missions.springCollected ? '春日邮戳已收集 ✓' : '限定春日邮戳',
        tip: '从南门领信，步行至湖心亭盖章，再送到新图书馆。不计时。',
        action: '开启春日路线',
        note: '固定为春季 · 不限时 · 随时可回到上一步',
      };
    case 'rainpost':
      return {
        status: '雨天邮戳 ' + missions.rainCount + '/2',
        tip: '在新图书馆领信；自己骑，或搭游戏内 727 到南门。两种走法各有一枚邮戳。',
        action: '去图书馆取回信',
        note: '从午雨出发 · 不限时 · 两种走法可重玩',
      };
    case 'bag': {
      const { bagMemory, bagCanSave } = missions;
      const done = bagMemory?.done.length ?? 0;
      return {
        status: '已送 ' + done + '/3',
        tip: '领三封信，自选图书馆、体育馆、学海湖的投递顺序。' + (done && done < 3 ? ' 从最近已送入口续上。' : ''),
        action: done === 3 ? '重新领取三封信' : bagMemory ? '继续校园邮袋' : '领取三封信',
        note: bagCanSave ? '不限时 · 可切换目标 · 本地续送' : '不能自动保存 · 请保留邮袋进度码',
      };
    }
    default:
      return {
        status: '已收集 ' + Object.values(stamps).filter(s => s.done).length + ' / 5 枚印章',
        tip: currentWeather === 'rain' ? '看同学撑伞经过，听雨落在学海湖上。'
          : currentHour >= 19 ? '骑过亮灯的宿舍楼，到湖心亭看夜色。'
          : mobile ? '在南门点车铃，看鸽群飞过金色门拱。' : '在南门按 B 响铃，看鸽群飞过金色门拱。',
        action: activeVehicle.userData.type === 'sport' ? '开跑车出发' : '骑车出发',
        note: mobile ? '左手摇杆移动 · 右手滑动看风景' : 'W A S D 移动   ·   鼠标拖动转向   ·   Esc 暂停',
      };
  }
}

export function createCover({
  $id, coverEl, isMobileDevice, missions, stamps, setSeason, setWeather, swapActiveVehicleType, putLocal,
}, runtime) {
  const choices = coverEl.querySelectorAll('[data-tour], [data-veh], [data-season], [data-moment]');
  const weatherAt = hour => hour === 12 ? 'rain' : 'clear';
  for (const button of choices) {
    const { tour, veh, season, moment } = button.dataset;
    button.onclick = () => {
      if (tour) {
        runtime.journey = tour;
        if (tour === 'springpost') setSeason('spring');
        $id('bag-import-status').textContent = '';
      } else if (veh) {
        if (veh !== runtime.activeVehicle.userData.type) swapActiveVehicleType(veh);
        putLocal('vehicle.pick', veh);
      } else if (season) {
        setSeason(season);
      } else {
        runtime.currentHour = Number(moment);
        $id('time-slider').value = runtime.currentHour;
        setWeather(weatherAt(runtime.currentHour));
      }
      refreshCover();
    };
  }

  function refreshCover() {
    const { journey, currentHour, currentWeather, currentSeason, activeVehicle } = runtime;
    for (const button of choices) {
      const { tour, veh, season, moment } = button.dataset;
      const active = tour === journey || veh === activeVehicle.userData.type || season === currentSeason ||
        (Number(moment) === currentHour && currentWeather === weatherAt(currentHour));
      if (season) button.disabled = journey === 'springpost';
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    const bus = journey === 'bus';
    $id('cover-vehicles').hidden = bus;
    $id('bus-choice').hidden = !bus;
    $id('vtitle').textContent = bus ? '观光车票' : '挑一辆车';
    if (bus) $id('ticket-note').textContent = runtime.loop727.ticket ? '已集齐一圈 ✓' : '环游一圈领票';
    $id('rain-bike').textContent = activeVehicle.userData.type === 'sport' ? '开车送回信' : '骑车送回信';
    missions.drawBagHome();

    const info = journeyInfo(runtime, missions, stamps, isMobileDevice);
    $id('tour-tip').textContent = info.tip;
    $id('best-time').textContent = info.status;
    $id('btn-start').disabled = false;
    $id('btn-start').firstElementChild.textContent = info.action;
    $id('load-note').textContent = info.note;
  }
  return refreshCover;
}
