import * as THREE from 'three';
import { bagSites, validBag, decodeBag, encodeBag } from './mailbag.js';
import { stopHorizontal } from '../core/state.js';

export function createMissions({
  scene, player, isMobileDevice, showActionToast, setWeather, awardStamp, exportPostcardPng,
  getGroundHeight, playBell, setSeason, setMode, snapCameraBehindPlayer, setIndoorViewpoint,
  updateInteriorHUD, teleportTo, hitsCollider, guide, $id, routeEl, pressStart, inPause, getLocal,
  putLocal, bestKey, timeLabel, replay, refreshCover, release, paper, resume, home, startJourney,
}, runtime) {
  const { runAStar, showDeliveryPath, clearNavRoute } = guide;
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
    $id('bag-home').hidden=runtime.journey!=='bag';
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
  const roads={
    bag:{label:'校园邮袋',points:[],bag:true,brief:'领三封信，自选图书馆、体育馆、学海湖的投递顺序。'},
    rainpost:{label:'雨天回信',points:[],rain:true,brief:'在新图书馆领信；自己骑，或搭游戏内 727 到南门。两种走法各有一枚邮戳。'},
    springpost:{label:'春日邮差',points:springPoints,spring:true,brief:'从南门领信，步行至湖心亭盖章，再送到新图书馆。不计时。'}
  };
  for(const r of Object.values(roads)){
    r.total=0;r.stops=[];
    r.points.forEach((a,i)=>{if(i){const p=r.points[i-1];r.total+=Math.hypot(a[0]-p[0],a[1]-p[1])}if(a[2])r.stops.push(i)});
  }

  function endJob(){
    if(runtime.job)clearNavRoute();
    replay.hide();runtime.job=null;routeEl.hidden=true;routeEl.classList.remove('spring-run');$id('spring-act').hidden=true;
    routeEl.classList.remove('rain-run');
    $id('rain-actions').hidden=$id('rain-bus-note').hidden=true;
    routeEl.classList.remove('bag-run');$id('bag-controls').hidden=true;
    document.body.classList.remove('on-job','spring-posting','rain-posting','bag-posting');marker.visible=false;
    for(const b of document.querySelectorAll('#weather-row .w-btn'))b.disabled=false;
    $id('t-reset-road').textContent='回主路';$id('btn-reset-road').textContent='回主路';
  }

  function startMission(r) {
    if (r.bag) return beginBag();
    if (r.rain) return beginRain();
    runtime.job={r,idx:0,cursor:r.spring?0:1,start:0,penalty:0,paused:0,elapsed:0};
    routeEl.hidden=false;document.body.classList.add('on-job');runtime.assists=true;
    if(r.spring){
      setSeason('spring');
      routeEl.classList.add('spring-run');document.body.classList.add('spring-posting');
      $id('auto-turn').textContent='转向辅助 · 开';
      $id('t-reset-road').textContent=$id('btn-reset-road').textContent='回上一步';
      showSpringStage();
      return;
    }
    replay.start();
    $id('auto-turn').textContent='转向辅助 · 开';
    $id('t-reset-road').textContent='回上一站 +3 秒';$id('btn-reset-road').textContent='回上一站';
    showDeliveryPath(r.points.map(a => a.slice(0, 2)), .84);
    nextMark();
    rideProgress(performance.now());
  }
  $id('auto-turn').onclick=()=>{runtime.assists=!runtime.assists;$id('auto-turn').textContent='转向辅助 · '+(runtime.assists?'开':'关')};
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
    const {r,idx}=runtime.job,i=r.stops[idx],dest=r.points[i],p=r.points[i-1];
    marker.visible=true;marker.position.set(dest[0],.21,-dest[1]);marker.rotation.y=Math.atan2(p[0]-dest[0],dest[1]-p[1]);
    $id('stop-label').textContent=(idx+1)+' / '+r.stops.length+' · '+dest[2];
    $id('meter').style.width=(idx/r.stops.length*100)+'%';
  }
  function springStage(){
    return springStages[runtime.job.r.points[runtime.job.r.stops[runtime.job.idx]][3]];
  }
  function springStop(){
    return runtime.job.r.points[runtime.job.r.stops[runtime.job.idx]];
  }
  function springDistance(){
    const [x,y]=springStop();
    return Math.hypot(player.x-x,player.y-y);
  }
  function springReady(){
    return springDistance()<=springStage().range&&(runtime.camMode===2||runtime.camMode===4)&&
      (runtime.camMode!==4||Math.abs(player.speed)<1.7);
  }
  function showSpringStage(){
    clearNavRoute();
    const {r,idx}=runtime.job,i=r.stops[idx],dest=r.points[i],from=idx?r.stops[idx-1]:0;
    const stage=springStage();
    marker.visible=idx>0&&dest[3]!=='deliver';
    marker.position.set(dest[0],.21+getGroundHeight(dest[0],dest[1]),-dest[1]);
    const p=r.points[i-1];
    if(p)marker.rotation.y=Math.atan2(p[0]-dest[0],dest[1]-p[1]);
    $id('stop-label').textContent=(idx+1)+' / '+r.stops.length+' · '+stage.title;
    $id('spring-act').textContent=(runtime.activeVehicle.userData.type==='sport'?stage.tap.replace('骑往','前往'):stage.tap)+(isMobileDevice?'':'  [E]');
    $id('spring-act').hidden=true;
    $id('meter').style.width=(idx/r.stops.length*100)+'%';
    if(i>from&&dest[3]!=='deliver'){
      showDeliveryPath(r.points.slice(from, i + 1).map(a => a.slice(0, 2)), .84);
    }
  }
  function springProgress(now){
    const stage=springStage(),dist=springDistance(),ready=springReady(),motor=runtime.activeVehicle.userData.type==='sport';
    const aim=routeTarget();
    document.querySelector('.direction svg').style.transform='rotate('+((dist<.2?0:-directionTo(aim)))+'rad)';
    let hint='';
    if(ready)hint=motor?stage.help.replaceAll('骑向','驶向').replaceAll('骑到','到达'):stage.help;
    else if(dist<=stage.range)hint=isMobileDevice?'停稳后可操作。':'松开 W 或按空格停稳。';
    else hint=Math.ceil(dist)+' 米 · '+(runtime.camMode===2?'步行':motor?'驾车':'骑行')+' · '+(runtime.assists?'沿金线':'手动转向');
    const h=$id('stop-hint');if(h.textContent!==hint)h.textContent=hint;
    $id('spring-act').hidden=!ready;
    const size=Math.max(.75,Math.min(4.1,dist*.055));
    badge.scale.setScalar(size);badge.position.y=2.65+size*.5+.10*Math.sin(now*.0035);
  }
  function springAction(){
    if(!runtime.job?.r.spring||inPause()||runtime.panel||!springReady())return;
    const dest=springStop(),action=dest[3];
    release();stopHorizontal(player); player.vz = 0;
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
    runtime.job.idx++;runtime.job.cursor=runtime.job.r.stops[runtime.job.idx-1]+1;showSpringStage();springProgress(performance.now());
  }
  $id('spring-act').onclick=springAction;
  function rewindSpring(){
    const {r,idx}=runtime.job,k=idx?r.stops[idx-1]:0,a=r.points[k],b=r.points[k+1];
    runtime.job.cursor=idx?k+1:0;release();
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
    document.body.classList.add('on-job','rain-posting');
    for(const b of document.querySelectorAll('#weather-row .w-btn'))b.disabled=b.dataset.weather!=='rain';
    routeEl.hidden=false;routeEl.classList.add('rain-run');runtime.assists=true;
    $id('auto-turn').textContent='转向辅助 · 开';
    $id('t-reset-road').textContent=$id('btn-reset-road').textContent='回本段起点';
    runtime.job={r:roads.rainpost,rain:{branch:null,stage:'pickup',path:[rainBook],index:0,mode:2,board:rainLibraryStop,station:''}};
    rainPose(rainBook,null,2);showRainStage();
  }
  function rainLeg(stage,path,mode,board){
    const d=runtime.job.rain;Object.assign(d,{stage,path,index:path.length>1?1:0,mode,board:board??d.board});
    showRainStage();
  }
  function showRainStage(){
    const d=runtime.job.rain,m=rainStageMeta[d.stage];
    routeEl.hidden=false;
    clearNavRoute();
    const goal=d.path[d.path.length-1],prev=d.path.at(-2);
    marker.visible=d.stage!=='pickup';
    marker.position.set(goal[0],getGroundHeight(...goal)+.18,-goal[1]);
    marker.rotation.y=prev?Math.atan2(prev[0]-goal[0],goal[1]-prev[1]):0;
    $id('stop-label').textContent=m.n+' / 3 · '+(d.stage==='reboard'?d.station+' · 回到车上':m.title);
    $id('meter').style.width=((m.n-1)*100/3)+'%';
    if(d.path.length>1){
      showDeliveryPath(d.path, .86);
    }
    rainProgress(performance.now());
  }
  function rainRange(d){
    const [x,y]=d.path.at(-1);return Math.hypot(player.x-x,player.y-y);
  }
  function rainReady(d,dist=rainRange(d)){
    return dist<=rainStageMeta[d.stage].reach&&(runtime.camMode!==4||Math.abs(player.speed)<1.7);
  }
  function rainTarget(d){
    const lead=runtime.camMode===2?1.2:Math.max(3,Math.abs(player.speed)*.63);
    let a=d.path[d.index];
    while(d.index<d.path.length-1&&Math.hypot(player.x-a[0],player.y-a[1])<lead)a=d.path[++d.index];
    return a;
  }
  function rainSteer(fwd,turn,brake){
    const d=runtime.job.rain;
    if(runtime.loop727.onboard||d.stage==='pickup'||d.stage==='reboard'||!runtime.assists||Math.abs(turn)>.28||brake)return [fwd,turn,brake];
    if(runtime.camMode===4&&rainRange(d)<rainStageMeta[d.stage].reach&&fwd>=0)return [0,0,true];
    if(fwd<=.05)return [fwd,turn,brake];
    const a=rainTarget(d),delta=directionTo(a),dist=Math.hypot(player.x-a[0],player.y-a[1]);
    if(runtime.camMode===2)return [Math.abs(delta)>.65||rainReady(d)?0:fwd,THREE.MathUtils.clamp(delta*2.3,-1,1),brake];
    const desired=Math.abs(delta)>.58?3:(dist<9?4.05:9.1);
    const speed=Math.max(0,player.speed);
    return [speed>desired+.4?0:fwd,THREE.MathUtils.clamp(delta*2.45,-1,1),speed>desired+1];
  }
  function rainProgress(now){
    const d=runtime.job.rain,m=rainStageMeta[d.stage],dist=rainRange(d),ready=rainReady(d,dist);
    const aim=rainTarget(d);
    document.querySelector('.direction svg').style.transform='rotate('+(dist<.2?0:-directionTo(aim))+'rad)';
    const hint=ready?m.help:dist<=m.reach?'先停稳，再继续。':
      Math.ceil(dist)+' 米 · '+(d.mode===2?'步行':runtime.activeVehicle.userData.type==='sport'?'驾车':'骑行')+' · '+(runtime.assists?'沿金线':'手动转向');
    const h=$id('stop-hint');if(h.textContent!==hint)h.textContent=hint;
    $id('rain-actions').hidden=!ready;
    const picking=d.stage==='pickup';$id('rain-bike').hidden=$id('rain-bus').hidden=!picking;
    const a=$id('rain-act');a.hidden=picking;
    const lbl=picking?'':m.action+(isMobileDevice?'':'  [E]');if(a.textContent!==lbl)a.textContent=lbl;
    const size=Math.max(.75,Math.min(4.1,dist*.055));
    badge.scale.setScalar(size);badge.position.y=2.72+size*.5+.09*Math.sin(now*.0031);
  }
  function chooseRain(branch){
    if(!runtime.job?.r.rain||runtime.job.rain.stage!=='pickup'||inPause()||runtime.panel||!rainReady(runtime.job.rain))return;
    const d=runtime.job.rain;d.branch=branch;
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
    if(!runtime.job?.r.rain||inPause()||runtime.panel||runtime.loop727.onboard||!rainReady(runtime.job.rain))return;
    const d=runtime.job.rain;
    release();stopHorizontal(player); player.vz = 0;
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
      const total=Number(rainCollected.ride)+Number(rainCollected.bus);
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
      runtime.job.rain.station=st.name;
      const path=[[x,y]];rainPose(path[0],null,2);
      rainLeg('reboard',path,2,index);showActionToast('这是'+st.name+'，回信还在 · 可从本站重新上车',4300);
    }
  }
  $id('rain-bike').onclick=()=>chooseRain('ride');
  $id('rain-bus').onclick=()=>chooseRain('bus');
  $id('rain-act').onclick=rainDo;
  function beginBag(){
    if(!bagMemory||bagMemory.done.length===3)bagMemory={v:1,done:[],target:null};
    runtime.job={r:roads.bag,bag:{path:[],index:0,nextPlan:0,routeError:false,uiKey:''}};
    routeEl.hidden=false;routeEl.classList.add('bag-run');
    document.body.classList.add('on-job','bag-posting');$id('bag-controls').hidden=false;
    runtime.assists=true;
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
    const d=runtime.job.bag,goal=bagSites[bagMemory.target];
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
      showDeliveryPath(d.path, .87);
    }
  }
  function bagAim(){
    const d=runtime.job.bag,p=d.path;
    if(!p.length)return null;
    let a=p[d.index];
    // Follow intermediate waypoints closely enough to respect narrow paths.
    const lead=Math.max(1.7,Math.min(3.8,Math.abs(player.speed)*.51));
    while(d.index<p.length-1&&Math.hypot(a[0]-player.x,a[1]-player.y)<lead)a=p[++d.index];
    return a;
  }
  function bagReady(){
    const p=bagSites[bagMemory.target]?.p;
    return !!p&&Math.hypot(player.x-p[0],player.y-p[1])<3.8&&(runtime.camMode!==4||Math.abs(player.speed)<1.8);
  }
  function bagSteer(fwd,turn,brake,dt){
    if(!runtime.assists||!bagMemory.target||Math.abs(turn)>.28||brake)return [fwd,turn,brake];
    const p=bagSites[bagMemory.target].p,gap=Math.hypot(player.x-p[0],player.y-p[1]);
    if(gap<3.8&&fwd>=0)return [0,0,true];
    if(fwd<=.05)return [fwd,turn,brake];
    const a=bagAim();
    if(!a||runtime.job.bag.routeError)return [fwd,turn,brake];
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
    const d=runtime.job.bag,v=bagSites[bagMemory.target],done=bagMemory.done.length;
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
      '沿路约 '+Math.max(1,Math.ceil(rem))+' 米 · '+(runtime.assists?'辅助转向':'手动转向');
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
    if(!runtime.job?.r.bag||inPause()||runtime.panel||!bagReady())return;
    const id=bagMemory.target,v=bagSites[id];
    bagMemory.done.push(id);bagMemory.target=null;
    release();stopHorizontal(player); player.vz = 0;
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
    if(!runtime.job)return;
    if(runtime.job.r.bag){bagRestorePose();showActionToast('回到上次交信点 · 已送的信保留');return;}
    if(runtime.job.r.rain){
      const d=runtime.job.rain;d.index=d.path.length>1?1:0;
      rainPose(d.path[0],d.path[1],d.mode);showRainStage();showActionToast('已回本段起点 · 信封和走法保留');
      return;
    }
    if(runtime.job.r.spring){rewindSpring();return;}
    const {r,idx}=runtime.job,k=idx?r.stops[idx-1]:0,a=r.points[k],b=r.points[k+1];
    if(runtime.job.start){replay.record(true);runtime.job.penalty+=3000}
    runtime.job.cursor=k+1;
    teleportTo({x:a[0],y:a[1],yaw:Math.atan2(a[0]-b[0],b[1]-a[1]),name:a[2]||'南门入口'},true);
    player.steer=player.lean=0;
    showActionToast(runtime.job.start?'已返回上一站，用时增加 3 秒':'已回到起点');
  }
  function routeTarget(){
    const {r,idx}=runtime.job,i=r.stops[idx];
    let a=r.points[runtime.job.cursor];
    const dist=a=>Math.hypot(a[0]-player.x,a[1]-player.y);
    const lead=runtime.job.r.spring?(runtime.camMode===2?1.15:Math.max(3,Math.abs(player.speed)*.63)):Math.max(4.6,Math.abs(player.speed)*.89);
    while(runtime.job.cursor<i&&dist(a)<lead)a=r.points[++runtime.job.cursor];
    return a;
  }
  function directionTo(dest){
    const diff=Math.atan2(player.x-dest[0],dest[1]-player.y)-player.yaw;
    return Math.atan2(Math.sin(diff),Math.cos(diff));
  }
  function steerJob(fwd,turn,brake,dt){
    if(runtime.job?.r.bag)return bagSteer(fwd,turn,brake,dt);
    if(runtime.job?.r.rain)return rainSteer(fwd,turn,brake);
    if(runtime.job?.r.spring&&runtime.camMode===4&&springDistance()<springStage().range&&fwd>=0&&
       Math.abs(turn)<.28&&runtime.assists)return [0,0,true];
    if(!runtime.job||!runtime.assists||fwd<=.05||Math.abs(turn)>.28||brake)return [fwd,turn,brake];
    const a=routeTarget(),delta=directionTo(a),d=Math.hypot(player.x-a[0],player.y-a[1]);
    if(runtime.job.r.spring){
      if(runtime.camMode===2)return [Math.abs(delta)>.65||springReady()?0:fwd,THREE.MathUtils.clamp(delta*2.3,-1,1),brake];
      const desired=Math.abs(delta)>.58?3:(d<9?4.1:10);
      const speed=Math.max(0,player.speed);
      return [speed>desired+.4?0:fwd,THREE.MathUtils.clamp(delta*2.45,-1,1),speed>desired+1];
    }
    const near=runtime.job.cursor<runtime.job.r.points.length-1 && d<21;
    const slow=Math.abs(delta)>.46?4.5:(near?7.7:15);
    const speed=Math.max(player.speed,0);
    if(speed>slow+.5)fwd=0;
    return [fwd,THREE.MathUtils.clamp(delta*2.25,-1,1),speed>slow+2.5];
  }
  function rideProgress(now){
    if(!runtime.job)return;
    if(runtime.job.r.bag){bagProgress(now);return;}
    if(runtime.job.r.rain){rainProgress(now);return;}
    if(runtime.job.r.spring){springProgress(now);return;}
    const {r,idx}=runtime.job,stop=r.stops[idx],dest=r.points[stop];
    if(!runtime.job.start&&Math.hypot(player.x-276.8,player.y+220)>.08)runtime.job.start=now;
    runtime.job.elapsed=runtime.job.start?Math.max(0,now-runtime.job.start+runtime.job.penalty):0;
    replay.tick(now);
    const dist=Math.hypot(dest[0]-player.x,dest[1]-player.y);
    if(dist<(stop===r.points.length-1?5.4:7.75)&&runtime.job.start){
      replay.split();runtime.job.idx++;runtime.job.cursor=stop+1;
      if(runtime.job.idx===r.stops.length){finishRide();return}
      if(runtime.ambientOn)playBell(runtime.activeVehicle.userData.type);
      nextMark();return;
    }
    const t=routeTarget();
    document.querySelector('.direction svg').style.transform='rotate('+(-directionTo(t))+'rad)';
    $id('stop-hint').textContent=runtime.job.start?Math.ceil(dist)+' 米 · '+(runtime.assists?'辅助转向':'手动转向'):(isMobileDevice?'推住摇杆向前出发':'按住 W 出发')+' · 起步计时';
    $id('stop-time').textContent=timeLabel(runtime.job.elapsed);
    const size=Math.max(1.12,Math.min(6,dist*.052));
    badge.scale.setScalar(size);badge.position.y=3.87+size*.45+.16*Math.sin(now*.0035);
  }
  function finishRide(){
    const {elapsed,r}=runtime.job, key='best.'+bestKey(),old=+getLocal(key),record=!old||elapsed<old;
    if(record)putLocal(key,Math.round(elapsed));
    const splitSheet=replay.save();
    runtime.lastReceipt=r.label+'   /   '+timeLabel(elapsed);
    stopHorizontal(player);
    endJob();
    const result='<b>'+timeLabel(elapsed)+'</b>　'+(record?(old?'刷新纪录':'首次送达'):'最佳 '+timeLabel(old))+'　·　'+Math.round(r.total)+' 米';
    paper('投递完成  /  '+r.label,r.title,result+splitSheet+r.letter+(runtime.storageOK?'':'\n当前浏览器无法保存纪录。'),[
      ['继续自由漫游',resume],['保存投递明信片',()=>{exportPostcardPng()}],[runtime.storageOK?'挑战纪录影子':'再骑一次',startJourney],['返回首页',home]
    ]);
  }

  return {
    roads, rainCollected, startMission, endJob, rewindJob, steerJob, rideProgress,
    springStop, springAction, restoreRainScene, rainDo, leaveRainBus, drawBagHome, bagReview, bagDeliver,
    get springCollected() { return springCollected; },
    get bagCanSave() { return bagCanSave; },
    get bagMemory() { return bagMemory; },
  };
}
