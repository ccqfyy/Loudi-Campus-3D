import * as THREE from 'three';
import { filmTier } from '../rendering/quality.js';
import { updateVehicleRig } from '../world/vehicles.js';
import { FIXED_DT, SPORT_BOOST_MAX } from './vehiclePhysics.js';

export function createTravelView({
  camera, cameraInput, player, keys, vehiclePhysics, pedestrian, motionPreference,
  resolveSafeChaseCamDist, getGroundHeight, findSpeedBumpHit, isOnPavedRoad,
  showSeatedDriver, advanceCarDoor, updateRideContactShadow,
}, runtime) {
  const { walking, setWalkCamera, stepWalkRig } = pedestrian;
  let physAccum = 0;
  const _chaseCamGoal = new THREE.Vector3();

  const sportPosePrev={},sportPoseNow={},sportPose={},sportView={ready:false,yaw:0,z:0,fov:54,arm:5.55,hold:0,roll:0};
  const sportEye=new THREE.Vector3(),sportHeading=new THREE.Quaternion();
  const sportYawAxis=new THREE.Vector3(0,1,0);
  const sportMix=(a,b,t)=>a+(b-a)*t;
  const sportEase=(dt,rate)=>1-Math.exp(-rate*dt);
  const sportYawDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function resetSportPresentation(){
    sportView.ready=false;sportPoseNow.x=NaN;
  }
  function saveSportPose(p){
    p.x=player.x;p.y=player.y;p.z=player.z;p.yaw=player.yaw;
    p.heave=vehiclePhysics.bumpZ;p.pitch=vehiclePhysics.totalPitch;p.slope=vehiclePhysics.slopePitch;
    p.lean=player.lean;p.steer=player.steer;
  }
  function renderSportDrive(dt,fwd,turn,brake){
    const { activeVehicle } = runtime;
    // Interpolation renders car, avatar and camera at the same timestamp. Physics and HUD stay authoritative.
    const jump=!Number.isFinite(sportPoseNow.x)||Math.abs(sportPoseNow.x-player.x)+Math.abs(sportPoseNow.y-player.y)>.002||
      Math.abs(sportYawDelta(sportPoseNow.yaw,player.yaw))>.005;
    if(jump){
      saveSportPose(sportPosePrev);saveSportPose(sportPoseNow);
      sportView.ready=false;physAccum=0;
    }
    physAccum=Math.min(.10,physAccum+dt);
    while(physAccum+1e-9>=FIXED_DT){
      physAccum=Math.max(0,physAccum-FIXED_DT);saveSportPose(sportPosePrev);
      vehiclePhysics.step(fwd,turn,brake);
      saveSportPose(sportPoseNow);
    }
    const mix=Math.min(1,physAccum/FIXED_DT);
    for(const k of ['x','y','z','heave','pitch','slope','lean','steer'])sportPose[k]=sportMix(sportPosePrev[k],sportPoseNow[k],mix);
    sportPose.yaw=sportPosePrev.yaw+sportYawDelta(sportPosePrev.yaw,sportPoseNow.yaw)*mix;
    const p=sportPose,v=sportView,isFpv=runtime.ridingPov==='fpv',speed=Math.hypot(player.vx,player.vy),reduce=motionPreference.matches;
    activeVehicle.position.set(p.x,Math.max(0,p.z)+Math.max(-.025,p.heave*.58),-p.y);
    activeVehicle.rotation.set(p.slope+(p.pitch-p.slope)*.63,p.yaw,p.lean);
    activeVehicle.userData.steerPivot.rotation.y=p.steer;
    // Four independently damped contact points, isolated from the eye transform.
    const cy9=Math.cos(p.yaw),sy9=Math.sin(p.yaw);
    for(const spin of activeVehicle.userData.carWheelSpins){
      const wp=spin.parent.position,x=wp.x*1.36,z=wp.z*1.48;
      const tx=p.x+x*cy9+z*sy9,ty=p.y+x*sy9-z*cy9;
      const road=getGroundHeight(tx,ty)+(findSpeedBumpHit(tx,ty)>=0?.046:0);
      const extension=road-activeVehicle.position.y+activeVehicle.rotation.x*z-p.lean*x;
      wp.y+=(.239+THREE.MathUtils.clamp(extension/1.3,-.048,.029)-wp.y)*sportEase(dt,21);
    }
    updateVehicleRig(activeVehicle,p.steer,brake,vehiclePhysics.pedalPhase,runtime.bellTimer,player.speed,isFpv);
    showSeatedDriver();
    vehiclePhysics.sportBoosting = vehiclePhysics.canBoost(fwd, brake);
    const base=isFpv?66:54;
    if(!v.ready){
      v.ready=true;v.yaw=p.yaw;v.z=p.z;v.fov=base;v.arm=cameraInput.chaseCamDist;v.hold=0;v.roll=0;
    }
    v.z+= (p.z-v.z)*sportEase(dt,10);
    v.z=Math.max(p.z-.34,Math.min(p.z+.34,v.z));
    v.yaw+=sportYawDelta(v.yaw,p.yaw)*sportEase(dt,isFpv?20:12);
    v.yaw=p.yaw-Math.max(-.22,Math.min(.22,sportYawDelta(v.yaw,p.yaw)));
    const speedShape=THREE.MathUtils.smoothstep(speed,5,SPORT_BOOST_MAX);
    const target=base+(reduce?0:speedShape*(isFpv?5:11));
    v.fov=reduce?base:v.fov+(target-v.fov)*sportEase(dt,3.5);
    if(Math.abs(camera.fov-v.fov)>.012){camera.fov=v.fov;camera.updateProjectionMatrix();}
    if(isFpv||runtime.doorTransit||runtime.activePhotoSpot){cameraInput.sweep.pitch=cameraInput.sweep.yaw=cameraInput.sweep.look=cameraInput.sweep.tilt=0;}
    if(!walking.orbitDragging){
      const restore=sportEase(dt,speed>1?6:4.9);
      cameraInput.sweep.look*=1-restore;cameraInput.sweep.tilt*=1-restore;
    }
    cameraInput.sweep.yaw+=sportYawDelta(cameraInput.sweep.yaw,cameraInput.sweep.look)*sportEase(dt,19);
    cameraInput.sweep.yaw=Math.atan2(Math.sin(cameraInput.sweep.yaw),Math.cos(cameraInput.sweep.yaw));
    cameraInput.sweep.pitch+=(cameraInput.sweep.tilt-cameraInput.sweep.pitch)*sportEase(dt,17);
    const viewYaw=v.yaw+cameraInput.sweep.yaw,sn=Math.sin(viewYaw),cs=Math.cos(viewYaw);
    const inspection=Math.min(1,Math.abs(cameraInput.sweep.yaw)*1.75+Math.abs(cameraInput.sweep.pitch)*2);

    if(isFpv){
      // Stabilize to a road horizon; don't reuse the wheel-bump or body roll in the eye transform.
      sportHeading.setFromAxisAngle(sportYawAxis,p.yaw);
      sportEye.set(-.263,.829,.045).multiply(activeVehicle.scale).applyQuaternion(sportHeading);
      camera.position.set(p.x+sportEye.x,v.z+sportEye.y+p.heave*.12,-p.y+sportEye.z);
      const eyePitch=player.pitch+(reduce?0:p.slope*.32);
      camera.lookAt(camera.position.x-sn*12,camera.position.y+Math.tan(eyePitch)*12,camera.position.z-cs*12);
      runtime.chaseSmoothRoll=0;
    }else{
      const h=v.z+1.89+cameraInput.chaseCamDist*.12+cameraInput.sweep.pitch;
      const safe=resolveSafeChaseCamDist(p.x,p.y,Math.max(v.z,p.z-.12),viewYaw,cameraInput.chaseCamDist,h);
      if(safe<v.arm){v.arm=safe;v.hold=.11;}
      else if(v.hold>0)v.hold=Math.max(0,v.hold-dt);
      else v.arm+=(safe-v.arm)*sportEase(dt,5.2);
      runtime.chaseSafeArmDist=v.arm;runtime.chaseCamPulledIn=cameraInput.chaseCamDist-v.arm>.25;
      camera.position.set(p.x+sn*v.arm,v.z+1.89+v.arm*.12+cameraInput.sweep.pitch,-p.y+cs*v.arm);
      const lead10=4*(1-inspection);
      camera.lookAt(p.x-sn*lead10,v.z+THREE.MathUtils.lerp(1.42+player.pitch*2.2,.73,inspection),-p.y-cs*lead10);
      const targetRoll=reduce?0:Math.max(-.018,Math.min(.018,-p.steer*.032*Math.min(1,speed/6)));
      v.roll=reduce?0:v.roll+(targetRoll-v.roll)*sportEase(dt,7.5);
      runtime.chaseSmoothRoll=v.roll;
      if(Math.abs(v.roll)>.0003)camera.rotateZ(v.roll);
    }
    runtime.chaseSmoothFov=v.fov;
    runtime.rideMotionBlur=0;
  }

  function setDriverEye(vehicle) {
    if (vehicle.userData.type === 'sport') camera.position.set(-.263, .829, .045);
    else camera.position.set(0, 1.38, .24);
    camera.position.applyMatrix4(vehicle.matrixWorld);
  }

  function snapCameraBehindPlayer() {
    const { activeVehicle } = runtime;
    resetSportPresentation();
    physAccum = 0;
    if (runtime.camMode === 2) {
      walking.walkCameraYaw = player.yaw;
      setWalkCamera(0,true);stepWalkRig(0,0,0);
    } else if (runtime.camMode === 4 && runtime.ridingPov === "fpv" && runtime.isMounted) {
      if (camera.fov !== 66) { camera.fov = 66; camera.updateProjectionMatrix(); }
      updateVehicleRig(activeVehicle, player.steer, false, vehiclePhysics.pedalPhase, runtime.bellTimer, player.speed, true);
      activeVehicle.updateMatrixWorld();
      setDriverEye(activeVehicle);
      camera.lookAt(player.x - Math.sin(player.yaw) * 8.0, (activeVehicle.userData.type==="sport"?player.z+1.078:1.38) + Math.sin(player.pitch) * 8.0, -(player.y + Math.cos(player.yaw) * 8.0));
    } else {
      if (camera.fov !== 54) { camera.fov = 54; camera.updateProjectionMatrix(); }
      camera.position.set(player.x + Math.sin(player.yaw)*5.55,player.z+2.55,-player.y+Math.cos(player.yaw)*5.55);
      camera.lookAt(player.x - Math.sin(player.yaw) * 4.0, 1.35, -(player.y + Math.cos(player.yaw) * 4.0));
    }
  }

  function renderRide(dt, fwd, turn, brake, activeVehicle) {
    const vType = activeVehicle.userData.type;
    resetSportPresentation();
    // Fixed-step suspension for bikes and scripted vehicle shots.
    physAccum = Math.min(0.1, physAccum + dt);
    let onRoadNow = isOnPavedRoad(player.x, player.y);
    while (physAccum >= FIXED_DT) {
      physAccum -= FIXED_DT;
      onRoadNow = vehiclePhysics.step(fwd, turn, brake);
    }

    const microBounce = Math.sin(vehiclePhysics.distTravelled * (onRoadNow ? 2.4 : 4.5)) * (onRoadNow ? 0.004 : 0.015) * Math.min(1, Math.abs(player.speed) / 4);
    const totalPitch = vehiclePhysics.totalPitch;

    activeVehicle.position.set(player.x, Math.max(0, player.z) + Math.max(-0.03, vehiclePhysics.bumpZ + microBounce), -player.y);
    activeVehicle.rotation.set(totalPitch, player.yaw, player.lean);
    activeVehicle.userData.steerPivot.rotation.y = player.steer;

    const isFpv = runtime.ridingPov === "fpv";
    updateVehicleRig(activeVehicle, player.steer, brake, vehiclePhysics.pedalPhase, runtime.bellTimer, player.speed, isFpv);
    showSeatedDriver();

    if (isFpv) {
      if (camera.fov !== 66) { camera.fov = 66; camera.updateProjectionMatrix(); }
      activeVehicle.updateMatrixWorld();
      setDriverEye(activeVehicle);
      camera.lookAt(
        player.x - Math.sin(player.yaw) * 8.0,
        player.z + (vType==="sport"?1.078:1.38) + Math.sin(player.pitch + totalPitch * 0.9) * 8.0,
        -(player.y + Math.cos(player.yaw) * 8.0)
      );
      camera.rotateZ(player.lean * 0.38);
    } else {
      const speedMag = Math.hypot(player.vx, player.vy);
      // 1) Adaptive FOV smoothly widening with cycling speed (54 deg -> up to 61.5 deg)
      const speedFrac = Math.min(1, Math.max(0, (speedMag - 1.5) / 12.5));
      const targetFov = 54.0 + speedFrac * 7.5;
      runtime.chaseSmoothFov += (targetFov - runtime.chaseSmoothFov) * Math.min(1, 5.5 * dt);
      if (Math.abs(camera.fov - runtime.chaseSmoothFov) > 0.02) {
        camera.fov = runtime.chaseSmoothFov;
        camera.updateProjectionMatrix();
      }
      // 2) Anti-clipping camera pull-in (fast pull-in on obstacles, smooth recovery when clear)
      const desiredH = player.z + 1.89 + cameraInput.chaseCamDist * 0.12;
      const safeDist = resolveSafeChaseCamDist(player.x, player.y, player.z, player.yaw, cameraInput.chaseCamDist, desiredH);
      const pullRate = safeDist < runtime.chaseSafeArmDist ? 22.0 : 5.2;
      runtime.chaseSafeArmDist += (safeDist - runtime.chaseSafeArmDist) * Math.min(1, pullRate * dt);
      runtime.chaseCamPulledIn = (cameraInput.chaseCamDist - runtime.chaseSafeArmDist) > 0.25;

      const camDist = runtime.chaseSafeArmDist;
      const camH = player.z + 1.89 + camDist * 0.12;
      const cx = player.x + Math.sin(player.yaw) * camDist;
      const cz = -player.y + Math.cos(player.yaw) * camDist;
      _chaseCamGoal.set(cx, camH, cz);
      const posLerp = runtime.chaseCamPulledIn ? Math.min(1, 18.0 * dt) : Math.min(1, 9.0 * dt);
      camera.position.lerp(_chaseCamGoal, posLerp);
      camera.lookAt(player.x - Math.sin(player.yaw) * 4.0, player.z + 1.42 + player.pitch * 2.2, -(player.y + Math.cos(player.yaw) * 4.0));

      // 3) Smooth lateral camera banking / roll when turning at speed (subtle <= 4.5 deg)
      const turnSpeedGain = Math.min(1, speedMag / 5.5);
      const targetRoll = THREE.MathUtils.clamp(-player.steer * 0.145 * turnSpeedGain - player.lean * 0.12, -0.078, 0.078);
      runtime.chaseSmoothRoll += (targetRoll - runtime.chaseSmoothRoll) * Math.min(1, 7.2 * dt);
      if (Math.abs(runtime.chaseSmoothRoll) > 0.0005) camera.rotateZ(runtime.chaseSmoothRoll);
    }
    if (!runtime.cinemaActive) {
      const blur = filmTier(runtime.currentQuality) && !runtime.activePhotoSpot
        ? THREE.MathUtils.clamp((Math.hypot(player.vx, player.vy) - 4.8) / 8.8, 0, 1) : 0;
      runtime.rideMotionBlur += (blur - runtime.rideMotionBlur) * Math.min(1, 6.5 * dt);
    }
    if (runtime.rideMotionBlur < .001) runtime.rideMotionBlur = 0;
  }

  function advance(dt, fwd, turn, brake) {
    const { activeVehicle, loop727 } = runtime;
    vehiclePhysics.sportBoosting = false;
    if (runtime.camMode !== 4 || !runtime.isMounted) {
      runtime.rideMotionBlur = runtime.chaseSmoothRoll = 0;
    }
    if (runtime.doorTransit || loop727.onboard) {
      physAccum = runtime.rideMotionBlur = 0;
      resetSportPresentation();
      if (runtime.doorTransit) advanceCarDoor(dt);
    } else if (runtime.camMode === 4 && runtime.isMounted) {
      if (activeVehicle.userData.type === 'sport' && !runtime.cinemaActive) {
        renderSportDrive(dt, fwd, turn, brake);
        updateRideContactShadow();
      } else {
        renderRide(dt, fwd, turn, brake, activeVehicle);
      }
    } else if (runtime.camMode === 2) {
      runtime.chaseSmoothFov = 54.0;
      updateVehicleRig(activeVehicle, 0, false, vehiclePhysics.pedalPhase, 0, 0, false);
      pedestrian.advance(dt, fwd, turn, brake, keys.ShiftLeft || keys.ShiftRight);
    } else if (runtime.camMode === 3) {
      player.yaw += turn * 1.8 * dt;
      const flySpd = 28.0;
      player.x -= Math.sin(player.yaw) * fwd * flySpd * dt;
      player.y += Math.cos(player.yaw) * fwd * flySpd * dt;
      if (keys["Space"]) player.z += 16 * dt;
      if (keys["ShiftLeft"]) player.z = Math.max(1.5, player.z - 16 * dt);
      player.z = Math.max(2.0, player.z);
      camera.position.set(player.x, player.z, -player.y);
      camera.lookAt(player.x - Math.sin(player.yaw) * 10, player.z + Math.sin(player.pitch) * 10, -(player.y + Math.cos(player.yaw) * 10));
    } else {
      cameraInput.orbitAngle += turn * 0.9 * dt;
      camera.position.set(
        player.x + Math.sin(cameraInput.orbitAngle) * Math.cos(cameraInput.orbitPitch) * cameraInput.orbitDist,
        Math.sin(cameraInput.orbitPitch) * cameraInput.orbitDist + 6,
        -player.y + Math.cos(cameraInput.orbitAngle) * Math.cos(cameraInput.orbitPitch) * cameraInput.orbitDist
      );
      camera.lookAt(player.x, 4, -player.y);
    }
  }
  return { advance, snapCameraBehindPlayer, resetPhysicsClock() { physAccum = 0; } };
}
