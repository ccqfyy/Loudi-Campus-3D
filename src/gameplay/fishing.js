import * as THREE from 'three';

export function createFishingRod({ scene, camera, player, walkRig, walkerArms }) {
  const tackle10=(()=>{
    const group=new THREE.Group();scene.add(group);group.visible=false;
    const mesh=(geo,color)=>{
      const obj=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.53,side:THREE.DoubleSide}));
      group.add(obj);return obj;
    };
    const stick=mesh(new THREE.CylinderGeometry(.007,.016,1,10),0x26272e);
    const float=mesh(new THREE.SphereGeometry(1,14,9),0xf8461e);
    const tip=mesh(new THREE.CylinderGeometry(.007,.013,.161,8),0xffdf62);
    const ripples=[0,1].map(()=>{
      const o=mesh(new THREE.RingGeometry(.962,1,40),0xc3f1ed);o.rotation.x=-Math.PI/2;
      o.material.transparent=true;o.material.depthWrite=false;return o;
    });
    const cord=new THREE.BufferGeometry(),a=new Float32Array(3*17);
    cord.setAttribute('position',new THREE.BufferAttribute(a,3));
    const line=new THREE.Line(cord,new THREE.LineBasicMaterial({color:0xb3d3cb,transparent:true,opacity:.73}));line.frustumCulled=false;group.add(line);
    const hand=new THREE.Vector3(),end=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3(),lake=new THREE.Vector3();
    return (f,t)=>{
      group.visible=!!f;
      if(!f)return;
      const bite=f.state===2,dip=bite?.07*Math.sin(t*18):.016*Math.sin(t*3.14);
      const cast=THREE.MathUtils.smoothstep(f.age,0,.56),reach=1.82+cast*5.3;
      const dy=f.side;
      const wobble=.09*Math.cos(t*1.7);
      const shift=Math.max(0,536.2-f.x)*cast;
      lake.set(f.x+shift+wobble,.175+dip+(1-cast)*1.52+Math.sin(cast*Math.PI)*1.1,-f.y-dy*reach);
      float.position.copy(lake);float.scale.set(.052,.091,.052);
      tip.position.copy(lake);tip.position.y+=.127;
      const swing=(1-cast)*1.15+dip*.56;
      hand.set(player.x+dy*.24,player.z+1.07,-player.y-dy*.38);
      if(walkRig.visible){
        const arm=walkerArms[1];arm.arm.rotation.x=.42-swing*.15;arm.elbow.rotation.x=.86+swing*.49;
        arm.wrist.getWorldPosition(hand);
      }
      end.set(f.x+.28*dy+shift*.29,hand.y+.65+swing,-f.y-dy*(2.2-swing));
      stick.position.lerpVectors(hand,end,.5);stick.scale.y=axis.subVectors(end,hand).length();
      stick.quaternion.setFromUnitVectors(up,axis.normalize());
      for(let i=0;i<17;i++){
        const u=i/16;
        a[3*i]=end.x+(lake.x-end.x)*u;a[3*i+1]=end.y+(lake.y-end.y)*u-.36*u*(1-u);a[3*i+2]=end.z+(lake.z-end.z)*u;
      }
      cord.attributes.position.needsUpdate=true;
      ripples.forEach((o,i)=>{
        const p=(t*(bite?1.92:.73)+i*.5)%1;
        o.visible=cast>=.999;o.position.set(lake.x,.183,lake.z);
        o.scale.setScalar(.078+p*(bite?.62:.42));o.material.opacity=.68*(1-p);
      });
      const cx=f.x+.73*dy,cz=-f.y+.54*dy;
      camera.position.set(cx,player.z+1.86,cz);
      camera.lookAt(f.x+shift,player.z+.29,-f.y-dy*6.84);
    };
  })();
  return tackle10;
}
