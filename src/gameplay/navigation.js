import { createRoadAnchors } from '../systems/roadAnchors.js';
import * as THREE from 'three';
import { CAMPUS_BUILDINGS, GROUND_LOOKS } from '../data/guide.js';
import { createRouteSolver } from '../systems/routing.js';
import { stopHorizontal } from '../core/state.js';

export function createNavigation({
  DATA, renderer, postFx, scene, camera, skyDome, showActionToast, updateSunShadowFollow, colliders, worldGrp,
  bldGrp, toggleCinemaTour, camTreeObstacles, camRailObstacles, getGroundHeight, player, walking, keys,
  parkNeighbourhood, parkObstacleDepth, allRoadSegments, hitsCollider, getBatchedGroup, streamScenery,
  clearPhotoSpotCamera, pressStart, inPause, release, closePanels, isTouchMoving, resetFrameClock,
}, runtime) {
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
    const s=runtime.groundObservation;if(!s||!s.views.length)return;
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
    const s=runtime.groundObservation;if(!s)return;
    runtime.groundObservation=null;
    navGrp.visible=s.guide;highlightGrp.visible=s.outline;
    document.body.classList.remove('ground-observing');
    document.getElementById('ground-observe').hidden=true;
    release();
    skyDome.mesh.position.set(player.x,0,-player.y);
    updateSunShadowFollow();
    streamScenery();
    resetFrameClock();
    if(s.opener?.isConnected)s.opener.focus({preventScroll:true});
  }
  function openGroundLook(button){
    if(runtime.groundObservation||!selectedBuilding||!GROUND_LOOKS[selectedBuilding.id]||runtime.job||runtime.doorTransit||
       runtime.cinemaActive||runtime.loop727.onboard||pressStart()||inPause())return false;
    const inputMoving=keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||isTouchMoving();
    if(Math.hypot(player.vx,player.vy)>.03||Math.abs(player.vz)>.03||(runtime.camMode===2&&Math.abs(walking.walkDrive)>.03)||inputMoving){
      showActionToast('停稳后再切到建筑观察。');return false;
    }
    const b=selectedBuilding,views=groundLookChoices(b);
    if(!views.length){showActionToast('这座楼当前没有可用的地面机位。');return false;}
    closePanels();release();
    runtime.groundObservation={building:b,views,index:0,camera:camera.clone(),dirty:true,opener:button,sized:'',guide:navGrp.visible,outline:highlightGrp.visible};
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
    const s=runtime.groundObservation,v=s.camera,c=renderer.domElement;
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

  const anchors = createRoadAnchors(DATA, hitsCollider);

  // Obstacle-aware A*. Roads are cheapest. A plaza or a short walk can connect an entrance
  // that is not itself part of the street network. Never force a straight line through a wall.
  let routeSolver;
  function runAStar(sx, sy, gx, gy) {
    routeSolver ??= createRouteSolver({ DATA, colliders, camTreeObstacles, allRoadSegments, hitsCollider });
    return routeSolver.solve(sx, sy, gx, gy);
  }
  function refreshDirections(){
    const m=activeNavMeta, path=runtime.activeNavPath;
    if(!m||m.startName!=='当前位置'||runtime.camMode===1||runtime.camMode===3||runtime.currentIndoorVenue||runtime.cinemaActive||runtime.panel==='lens-btn')return;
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
    const seconds=Math.max(1,Math.round(dist*60/(runtime.camMode===2?80:260)));
    const eta=seconds<60?seconds+' 秒':Math.floor(seconds/60)+' 分'+(seconds%60?seconds%60+' 秒':'钟');
    document.getElementById('nb-meta').innerHTML='<b>'+label+'</b>　余 '+dist+' 米 · '+(runtime.camMode===2?'步行':'骑行')+'约 '+eta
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

  let activeNavMeta = null;
  let selectedBuilding = null;
  let chosenStartId = "__player__";

  function clearNavRoute() {
    while (navGrp.children.length) {
      const ch = navGrp.children[0];
      navGrp.remove(ch);
      if (ch.geometry) ch.geometry.dispose();if(ch.material)ch.material.dispose();
    }
    runtime.activeNavPath = [];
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
    runtime.activeNavPath = pts;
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
    if(runtime.groundObservation)closeGroundLook();
    if(selectedBuilding && !runtime.activePhotoSpot && (runtime.spotCamLock||runtime.spotCamTransition))clearPhotoSpotCamera();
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
    if (!b || runtime.job) return;
    if(runtime.cinemaActive)toggleCinemaTour(false);
    closePanels();clearBuildingHighlight();clearPhotoSpotCamera();
    const span=Math.max(58, Math.min(165,Math.max(b.sx,b.sy)*1.45));
    const to=new THREE.Vector3(b.cx,Math.max(3,b.h*.36),-b.cy);
    const eye=to.clone().add(new THREE.Vector3(.36,.54,.81).multiplyScalar(span));
    const f=camera.getWorldDirection(new THREE.Vector3());
    runtime.spotCamTransition={p0:camera.position.clone(),p1:eye,l0:camera.position.clone().addScaledVector(f,32),l1:to,t:0,dur:.96};
    stopHorizontal(player);
    highlightBuilding(b,true);
  }

  const _pickRay = new THREE.Raycaster();
  const _pickNdc = new THREE.Vector2();
  function handleCanvasBuildingClick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    _pickNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pickNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _pickRay.setFromCamera(_pickNdc, camera);
    if(runtime.job||runtime.cinemaActive)return;
    const hits = _pickRay.intersectObjects([bldGrp,worldGrp,getBatchedGroup()], true);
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
    if (runtime.activeNavPath.length >= 2) {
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
    roadNodes: anchors.count,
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
      roadNodes: anchors.count,
      buildings: CAMPUS_BUILDINGS.length,
    }),
  };

  function showDeliveryPath(path, opacity) {
    runtime.activeNavPath = path;
    const { mesh } = buildGlowingRibbon(path);
    mesh.material.blending = THREE.NormalBlending;
    mesh.material.opacity = opacity;
    navGrp.add(mesh);
  }

  return {
    nearestRoad: anchors.nearest, runAStar, showDeliveryPath, clearNavRoute, refreshDirections,
    showGroundAngle, closeGroundLook, openGroundLook, renderGroundLook,
    clearBuildingHighlight, handleCanvasBuildingClick, updateSmartGuide,
    get selectedBuilding() { return selectedBuilding; },
    get route() { return activeNavMeta; },
  };
}
