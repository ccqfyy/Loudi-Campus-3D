import * as THREE from 'three';

export function createWalking({
  courier8, scene, camera, player, getGroundHeight, walkMaxArm, motionPreference, hitsCollider,
  updatePovButton, showActionToast, clearPhotoSpotCamera, drivingRestrictedHall, isWalkBlocked,
}, runtime) {
  // Pedestrian rig and camera are deliberately separate from the cyclist and aerial cameras.
  const walking = {
    walkPov: 'first', walkEffective: 'first', walkArm: 0, walkCameraYaw: 0, walkStride: 0,
    armed: false, zoom: false, orbitYaw: 0, orbitDragging: false, orbitX: 0, walkDrive: 0, strafe: 0,
  };
  const walkRig=new THREE.Group();walkRig.name="月塘步行信使";walkRig.visible=false;scene.add(walkRig);
  walkRig.add(courier8.mesh);
  const {Hips:walkerSpine,Chest:walkerUpper,Neck:walkerNeck,Pack:backpack}=courier8.joints;
  let previousPace = 0, walkInertia = 0;
  const walkerLegs=[],walkerArms=[];
  for(const prefix of ['Left','Right']){
    const part=key=>courier8.joints[prefix+key];
    walkerLegs.push({leg:part('Hip'),knee:part('Knee'),shoe:part('Foot')});
    walkerArms.push({arm:part('Shoulder'),elbow:part('Elbow'),clav:part('Clavicle'),wrist:part('Wrist')});
  }
  window.__courierInfo=()=>({bones:courier8.mesh.skeleton.bones.length,vertices:courier8.mesh.geometry.attributes.position.count,visible:walkRig.visible});
  function setWalkCamera(dt,snap=false){
    const x=player.x,y=player.y,z=player.z;
    // Check the known interior volumes directly; the HUD's venue flag may be one frame behind an entry.
    const sheltered=drivingRestrictedHall(x,y,z)||(x>525&&x<549&&Math.abs(y+56)<5);
    if(snap){
      if (!walking.armed) walking.walkCameraYaw=player.yaw;
      walking.orbitDragging=false;walking.orbitYaw=0;
    } else if (!walking.armed) {
      if(!walking.orbitDragging)walking.orbitYaw*=Math.exp(-6*dt);
      const angle=player.yaw+walking.orbitYaw-walking.walkCameraYaw;
      walking.walkCameraYaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-12*dt));
    }
    const ideal=walking.armed ? (walking.zoom ? 1.32 : 2.62) : sheltered?2.26:3.62;
    const offset = walking.zoom ? Math.min(.5, .2 + camera.aspect*.24) : Math.min(.65, camera.aspect*.82);
    const shoulder = walking.armed ? offset : 0;
    const safe = walking.walkPov === 'third' ? walkMaxArm(walking.walkCameraYaw, ideal, x, y, z, shoulder, player.pitch) : 0;
    walking.walkArm=snap?0:walking.walkArm;
    const newArm=snap?safe:Math.min(safe,walking.walkArm+(safe-walking.walkArm)*(1-Math.exp(-9.5*dt)));
    walking.walkArm=walking.walkPov==='third'?newArm:0;
    const visible=walking.walkPov==='third'&&safe>(walking.walkEffective==='third'?.82:1.12);
    walking.walkEffective=visible?'third':'first';
    if(visible&&walking.walkArm<.8)walking.walkArm=Math.min(safe,.82);
    const fov=walking.zoom ? 39 : visible?58:54;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    if (walking.armed) {
      camera.rotation.set(player.pitch, walking.walkCameraYaw, 0, 'YXZ');
      camera.position.set(x, z+1.65, -y);
      if (visible) {
        camera.translateX(shoulder);
        camera.translateZ(walking.walkArm);
        camera.position.y = Math.max(z+.5, camera.position.y+.16);
      }
    } else if(visible){
      camera.position.set(player.x+Math.sin(walking.walkCameraYaw)*walking.walkArm,player.z+1.22+.33*walking.walkArm,-player.y+Math.cos(walking.walkCameraYaw)*walking.walkArm);
      camera.lookAt(player.x-Math.sin(walking.walkCameraYaw)*1.14,player.z+1.38+THREE.MathUtils.clamp(player.pitch,-.55,.5)*1.7,-player.y-Math.cos(walking.walkCameraYaw)*1.14);
    }else{
      camera.position.set(player.x,player.z+1.65,-player.y);
      camera.lookAt(player.x-Math.sin(player.yaw)*6,player.z+1.65+Math.sin(player.pitch)*6,-player.y-Math.cos(player.yaw)*6);
    }
    walkRig.visible=visible&&!runtime.cinemaActive&&!runtime.loop727.onboard&&!runtime.spotCamLock&&!runtime.spotCamTransition;
    updatePovButton();
  }
  // Walks are solved from feet on the campus surface, not a sine wave playing over a translating avatar.
  const GAIT_THIGH=.357,GAIT_SHIN=.410,GAIT_SOLE=.064;
  const GAIT_DOWN=new THREE.Vector3(0,-1,0),GAIT_UP=new THREE.Vector3(0,1,0);
  const glocal=new THREE.Vector3(),gdir=new THREE.Vector3(),gknee=new THREE.Vector3(),gshin=new THREE.Vector3(),
        gactual=new THREE.Vector3(),gworld=new THREE.Quaternion(),gsoleQ=new THREE.Quaternion(),gtilt=new THREE.Quaternion();
  const gait={feet:[],swing:null,next:0,pace:0,settle:0,clock:0,yaw:0,x:Infinity,y:Infinity,turn:0,arm:[0,0],trace:[],support:0,sway:0,hip:.79,phase:0,torque:0,chestRoll:0,chestYaw:0,chestPitch:0};
  let walkTurnAxis = 0;
  const bodyMotion={lift:0,impact:0,wasAir:false,yaw:0,tilt:0,idle:0,air:0};
  const hipAxis=new THREE.Vector3(1,0,0),hipPosition=new THREE.Vector3();
  const gaitClamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const gaitAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function gaitFootPoint(side,yaw,ahead=0){
    const sideGap=.105*side;
    return {x:(gait.sampleX??player.x)+sideGap*Math.cos(yaw)-ahead*Math.sin(yaw),
            y:(gait.sampleY??player.y)+sideGap*Math.sin(yaw)+ahead*Math.cos(yaw)};
  }
  function gaitLanding(side,vx,vy,period,dyaw,settle=false){
    const speed=Math.hypot(vx,vy),yaw=player.yaw+gaitClamp(dyaw*period*.43,-.33,.33);
    const foot=gaitFootPoint(side,yaw),catchup=settle?0:period+Math.min(.161,.304/Math.max(.35,speed));
    let x=foot.x+vx*catchup,y=foot.y+vy*catchup,ground=getGroundHeight(x,y);
    // Don't put a foot through a facade or down a ledge simply to finish a visual step.
    for(let i=0;i<5&&(Math.abs(ground-player.z)>.40||hitsCollider(x,y,ground+.10));i++){
      x=(x+foot.x)*.5;y=(y+foot.y)*.5;ground=getGroundHeight(x,y);
    }
    return {x,y,z:ground+GAIT_SOLE,yaw:yaw-side*.055};
  }
  function resetWalkGait(){
    gait.feet=[];gait.swing=null;gait.next=0;gait.pace=0;gait.settle=0;gait.clock=0;gait.turn=0;
    gait.arm[0]=gait.arm[1]=0;gait.trace=[];
    gait.x=Infinity;gait.y=Infinity;gait.yaw=player.yaw;
    gait.sway=gait.phase=gait.support=gait.torque=gait.chestRoll=gait.chestYaw=gait.chestPitch=0;gait.hip=.79;
    Object.assign(bodyMotion,{lift:0,impact:0,wasAir:false,yaw:0,tilt:0,idle:0,air:0});
    for(const b of walkerArms){b.wrist.rotation.set(0,0,0);b.clav.rotation.set(0,0,0);}
    backpack.scale.setScalar(1);previousPace=walkInertia=0;
    walking.strafe=walking.walkDrive=0;walkTurnAxis=0;
    walkerUpper.rotation.set(0,0,0);walkerNeck.rotation.set(0,0,0);
    for(const leg of walkerLegs)leg.shoe.rotation.set(0,0,0);
  }
  function stepWalkRig(dist,dt,direction,moveX=0,moveY=0,turnRate=0){
    const inv=dt>0?1/dt:0,vx=moveX*inv,vy=moveY*inv,velocity=Math.hypot(vx,vy);
    walking.walkStride+=dist*(direction<0?-1:1)*5.8;
    gait.clock+=dt;gait.pace+=(velocity-gait.pace)*(1-Math.exp(-11*dt));
    gait.turn+=(turnRate-gait.turn)*(1-Math.exp(-9*dt));
    const onGround=player.z<getGroundHeight(player.x,player.y)+.13;
    if(gait.feet.length!==2||Math.hypot(gait.x-player.x,gait.y-player.y)>.95||Math.abs(gaitAngle(player.yaw-gait.yaw))>1.4){
      gait.feet=[gaitLanding(-1,0,0,0,0,true),gaitLanding(1,0,0,0,0,true)];
      gait.swing=null;gait.next=0;gait.settle=0;gait.support=0;
    }
    gait.x=player.x;gait.y=player.y;gait.yaw=player.yaw;
    const advance=velocity>.06,turning=Math.abs(turnRate)>.22,reverse=direction<-.06;
    if(advance||turning)gait.settle=.36;
    else gait.settle=Math.max(0,gait.settle-dt);
    const run=THREE.MathUtils.smoothstep(gait.pace,2.36,3.81);
    const m=bodyMotion;
    if(m.wasAir&&onGround){m.impact=.079;gait.feet=[-1,1].map(a=>gaitLanding(a,0,0,0,0,true));}
    m.wasAir=!onGround;
    m.impact*=Math.exp(-10*dt);
    m.air+=((onGround?0:1)-m.air)*(1-Math.exp(-16*dt));
    m.idle=gait.pace<.09&&Math.abs(turnRate)<.1&&onGround?m.idle+dt:0;
    const active=Math.min(1,gait.pace/1.88);
    if(!onGround){
      gait.swing=null;
      const flight=THREE.MathUtils.clamp((5.4-player.vz)/10.8,0,1);
      const tuck=Math.sin(flight*Math.PI),lead=gait.next===0?-1:1;
      gait.feet=[-1,1].map(side=>{
        const front=side===lead;
        const p=gaitFootPoint(side,player.yaw,(front?.21:-.268)*tuck);
        return {...p,z:player.z+.064+(front?.296:.176)*tuck,yaw:player.yaw,tip:(front?.04:-.55)*tuck};
      });
      gait.settle=.25;
    }else if(dt>0){
      const slices=Math.max(1,Math.ceil(dt/.020)),tick=dt/slices;
      // Advance contacts in small steps even on a slow frame; don't drag a supporting sole for the leftover frame.
      for(let slice=1;slice<=slices;slice++){
      gait.sampleX=player.x-moveX*(1-slice/slices);
      gait.sampleY=player.y-moveY*(1-slice/slices);
      if(gait.support>0)gait.support=Math.max(0,gait.support-tick);
      if(!gait.swing&&gait.support<=1e-5){
        let leg=gait.next;
        let period=gaitClamp(.477-.075*gait.pace+.037*run,.203,.41);
        if(gait.pace<1.12&&Math.abs(direction)>.33&&advance)period=Math.min(period,.273);
        const settle=!advance&&!turning;
        const loose=gait.feet.map((p,i)=>{
          const f=gaitFootPoint(i===0?-1:1,player.yaw,0);
          return Math.hypot(f.x-p.x,f.y-p.y)+Math.abs(gaitAngle(player.yaw-p.yaw))*.24+Math.max(0,p.z-getGroundHeight(p.x,p.y)-GAIT_SOLE)*2;
        });
        if(settle){leg=loose[0]>loose[1]?0:1;period=.24;}
        if((advance||turning)||(gait.settle>.015&&loose[leg]>.12)){
          const side=leg===0?-1:1,from={...gait.feet[leg]};
          gait.swing={leg,from,dest:gaitLanding(side,vx,vy,period,turnRate,settle),time:0,period,settle,
                      lift:settle?.043:.045+active*.034+run*.152};
        }
      }
      if(gait.swing){
        const s=gait.swing;
        const common=gait.feet[1-s.leg],natural=gaitFootPoint(s.leg===0?1:-1,player.yaw);
        const extension=Math.hypot(common.x-natural.x,common.y-natural.y);
        const transferRate=s.settle?1:1+1.28*THREE.MathUtils.smoothstep(extension,.365,.545);
        s.time=Math.min(s.period,s.time+tick*transferRate);
        const t=s.time/s.period,side=s.leg===0?-1:1;
        if(t<.86&&!s.settle){
          const goal=gaitLanding(side,vx,vy,Math.max(.022,s.period-s.time),turnRate,!advance&&!turning);
          const a=1-Math.exp(-(gait.pace<1.7?24:20)*tick);
          s.dest.x+=(goal.x-s.dest.x)*a;s.dest.y+=(goal.y-s.dest.y)*a;
          s.dest.z=getGroundHeight(s.dest.x,s.dest.y)+GAIT_SOLE;
          s.dest.yaw+=gaitAngle(goal.yaw-s.dest.yaw)*a;
        }
        const mid10=t-.073*Math.sin(t*Math.PI)*(1-2*run);
        const blend=mid10*mid10*(3-2*mid10),mixed={x:s.from.x+(s.dest.x-s.from.x)*blend,y:s.from.y+(s.dest.y-s.from.y)*blend};
        const toe=(-(run*.38+.261)*Math.sin(t*Math.PI*1.27)+.058*Math.sin(t*2*Math.PI))*(reverse?-.64:1);
        const stair10=Math.max(0,s.dest.z-s.from.z);
        gait.feet[s.leg]={...mixed,z:Math.max(getGroundHeight(mixed.x,mixed.y)+GAIT_SOLE,
          s.from.z+(s.dest.z-s.from.z)*blend)+(s.lift+stair10*.48)*Math.pow(Math.sin(t*Math.PI),1.26),
          yaw:s.from.yaw+gaitAngle(s.dest.yaw-s.from.yaw)*blend,tip:toe};
        if(t>=1){
          gait.feet[s.leg]={...s.dest};gait.next=1-s.leg;gait.swing=null;
          // A brief overlap in ground contact reads as a walk rather than alternating marching legs.
          const supportGap=Math.hypot(common.x-natural.x,common.y-natural.y);
          gait.support=s.settle?.033:(.033-.017*run)*(1-THREE.MathUtils.smoothstep(supportGap,.35,.54));
        }
      }
      }
      gait.sampleX=gait.sampleY=null;
    }
    if(!walkRig.visible){gait.trace=[];return;}
    walkRig.position.set(player.x,player.z,-player.y);walkRig.rotation.set(0,player.yaw,0);
    const contact=gait.swing?1-gait.swing.leg:gait.next,side=contact===0?-1:1;
    const stepT=gait.swing?gait.swing.time/gait.swing.period:1;
    const transfer=Math.sin(stepT*Math.PI);
    const stepWave10=side*Math.cos(Math.PI*stepT)*active;
    const rest10=motionPreference.matches?0:THREE.MathUtils.smoothstep(m.idle,.5,2);
    const glance10=rest10*(.23*Math.sin(m.idle*1.11)+.105*Math.sin(m.idle*.41));
    const plant10=1-Math.exp(-dt*16);
    m.yaw+=(stepWave10-m.yaw)*plant10;
    m.tilt+=((1-transfer)*active-m.tilt)*plant10;
    m.lift+=((transfer-.5)*.034*active-m.lift)*plant10;
    const swayTarget=side*(.006+.030*transfer)*active*(1-.38*run);
    gait.sway+=(swayTarget-gait.sway)*(1-Math.exp(-12*dt));
    const pulse=side*Math.sin(Math.PI*(stepT-.12))*active;
    gait.torque+=(pulse-gait.torque)*(1-Math.exp(-13*dt));
    const turn=gaitClamp(gait.turn,-1.5,1.5);
    const desiredHip=.811+m.lift-.038*run+.005*Math.sin(gait.clock*2.65)*(1-active)-m.impact-.037*m.air;
    gait.hip+=(desiredHip-gait.hip)*(1-Math.exp(-14*dt));
    let hip=gait.hip;
    for(let j=0;j<gait.feet.length;j++){
      const f=gait.feet[j],center=gaitFootPoint(j===0?-1:1,player.yaw,0);
      const reach=Math.min(.663,Math.hypot(f.x-center.x-gait.sway*Math.cos(player.yaw),f.y-center.y-gait.sway*Math.sin(player.yaw)));
      const limit=f.z-player.z+Math.sqrt(Math.max(.102,.761*.761-reach*reach));
      hip=Math.min(hip,limit-.004);
    }
    const pitch=(.049*active+.135*run)*(reverse?-.47:1);
    walkerSpine.position.set(gait.sway,gaitClamp(hip-.85,-.221,-.012),-.018*active*(reverse?-.51:1));
    walkerSpine.rotation.set(-pitch*.42,-m.yaw*.094,.044*gait.torque+.018*turn);
    // Rotate around the pelvis instead of swinging the feet around the ground origin.
    hipPosition.set(0,.85,0).applyQuaternion(walkerSpine.quaternion);
    walkerSpine.position.x-=hipPosition.x;walkerSpine.position.y+=.85-hipPosition.y;walkerSpine.position.z-=hipPosition.z;
    walkerSpine.position.x+=.009*rest10*Math.sin(gait.clock*1.12);
    gait.chestYaw+=(m.yaw*.194+.078*turn-gait.chestYaw)*(1-Math.exp(-10*dt));
    gait.chestRoll+=(-gait.torque*.046+.041*turn-gait.chestRoll)*(1-Math.exp(-9*dt));
    gait.chestPitch+=(-pitch*.53+.024*transfer*active-gait.chestPitch)*(1-Math.exp(-10*dt));
    const accel9=dt>.0001?gaitClamp((gait.pace-previousPace)/dt,-5,5):0;
    previousPace=gait.pace;walkInertia+=(accel9-walkInertia)*(1-Math.exp(-7*dt));
    const impulse9=walkInertia*.022*(reverse?-1:1);
    walkerUpper.rotation.set(gait.chestPitch-impulse9-.12*m.air-.68*m.impact,gait.chestYaw+glance10*.24,gait.chestRoll+.03*turn*run);
    if (walking.armed) {
      // Keep the shoulders on the sight line while the feet finish a turn.
      walkerUpper.rotation.y = gaitAngle(walking.walkCameraYaw - player.yaw) - walkerSpine.rotation.y;
      walkerUpper.rotation.x += player.pitch * .36;
    }
    walkerNeck.position.y=.555+.0025*Math.sin(gait.clock*2.6);
    const lag9=1-Math.exp(-9*dt);
    backpack.rotation.x+=(-.018-.11*transfer*active-.8*Math.abs(impulse9)-backpack.rotation.x)*lag9;
    backpack.rotation.z+=(-.094*gait.torque-.063*turn-backpack.rotation.z)*lag9;
    backpack.position.y=.374+.018*active*transfer;
    backpack.position.z=.123+.013*active;

    const rest8=(1-active)*(motionPreference.matches?0:1);
    walkerUpper.rotation.x+=.009*Math.sin(gait.clock*2.55)*rest8;
    walkerNeck.rotation.set(-gait.chestPitch*.65+.012*rest8*Math.cos(gait.clock*1.36),
       .217*turn-gait.chestYaw*.59+glance10+.036*rest8*Math.sin(gait.clock*.94),-gait.chestRoll*.68);
    if (walking.armed) walkerNeck.rotation.set(player.pitch * .36, 0, 0);
    walkerSpine.updateWorldMatrix(true,false);
    gait.trace=[];
    for(let j=0;j<2;j++){
      const f=gait.feet[j],{leg,knee,shoe}=walkerLegs[j];
      glocal.set(f.x,f.z,-f.y);walkerSpine.worldToLocal(glocal);glocal.sub(leg.position);
      const length=gaitClamp(glocal.length(),.24,GAIT_THIGH+GAIT_SHIN-.003);
      gdir.copy(glocal).normalize();
      const a=(GAIT_THIGH*GAIT_THIGH+length*length-GAIT_SHIN*GAIT_SHIN)/(2*length);
      const depth=Math.sqrt(Math.max(.0001,GAIT_THIGH*GAIT_THIGH-a*a));
      gknee.set(0,0,-1).addScaledVector(gdir,gdir.z).normalize().multiplyScalar(depth).addScaledVector(gdir,a);
      leg.quaternion.setFromUnitVectors(GAIT_DOWN,gknee.clone().normalize());
      gshin.copy(gdir).multiplyScalar(length).sub(gknee).applyQuaternion(gworld.copy(leg.quaternion).invert()).normalize();
      knee.quaternion.setFromUnitVectors(GAIT_DOWN,gshin);
      knee.updateWorldMatrix(true,false);
      knee.getWorldQuaternion(gworld).invert();gsoleQ.setFromAxisAngle(GAIT_UP,f.yaw);
      if(f.tip)gsoleQ.multiply(gtilt.setFromAxisAngle(hipAxis,f.tip));
      shoe.quaternion.copy(gworld).multiply(gsoleQ);
      shoe.getWorldPosition(gactual);
      gait.trace.push({planted:onGround&&gait.swing?.leg!==j,anchor:[f.x,f.z,-f.y],ankle:gactual.toArray()});
      const {arm,elbow,wrist,clav}=walkerArms[j],armSide=j===0?-1:1;
      const swing=gaitClamp(glocal.z*(1.15+.75*run)-armSide*gait.torque*.058,-.63,.71)*active*(j===0?1:.94)
        +.048*turn+m.air*armSide*.39;
      gait.arm[j]+=(swing-gait.arm[j])*(1-Math.exp(-18*dt));
      const pend=gait.arm[j],breath=.022*rest8*Math.sin(gait.clock*1.93+j);
      clav.rotation.set(.055*pend,armSide*pend*.24,armSide*(.018+.043*m.tilt+.086*m.air));
      arm.rotation.set(pend-.21*run-.102+breath-.037*walkInertia,-armSide*(.048+.078*active)+.07*turn,armSide*(.087+.038*active+.218*m.air)+gait.chestRoll*.37);
      elbow.rotation.set(.232+.51*Math.max(0,pend)+.744*run+.31*m.air+breath,-armSide*(.054+.115*run),0);
      wrist.rotation.set(-.087-.19*pend+.032*Math.sin(gait.clock*2.3+j),armSide*(.143+.094*run),.048*armSide);
    }
  }
  function switchWalkPov(){
    if(runtime.camMode!==2||runtime.cinemaActive||runtime.loop727.onboard)return;
    clearPhotoSpotCamera();walking.walkPov=walking.walkPov==='first'?'third':'first';walking.walkEffective='first';
    setWalkCamera(0,true);stepWalkRig(0,0,0);
    showActionToast(walking.walkPov==='first'?'步行 · 第一人称':
      walking.walkEffective==='third'?(walking.armed?'持枪 · 第三人称':'步行 · 按住鼠标右键拖动环视'):'步行 · 第三人称已选，狭窄处先用第一人称',2000);
  }

  function advance(dt, fwd, turn, brake, brisk) {
    const oldX=player.x,oldY=player.y,oldYaw=player.yaw;
    const norm = walking.armed ? Math.max(1, Math.hypot(fwd, turn)) : 1;
    const input=gaitClamp(fwd/norm,-1,1);
    if (walking.armed) {
      walkTurnAxis = 0;
      const strafe = turn / norm * (walking.zoom ? 1.74 : brisk ? 3.65 : 2.32);
      walking.strafe += gaitClamp(strafe - walking.strafe, -13*dt, 13*dt);
      const yaw = walking.walkCameraYaw;
      const lag = gaitAngle(yaw - player.yaw) * Math.exp(-(walking.zoom ? 22 : 13) * dt);
      player.yaw = yaw - gaitClamp(lag, -.62, .62);
    } else {
      walking.strafe = 0;
      walkTurnAxis+=(gaitClamp(turn,-1,1)-walkTurnAxis)*(1-Math.exp(-15.5*dt));
      player.yaw += walkTurnAxis*(1.80+.24*Math.min(1,Math.abs(walking.walkDrive))) * dt;
    }
    const strideTurn = dt ? gaitAngle(player.yaw - oldYaw) / dt : 0;
    const onPier=player.x>525&&player.x<548.5&&Math.abs(player.y+56)<2.35;
    const inside=drivingRestrictedHall(player.x,player.y,player.z);
    const base=onPier?2.02:inside?2.14:2.42;
    const target=input*(input<0?1.4:walking.zoom?1.86:brisk?4.28:base)*(1-.25*Math.abs(walkTurnAxis));
    const force=Math.abs(target)>Math.abs(walking.walkDrive)&&target*walking.walkDrive>=0?7.15:8.8;
    walking.walkDrive+=gaitClamp(target-walking.walkDrive,-force*dt,force*dt);
    const yaw=walking.armed ? walking.walkCameraYaw : player.yaw;
    const nx=player.x-(Math.sin(yaw)*walking.walkDrive+Math.cos(yaw)*walking.strafe)*dt;
    const ny=player.y+(Math.cos(yaw)*walking.walkDrive-Math.sin(yaw)*walking.strafe)*dt;
    const free = (x,y) => !isWalkBlocked(x,y,Math.max(player.z,getGroundHeight(x,y))+.10);
    if(free(nx,ny)){player.x=nx;player.y=ny;}
    else if(walking.armed && nx!==oldX && free(nx,oldY)) player.x=nx;
    else if(walking.armed && ny!==oldY && free(oldX,ny)) player.y=ny;
    else walking.walkDrive=walking.strafe=0;
    const curGround = getGroundHeight(player.x, player.y);
    if (brake && !gait.jumpHeld && player.z <= curGround + 0.02) player.vz = 5.4;
    gait.jumpHeld=!!brake;
    player.vz -= 15.0 * dt;
    player.z = Math.max(curGround, player.z + player.vz * dt);
    if (player.z <= curGround + 0.001) player.vz = 0;

    setWalkCamera(dt);const dx=player.x-oldX,dy=player.y-oldY;
    stepWalkRig(Math.hypot(dx,dy),dt,Math.abs(input)>.04?input:Math.sign(walking.walkDrive)*.01,dx,dy,strideTurn);
  }

  function resetDriverPose() {
    walkerSpine.position.set(0,0,0);walkerSpine.rotation.set(0,0,0);resetWalkGait();
    for(const a of walkerArms){a.arm.rotation.set(0,0,0);a.elbow.rotation.set(0,0,0);}
    for(const a of walkerLegs){a.leg.rotation.set(0,0,0);a.knee.rotation.set(0,0,0);}
  }

  return {
    walking, walkRig, walkerArms, walkerSpine, gait, gaitAngle,
    setWalkCamera, stepWalkRig, resetWalkGait, switchWalkPov, advance, resetDriverPose,
    driver: {
      rig: walkRig, joints: courier8.joints, legs: walkerLegs, arms: walkerArms,
      thigh: GAIT_THIGH, shin: GAIT_SHIN,
      resetPace() { previousPace = walkInertia = 0; },
    },
  };
}
