import * as THREE from 'three';

export function createCyclist({ scene, crash12, glowSprites, player, mergeSolidVertexColored }, runtime) {
  // Third-person cyclist. All joints are in the bicycle's local coordinates.
  // A two-link solution fixes the shoe to its crank and each hand to its grip.
  function makeCourier(ghost=null){
    const cloth=ghost||new THREE.MeshStandardMaterial({roughness:.79, metalness:.015});
    const body=new THREE.InstancedMesh(new THREE.SphereGeometry(1,14,10),cloth,62);
    const trim=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),cloth,48);
    const limbs=new THREE.InstancedMesh(new THREE.CylinderGeometry(.90,1,1,10,1),cloth,32);
    const rig=new THREE.Group();rig.name=ghost?"个人最佳":"月塘信使";rig.visible=false;scene.add(rig);
    [body,trim,limbs].forEach(m=>{m.castShadow=!ghost;m.receiveShadow=!ghost;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);rig.add(m)});
    const d=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),unit=new THREE.Vector3(),col=new THREE.Color();
    const V=(x,y,z)=>new THREE.Vector3(x,y,z);
    const ink=0x18263b, cuff=0x233a4b, cream=0xf5efdb, jade=0x126260, lining=0x43a59a, amber=0xc57425, boot=0xe5e2cf,skin=0xc58963;
    function emit(m,c){d.updateMatrix();m.setMatrixAt(m.count,d.matrix);m.setColorAt(m.count++,col.setHex(ghost?0xffffff:c).convertSRGBToLinear())}
    function shape(m,c,x,y,z,sx,sy,sz,r=0,rz=0){
      d.position.set(x,y,z);d.scale.set(sx,sy,sz);d.rotation.set(r,0,rz);emit(m,c);
    }
    const oval=(...a)=>shape(body,...a),box=(...a)=>shape(trim,...a);
    function segment(a,b,r,c){
      d.position.lerpVectors(a,b,.5);unit.subVectors(b,a);
      d.scale.set(r,unit.length()+.02,r);d.quaternion.setFromUnitVectors(up,unit.normalize());emit(limbs,c);
    }
    function joint(a,b,len,pole){
      const axis=b.clone().sub(a), span=axis.length();axis.normalize();
      pole.addScaledVector(axis,-axis.dot(pole)).normalize();
      return a.clone().lerp(b,.5).addScaledVector(pole,Math.sqrt(Math.max(.0005,len*len-span*span/4)));
    }

    return function(time,other=null,phase=runtime.pedalPhase,steering=player.steer){
      rig.visible=ghost?!!other&&other.userData.type!=='sport':runtime.activeVehicle.userData.type!=='sport'&&
        !runtime.loop727.onboard && runtime.isMounted && runtime.camMode!==3 && !(runtime.camMode===4&&runtime.ridingPov==='fpv') && !runtime.cinemaActive && !runtime.activePhotoSpot;
      if(!rig.visible)return;
      const veh=other||runtime.activeVehicle, sc=veh.userData.type==='scooter';
      rig.position.copy(veh.position);rig.quaternion.copy(veh.quaternion);
      body.count=trim.count=limbs.count=0;
      const effort=sc?0:Math.min(1,Math.abs(player.speed)/6);
      const sideRock=Math.sin(phase)*.021*effort;
      const pedalLift=Math.cos(2*phase)*.008*effort;
      const py=(sc?.83:1.025)+pedalLift,pz=sc?.29:.295,lean=sc?-.22:-.42;
      const y=py+(sc?.44:.408)+.003*Math.sin(time*2.8),z=pz+(sc?-.11:-.191),x=sideRock;
      oval(ink,0,py,pz,.169,.124,.157);
      oval(jade,x*.48,py+.217,pz+(sc?-.052:-.10),.202,.304,.147,lean);
      oval(jade,x,y-.045,z+.02,.233,.13,.143,lean);
      oval(cuff,x,y+.026,z,.122,.07,.113,lean);
      oval(skin,x,y+.092,z-.031,.073,.099,.071);
      oval(skin,x,y+.20,z-.066,.112,.149,.113,-.16);
      oval(ink,x,y+.214,z-.036,.121,.129,.123,-.18);
      oval(cuff,x,y+.247,z-.057,.148,.088,.157,-.2);
      oval(cream,x,y+.274,z-.061,.151,.105,.165,-.19);
      oval(cream,x,y+.235,z-.173,.126,.019,.094,-.2);
      box(0xbd3d30,x,y+.253,z+.103,.079,.026,.012,-.18);
      for(const side of [-1,1]){
        oval(ink,x+side*.052,y+.35,z-.034,.018,.021,.083,-.2);
        oval(ink,x+side*.104,y+.316,z+.021,.011,.012,.062,-.36);
        oval(skin,x+side*.103,y+.172,z-.054,.023,.034,.023);
        segment(V(x+side*.126,y+.241,z-.045),V(x+side*.064,y+.103,z-.129),.009,ink);
        oval(ink,x+side*.041,y+.186,z-.17,.009,.008,.007);
      }
      oval(skin,x,y+.159,z-.179,.015,.025,.016);
      oval(0x8e4337,x,y+.128,z-.169,.022,.005,.007);
      oval(jade,x,y-.008,z+.096,.173,.079,.114,lean);
      for(const i of [-1,0,1])oval(jade,x+i*.061,y+.326,z+.061,.012,.014,.052,.69);
      // Ochre canvas satchel, twin straps, pocket, enamel letter badge.
      const by=py+.247+.008*effort*Math.sin(phase*2), bz=pz+(sc?.113:.047);
      box(0x6c442b,x,by,bz,.333,.359,.133,lean);
      box(amber,x,by+.005,bz+.022,.32,.344,.159,lean);
      oval(amber,x,by+.152,bz+Math.sin(lean)*.15+.021,.161,.066,.078,lean);
      box(0x904f23,x,by-.046,bz+.123,.263,.134,.05,lean);
      box(0xd49036,x,by-.023,bz+.137,.271,.067,.05,lean);
      box(cream,x,by+.079,bz+.118+Math.sin(lean)*.10,.117,.072,.015,lean);
      for(const s of [-1,1]){
        box(0x713d27,x+.026*s,by+.088,bz+.128+Math.sin(lean)*.1,.067,.007,.009,lean,.51*s);
        box(0x412f24,x+s*.099,by-.046,bz+.167,.022,.056,.009,lean);
        box(cream,x+s*.099,by-.044,bz+.173,.023,.012,.01,lean);
        box(0x744129,x+s*.146,by-.012,bz+.104,.009,.26,.012,lean);
        box(cream,x+s*.115,by-.095,bz+.177,.033,.012,.007,lean);
        oval(cuff,x+s*.15,by+.014,bz+.019,.046,.111,.073,lean);
        box(lining,x+s*.151,by+.055,bz+.01,.058,.026,.085,lean);
        const shoulder=V(x+s*.172,y-.02,z),hand=V(s*.248,.985,sc?.02:.138).applyAxisAngle(up,steering);
        hand.z+=sc?-.46:-.44;
        const elbow=joint(shoulder,hand,.338,V(s*.47,-1,.78));
        segment(shoulder,elbow,.074,jade);segment(elbow,hand,.055,jade);
        segment(elbow.clone().lerp(hand,.76),hand.clone().lerp(elbow,.135),.058,lining);
        segment(shoulder.clone().lerp(elbow,.40),shoulder.clone().lerp(elbow,.484),.076,cream);
        oval(jade,elbow.x,elbow.y,elbow.z,.064,.064,.064);
        oval(ink,hand.x,hand.y,hand.z,.05,.049,.068);
        segment(V(x+s*.132,y+.022,z-.02),V(x+s*.146,by+.10,bz),.025,0x493a2d);
        const hip=V(s*.102,py,pz);
        const foot=sc?V(s*.15,.405,-.112):V(s*.122,.449+s*.15*Math.cos(phase),.162-s*.15*Math.sin(phase));
        const knee=joint(hip,foot,.437,V(s*.20,.12,-1));
        segment(hip,knee,.093,ink);segment(knee,foot,.067,cuff);
        oval(ink,knee.x,knee.y,knee.z,.082,.082,.082);
        segment(knee.clone().lerp(foot,.81),foot,.052,cream);
        oval(boot,foot.x,foot.y-.046,foot.z-.051,.066,.056,.132);
        box(0x273338,foot.x,foot.y-.088,foot.z-.054,.117,.024,.226);
        box(jade,foot.x,foot.y-.046,foot.z+.064,.071,.031,.021);
      }
      for(const m of [body,trim,limbs]){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    };
  }
  const cyclePose=makeCourier();

  // Bronze lamp pools, a warm moving bike light and the two opening barriers.
  const updateForecourt=(()=>{
    const lampGeo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    const cv=document.createElement('canvas');cv.width=cv.height=128;
    const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [p,a] of [[0,1],[.27,.69],[.55,.27],[.8,.07],[1,0]])g.addColorStop(p,'rgba(255,212,139,'+a+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    const material=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),opacity:0,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
    const pools=new THREE.InstancedMesh(lampGeo,material,glowSprites.length),dummy=new THREE.Object3D();
    glowSprites.forEach((l,i)=>{
      dummy.position.set(l.x,.115,-l.y);dummy.scale.set(l.isFlood?29:11,1,l.isFlood?32:13);
      dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix);
    });
    scene.add(pools);crash12.setPools(pools);
    const spot=new THREE.SpotLight(0xfff1d7,0,20,.43,.72,1.2);
    scene.add(spot,spot.target);
    const arms=[];
    for(const s of [-1,1]){
      const hinge=new THREE.Group();hinge.position.set(260+19.36*s,1.01,187);scene.add(hinge);
      const red=new THREE.MeshStandardMaterial({color:0x9b291b,roughness:.52});
      const paint=new THREE.MeshStandardMaterial({color:0xeae6d8,roughness:.48});
      const pieces=[];
      function bar5(x,w,h,d,mat){
        pieces.push({geometry:new THREE.BoxGeometry(w,h,d),material:mat,matrixWorld:new THREE.Matrix4().makeTranslation(-s*x,0,0)});
      }
      bar5(2.79,5.58,.123,.12,paint);
      for(let i=0;i<7;i++)bar5(.47+i*.78,.347,.129,.128,red);
      const strip=new THREE.Mesh(mergeSolidVertexColored(pieces),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48}));
      strip.castShadow=strip.receiveShadow=true;hinge.add(strip);
      pieces.forEach(p=>p.geometry.dispose());paint.dispose();
      const pole=new THREE.Mesh(new THREE.BoxGeometry(.35,1.11,.40),red);pole.castShadow=true;
      pole.position.set(hinge.position.x,.58,187);scene.add(pole);
      const a=crash12.make('bar',pole.position.x,-187);
      a.hinge=hinge;a.pole=pole;arms.push({s,hinge,a});
    }
    return time=>{
      const dusk=Math.min(1,runtime.lastAtmoSnapshot.lampIntensity/2.35);
      pools.visible=dusk>.04;material.opacity=dusk*(runtime.currentWeather==='rain'?.43:.27);
      const vx=runtime.activeVehicle.position.x,vy=-runtime.activeVehicle.position.z;
      const dx=-Math.sin(player.yaw),dy=Math.cos(player.yaw);
      if(runtime.loop727.onboard){
        spot.intensity=dusk*10.8;
        spot.position.set(player.x+2.45*dx,1.19,-player.y-2.45*dy);
        spot.target.position.set(player.x+10*dx,0,-player.y-10*dy);
      }else{
      spot.intensity=runtime.isMounted && runtime.camMode===4 && !runtime.cinemaActive && !runtime.activePhotoSpot ? dusk*(runtime.activeVehicle.userData.type==="sport"?7.2:runtime.activeVehicle.userData.type==='scooter'?5.2:2.65):0;
      spot.position.set(vx+.82*dx,player.z+1.03,-vy-.82*dy);
      spot.target.position.set(vx+7*dx,player.z-.13,-vy-7*dy);
      }
      for(const {s,hinge,a} of arms){if(a.status)continue;
        const d=Math.hypot(player.x-(260+s*16.5),player.y+187);
        hinge.rotation.z=-s*1.47*(1-THREE.MathUtils.smoothstep(d,7,18));
      }
    };
  })();
  return { makeCourier, cyclePose, updateForecourt };
}
