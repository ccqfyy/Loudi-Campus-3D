import * as THREE from 'three';
import { bagSites, validBag, decodeBag, encodeBag } from './mailbag.js';
import { distanceTo, directionTo, nextWaypoint, readyToDeliver, setLeg } from './deliveryRoute.js';
import { stopHorizontal } from '../core/state.js';
import { distanceToSegment } from '../world/geometry.js';

export function createMissions({
  scene, player, isMobileDevice, showActionToast, setWeather, awardStamp, exportPostcardPng,
  getGroundHeight, playBell, setSeason, setMode, snapCameraBehindPlayer, setIndoorViewpoint,
  updateInteriorHUD, teleportTo, hitsCollider, guide, $id, routeEl, pressStart, inPause, getLocal,
  putLocal, refreshCover, release, paper, resume, home, startJourney,
}, runtime) {
  const { runAStar, showPath, clearNavRoute } = guide;
  const springPoints=[
    [276.8,-220,'月塘街南门','letter'],
    [276.8,-188],[277,-177],[283,-174],[304,-172],[320,-166],[338,-151],[346,-138],[348,-122],
    [348,-95],[352,-89],[360,-87],[391,-87],[505,-87],[516,-78],[518,-64],[518,-56],
    [524,-56,'学海湖西岸','park'],[531,-56],[536,-56],
    [541,-56,'学海湖 · 湖心亭','stamp'],[536,-56],[531,-56],
    [524,-56,'学海湖西岸','bike'],[518,-56],[518,-64],[516,-78],[505,-87],[391,-87],
    [360,-87],[352,-87],[348,-76],[348,-24],[348,4],[350,10],
    [352,26,'新图书馆南入口','lobby'],[362,48,'新图书馆阅览大厅','deliver']
  ];
  const springStops = springPoints.flatMap((point, i) => point[3] ? [i] : []);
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
  const rainCount = () => Number(rainCollected.ride) + Number(rainCollected.bus);
  let rainSceneBefore=null;
  const bagStorageKey='yuetang.ride.2.bag.v1';
  let bagCanSave=true,bagMemory=null;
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
  const bagCode = () => encodeBag(bagMemory);
  const bagStatus=()=>bagCanSave?'本地存档 · 重开同一份文件可续送。':'浏览器不能自动保存。关页前请记下进度码。';
  function drawBagHome(){
    $id('bag-home').hidden = runtime.journey !== 'bag';
    if (runtime.journey !== 'bag') return;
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
    if(runtime.journey!=='bag'||!pressStart())return;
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
  const roads = {
    bag: { bag: true, reset: '回上次交信点' },
    rainpost: { rain: true, reset: '回本段起点' },
    springpost: { spring: true, reset: '回上一步' },
  };
  const arrow = routeEl.querySelector('.direction svg');
  const hint = $id('stop-hint');
  const assist = $id('auto-turn');
  const keyHint = isMobileDevice ? '' : '  [E]';
  function setAssist(enabled) {
    runtime.assists = enabled;
    assist.textContent = '转向辅助 · ' + (enabled ? '开' : '关');
  }
  assist.onclick = () => setAssist(!runtime.assists);

  function endJob() {
    if (!runtime.job) return;
    clearNavRoute();
    runtime.job = null;
    marker.visible = false;
    routeEl.hidden = true;
    for (const id of ['spring-act', 'rain-actions', 'rain-bus-note', 'bag-controls']) $id(id).hidden = true;
    document.body.classList.remove('on-job', 'spring-posting', 'rain-posting', 'bag-posting');
    for (const button of document.querySelectorAll('#weather-row .w-btn')) button.disabled = false;
    $id('t-reset-road').textContent = $id('btn-reset-road').textContent = '回主路';
  }

  function startMission() {
    const r = roads[runtime.journey];
    if (!r) return;
    if (!marker) createMarker();
    runtime.job = { r };
    routeEl.hidden = false;
    document.body.classList.add('on-job', r.bag ? 'bag-posting' : r.rain ? 'rain-posting' : 'spring-posting');
    setAssist(true);
    $id('t-reset-road').textContent = $id('btn-reset-road').textContent = r.reset;
    if (r.bag) return beginBag();
    if (r.rain) return beginRain();
    setSeason('spring');
    runtime.job.idx = 0;
    showSpringStage();
  }

  function stopForAction() {
    release();
    stopHorizontal(player);
    player.vz = 0;
  }

  let marker, badge;
  function createMarker() {
    marker = new THREE.Group();
    scene.add(marker);
    const gold = new THREE.MeshBasicMaterial({ color: 0xffab31, toneMapped: false });
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(3.05, .085, 6, 56, Math.PI), gold);
    const floor = new THREE.Mesh(new THREE.RingGeometry(2.82, 3.1, 48), gold);
    floor.rotation.x = -Math.PI / 2;

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const pen = canvas.getContext('2d');
    for (const [radius, color] of [[120, '#ffbc53'], [105, '#114e47']]) {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(128, 128, radius, 0, Math.PI * 2);
      pen.fill();
    }
    pen.strokeStyle = '#fff5d9';
    pen.lineWidth = 10;
    pen.lineJoin = 'round';
    pen.strokeRect(64, 84, 128, 88);
    pen.beginPath();
    pen.moveTo(64, 84);
    pen.lineTo(128, 136);
    pen.lineTo(192, 84);
    pen.stroke();
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    badge = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }));
    marker.add(hoop, floor, badge);
  }

  function showLeg(offset, opacity, visible = true) {
    const { path, goal } = runtime.job;
    clearNavRoute();
    marker.visible = visible && !!goal;
    if (!marker.visible) return;
    const [x, y] = goal;
    const prev = path.at(-2);
    marker.position.set(x, getGroundHeight(x, y) + offset, -y);
    marker.rotation.y = prev ? Math.atan2(prev[0] - x, y - prev[1]) : 0;
    if (path.length > 1) showPath(path, opacity);
  }

  function showStop(number, total, title) {
    $id('stop-label').textContent = number + ' / ' + total + ' · ' + title;
    $id('meter').style.width = ((number - 1) * 100 / total) + '%';
  }

  function showSpringStage() {
    const job = runtime.job;
    const to = springStops[job.idx], from = springStops[job.idx - 1] ?? 0;
    job.stage = springPoints[to][3];
    const stage = springStages[job.stage];
    setLeg(job, springPoints.slice(from, to + 1).map(p => p.slice(0, 2)), stage.range);
    showLeg(.21, .84, job.idx > 0 && job.stage !== 'deliver');
    showStop(job.idx + 1, springStops.length, stage.title);
    const motor = runtime.activeVehicle.userData.type === 'sport';
    $id('spring-act').textContent = (motor ? stage.tap.replace('骑往', '前往') : stage.tap) + keyHint;
    $id('spring-act').hidden = true;
  }

  function rideProgress(now) {
    const job = runtime.job;
    if (job.r.bag) return bagProgress(now);
    const rain = job.r.rain;
    const stage = rain ? rainStageMeta[job.stage] : springStages[job.stage];
    const dist = distanceTo(player, job.goal);
    const ready = readyToDeliver(runtime, dist);
    const target = nextWaypoint(runtime);
    arrow.style.transform = 'rotate(' + (dist < .2 ? 0 : -directionTo(player, target)) + 'rad)';
    const motor = runtime.activeVehicle.userData.type === 'sport';
    const mode = rain ? job.mode : runtime.camMode;
    let message;
    if (ready) {
      message = motor && !rain ? stage.help.replaceAll('骑向','驶向').replaceAll('骑到','到达') : stage.help;
    } else if (dist <= job.reach) {
      message = rain ? '先停稳，再继续。' : isMobileDevice ? '停稳后可操作。' : '松开 W 或按空格停稳。';
    } else {
      const travel = mode === 2 ? '步行' : motor ? '驾车' : '骑行';
      message = Math.ceil(dist) + ' 米 · ' + travel + ' · ' + (runtime.assists ? '沿金线' : '手动转向');
    }
    if (hint.textContent !== message) hint.textContent = message;
    $id(rain ? 'rain-actions' : 'spring-act').hidden = !ready;
    const size = THREE.MathUtils.clamp(dist * .055, .75, 4.1);
    badge.scale.setScalar(size);
    badge.position.y = size * .5 + (rain ? 2.72 + .09 * Math.sin(now * .0031) : 2.65 + .1 * Math.sin(now * .0035));
  }

  function springAction(){
    if(!runtime.job?.r.spring||inPause()||runtime.panel||!readyToDeliver(runtime))return;
    const action=runtime.job.stage;
    stopForAction();
    if(action==='letter')showActionToast('已领取信封 · 下一站：学海湖西岸',3500);
    if(action==='park'){
      // Park on shore. A compact car stays on the same approach; put the walker at the bridge centerline.
      setMode(2);
      if(runtime.activeVehicle.userData.type==='sport'&&!hitsCollider(524,-56,.15)){player.x=524;player.y=-56;player.z=getGroundHeight(524,-56);}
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
      runtime.lastReceipt='学海湖心亭　/　春日邮差';
      endJob();
      paper('月塘来信  /  春日邮差','这封信，送到了。','<b>春日邮戳已收集</b> · 南门领信 → 学海湖心亭 → 新图书馆\n\n“今天的风把湖面吹皱了。等你回娄底，我们一起走过那座小桥。”\n\n'+(first?'给这一趟留一张带春日邮戳的明信片。':'春日邮戳可以再次保存。')+(runtime.storageOK?'':'\n本页仍可下载，浏览器没有保存邮戳进度。'),[
        ['保存春日邮戳明信片',()=>exportPostcardPng(true)],['继续自由漫游',()=>{runtime.journey='free';resume()}],
        ['再送一封',startJourney],['返回首页',home]
      ]);
      return;
    }
    runtime.job.idx++;
    showSpringStage();
    rideProgress(performance.now());
  }
  $id('spring-act').onclick=springAction;
  function rewindSpring(){
    const k = springStops[runtime.job.idx - 1] ?? 0;
    const a = springPoints[k], b = springPoints[k + 1];
    release();
    if(a[3]==='lobby')setIndoorViewpoint(362,48,0);
    else{
      const walk=a[3]==='park'||a[3]==='stamp';
      const yaw=Math.atan2(a[0]-b[0],b[1]-a[1]);
      if(walk)setIndoorViewpoint(a[0],a[1],yaw);
      else{teleportTo({x:a[0],y:a[1],yaw,name:a[2]},true);setMode(4);}
    }
    player.vz=0;showSpringStage();rideProgress(performance.now());showActionToast('已回到上一步，已完成的邮路保留');
  }
  function restoreRainScene(){
    if(!rainSceneBefore)return;
    const prev=rainSceneBefore;rainSceneBefore=null;
    runtime.currentHour=prev.hour;$id('time-slider').value=runtime.currentHour;setWeather(prev.weather);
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
    player.pitch=-.07;stopHorizontal(player); player.vz = 0;
    snapCameraBehindPlayer();updateInteriorHUD();
  }
  function beginRain(){
    rainSceneBefore={weather:runtime.currentWeather,hour:runtime.currentHour};
    runtime.currentHour=12;$id('time-slider').value=12;setWeather('rain');
    for (const b of document.querySelectorAll('#weather-row .w-btn')) b.disabled = b.dataset.weather !== 'rain';
    runtime.job.branch = null;
    rainPose(rainBook, null, 2);
    rainLeg('pickup', [rainBook], 2, rainLibraryStop);
  }

  function rainLeg(stage, path, mode, board = runtime.job.board) {
    const job = runtime.job, meta = rainStageMeta[stage];
    Object.assign(job, { stage, mode, board });
    setLeg(job, path, meta.reach);
    const picking = stage === 'pickup';
    routeEl.hidden = false;
    showLeg(.18, .86, !picking);
    showStop(meta.n, 3, stage === 'reboard' ? job.station + ' · 回到车上' : meta.title);
    $id('rain-bike').hidden = $id('rain-bus').hidden = !picking;
    $id('rain-act').hidden = picking;
    $id('rain-act').textContent = picking ? '' : meta.action + keyHint;
    rideProgress(performance.now());
  }
  function chooseRain(branch){
    if(!runtime.job?.r.rain||runtime.job.stage!=='pickup'||inPause()||runtime.panel||!readyToDeliver(runtime))return;
    const d=runtime.job;d.branch=branch;
    if(branch==='ride'){
      rainPose(rainRoadRide[0],rainRoadRide[1],4);
      rainLeg('square',rainRoadRide,4);
      showActionToast('回信已装好 · 沿金线前往文化广场',3300);
    }else{
      const stop=runtime.loop727.point(runtime.loop727.stops[rainLibraryStop].s);
      const path=[rainDoor,[352,18],[356,13],[stop.x,-stop.z]];
      rainPose(path[0],path[1],2);
      rainLeg('board',path,2,rainLibraryStop);
      showActionToast('回信已装好 · 沿金线步行到 727 站',3300);
    }
  }
  function rainDo(){
    if(!runtime.job?.r.rain||inPause()||runtime.panel||runtime.loop727.onboard||!readyToDeliver(runtime))return;
    const d=runtime.job;
    stopForAction();
    if(d.stage==='square'){
      if(runtime.ambientOn)playBell(runtime.activeVehicle.userData.type);
      rainLeg('deliver',rainRoadGate,4);
      showActionToast('已记下广场的车铃声 · 继续到南门',3600);
    }else if(d.stage==='board'||d.stage==='reboard'){
      routeEl.hidden=true;marker.visible=false;
      $id('rain-bus-note').hidden=false;
      runtime.loop727.boardAt(d.board);
    }else if(d.stage==='deliver'){
      const kind=d.branch,mark=rainMarks[kind];
      if(!mark)return;
      rainCollected[kind]=true;putLocal('rain.mark.'+kind,'1');
      runtime.lastReceipt=mark.receipt;endJob();
      const total = rainCount();
      paper('月塘来信  /  雨天回信','南门收到回信了。','<div class="rain-ends"><b>'+mark.label+'已收集</b> · 雨天邮戳 '+total+'/2</div>'+
        mark.body+'\n\n'+(total===2?'这两条走法的邮戳都找齐了。':'换一种走法，再收另一枚雨天邮戳。')+
        (runtime.storageOK?'':'\n浏览器未保存进度，仍可下载这次的明信片。'),[
          ['保存'+mark.label+'明信片',()=>exportPostcardPng(false,kind)],['改走另一条路',startJourney],
          ['继续自由漫游',()=>{runtime.journey='free';restoreRainScene();resume()}],['返回首页',home]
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
      runtime.job.station=st.name;
      const path=[[x,y]];rainPose(path[0],null,2);
      rainLeg('reboard',path,2,index);showActionToast('这是'+st.name+'，回信还在 · 可从本站重新上车',4300);
    }
  }
  $id('rain-bike').onclick=()=>chooseRain('ride');
  $id('rain-bus').onclick=()=>chooseRain('bus');
  $id('rain-act').onclick=rainDo;
  function beginBag(){
    if(!bagMemory||bagMemory.done.length===3)bagMemory={v:1,done:[],target:null};
    $id('bag-controls').hidden = false;
    const previous=bagSites[bagMemory.done.at(-1)];
    if(previous)bagRestorePose();
    else bagPlan();
    saveBag();bagProgress(performance.now());
    if(previous)showActionToast('已从'+previous.name+'继续这袋信 · 已送 '+bagMemory.done.length+'/3',3100);
  }
  function bagRestorePose() {
    const previous = bagSites[bagMemory.done.at(-1)];
    const [x, y] = previous?.p ?? [276.8, -220];
    const goal = bagSites[bagMemory.target]?.p;
    const path = goal ? runAStar(x, y, ...goal) : [];
    const next = path.find(([u, v]) => Math.hypot(u - x, v - y) > 2);
    const yaw = next ? Math.atan2(x - next[0], next[1] - y) : 0;
    teleportTo({ x, y, yaw, name: previous?.name ?? '月塘街南门' }, true);
    setMode(4);
    snapCameraBehindPlayer();
    // Teleportation can redirect a blocked checkpoint to the nearest road.
    bagPlan(player.x === x && player.y === y ? path : undefined);
  }
  function bagPlan(raw) {
    const job = runtime.job, goal = bagSites[bagMemory.target]?.p;
    raw ??= goal ? runAStar(player.x, player.y, ...goal) : [];
    const path = raw.filter((a,i) => !i || Math.hypot(a[0]-raw[i-1][0], a[1]-raw[i-1][1]) > .12);
    setLeg(job, path, 3.8, goal);
    job.routeError = !!goal && path.length < 2 && distanceTo(player, goal) > job.reach;
    job.nextPlan = performance.now() + 1700;
    showLeg(.2, .87);
    updateBagDestinations();
  }
  function updateBagDestinations() {
    const { done, target } = bagMemory;
    for (const button of document.querySelectorAll('#bag-destinations button')) {
      const id = button.dataset.bag, site = bagSites[id];
      const delivered = done.includes(id), selected = id === target;
      button.dataset.done = String(delivered);
      button.setAttribute('aria-pressed', String(selected));
      button.textContent = (delivered ? '✓ ' : selected ? '● ' : '○ ') + site.short;
      button.setAttribute('aria-label', site.name + (delivered ? ' · 已送达，读回信' : selected ? ' · 当前目标' : ' · 待投递'));
    }
    const title = target ? '去' + bagSites[target].name : '选下一封要送的信';
    $id('stop-label').textContent = done.length + ' / 3 封 · ' + title;
    $id('meter').style.width = (done.length * 100 / 3) + '%';
    if (!target) {
      $id('bag-deliver').hidden = true;
      hint.textContent = '绿色为当前目标，打勾的可以重读回信。';
      arrow.style.transform = '';
    }
  }
  function bagProgress(now) {
    const d = runtime.job, v = bagSites[bagMemory.target];
    if (!v) return;
    const gap = distanceTo(player, d.goal);
    const ready = readyToDeliver(runtime, gap);
    $id('bag-deliver').hidden = !ready;
    let a = nextWaypoint(runtime);
    if (a && now >= d.nextPlan && !ready) {
      const prev = d.path[d.index - 1] ?? a;
      if (distanceToSegment(player.x, player.y, ...prev, ...a) > 16) {
        bagPlan();
        a = nextWaypoint(runtime);
      }
    }
    const rem = a ? distanceTo(player, a) + d.remaining[d.index] : gap;
    const msg=ready?'已到收件点 · '+v.recipient:
      gap<d.reach?'先停稳，再交信。':d.routeError?'当前没有可通行的指路；回到路面后重选，或回上次交信点。':
      '沿路约 '+Math.max(1,Math.ceil(rem))+' 米 · '+(runtime.assists?'辅助转向':'手动转向');
    if(hint.textContent!==msg)hint.textContent=msg;
    arrow.style.transform = !a || ready ? '' : 'rotate(' + (-directionTo(player, a)) + 'rad)';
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
      n===3?[['再领三封',startJourney],['自由漫游',()=>{runtime.journey='free';resume()}],['返回首页',home]]:
      [['继续这一袋',resume],['返回首页，保留这一袋',home]]);
    bagPauseCopy();
  }
  function bagSelect(id){
    if(!runtime.job?.r.bag||inPause()||runtime.panel||!Object.hasOwn(bagSites,id))return;
    if(bagMemory.done.includes(id)){
      paper('校园邮袋  /  回信',bagSites[id].item,bagLetter(id),[['收好回信',resume],['查看这一袋',bagReview]]);
      return;
    }
    bagMemory.target=id;saveBag();bagPlan();bagProgress(performance.now());
  }
  function bagDeliver(){
    if(!runtime.job?.r.bag||inPause()||runtime.panel||!readyToDeliver(runtime))return;
    const id=bagMemory.target,v=bagSites[id];
    bagMemory.done.push(id);bagMemory.target=null;
    stopForAction();
    saveBag();
    if(bagMemory.done.length===3){endJob();bagReview();return;}
    bagPlan();bagProgress(performance.now());
    paper('校园邮袋  /  '+bagMemory.done.length+' 封已送',v.item,bagLetter(id)+bagCopyLine(),
       [['收好回信，选下一站',resume],['查看这一袋',bagReview],['返回首页，保留这一袋',home]]);
    bagPauseCopy();
  }
  document.querySelectorAll('#bag-destinations button').forEach(b=>b.onclick=()=>bagSelect(b.dataset.bag));
  $id('bag-deliver').textContent='交出这封信' + keyHint;
  $id('bag-deliver').onclick=bagDeliver;
  function rewindJob() {
    const job = runtime.job;
    if (!job) return;
    if (job.r.bag) {
      bagRestorePose();
      showActionToast('回到上次交信点 · 已送的信保留');
    } else if (job.r.rain) {
      rainPose(job.path[0], job.path[1], job.mode);
      rainLeg(job.stage, job.path, job.mode);
      showActionToast('已回本段起点 · 信封和走法保留');
    } else {
      rewindSpring();
    }
  }

  function stats() {
    const job = runtime.job;
    const waypoint = job?.path?.[job.index]?.slice() ?? null;
    return {
      springStage: job?.r.spring ? job.stage : null,
      springTarget: job?.r.spring ? waypoint : null,
      rainStage: job?.r.rain ? job.stage : null,
      rainBranch: job?.r.rain ? job.branch : null,
      rainTarget: job?.r.rain ? waypoint : null,
      bagOrder: job?.r.bag ? [...bagMemory.done] : null,
      bagCurrent: job?.r.bag ? bagMemory.target : null,
      bagWaypoint: job?.r.bag ? waypoint : null,
    };
  }

  return {
    startMission, endJob, rewindJob, rideProgress, stats,
    springAction, restoreRainScene, rainDo, leaveRainBus, drawBagHome, bagReview, bagDeliver,
    get rainCount() { return rainCount(); },
    get springCollected() { return springCollected; },
    get bagCanSave() { return bagCanSave; },
    get bagMemory() { return bagMemory; },
  };
}
