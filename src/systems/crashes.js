import * as THREE from 'three';

export function createCrashes({ streets61, scene, getGroundHeight, mergeSolidVertexColored }, runtime) {
  const crash12=(()=>{
    const M4=THREE.Matrix4,V=THREE.Vector3,clamp=THREE.MathUtils.clamp,smooth=THREE.MathUtils.smoothstep;
    const zero=new M4().makeScale(0,0,0),tmp=new M4(),temp=new M4(),pivot=new THREE.Object3D(),axis=new V(),spin=new THREE.Quaternion();
    const grid=new Map(),catalog=[],nearby=[],active=new Set(),counts={},stats={},kits=new Map(),picked=new Set();
    const code=(x,y)=>Math.floor(x/12)+Math.floor(y/12)*4096;
    let revision=0,pools=null,removed=0;
    // Half width and depth, pivot elevation, collapsed height, impulse transfer.
    const spec={
      pot:[1.64,1.64,.48,.52,.44],flag:[.115,.115,6.2,.154,.46],hoop:[.149,.149,1.7,.29,.53],net:[5.5,.081,1.24,.129,.54],tree:[.246,.246,2.63,1.19,.39],lamp:[.12,.12,2.6,.158,.56],
      pointer:[.12,.12,1.48,.14,.66],bar:[.185,.19,1.41,.138,.55],
      bin:[.193,.195,.48,.215,.82],bench:[.92,.29,.27,.285,.51],board:[1.76,.21,1.18,.294,.46],
      shrub:[.463,.463,.43,.41,.72],hedge:[2.5,.41,.32,.34,.49],stone:[.26,.26,.436,.29,.48],
      bicycle:[.267,.762,.52,.235,.79],scooter:[.316,.782,.54,.30,.69],
      parkedCar:[.89,1.774,.65,.89,.43],car:[.915,1.88,.741,.921,.45],rider:[.286,.835,.525,.241,.75]
    };
    function make(kind,x,y,yaw=0,index=true){
      const [w,d,h,rest,k]=spec[kind];
      const a={kind,x,y,yaw,w,d,h,rest,k,parts:[],status:0};
      if(index){
        const id=code(x,y);
        if(!grid.has(id))grid.set(id,[]);
        grid.get(id).push(a);catalog.push(a);counts[kind]=(counts[kind]||0)+1;
      }
      return a;
    }
    function bind(a,obj,i,tree=false){
      const base=new M4();obj.getMatrixAt(i,base);
      obj.userData.noBatch=true;
      if(!tree){obj.frustumCulled=false;obj.userData.loose12=true}
      const part={obj,i,base,tree};
      if(tree&&obj.instanceColor){part.color=new THREE.Color();obj.getColorAt(i,part.color)}
      a.parts.push(part);
    }
    // Fold repeated multi-mesh props into one instanced template per design.
    function kit(a,nodes,key){
      const frame=new M4().makeRotationY(a.yaw).setPosition(a.x,0,-a.y);
      if(!kits.has(key)){
        const meshes=[],inv=frame.clone().invert();
        for(const node of nodes){
          node.updateMatrixWorld(true);
          node.traverse(m=>{if(m.isMesh)meshes.push({geometry:m.geometry,material:m.material,matrixWorld:new M4().multiplyMatrices(inv,m.matrixWorld)})});
        }
        kits.set(key,{geo:mergeSolidVertexColored(meshes),items:[]});
      }
      for(const n of nodes)n.removeFromParent();
      a.frame12=frame;kits.get(key).items.push({a,frame});
    }
    function reframe(a,m,yaw){
      const pos=new V(a.x,0,-a.y).applyMatrix4(m);a.x=pos.x;a.y=-pos.z;a.yaw+=yaw;
      if(a.frame12)a.frame12.premultiply(m);
    }
    function finish(){
      grid.clear();
      for(const a of catalog){
        const id=code(a.x,a.y);if(!grid.has(id))grid.set(id,[]);grid.get(id).push(a);
      }
      const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,side:THREE.DoubleSide});
      for(const {geo,items} of kits.values()){
        const o=new THREE.InstancedMesh(geo,mat,items.length);
        o.castShadow=o.receiveShadow=true;scene.add(o);
        items.forEach(({a,frame},i)=>{o.setMatrixAt(i,frame);bind(a,o,i)});
      }
      kits.clear();
    }
    function light(i){
      const j=runtime.glowSprites.length-streets61.lamps.length+i,pos=runtime.glowPoints.geometry.attributes.position;
      pos.setXYZ(j,0,-3000,0);pos.needsUpdate=true;
      if(pools){pools.setMatrixAt(j,zero);pools.instanceMatrix.needsUpdate=true}
    }
    function watch(o,kind,x,y,yaw,vx=0,vy=0){
      if(Math.abs(x-runtime.player.x)>16||Math.abs(y-runtime.player.y)>16)return;
      const a=o.item12||(o.item12=make(kind,x,y,yaw,false));
      if(a.status)return;
      a.x=x;a.y=y;a.yaw=yaw;a.owner=o;a.vx=vx;a.vy=vy;nearby.push(a);
    }
    function enter(a){
      if(a.obstacle){a.obstacle.gone=true;a.obstacle.maxZ=-100;runtime.parkNear=null}
      if(a.lamp!=null)light(a.lamp);
      if(a.owner&&a.kind!=='rider'&&a.kind!=='car'){
        const im=runtime.parkedTypeIMs[a.owner.type];
        const m=new M4().makeRotationY(a.yaw).setPosition(a.x,0,-a.y);
        a.parts.push({obj:im,base:m,clone:true});
      }
      for(const part of a.parts)if(part.tree||part.clone){
        const {obj,i}=part;
        if(part.tree){
          (obj.userData.felled12??=new Set()).add(i);
          if(!obj.userData.streaming12){obj.setMatrixAt(i,zero);obj.instanceMatrix.needsUpdate=true}
        }
        const m=new THREE.InstancedMesh(obj.geometry,obj.material,1);
        m.castShadow=m.receiveShadow=true;m.frustumCulled=false;
        if(part.color)m.setColorAt(0,part.color);
        scene.add(m);part.temp=m;
      }
      for(let i=0;i<runtime.staticContactList.length;i++){
        const [x,y]=runtime.staticContactList[i];
        if((x-a.x)**2+(y-a.y)**2<1.14)runtime.contactShadowIM.setMatrixAt(runtime.CS_DYNAMIC_OFFSET+i,zero);
      }
      runtime.contactShadowIM.instanceMatrix.needsUpdate=true;revision++;
    }
    function overlap(a,x,y,c,s,w,d){
      const dx=a.x-x,dy=a.y-y;if(Math.abs(dx)>5||Math.abs(dy)>5)return false;
      const u=Math.cos(a.yaw),v=Math.sin(a.yaw),p=Math.abs(c*u+s*v),q=Math.abs(c*v-s*u);
      return Math.abs(dx*c+dy*s)<w+a.w*p+a.d*q&&Math.abs(dy*c-dx*s)<d+a.w*q+a.d*p&&
        Math.abs(dx*u+dy*v)<a.w+w*p+d*q&&Math.abs(dy*u-dx*v)<a.d+w*q+d*p;
    }
    function launch(a,speed,ux,uy,side){
      const kind=a.kind,car=kind==='car'||kind==='parkedCar',tall=a.h>1.38;
      const power=Math.min(30,speed),skew=clamp(side*.39,-.63,.63)+.085*Math.sin(8*a.x+3*a.y);
      const n=Math.hypot(1,skew);
      const dx=(ux+uy*skew)/n,dy=(uy-ux*skew)/n;
      const sign=skew>=0?1:-1,vertical=1.88+power*(car?.176:tall?.145:.212);
      const ground=Math.max(.07,getGroundHeight(a.x,a.y)),push=(2.67+power)*a.k;
      const flip=car?(speed>15?Math.PI*1.5:Math.PI*.5):tall?Math.PI*.5:
         (kind==='rider'||kind==='bicycle'||kind==='scooter')?Math.PI*(speed>13?2.5:.5):
         kind==='bench'||kind==='hedge'?Math.PI*(speed>9?2:1):Math.PI*(speed>15?2.5:.5);
      const b=a.body={age:0,x:a.x,y:a.y,z:ground+a.h,vx:dx*push+(a.vx||0)*.26,vy:dy*push+(a.vy||0)*.26,
        vz:vertical,air:2*vertical/9.81,bounce:0,settled:0,ang:flip,turn:sign*(car?.55:1.19)*(.36+power*.045),
        yaw:a.yaw,axis:new V(),mat:new M4(),inv:new M4().makeTranslation(-a.x,-a.h,a.y)};
      if(tall||kind==='stone'||kind==='shrub')b.axis.set(-dy,0,-dx);
      if(kind==='net'||kind==='hoop'||kind==='board'){b.axis.set(Math.cos(a.yaw)*sign,0,-Math.sin(a.yaw)*sign);b.ang=Math.PI*.5}
      else b.axis.set(-Math.sin(a.yaw)*sign,0,-Math.cos(a.yaw)*sign);
      if(kind==='hedge'||kind==='bench')b.axis.set(Math.cos(a.yaw),0,-Math.sin(a.yaw));
      if(tall||kind==='net')b.turn*=.12;
      if(kind==='bin'){b.vz*=1+.105*Math.sin(a.x*31+a.y);b.air=2*b.vz/9.81;b.turn+=Math.sin(a.x*9)}
      if(kind==='pot'){b.ang=Math.PI;b.axis.set(-dy,0,-dx);a.rest=1.61}
      a.status=1;active.add(a);stats[kind]=(stats[kind]||0)+1;
      if(kind==='rider'){
        const o=a.owner;
        const rider=o.rider12={id:o.i,x:a.x,y:a.y,base:ground,yaw:a.yaw,walk:.22,phase:o.phase,check8:0,hold:0,cycle:true,show:true};
        runtime.pedestrianContacts.unseat(rider,Math.max(3.6,speed*.87),ux,uy,side);
      }
      enter(a);
      if(a.tree&&!a.tree.status)launch(a.tree,speed,ux,uy,side*.55);
    }
    function sweep(dx,dy,dt){
      if(runtime.camMode!==4||!runtime.isMounted||runtime.doorTransit||runtime.loop727.onboard||runtime.cinemaActive||runtime.activePhotoSpot)return;
      const dist=Math.hypot(dx,dy);if(dist<.0006)return;
      const speed=dist/dt,ux=dx/dist,uy=dy/dist,c=Math.cos(runtime.player.yaw),s=Math.sin(runtime.player.yaw);
      const car=runtime.activeVehicle.userData.type==='sport',w=car?.881:.274,d=car?1.766:.757;
      const x=runtime.player.x,y=runtime.player.y;
      let drag=1;
      function test(a){
        if(a.status||!overlap(a,x,y,c,s,w,d))return;
        const rx=a.x-x,ry=a.y-y;
        if(rx*ux+ry*uy<-.25||Math.abs(getGroundHeight(a.x,a.y)-runtime.player.z)>1.32)return;
        const rel=Math.max(speed*.37,speed-(a.vx||0)*ux-(a.vy||0)*uy);
        launch(a,rel*(car?1:.51),ux,uy,rx*uy-ry*ux);
        drag*=a.kind==='car'||a.kind==='parkedCar'?.846:a.kind==='tree'?.936:.985;
      }
      const center=code(x,y);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const cell=grid.get(center+i+j*4096);if(cell)for(const a of cell)test(a)
      }
      for(const a of nearby)test(a);
      for(const o of runtime.parkedVehicles){
        if(o.item12?.status||Math.abs(o.mesh.position.x-x)>4.5||Math.abs(o.mesh.position.z+y)>4.5)continue;
        const type=o.type==='sport'?'parkedCar':o.type==='yellow'?'bicycle':'scooter';
        const a=o.item12||(o.item12=make(type,0,0,0,false));
        a.owner=o;a.x=o.mesh.position.x;a.y=-o.mesh.position.z;a.yaw=o.mesh.rotation.y;test(a);
      }
      if(drag<1){drag=Math.max(.72,drag);runtime.player.vx*=drag;runtime.player.vy*=drag;runtime.player.speed*=drag}
    }
    function animateOne(a,dt){
      const b=a.body;b.age+=dt;
      const t=clamp(b.age/b.air,0,1),phase=1-(1-t)**1.58;
      const tilt=b.ang*phase+(b.bounce?.113*Math.exp(-b.bounce*7)*Math.sin(b.bounce*20):0);
      const sin=Math.abs(Math.sin(tilt)),cos=Math.abs(Math.cos(tilt)),tall=a.h>1.38;
      let support=tall?Math.max(a.rest*sin,a.h*cos+.08*sin):a.h*cos+a.rest*sin;
      if(a.kind==='stone'||a.kind==='shrub')support=Math.max(a.rest,a.h*cos);
      if(!b.settled){
        const n=Math.ceil(dt*90);
        for(let i=0;i<n;i++){
          const h=dt/n;
          b.x+=b.vx*h;b.y+=b.vy*h;b.vz-=9.81*h;b.z+=b.vz*h;
          const floor=Math.max(.069,getGroundHeight(b.x,b.y))+support;
          if(b.z<floor&&b.vz<0){
            b.z=floor;
            if(!b.bounce)b.bounce=.001;
            b.vz=b.vz<-1.1?-b.vz*.212:0;
          }
          if(b.bounce){
            b.bounce+=h;
            const damp=Math.exp(-h*5.42);b.vx*=damp;b.vy*=damp;
            if(b.bounce>.85&&t>=1&&Math.abs(b.vz)<.3){b.settled=.001;b.z=floor;break}
          }
        }
      }else b.settled+=dt;
      if(b.settled>3.32){
        for(const p of a.parts){
          if(p.temp){p.temp.removeFromParent();p.temp.dispose();p.temp=null}
          else{p.obj.setMatrixAt(p.i,zero);p.obj.instanceMatrix.needsUpdate=true}
        }
        if(a.hinge){a.hinge.visible=false;a.pole.visible=false}
        if(a.sign12)a.sign12.visible=false;
        if(a.fabric){
          const pos=runtime.windFlagsMesh.geometry.attributes.position,f=a.fabric;
          for(let i=0;i<f.count;i++)pos.setXYZ(f.start+i,0,-2000,0);
          pos.needsUpdate=true;
        }
        a.status=2;active.delete(a);removed++;return;
      }
      const scale=1-.999*smooth(b.settled,3,3.32);
      pivot.position.set(b.x,b.z-support*(1-scale),-b.y);
      pivot.quaternion.setFromAxisAngle(axis.set(0,1,0),b.turn*phase);
      pivot.quaternion.multiply(spin.setFromAxisAngle(b.axis,tilt));
      pivot.scale.setScalar(scale);pivot.updateMatrix();
      b.mat.multiplyMatrices(pivot.matrix,b.inv);
      for(const p of a.parts){
        const obj=p.temp||p.obj;
        obj.setMatrixAt(p.temp?0:p.i,tmp.multiplyMatrices(b.mat,p.base));obj.instanceMatrix.needsUpdate=true;
      }
      if(a.fabric){
        const pos=runtime.windFlagsMesh.geometry.attributes.position,f=a.fabric;
        for(let i=0;i<f.count;i++){
          axis.fromArray(f.rest,i*3).applyMatrix4(b.mat);
          pos.setXYZ(f.start+i,axis.x,axis.y,axis.z);
        }
        pos.needsUpdate=true;
      }
      if(a.sign12){const g=a.sign12;g.matrix.multiplyMatrices(b.mat,g.userData.m12);g.matrixWorldNeedsUpdate=true}
      if(a.hinge)for(const obj of [a.hinge,a.pole]){
        if(obj.matrixAutoUpdate){obj.updateMatrix();obj.userData.start12=obj.matrix.clone();obj.matrixAutoUpdate=false}
        obj.matrix.multiplyMatrices(b.mat,obj.userData.start12);obj.matrixWorldNeedsUpdate=true;
      }
    }
    function advance(dt){nearby.length=0;for(const a of active)animateOne(a,dt)}
    function pose(o,root){const a=o.item12;if(a?.status===1)root.matrix.premultiply(a.body.mat)}
    window.__objects12=()=>({counts:{...counts},hits:{...stats},inMotion:active.size,removed});
    return {make,bind,kit,reframe,finish,watch,advance,pose,sweep,get revision(){return revision},setPools(m){pools=m},catalog,nearby,active};
  })();
  return crash12;
}
