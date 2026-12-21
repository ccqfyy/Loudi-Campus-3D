import * as THREE from 'three';

export function createBus({
    scene, camera, showActionToast, crash12, formatHourLabel, exportPostcardPng, trailPts, csMat,
    player, playBell, updateAtmosphere, setMode, snapCameraBehindPlayer, teleportTo, clearNavRoute,
    clearBuildingHighlight, clearPhotoSpotCamera, $id, getLocal, putLocal, release, closePanels,
    paper, resume, home, startJourney, leaveRainBus,
  }, runtime) {
  /*
   * 727 环线是游戏里的观光线路，站位以本作的二维校内道路为准。
   * 设计参考 (独立实现，无外部素材请求)
   * https://github.com/mamunur-ynu/ynu-bus-tracker-app    车辆和到站信息同步
   * https://github.com/zhipengGui/cqu-campus-3d           校车跟拍、走偏重算
   * https://github.com/mrdoob/three.js/blob/dev/examples/webgl_geometry_extrude_splines.html  弧长采样和前视相机
   * https://github.com/nedcut/flyrace                     最佳成绩同场回放
   * https://github.com/yoonmax/stryde                     分段用时与采样插值
   */
  const loop727=(()=>{
    const V=THREE.Vector3, pi=Math.PI, TAU=pi*2;
    // [x, y, stop title, passenger notes, safe place to resume on a bicycle]
    const nodes=[
      [301,-172,'南门','拖动画面回望南门，金色的弧线就在身后。',[276.8,-220,0]],
      [320,-166],[338,-151],[346,-138],[348,-123],
      [348,-87,'知行广场','往东走是学海湖。栈桥的尽头，藏着一枚湖心亭印章。',[365,-87,-pi/2]],
      [348,-12],[348,2],[350,8],[355,10],
      [364,10,'新图书馆','朝北穿过广场，进图书馆读一封夹在书页里的信。',[352,24,-.35]],
      [395,10],[521,10],[554,10],[560,12],[562,18],[562,33],
      [562,76,'东苑公寓','车窗外一排排阳台，装着无数个熄灯后的悄悄话。',[562,76,-pi/2]],
      [562,148,'学生食堂','饭点将近。沿前面的路口往西，就能找到食堂。',[554,111,pi/2]],
      [562,228],[562,271],[560,277],[553,280],[480,278],[396,276],
      [332,272,'体育馆北','银色拱顶就在左边。想试试三分球吗？下车直达西门。',[283,205,-pi/2]],
      [283,267],[230,266],[182,266],[175,266],[171,263],[171,246],
      [171,186,'田径场','看台和红色跑道从左边掠过。听，还记得运动会上的加油声吗？',[171,163,-pi/2]],
      [170,101],[168,69],[166,9],[166,-18],
      [166,-74,'综合楼','路旁的圆顶是综合楼报告厅。下一站，又回到出发的地方。',[159,-90,pi/2]],
      [166,-122],[169,-138],[179,-151],[194,-163],[212,-170],[229,-174],[255,-175],[279,-175]

    ];
    const curve=new THREE.CatmullRomCurve3(nodes.map(([x,y])=>new V(x,0,-y)),true,'centripetal');
    curve.arcLengthDivisions=6000;
    const length=curve.getLength(), mod=d=>((d%length)+length)%length;
    const point=(d,out)=>curve.getPointAt(mod(d)/length,out);
    const stationData=nodes.flatMap((a,i)=>a[2]?[{name:a[2],text:a[3],drop:a[4],s:curve.getLengths(6000)[Math.round(i*6000/nodes.length)]%length}]:[]);
    const count=stationData.length, track=curve.getSpacedPoints(300);
    const face=(s)=>{const a=point(s-1.4),b=point(s+1.4);return Math.atan2(a.x-b.x,a.z-b.z)};
    let onboard=false, index=0, s=0, v=0, dwell=5, rate=1, view=0, requested=false, rebuild=true;
    let ticket=getLocal('loop.ticket')==='1',tripStart=0,legs=0;
    const set=(id,text)=>{const a=$id(id);if(a.textContent!==text)a.textContent=text};
    let orbit=0,tilt=0,drag=null,idle=0;
    const surface=$id('ride727');
    surface.addEventListener('pointerdown',e=>{
      if(e.target.closest('button')||!e.isPrimary||e.button!==0)return;
      surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    });
    surface.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      orbit+=(e.clientX-drag.x)*.007;
      tilt=THREE.MathUtils.clamp(tilt+(e.clientY-drag.y)*.004,-.20,.70);
      drag.x=e.clientX;drag.y=e.clientY
    });
    for(const key of ['lostpointercapture','pointercancel','pointerup'])surface.addEventListener(key,e=>{
      if(drag&&drag.id===e.pointerId){drag=null;idle=2.6}
    });
    const root=new THREE.Group();scene.add(root);root.name='月塘街 · 727 环校巴士';
    // Static parts are combined in one vertex-coloured buffer per object.
    const boxUnit=new THREE.BoxGeometry().toNonIndexed(), roundUnit=new THREE.SphereGeometry(1,12,7).toNonIndexed(), drumUnit=new THREE.CylinderGeometry(1,1,1,24).toNonIndexed();
    const enamel=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.10});
    function builder(parent){
      const pos=[],colors=[],norm=[],obj=new THREE.Object3D(),t=new V(), c=new THREE.Color();
      function shape(base,col,x,y,z,w,h,l,rx=0,ry=0,rz=0){
        c.setHex(col).convertSRGBToLinear();
        obj.position.set(x,y,z);obj.scale.set(w,h,l);obj.rotation.set(rx,ry,rz);obj.updateMatrix();
        const g=base.attributes, mat=new THREE.Matrix3().getNormalMatrix(obj.matrix);
        for(let i=0;i<g.position.count;i++){
          t.fromBufferAttribute(g.position,i).applyMatrix4(obj.matrix);pos.push(t.x,t.y,t.z);
          t.fromBufferAttribute(g.normal,i).applyMatrix3(mat).normalize();norm.push(t.x,t.y,t.z);
          colors.push(c.r,c.g,c.b)
        }
      }
      return {
        box:(...q)=>shape(boxUnit,...q),oval:(...q)=>shape(roundUnit,...q),cyl:(...q)=>shape(drumUnit,...q),
        finish:()=>{
          const g=new THREE.BufferGeometry();
          for(const [key,vals] of [['position',pos],['normal',norm],['color',colors]])g.setAttribute(key,new THREE.Float32BufferAttribute(vals,3));
          const m=new THREE.Mesh(g,enamel);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
        }
      }
    }
    const dark=0x132934, pine=0x08665b, ivory=0xfff0c9, brass=0xf1ad42, tint=0x234a52, grey=0x44545a;
    function board(parent,w,h,x,y,z,ry,paint){
      const canvas=document.createElement('canvas');canvas.width=768;canvas.height=Math.round(768*h/w);
      const ctx=canvas.getContext('2d'),H=canvas.height;ctx.textAlign='center';ctx.textBaseline='middle';
      const label=(t,x,y,size,color)=>{ctx.font='bold '+size+'px "Microsoft YaHei", sans-serif';ctx.fillStyle=color;ctx.fillText(t,x,y)};
      paint(ctx,H,label);
      const tx=new THREE.CanvasTexture(canvas);tx.encoding=THREE.sRGBEncoding;tx.anisotropy=4;
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx,toneMapped:false}));
      sign.position.set(x,y,z);sign.rotation.y=ry;parent.add(sign);return sign
    }
    const {box,oval,cyl,finish}=builder(root);
    box(dark,0,.405,0,1.9,.25,4.32);
    box(ivory,0,1.065,0,2.08,1.11,4.68);
    box(pine,0,.73,0,2.108,.605,4.70);
    box(brass,0,.965,0,2.122,.045,4.71);
    box(dark,0,1.789,0,2.058,1.21,4.613);
    box(ivory,0,2.40,0,2.101,.25,4.685);
    box(pine,0,2.566,0,2.169,.13,4.809);
    box(brass,0,2.521,0,2.18,.044,4.82);
    box(ivory,0,2.663,0,2.068,.094,4.65);
    box(0xede1c7,0,2.765,.6,1.51,.158,1.67);
    for(let i=0;i<10;i++)box(grey,0,2.848,.26+i*.093,1.22,.012,.037);
    const tireGroup=[];
    for(const side of [-1,1]){
      box(dark,0,.472,side*2.363,2.145,.135,.126);
      box(brass,0,.493,side*2.43,1.84,.032,.013);
      box(tint,0,1.785,side*2.331,1.913,1.032,.06);
      box(0x426774,0,2.119,side*2.363,1.87,.236,.009);
      box(dark,0,1.78,side*2.37,.049,1.066,.032);
      box(0x121f23,0,2.378,side*2.36,1.69,.266,.049);
      box(brass,0,.704,side*2.361,.57,.17,.032);
      for(const dx of [-1,1]){
        box(ivory,dx*1.004,1.895,side*2.298,.098,1.24,.121);
        box(dark,dx*.842,.80,side*2.36,.286,.22,.062);
        box(side===1?0xea3521:0xffe7a7,dx*.842,.81,side*2.40,.235,.136,.049);
        box(brass,dx*.842,.67,side*2.395,.227,.056,.042);
      }
      board(root,1.56,.205,0,2.373,side*2.389,side===1?0:pi,(ctx,H,label)=>{
        ctx.fillStyle='#102929';ctx.fillRect(0,0,768,H);label('727',111,H*.56,82,'#ffc350');label('娄职 · 环校巴士',476,H*.55,63,'#ffedbd')
      });
      board(root,1.48,.242,side*1.05,1.114,.28,side*pi/2,(ctx,H,label)=>{
        ctx.fillStyle='#fff0c9';ctx.fillRect(0,0,768,H);label('娄 底 职 业 技 术 学 院',384,H*.53,61,'#0a5548')
      });
      for(let i=-2;i<=2;i++){
        box(tint,side*1.042,1.806,i*.893,.034,1.028,.814);
        box(0x486470,side*1.061,2.124,i*.893,.015,.263,.805);
        box(dark,side*1.072,1.993,i*.893,.019,.037,.821);
        box(ivory,side*1.065,1.806,(i-.49)*.893,.037,1.12,.049)
      }
      box(dark,side*1.179,2.194,-2.17,.345,.045,.055);
      box(pine,side*1.343,2.062,-2.17,.12,.317,.139);
      box(grey,side*1.343,2.062,-2.087,.096,.264,.036);
      for(const zz of [-1.476,1.476]){
        cyl(dark,side*1.058,.41,zz,.471,.052,.471,0,0,pi/2);
        const wheel=new THREE.Group();root.add(wheel);
        wheel.position.set(side*1.105,.382,zz);tireGroup.push(wheel);
        const b=builder(wheel);
        b.cyl(0x182329,0,0,0,.373,.216,.373,0,0,pi/2);
        b.cyl(ivory,side*.112,0,0,.268,.031,.268,0,0,pi/2);
        b.cyl(pine,side*.127,0,0,.207,.05,.207,0,0,pi/2);
        b.cyl(brass,side*.16,0,0,.088,.023,.088,0,0,pi/2);
        for(let j=0;j<6;j++)b.oval(ivory,side*.155,.152*Math.cos(j*pi/3),.152*Math.sin(j*pi/3),.014,.021,.021);
        b.finish()
      }
      box(0x93a8a1,side*.414,1.393,2.387,.023,.397,.019,0,0,side*1.1);
    }
    box(dark,1.081,1.345,-1.765,.039,1.868,.815);
    for(const x of [-1,1])box(tint,1.107,1.39,-1.765+x*.196,.027,1.676,.331);
    for(let i=0;i<4;i++)box(dark,0,1.025+i*.048,2.359,.841,.021,.026);
    finish();
    board(root,.55,.158,0,.704,2.382,0,(ctx,H,label)=>{
      ctx.fillStyle='#ffc754';ctx.fillRect(0,0,768,H);label('月塘  0727',384,H*.56,133,'#14282c')
    });
    const rear=new THREE.MeshBasicMaterial({color:0xff3018,toneMapped:false});
    const head=new THREE.MeshBasicMaterial({color:0xffedac,toneMapped:false});
    for(const dx of [-1,1])for(const a of [-1,1]){
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(.184,.084,.024),a===1?rear:head);
      lamp.position.set(dx*.842,.81,a*2.424);root.add(lamp)
    }
    const beamTex=(()=>{
      const sheet=document.createElement('canvas');sheet.width=sheet.height=128;
      const ctx=sheet.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
      for(const [p,a] of [[0,.69],[.24,.55],[.66,.21],[1,0]])fade.addColorStop(p,'rgba(255,246,212,'+a+')');
      ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
      return new THREE.CanvasTexture(sheet);
    })();
    const spill=new THREE.Mesh(new THREE.PlaneGeometry(6.65,15.3),new THREE.MeshBasicMaterial({map:beamTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffd982}));
    spill.position.set(0,.075,-6.84);spill.rotation.x=-pi/2;root.add(spill);
    const drop=new THREE.Mesh(new THREE.PlaneGeometry(3.65,6.22),csMat);
    drop.position.y=.051;drop.rotation.x=-pi/2;root.add(drop);
    // Roadside signs and a painted boarding strip. Each station is culled as a unit.
    const signs=stationData.map(({name,s},idx)=>{
      const q=point(s),g=new THREE.Group(),b=builder(g);g.position.copy(q);g.rotation.y=face(s);scene.add(g);
      b.box(pine,2.92,1.27,-1.66,.10,2.54,.10);
      b.box(dark,2.92,.225,-1.66,.246,.45,.246);
      b.box(ivory,2.92,2.46,-1.66,1.74,.92,.131);
      b.box(brass,2.92,2.94,-1.66,1.80,.067,.142);
      b.finish();
      const stripe=new THREE.Group();stripe.position.copy(q);stripe.rotation.y=face(s);scene.add(stripe);
      const paint12=builder(stripe);
      paint12.box(brass,1.81,.135,0,.109,.013,6.8);
      for(const a of [-1,1])paint12.box(brass,1.42,.135,a*3.39,.837,.012,.124);
      paint12.finish();g.userData.stripe12=stripe;
      g.updateMatrix();g.matrixAutoUpdate=false;g.userData.m12=g.matrix.clone();
      const post=new THREE.Vector3(2.92,0,-1.66).applyMatrix4(g.matrix);
      const item=crash12.make('pointer',post.x,-post.z,g.rotation.y);item.sign12=g;g.item12=item;
      board(g,1.661,.855,2.92,2.46,-1.586,0,(ctx,H,label)=>{
        ctx.fillStyle='#0e504b';ctx.fillRect(0,0,768,H);ctx.fillStyle='#ffd177';ctx.fillRect(0,0,239,141);
        label('727',115,75,99,'#143c35');label('环校巴士  /  0'+(idx+1),496,76,58,'#ffedd7');label(name,384,267,111,'#fff4d6')
      });
      return g
    });
    let previousNext='';
    const up=new V(0,1,0),eye=new V(),goal=new V(),f=new V(),side=new V(),look=new V(),tmp=new V();
    function position(dt){
      spill.material.opacity=runtime.lastAtmoSnapshot.nightMix*.69;spill.visible=spill.material.opacity>.05;
      const p=point(s,root.position);p.y=.081;const yaw=face(s);root.rotation.y=yaw;
      rear.color.setHex(v<.1||v*v/5>ahead()-2?0xff8361:0xb21d12);
      for(const t of tireGroup)t.rotation.x=-s/.373;
      if(!onboard)return;
      player.x=p.x;player.y=-p.z;player.z=0;player.yaw=yaw;
      player.vx=player.vy=player.speed=player.steer=player.lean=0;
      f.set(-Math.sin(yaw),0,-Math.cos(yaw));side.set(Math.cos(yaw),0,-Math.sin(yaw));
      const aspect=camera.aspect, portrait=aspect<.9;
      const h=view===0?56:view===1?71:48;
      if(camera.fov!==h){camera.fov=h;camera.updateProjectionMatrix()}
      if(view===0){
        eye.copy(p).addScaledVector(f,portrait?-11.2:-9.2).addScaledVector(side,portrait?-1.35:-2.75);
        eye.y+=portrait?3.75:3.42;
        goal.copy(p).addScaledVector(f,2.46);goal.y+=portrait?.56:1.06
      }else if(view===1){
        eye.copy(p).addScaledVector(f,2.52);eye.y+=1.97;
        point(s+12,goal);goal.y=1.54
      }else{
        eye.copy(p).addScaledVector(f,-17).addScaledVector(side,portrait?-10:-19);eye.y=24;
        goal.copy(p).addScaledVector(f,4);goal.y=0
      }
      if(!drag){
        if(idle>0)idle-=dt;
        else{orbit=Math.atan2(Math.sin(orbit),Math.cos(orbit))*Math.exp(-4*dt);tilt*=Math.exp(-4*dt)}
      }
      if(Math.abs(orbit)+Math.abs(tilt)>.0001){
        if(view!==1){
          goal.copy(p);goal.y+=1;
          tmp.copy(eye).sub(goal).applyAxisAngle(up,orbit);
          const r=tmp.length(),elevation=THREE.MathUtils.clamp(Math.asin(tmp.y/r)+tilt,.055,1.35);
          tmp.y=0;tmp.setLength(r*Math.cos(elevation));tmp.y=r*Math.sin(elevation);
          eye.copy(goal).add(tmp)
        }else{
          const b=THREE.MathUtils.clamp(orbit,-1.46,1.46);
          goal.set(eye.x-10*Math.sin(yaw-b),eye.y+8*tilt-.45,eye.z-10*Math.cos(yaw-b))
        }
      }
      const a=rebuild?1:1-Math.exp(-(view===2?3.6:8)*dt);
      camera.position.lerp(eye,view===1?1:a);look.lerp(goal,a);
      camera.lookAt(look);rebuild=false;
    }
    const next=()=> (index+1)%count, ahead=()=>mod(stationData[next()].s-s);
    const nextButtons=stationData.map((st,i)=>{
      let btn=document.createElement('button');btn.textContent=st.name;
      btn.title='跳至'+st.name+'站';btn.onclick=()=>arrive(i,true);
      $id('rail727').appendChild(btn);return btn
    });
    function sync(){
      const stop=stationData[index],to=stationData[next()],inStation=dwell>0;
      set('name727',inStation?stop.name:'下一站 · '+to.name);
      set('desc727',inStation?stop.text:(requested?'已预约下车。抵达后离开巴士。':'前方 '+Math.ceil(ahead())+' 米　·　'+Math.round(3.6*v)+' km/h'+(ticket?'':'　·　环游 '+legs+'/8')));
      set('jump727',inStation?'发车 '+Math.ceil(dwell/rate)+'s':'直达下站');
      set('exit727',inStation?'下车继续':requested?'取消下车':'下站下车');
      set('angle727',['跟车','前排','鸟瞰'][view]);
      set('rate727',rate+'×');
      if(runtime.job?.r.rain){
        set('rain-bus-note',inStation&&index===0?'回信仍在包里 · 已到南门，点「下车」后步行送信。':
            '雨天回信 · 在南门下车。可点站名快进；下错站可重新上车。');
        if(inStation)set('exit727',index===0?'南门下车':'在此下车');
      }
      const state=index+'/'+inStation;
      if(previousNext!==state){
        previousNext=state;
        nextButtons.forEach((b,i)=>{b.classList.toggle('isHere',index===i);b.classList.toggle('isNext',!inStation&&i===next())});
      }
    }
    function arrive(i,jump=false){
      if(jump)orbit=tilt=idle=0;
      index=i;s=stationData[index].s;v=0;dwell=5.5;rebuild=jump;
      if(!onboard)return;
      if(jump){legs=0;tripStart=i;requested=false}
      else if(++legs===count&&index===tripStart){
        const fresh=!ticket;
        ticket=true;putLocal('loop.ticket','1');legs=0;
        if(fresh&&!requested)ticketPopup();
        else showActionToast('环游一周 · 纪念车票可从乘车暂停页保存',4000)
      }
      if(runtime.ambientOn)playBell('yellow');
      position(0);sync();if(requested)alight()
    }
    function boardAt(i){
      closePanels();clearNavRoute();clearPhotoSpotCamera();clearBuildingHighlight();release();runtime.flyToState=null;
      player.vz=player.speed=player.vx=player.vy=player.lean=player.steer=0;
      runtime.isMounted=true;runtime.ridingPov='chase';setMode(4);runtime.activeVehicle.visible=false;
      onboard=true;view=0;rate=1;requested=false;legs=0;tripStart=i;
      $id('ride727').hidden=false;document.body.classList.add('on727');
      runtime.rideMotionBlur=0;trailPts.length=0;arrive(i,true);runtime.lastMinimapMs=0;
      root.visible=true;
    }
    function leave(){
      if(!onboard)return;
      drag=null;orbit=tilt=idle=0;onboard=false;runtime.activeVehicle.visible=true;requested=false;
      document.body.classList.remove('on727');$id('ride727').hidden=true;
      runtime.chaseSmoothFov=54;camera.fov=54;camera.updateProjectionMatrix();player.pitch=-.06;
      player.speed=player.vx=player.vy=0;trailPts.length=0;
    }
    function alight(){
      const st=stationData[index],[x,y,yaw]=st.drop;
      leave();
      if(runtime.job?.r.rain){leaveRainBus(index,st);return;}
      runtime.journey='free';release();runtime.lastReceipt=null;
      teleportTo({x,y,yaw,name:st.name,id:'stop727'});setMode(4);snapCameraBehindPlayer();
      showActionToast('已在'+st.name+'下车 · 打开地图可再次乘车')
    }
    function tick(dt){
      const delta=dt*(onboard?rate:1);
      const waitingHere=!onboard&&runtime.job?.r.rain&&['board','reboard'].includes(runtime.job.rain.stage);
      if(waitingHere){
        const i=runtime.job.rain.board;
        if(index!==i||s!==stationData[i].s||dwell<=0)arrive(i,true);
      }else if(dwell>0)dwell=Math.max(0,dwell-delta);
      else{
        const left=ahead();
        // Brake before stops and tight turns. Use the same arc length for the map and the mesh.
        const bend=Math.abs(Math.sin((face(s+10)-face(s))*.5));
        const limit=Math.min(11.2,Math.max(3.8,11.2-17*bend),Math.sqrt(5.1*left));
        v+=THREE.MathUtils.clamp(limit-v,-3.95*delta,2.45*delta);
        if(left<=Math.max(.09,v*delta))arrive(next());
        else s=mod(s+v*delta);
      }
      position(delta);
      root.visible=onboard||((!runtime.job||waitingHere)&&root.position.distanceTo(camera.position)<320&&root.position.distanceTo(camera.position)>3.4&&Math.hypot(player.x-root.position.x,player.y+root.position.z)>3);
      signs.forEach(g=>{const show=g.position.distanceTo(camera.position)<172;g.visible=show&&g.item12.status!==2;g.userData.stripe12.visible=show});
      if(onboard)sync();
      else if(runtime.panel==='atlas-btn'){
        set('where727',dwell>0?stationData[index].name+' · 停靠中':'开往'+stationData[next()].name);
      }
    }
    function map(c,X,Y){
      if(runtime.job)return;
      c.save();
      const x=X(root.position.x),y=Y(-root.position.z);
      if(runtime.panel==='atlas-btn'||onboard){
        c.beginPath();track.forEach((p,i)=>i?c.lineTo(X(p.x),Y(-p.z)):c.moveTo(X(p.x),Y(-p.z)));
        c.strokeStyle='#fbc460';c.lineWidth=runtime.activeNavPath.length?1:2;c.stroke();
        for(const st of stationData){const p=point(st.s,tmp);c.beginPath();c.arc(X(p.x),Y(-p.z),3.8,0,TAU);c.fillStyle='#104d47';c.fill();c.strokeStyle='#ffdf91';c.stroke()}
      }
      c.translate(x,y);c.fillStyle='#ffcc68';c.strokeStyle='#14292e';c.lineWidth=1.6;
      c.beginPath();c.arc(0,0,9.8,0,TAU);c.fill();c.stroke();
      c.fillStyle='#163a37';c.fillRect(-5.6,-6,11.2,11.3);c.fillRect(-4.8,4,2.7,3);c.fillRect(2.1,4,2.7,3);
      c.fillStyle='#ffdd93';c.fillRect(-4,-4,8,5);c.fillRect(-4,2.6,2,1.5);c.fillRect(2,2.6,2,1.5);c.restore()
    }
    function saveTicket(){
      const a=document.createElement('canvas');a.width=1760;a.height=752;
      const c=a.getContext('2d'),pine='#104d46',paper='#fff6df',red='#ad412e';
      function print(str,x,y,size,col=pine,face='sans-serif',weight='bold'){
        c.fillStyle=col;c.font=weight+' '+size+'px '+face;c.fillText(str,x,y);
      }
      function line(x,y,u,v,col,width=3,dash=[]){
        c.save();c.strokeStyle=col;c.setLineDash(dash);c.lineWidth=width;
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();c.restore()
      }
      function circ(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
      c.fillStyle='#e4deca';c.fillRect(0,0,1760,752);
      c.fillStyle=paper;c.beginPath();if(c.roundRect)c.roundRect(28,28,1704,696,40);else c.rect(28,28,1704,696);c.fill();
      c.save();c.clip();
      c.fillStyle=pine;c.fillRect(28,28,1704,113);
      print('娄底职业技术学院',90,104,45,paper,'serif');print('月 塘 来 信    /    环 校 巴 士',810,99,31,paper);
      print('环游纪念票',1416,104,40,paper);
      for(let x=0;x<1830;x+=90){line(x,728,x+35,699,pine,24);line(x+45,728,x+80,699,red,24)}
      c.restore();
      print('727',76,334,174,pine,'Arial');print('校园环线',454,278,85,pine,'serif');
      print('南门始发     ·     全程 '+(length/1000).toFixed(2)+' 公里     ·     8 站',460,339,32,pine,'sans-serif','normal');
      line(1356,47,1356,707,'#baab8d',3,[10,10]);circ(1356,28,27,'#e4deca');circ(1356,724,27,'#e4deca');
      c.textAlign='center';print('NO. 727 / 08',1542,211,33,pine,'monospace');print('娄底  ·  月塘街',1542,263,26,pine);
      c.save();c.translate(1546,438);c.rotate(-.22);c.strokeStyle=red;
      for(const radius of [131,119]){c.beginPath();c.lineWidth=radius===131?6:2;c.arc(0,0,radius,0,TAU);c.stroke()}
      print('月塘来信',0,-56,31,red,'serif');line(-113,-38,113,-38,red);line(-113,37,113,37,red);
      print('已环游',0,19,54,red,'serif');print('★  727  ★',0,76,29,red);c.restore();
      print('游戏纪念 · 非乘车凭证',1542,651,23,pine,'sans-serif','normal');
      const start=135,step=155;
      line(start,452,start+7*step,452,pine,8);
      for(let i=0;i<count;i++){
        const x=start+i*step;
        circ(x,452,21,i===0?red:pine);circ(x,452,10,paper);
        print(stationData[i].name,x,532,30,pine);print('0'+(i+1),x,411,23,red,'monospace')
      }
      c.textAlign='left';line(87,579,1297,579,'#cdbd9d',2,[8,9]);
      print('坐了一圈才发现，学校里最短的路，是从今天回到那年。',92,650,36,pine,'serif','normal');
      const link=document.createElement('a');link.href=a.toDataURL('image/png');link.download='月塘来信_727环游纪念票.png';
      document.body.appendChild(link);link.click();link.remove()
    }
    function ticketPopup(){
      paper('727　/　环游纪念','一圈，又回到这里','八站都到了。把这张车票收好，留给下一次想念校园的你。',[
        ['保存纪念车票',saveTicket],['继续乘车',resume],['下车继续',()=>{resume();alight()}],['返回首页',home]
      ])
    }

    function pause(){
      if(runtime.job?.r.rain){
        paper('雨天回信  /  727','雨里停一停','信还没有交出。去南门下车，然后沿指引走到回信点。下错站可以在原站重新上车，不用重领。',[
          ['继续乘车',resume],['重选走法',startJourney],['放弃回信，返回首页',home]
        ]);
        return;
      }
      paper('727　/　环校巴士','中途停靠','拖动画面看四周，点站名可以直达。跳站会重新计算圈数，连续坐满一圈可领纪念车票。\n\nV 切换镜头　空格 发车或直达下一站\nF 下车或预约下车　Esc 继续行程',[
        ['继续乘车',resume],...(ticket?[['保存纪念车票',saveTicket]]:[]),['保存沿途明信片',exportPostcardPng],['返回首页',home]
      ])
    }
    $id('exit727').onclick=()=>{if(dwell>0)alight();else{requested=!requested;sync()}};
    $id('jump727').onclick=()=>{if(dwell>0){dwell=0;sync()}else{const getOff=requested;arrive(next(),true);if(getOff)alight()}};
    $id('rate727').onclick=()=>{rate=rate===1?2:1;sync()};
    $id('angle727').onclick=()=>{orbit=tilt=0;view=(view+1)%3;rebuild=true;position(0);sync()};
    $id('board727').onclick=()=>{let i=0,near=Infinity;stationData.forEach((st,k)=>{const p=point(st.s,tmp),d=Math.hypot(player.x-p.x,player.y+p.z);if(d<near){near=d;i=k}});boardAt(i)};
    $id('pause727').onclick=pause;
    $id('day727').onclick=()=>{
      runtime.currentHour=runtime.currentHour<16?17.8:runtime.currentHour<19?20:8.5;
      $id('time-slider').value=runtime.currentHour;updateAtmosphere();
      showActionToast(formatHourLabel(runtime.currentHour),1200)
    };
    $id('photo727').onclick=()=>exportPostcardPng();
    function key(k){
      const action={KeyV:'angle727',Space:'jump727',KeyF:'exit727',Escape:'pause727',KeyP:'photo727'}[k];
      if(action)$id(action).click()
    }
    position(0);
    return {get onboard(){return onboard},get ticket(){return ticket}, get station(){return index},get stops(){return stationData},get dist(){return length},point,map,tick,key,boardAt,leave,pause};
  })();
  return loop727;
}
