import { mergeVehicleGeometry } from './merge.js';
import { gearForSpeed, engineRpm } from '../systems/vehiclePhysics.js';
import * as THREE from 'three';

export function createVehicleRenderer({
    scene, skyDome, minimapBuildings, motionPreference, camTreeObstacles, parkedVehMat, M,
  }, runtime) {
  // Capture a small cylindrical strip of nearby silhouettes in world orientation.
  // Five samples/s at most. Head and tail lights do not require a cubemap pass.
  // One shared reverse buffer, populated only when the driver selects reverse.
  const backup9=(()=>{
    let target=null,display=null,mirror=null,stamp=-9,lastVehicleId,lastMode=false;
    const rear=new THREE.PerspectiveCamera(63,2.106,.108,46);
    const aim=new THREE.Vector3(),old=new THREE.Vector3();
    return (veh,t,wide=false)=>{
      if(!target){
        target=new THREE.WebGLRenderTarget(384,182,{depthBuffer:true,generateMipmaps:false});
        display=new THREE.ShaderMaterial({
          uniforms:{rear9:{value:target.texture},steer9:{value:0}},
          vertexShader:'varying vec2 coords;void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:`uniform sampler2D rear9;uniform float steer9;varying vec2 coords;
            void main(){
              vec2 q=coords;
              vec3 view9=texture2D(rear9,vec2(1.-q.x,q.y)).rgb;
              float u=q.x-.5-steer9*q.y*q.y*.62;
              float r=.367-.424*q.y;
              float rail=1.-smoothstep(.005,.013,abs(abs(u)-r));
              float mark=1.-smoothstep(.009,.018,abs(mod(q.y+.075,.17)-.085));
              vec3 tone=q.y<.19?vec3(1.,.12,.065):q.y<.39?vec3(1.,.74,.14):vec3(.3,1.,.58);
              float guide=max(rail,mark*step(abs(u),r)*.57)*step(.03,q.y)*step(q.y,.563);
              gl_FragColor=vec4(mix(view9,tone,guide*.93),1.);
              #include <encodings_fragment>
            }`});
      }
      if(wide&&!mirror){
        mirror=new THREE.ShaderMaterial({
          uniforms:{rear10:{value:target.texture}},
          vertexShader:display.vertexShader,
          fragmentShader:`uniform sampler2D rear10;varying vec2 coords;
            void main(){
              vec2 q=vec2(1.-coords.x,.46+(coords.y-.5)*.54);
              vec3 c=texture2D(rear10,q).rgb;
              gl_FragColor=vec4(c*vec3(.88,.96,1.),1.);
              #include <encodings_fragment>
            }`});
      }
      const result=wide?mirror:display;
      display.uniforms.steer9.value=runtime.player.steer;
      const low = runtime.currentQuality === 'low';
      const width = low ? 240 : 384;
      const interval = (wide ? .135 : .095) * (low ? 1.6 : 1);
      if (lastVehicleId === veh.id && lastMode === wide && t >= stamp && t - stamp < interval) return result;
      if (target.width !== width) target.setSize(width, Math.round(width / rear.aspect));
      lastMode=wide;
      const oldTarget=runtime.renderer.getRenderTarget(),vis=veh.visible,auto=runtime.renderer.shadowMap.autoUpdate,needs=runtime.renderer.shadowMap.needsUpdate;
      const prevSky=skyDome.uniforms.uLinearTarget.value;
      old.copy(skyDome.mesh.position);
      const sn=Math.sin(veh.rotation.y),cs=Math.cos(veh.rotation.y);
      rear.position.copy(veh.position);rear.position.x+=sn*1.776;rear.position.z+=cs*1.776;
      rear.position.y+=wide?1.176:.624;aim.copy(rear.position);aim.x+=sn;aim.z+=cs;aim.y-=wide?.108:.218;rear.lookAt(aim);
      try{
        veh.visible=false;runtime.renderer.shadowMap.autoUpdate=false;runtime.renderer.shadowMap.needsUpdate=false;
        skyDome.uniforms.uLinearTarget.value=1;skyDome.mesh.position.copy(rear.position);
        runtime.renderer.setRenderTarget(target);runtime.renderer.clear();runtime.renderer.render(scene,rear);stamp=t;lastVehicleId=veh.id;
      }finally{
        runtime.renderer.setRenderTarget(oldTarget);veh.visible=vis;skyDome.mesh.position.copy(old);
        skyDome.uniforms.uLinearTarget.value=prevSky;
        runtime.renderer.shadowMap.autoUpdate=auto;runtime.renderer.shadowMap.needsUpdate=needs;
      }
      return result;
    }
  })();
  function attachPaint8(veh){
    const ud=veh.userData,cv=document.createElement('canvas');cv.width=512;cv.height=128;
    const ctx=cv.getContext('2d'),tex=new THREE.CanvasTexture(cv);
    tex.wrapS=THREE.RepeatWrapping;tex.minFilter=THREE.LinearMipmapLinearFilter;
    const local={uStrip8:{value:tex},uRain8:{value:0},uDay8:{value:1},uReflection8:{value:0}};
    for(const m of [ud.paint,ud.smoked]){
      const glass=m===ud.smoked;
      m.customProgramCacheKey=()=>glass?'cab-glass-8':'lacquer-8';
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,local);
        shader.vertexShader='varying vec3 vLocal8;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLocal8=position;');
        shader.fragmentShader='varying vec3 vLocal8;uniform sampler2D uStrip8;uniform float uDay8,uRain8,uReflection8;\n'+shader.fragmentShader.replace('#include <output_fragment>',`
        {
          vec3 v8=normalize(vViewPosition);
          vec3 r8=inverseTransformDirection(reflect(-v8,normal),viewMatrix);
          float m8=clamp(abs(dot(normal,v8)),0.,1.);
          vec2 env8=vec2(.5+atan(r8.z,r8.x)*.15915494,clamp(.225+r8.y*.78,.01,.998));
          vec4 strip8=texture2D(uStrip8,env8);
          float fres8=.06+.84*pow(1.-m8,3.5);
          float strength8=strip8.a*uReflection8*(${glass?'min(.88,.45+fres8)':'min(.69,.08+fres8*.72)'});
          outgoingLight=mix(outgoingLight,strip8.rgb*strip8.rgb*uDay8,strength8);
          ${glass?'outgoingLight=outgoingLight/(1.+outgoingLight*1.35);':''}
          if(uRain8>.01){
            vec2 uv8=(vLocal8.xz+vec2(.43,.57)*vLocal8.y)*62.;
            vec2 k8=fract(sin(vec2(dot(floor(uv8),vec2(17.,43.)),dot(floor(uv8),vec2(13.,53.))))*1280.);
            vec2 d8=fract(uv8)-.3-k8*.4;
            float bead8=1.-smoothstep(.09,.144,length(d8));
            float vis8=(1.-smoothstep(2.,7.,length(vViewPosition)))*step(.47,k8.x)*uRain8;
            outgoingLight+=vis8*bead8*uDay8*vec3(.13,.16,.2)*clamp(.32+6.*d8.y,0.,1.);
          }
        }
        #include <output_fragment>`);
      };
    }
    let lx=1e5,ly=1e5,stamp=-10,season='';
    // The dashboard is parented to the chassis. Its readout changes only at
    // whole km/h increments. Hide it during exterior and transfer shots.
    const cabin=new THREE.Group();veh.add(cabin);cabin.visible=false;
    const leather=new THREE.MeshStandardMaterial({color:0x050709,roughness:.89});
    const satin=new THREE.MeshStandardMaterial({color:0x2c3034,metalness:.46,roughness:.32});
    function block8(parent,m,x,y,z,w,h,d,tilt=0){
      const obj=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
      obj.position.set(x,y,z);obj.rotation.x=tilt;parent.add(obj);return obj;
    }
    block8(cabin,leather,0,.51,-.508,1.103,.146,.222,-.105);
    block8(cabin,leather,-.272,.593,-.525,.331,.141,.112,-.18);
    block8(cabin,satin,-.272,.663,-.525,.324,.007,.108,-.18);
    block8(cabin,satin,0,.503,-.394,1.05,.012,.015,-.035);
    for(const sign of [-1,1]){
      const base=new THREE.Vector3(sign*.51,.555,-.589),top=new THREE.Vector3(sign*.349,.905,-.239);
      const rail=new THREE.Mesh(new THREE.CylinderGeometry(.022,.024,top.distanceTo(base)+.046,12),leather);
      rail.position.lerpVectors(base,top,.5);rail.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),top.sub(base).normalize());cabin.add(rail);
      block8(cabin,leather,sign*.35,.90,-.154,.029,.040,.224);

      block8(cabin,leather,sign*.534,.491,-.028,.11,.154,.757);
    }
    const hub=new THREE.Group();hub.position.set(-.293,.59,-.414);hub.rotation.order='XYZ';hub.rotation.x=-.54;cabin.add(hub);
    for(const a of [-1,1]){
      block8(hub,leather,a*.086,-.021,0,.107,.038,.022).rotation.z=-a*.17;
      block8(hub,satin,a*.083,-.032,.012,.075,.005,.003).rotation.z=-a*.17;
    }
    block8(hub,satin,0,-.079,.003,.025,.108,.017);
    block8(hub,leather,0,0,0,.104,.081,.047);
    block8(hub,satin,0,0,.025,.042,.009,.004);
    const dial=document.createElement('canvas');dial.width=512;dial.height=160;
    const dc=dial.getContext('2d'),src=new THREE.CanvasTexture(dial);
    src.encoding=THREE.sRGBEncoding;src.minFilter=THREE.LinearFilter;src.generateMipmaps=false;
    const screen=new THREE.MeshBasicMaterial({map:src,toneMapped:false});
    const board=new THREE.Mesh(new THREE.PlaneGeometry(.289,.093),leather);
    board.position.set(-.277,.615,-.458);board.rotation.x=-.24;cabin.add(board);
    for(let j=0;j<2;j++){
      const x=-.277+(j-.5)*.131;
      const dialRing=new THREE.Mesh(new THREE.TorusGeometry(.039,.002,6,40),satin);
      dialRing.position.set(x,.615,-.448);dialRing.rotation.x=-.24;cabin.add(dialRing);
      for(let k=0;k<11;k++){
        const a=k*.43-.58;
        block8(cabin,satin,x-.031*Math.cos(a),.616+.031*Math.sin(a),-.44,.004,.003,.002);
      }
    }
    const second=new THREE.Mesh(new THREE.PlaneGeometry(.179,.085),screen);
    block8(cabin,leather,-.019,.591,-.380,.203,.112,.024,-.48);second.position.set(-.019,.599,-.364);second.rotation.x=-.48;cabin.add(second);
    for(let j=0;j<3;j++)block8(cabin,satin,-.019,.507-j*.010,-.377,.152,.002,.008);
    const knit9=new THREE.MeshStandardMaterial({color:0x111b22,roughness:.86});
    const suede9=new THREE.MeshStandardMaterial({color:0x100f0e,roughness:.83});
    const seam9=new THREE.MeshStandardMaterial({color:0xbd6236,roughness:.67});
    const arms9=[],unit9=new THREE.Vector3(0,1,0),gloveGeo9=new THREE.SphereGeometry(1,12,8);
    for(const side of [-1,1]){
      const grip=new THREE.Group();grip.position.set(.134*side,.018,0);grip.rotation.z=.13*side;hub.add(grip);
      const pad=(mat,x,y,z,w,h,d,a=0)=>{
        const o=new THREE.Mesh(gloveGeo9,mat);o.position.set(x*side,y,z);
        o.scale.set(w,h,d);o.rotation.z=a*side;grip.add(o);
      };
      pad(knit9,.013,0,.017,.034,.051,.028);
      pad(suede9,.009,.001,.038,.028,.039,.009,-.09);
      for(let j=0;j<4;j++){
        pad(knit9,.01,.032-.017*j,-.006,.029-j*.001,.010,.017,.10);
        pad(leather,-.01,.032-.017*j,-.012,.012,.010,.019,.17);
        pad(satin,.025,.031-.017*j,.022,.011,.007,.009);
      }
      pad(suede9,-.017,.012,.021,.015,.031,.013,.45);
      pad(knit9,-.026,.032,.013,.013,.018,.013,.35);
      pad(seam9,.009,-.022,.045,.018,.002,.002);
      for(let j=0;j<3;j++){
        pad(knit9,.017,.018-j*.014,.046,.014,.004,.002,-.18);
        pad(satin,.005,.017-j*.014,.047,.002,.002,.002);
      }
      const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.033,.062,1,14),knit9);cabin.add(sleeve);
      const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.036,.039,.044,14),leather);cabin.add(cuff);
      const hem=new THREE.Mesh(new THREE.CylinderGeometry(.039,.039,.004,14),seam9);cabin.add(hem);
      arms9.push({side,grip,sleeve,cuff,hem,hand:new THREE.Vector3(),arm:new THREE.Vector3(),end:new THREE.Vector3(-.284+side*.197,.382,-.128)});
    }
    // Windshield UVs keep a two-way sweep aligned with the blade even on slopes.
    const rain9=new THREE.Group();rain9.position.set(-.012,.574,-.577);rain9.rotation.x=.792;cabin.add(rain9);
    const sweep9=new THREE.Group();sweep9.position.set(.047,.008,.009);rain9.add(sweep9);
    block8(sweep9,leather,-.172,0,0,.344,.007,.009);
    block8(sweep9,knit9,-.318,0,.004,.306,.013,.006);
    const water9=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock9:{value:0},arc9:{value:0}},
      vertexShader:'varying vec2 uv9; void main(){uv9=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 uv9;uniform float clock9,arc9;
      float hash9(vec2 p){return fract(sin(dot(p,vec2(47.25,13.57)))*3875.14);}
      void main(){
        vec2 p=vec2((uv9.x-.5)*.98,uv9.y*.485);
        if(abs(p.x)>.465-.32*p.y||p.y>.387||p.y<.03)discard;
        vec2 d=vec2(.047-p.x,p.y-.008);
        float a=atan(d.y,d.x),phase=acos(clamp(1.-(a-.035)/.452,-1.,1.));
        float since=min(mod(arc9-phase+6.2832,6.2832),mod(arc9+phase,6.2832));
        float wet=length(d)<.471&&length(d)>.164&&a<.939?smoothstep(.06,4.6,since):1.;
        vec2 q=p*vec2(52.,43.);q.y+=clock9*.42;
        vec2 id=floor(q);float k=hash9(id);
        vec2 r=fract(q)-.24-.52*vec2(hash9(id+vec2(5.,13.)),k);
        float b=length(r)/(.059+.092*k);
        float alpha=(1.-smoothstep(.65,1.,b))*wet*step(.52,k);
        vec3 color=mix(vec3(.05,.10,.14),vec3(.87,.96,1.),smoothstep(-.03,.055,r.y-r.x*.32));
        gl_FragColor=vec4(color,alpha*.54);
      }`});
    const pane9=new THREE.Mesh(new THREE.PlaneGeometry(.98,.485),water9);pane9.position.y=.2425;rain9.add(pane9);
    for(const sign of [-1,1]){
      for(let j=0;j<4;j++)block8(hub,satin,sign*(.065+.013*(j%2)),-.014-.009*(j>>1),.015,.009,.006,.004);
      if(sign===1)for(let j=-1;j<=1;j++)block8(hub,seam9,j*.01,.004,.029,.005,.018,.002).rotation.z=-.31;
    }
    function grip9(t){
      hub.updateMatrix();
      for(const {side,grip,sleeve,cuff,hem,hand,arm,end} of arms9){
        hand.set(side*.012,-.025,.028);grip.updateMatrix();hand.applyMatrix4(grip.matrix).applyMatrix4(hub.matrix);
        arm.subVectors(hand,end);sleeve.scale.y=arm.length();sleeve.position.lerpVectors(end,hand,.5);
        sleeve.quaternion.setFromUnitVectors(unit9,arm.normalize());
        cuff.quaternion.copy(sleeve.quaternion);hem.quaternion.copy(sleeve.quaternion);
        cuff.position.copy(hand).addScaledVector(arm,-.024);hem.position.copy(hand).addScaledVector(arm,-.043);
      }
      rain9.visible=runtime.currentWeather==='rain';
      const phase=motionPreference.matches?0:(t*4.5)%(2*Math.PI);
      sweep9.rotation.z=-.035-.452*(1-Math.cos(phase));
      water9.uniforms.clock9.value=t;water9.uniforms.arc9.value=phase;
    }
    const mirrorGroup10=new THREE.Group();cabin.add(mirrorGroup10);
    mirrorGroup10.position.set(-.053,.876,-.266);mirrorGroup10.rotation.y=-.37;
    block8(mirrorGroup10,leather,0,0,0,.168,.05,.008);
    block8(mirrorGroup10,leather,0,.051,-.006,.013,.062,.012);
    const monitor10=new THREE.Mesh(new THREE.PlaneGeometry(.16,.042),leather);
    monitor10.position.z=.0044;mirrorGroup10.add(monitor10);
    // Fixed dashboard, spoke and glove parts are static in their respective local frames.
    for(const parent10 of [cabin,hub,...arms9.map(a=>a.grip)]){
      const buckets=new Map();
      for(const child of parent10.children){
        if(!child.isMesh||child===second||child===board||child===ud.carWheel||arms9.some(a=>a.cuff===child||a.sleeve===child||a.hem===child))continue;
        if(!buckets.has(child.material))buckets.set(child.material,[]);
        buckets.get(child.material).push(child);
      }
      for(const [mat10,list] of buckets)if(list.length>1){
        const at=[];
        for(const ch of list){
          ch.updateMatrix();parent10.remove(ch);
          const geo=ch.geometry.index?ch.geometry.toNonIndexed():ch.geometry.clone();
          geo.applyMatrix4(ch.matrix);at.push(geo);
        }
        const geometry=new THREE.BufferGeometry();
        for(const key of ['position','normal']){
          const all=new Float32Array(at.reduce((n,item)=>n+item.attributes[key].array.length,0));
          let offset=0;
          for(const geo of at){all.set(geo.attributes[key].array,offset);offset+=geo.attributes[key].array.length;}
          geometry.setAttribute(key,new THREE.BufferAttribute(all,3));
        }
        parent10.add(new THREE.Mesh(geometry,mat10));
      }
    }
    let reading='';
    function cabin8(t){
      cabin.visible=runtime.ridingPov==='fpv'&&runtime.isMounted&&runtime.camMode===4&&!runtime.doorTransit&&!runtime.activePhotoSpot&&!runtime.cinemaActive&&!runtime.loop727.onboard;
      ud.smoked.opacity=cabin.visible?.067:.83;
      ud.carWheel.position.y=cabin.visible?.59:.644;
      ud.carWheel.position.z=cabin.visible?-.414:-.255;
      if(!cabin.visible)return;
      hub.rotation.z=ud.carWheel.rotation.z;grip9(t);
      const reversing9=runtime.player.speed<-.04;
      mirrorGroup10.visible=!!runtime.options10.mirror&&!reversing9;
      if(mirrorGroup10.visible)monitor10.material=backup9(veh,t,true);
      second.material=reversing9?backup9(veh,t):screen;
      if(reversing9){reading='';return;}
      const v=Math.round(Math.abs(runtime.player.speed)*3.6),gear=runtime.player.speed<-.04?'R':v?'D'+gearForSpeed(v):'P';
      if(reading===gear+v)return;reading=gear+v;
      dc.fillStyle='#08141b';dc.fillRect(0,0,512,160);
      dc.textAlign='center';dc.fillStyle='#effff8';dc.font='bold 89px sans-serif';dc.fillText(v,254,101);
      dc.font='bold 26px sans-serif';dc.fillText('km/h',254,132);dc.fillStyle='#fcb875';dc.font='bold 42px sans-serif';dc.fillText(gear,105,88);
      for(let j=0;j<22;j++){
        dc.fillStyle=j<=engineRpm(v)*.0032?(j>17?'#f08559':'#73e3bf'):'#2d4652';
        dc.fillRect(29+j*21,12,16,9);
      }
      dc.font='bold 21px sans-serif';dc.fillStyle='#7ae5c7';dc.fillText('×1000',421,103);dc.font='bold 36px sans-serif';dc.fillText((engineRpm(v)/1000).toFixed(1),421,76);src.needsUpdate=true;
    }
    ud.sampleLight8=t=>{
      cabin8(t);
      const rain=runtime.currentWeather==='rain',day=1-runtime.lastAtmoSnapshot.nightMix;
      ud.frontLamp.emissiveIntensity=.27+(ud.beam10||0)*1.98;
      ud.paint.clearcoatRoughness=rain?.065:.098;
      local.uRain8.value=rain&&!cabin.visible?1:0;
      local.uDay8.value=.06+.78*day;
      local.uReflection8.value=runtime.currentQuality==='low'?0:1;
      if(!local.uReflection8.value||t-stamp<.20)return;
      const x=veh.position.x,y=-veh.position.z;
      if(Math.hypot(lx-x,ly-y)<1.48&&season===runtime.currentSeason)return;
      stamp=t;lx=x;ly=y;season=runtime.currentSeason;
      const list=[];
      for(const b of minimapBuildings){
        const dx=b.cx-x,dz=y-b.cy,d=Math.hypot(dx,dz);
        if(d>175||d<1)continue;
        const w=Math.min(55,(Math.abs(dz*b.sx)+Math.abs(dx*b.sy))/d);
        list.push({a:Math.atan2(dz,dx),d,w,h:b.kind==='landmark'?26:18});
      }
      for(const b of camTreeObstacles){
        if(b.gone)continue;
        const dx=b.x-x,dz=y-b.y,d=Math.hypot(dx,dz);
        if(d>48||d<1.6)continue;
        list.push({a:Math.atan2(dz,dx),d,w:5.8,h:7.5,tree:true});
      }
      list.sort((a,b)=>b.d-a.d);
      ctx.clearRect(0,0,512,128);
      for(const {a,d,w,h,tree} of list){
        const half=Math.max(.6,Math.atan(.5*w/d)*81.49),top=99-99*h/Math.hypot(h,d);
        const x0=256+81.49*a;
        for(const u of [x0,x0-512,x0+512]){
          if(u+half<0||u-half>512)continue;
          if(tree){
            ctx.fillStyle='#453731';ctx.fillRect(u-half*.07,top,half*.14,102-top);
            ctx.fillStyle=season==='autumn'?'#986736':season==='winter'?'#52614f':'#365539';
            ctx.beginPath();ctx.ellipse(u,top+(99-top)*.35,half,(99-top)*.37,0,0,6.2832);ctx.fill();
          }else{
            ctx.fillStyle='#b49881';ctx.fillRect(u-half,top,half*2,100-top);
            ctx.fillStyle='#344653';
            for(let j=0;j<5;j++)ctx.fillRect(u-half,top+(99-top)*(.08+.19*j),half*2,(99-top)*.116);
          }
        }
      }
      tex.needsUpdate=true;
    };
    return tex; // The paint and glass shaders share this vehicle's reflection strip.
  }
  // Collapse static sub-meshes inside activeVehicle (wheels, chassis, handlebar) -> cuts ~60 Draw Calls to ~10
  function batchBike(veh) {
    const ud = veh.userData || {};
    const keepNodes = new Set([
      ud.steerPivot, ud.wFront, ud.wRear, ud.crankPivot, ud.pedalL, ud.pedalR,
      ud.armL, ud.armR, ud.foreL, ud.foreR, ud.thighL, ud.thighR, ud.shinL, ud.shinR,
      ud.headLamp, ud.tailLamp, ud.bellCap, ud.rider,
    ].filter(Boolean));

    function mergeChildrenOf(parent, skipSet) {
      if (!parent) return;
      parent.updateMatrixWorld(true);
      const invParent = parent.matrixWorld.clone().invert();
      const targets = [];
      parent.children.forEach(ch => {
        if (skipSet && skipSet.has(ch)) return;
        let safe = true;
        const sub = [];
        ch.traverse(n => {
          if (skipSet && skipSet.has(n)) { safe = false; return; }
          if (n.isMesh) {
            const m = n.material;
            if (!m || Array.isArray(m) || m.map || m.transparent || (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.1)) {
              safe = false;
            } else {
              sub.push(n);
            }
          }
        });
        if (safe && sub.length > 0) targets.push({ root: ch, meshes: sub });
      });
      const allMeshes = targets.flatMap(t => t.meshes);
      if (allMeshes.length < 2) return;
      const merged = mergeVehicleGeometry(allMeshes, invParent);
      const mOut = new THREE.Mesh(merged, parkedVehMat);
      mOut.castShadow = true; mOut.receiveShadow = true;
      targets.forEach(t => parent.remove(t.root));
      parent.add(mOut);
    }

    mergeChildrenOf(veh, keepNodes);
    mergeChildrenOf(ud.steerPivot, keepNodes);
    mergeChildrenOf(ud.wFront, null);
    mergeChildrenOf(ud.wRear, null);
    mergeChildrenOf(ud.rider, keepNodes);
    mergeChildrenOf(ud.crankPivot, keepNodes);
    mergeChildrenOf(ud.armL, null);
    mergeChildrenOf(ud.armR, null);
    mergeChildrenOf(ud.thighL, keepNodes);
    mergeChildrenOf(ud.thighR, keepNodes);
    mergeChildrenOf(ud.foreL, null);
    mergeChildrenOf(ud.foreR, null);
    mergeChildrenOf(ud.shinL, null);
    mergeChildrenOf(ud.shinR, null);
  }

  const shared = new Set([parkedVehMat, ...Object.values(M)]);
  for (const material of shared) {
    if (!material?.isMaterial) continue;
    for (const value of Object.values(material)) if (value?.isTexture) shared.add(value);
  }
  const resources = new WeakMap();
  function prepareVehicle(veh) {
    if (resources.has(veh)) return veh;
    const owned = new Set();
    if (veh.userData.type === 'sport') owned.add(attachPaint8(veh));
    else batchBike(veh);
    // Capture the dashboard before the shared reverse camera and mirror can
    // replace its materials. Only the active model's geometry belongs to it.
    function trackMaterial(material) {
      if (!material?.isMaterial || shared.has(material) || owned.has(material)) return;
      owned.add(material);
      for (const texture of [material.map, material.bumpMap]) {
        if (texture && !shared.has(texture)) owned.add(texture);
      }
    }
    veh.traverse(({ geometry, material }) => {
      if (geometry && !shared.has(geometry)) owned.add(geometry);
      if (Array.isArray(material)) material.forEach(trackMaterial);
      else trackMaterial(material);
    });
    resources.set(veh, owned);
    return veh;
  }

  function disposeVehicle(veh, replacement) {
    const owned = resources.get(veh);
    if (!owned) return;
    const retained = resources.get(replacement);
    resources.delete(veh);
    for (const resource of owned) {
      if (!retained?.has(resource)) resource.dispose();
    }
  }
  return { prepareVehicle, disposeVehicle };
}
