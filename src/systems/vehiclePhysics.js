import { MathUtils } from 'three';

export const FIXED_DT = 1 / 60;
export const SPORT_BOOST_MAX = 100 / 3.6;
const SPORT_BOOST_ACCEL = 12.8, SPORT_BOOST_RELEASE = 9.6;

const VEHICLE_SPECS = {
  sport: {
    maxSpeed: 12.5, reverseMax: 2.8, accel: 8.5, normalGrip: 15.5, driftGrip: 5.7,
    handbrakeDecel: 9.2, steerRate: 2.84, maxLean: 0.062, wheelieGain: 0.017,
    diveGain: 0.027, suspK: 152, suspC: 20, wheelRadius: 0.3081,
  },
  yellow: {
    maxSpeed: 8.4, reverseMax: 2.6, accel: 7.2, normalGrip: 14.5, driftGrip: 3.1,
    handbrakeDecel: 7.4, steerRate: 2.75, maxLean: 0.32, wheelieGain: 0.036,
    diveGain: 0.060, suspK: 148, suspC: 16.5, wheelRadius: 0.33,
  },
  scooter: {
    maxSpeed: 14.2, reverseMax: 3.5, accel: 12.2, normalGrip: 11, driftGrip: 2.15,
    handbrakeDecel: 7.8, steerRate: 2.25, maxLean: 0.34, wheelieGain: 0.048,
    diveGain: 0.074, suspK: 110, suspC: 12.8, wheelRadius: 0.27,
  },
};

export function createVehiclePhysics({
  player, isOnPavedRoad, getGroundHeight, findSpeedBumpHit, spawnSkidMark,
  hitsCollider, parkNeighbourhood, parkCarDepth, sweepContacts,
}, runtime) {
  const dt = FIXED_DT;
  let bumpVz = 0, bumpPitchVel = 0, pitchVel = 0;
  let wasOnRoad = true, lastGateSide = false;
  let lastFrontBumpIdx = -1, lastRearBumpIdx = -1;
  let lastSkidX = 1e9, lastSkidY = 1e9;
  const state = {
    pedalPhase: 0, distTravelled: 0,
    bumpZ: 0, bumpPitch: 0, pitchSpring: 0, slopePitch: 0,
    isDrifting: false, driftSlipLat: 0, sportBoosting: false, sportImpactCount: 0,
    get totalPitch() { return state.slopePitch + state.pitchSpring + state.bumpPitch; },
    resetSuspension, canBoost, step,
  };

  function resetSuspension(resetPitch = false) {
    state.bumpZ = bumpVz = state.bumpPitch = bumpPitchVel = 0;
    if (resetPitch) state.pitchSpring = pitchVel = 0;
  }

  function canBoost(fwd, brake) {
    return !runtime.parkAssist && !runtime.job && !brake && fwd > .05 && !!runtime.boostHeld;
  }

  function forwardSpeed(speed, spec, fwd, brake, precision, regularSport, wet, boost) {
    if (brake) {
      const decel = spec.handbrakeDecel * (wet ? .86 : 1) * (Math.abs(player.steer) > .1 ? .85 : 1.18);
      return Math.abs(speed) <= decel * dt ? 0 : speed - Math.sign(speed) * decel * dt;
    }
    if (precision) {
      const input = MathUtils.clamp(fwd, -1, 1);
      const target = Math.abs(input) > .07 ? input * (input < 0 ? 1 : 1.5) : 0;
      const slowing = Math.abs(speed) > Math.abs(target) || speed * target < 0;
      const force = target === 0 ? 5.2 : (slowing ? 4.4 : 2.9);
      speed += MathUtils.clamp(target - speed, -force * dt, force * dt);
      return target === 0 && Math.abs(speed) < .04 ? 0 : speed;
    }
    const slopeGravity = -4.2 * Math.sin(state.slopePitch);
    if (Math.abs(fwd) > .05) {
      const torque = fwd > 0 ? (boost ? SPORT_BOOST_ACCEL : spec.accel) : spec.accel * .72;
      const next = speed + (fwd * torque + slopeGravity) * dt;
      if (regularSport && !boost && speed > spec.maxSpeed) {
        // Ease back down to cruise speed when Shift is released.
        const drop = fwd > 0 ? SPORT_BOOST_RELEASE : spec.handbrakeDecel;
        return Math.max(spec.maxSpeed, Math.min(next, speed - drop * dt));
      }
      return MathUtils.clamp(next, -spec.reverseMax, boost ? SPORT_BOOST_MAX : spec.maxSpeed);
    }
    speed = (speed + slopeGravity * dt) * Math.exp(-1.95 * dt);
    return Math.abs(speed) < .02 ? 0 : speed;
  }

  function blocked(nx, ny, prevYaw, nfx, nfy, car, precision, sportSweep) {
    const { x, y, z, yaw } = player;
    const dx = nx - x, dy = ny - y, dyaw = yaw - prevYaw;
    if (precision) {
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dyaw) <= .00003) return false;
      // Let drivers back out of an overlap after switching on parking assist.
      const near = parkNeighbourhood(x, y, z);
      const depth = parkCarDepth(nx, ny, yaw, z, near);
      return depth > .002 && depth >= parkCarDepth(x, y, prevYaw, z, near) - .0001;
    }
    const zTest = z + .15;
    if (hitsCollider(nx, ny, zTest, true)) return true;
    if (car && (hitsCollider(nx + nfx * .58, ny + nfy * .58, zTest, true) ||
                hitsCollider(nx - nfx * .58, ny - nfy * .58, zTest, true))) return true;
    if (!sportSweep) return false;

    // Sample the swept footprint to catch narrow obstacles even at top speed.
    const near = parkNeighbourhood(x, y, z);
    const depth = parkCarDepth(x, y, prevYaw, z, near);
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .18));
    for (let i = 1; i <= n; i++) {
      const a = i / n;
      const d = parkCarDepth(x + dx * a, y + dy * a, prevYaw + dyaw * a, z, near);
      if (d > .007 && d >= depth - .0003) return true;
    }
    return false;
  }

  function updateSuspension(spec, halfBase, nfx, nfy, onRoad, vFwd, prevVFwd, brake) {
    const frontX = player.x + nfx * halfBase, frontY = player.y + nfy * halfBase;
    const rearX = player.x - nfx * halfBase, rearY = player.y - nfy * halfBase;
    const zFront = getGroundHeight(frontX, frontY), zRear = getGroundHeight(rearX, rearY);
    const targetSlope = MathUtils.clamp(Math.atan2(zFront - zRear, halfBase * 2), -.28, .28);
    const dzGround = (zFront + zRear) * .5 - player.z;
    if (Math.abs(dzGround) > .015) bumpVz += MathUtils.clamp(dzGround * 3.8, -.55, .55);
    player.z += dzGround * Math.min(1, 22 * dt);
    state.slopePitch += (targetSlope - state.slopePitch) * Math.min(1, 14 * dt);

    // Apply an impulse once per wheel when crossing a bump.
    const frontBumpIdx = findSpeedBumpHit(frontX, frontY);
    const rearBumpIdx = findSpeedBumpHit(rearX, rearY);
    const absSpd = Math.abs(vFwd);
    if (frontBumpIdx !== -1 && frontBumpIdx !== lastFrontBumpIdx && absSpd > .8) {
      const kick = Math.min(1, absSpd / 7.5);
      bumpVz += .55 + kick * .62;
      bumpPitchVel += .85 + kick * .95;
    }
    if (rearBumpIdx !== -1 && rearBumpIdx !== lastRearBumpIdx && absSpd > .8) {
      const kick = Math.min(1, absSpd / 7.5);
      bumpVz += .42 + kick * .48;
      bumpPitchVel -= .72 + kick * .82;
    }
    lastFrontBumpIdx = frontBumpIdx;
    lastRearBumpIdx = rearBumpIdx;
    const gateZone = Math.abs(player.y + 187) < 1.2 || Math.abs(player.y - 260) < 1.2 ||
      Math.abs(player.x + 524) < 1.2;
    if ((onRoad !== wasOnRoad && absSpd > 1.2) || (gateZone && !lastGateSide && absSpd > 1)) {
      bumpVz += .44;
      bumpPitchVel += .48;
    }
    wasOnRoad = onRoad;
    lastGateSide = gateZone;

    bumpVz += (-state.bumpZ * spec.suspK - bumpVz * spec.suspC) * dt;
    state.bumpZ = MathUtils.clamp(state.bumpZ + bumpVz * dt, -.08, .24);
    bumpPitchVel += (-state.bumpPitch * 92 - bumpPitchVel * 11.5) * dt;
    state.bumpPitch += bumpPitchVel * dt;

    // Longitudinal acceleration lifts the nose, braking dips it.
    const longAccel = (vFwd - prevVFwd) / dt;
    let pitchTarget = 0;
    if (brake && absSpd > .6) {
      pitchTarget = -spec.diveGain * Math.min(1.15, absSpd / 5.5);
    } else if (longAccel > .8 && vFwd >= 0) {
      pitchTarget = spec.wheelieGain * Math.min(1.2, longAccel / spec.accel);
    } else if (longAccel < -1.2 && vFwd > .5) {
      pitchTarget = -spec.diveGain * .75 * Math.min(1.1, Math.abs(longAccel) / spec.handbrakeDecel);
    }
    pitchVel += ((pitchTarget - state.pitchSpring) * 78 - pitchVel * 10.5) * dt;
    state.pitchSpring += pitchVel * dt;
    return zRear;
  }

  function step(fwd, turn, brake) {
    const { activeVehicle, cinemaActive } = runtime;
    const vehicle = activeVehicle.userData;
    const type = vehicle.type || 'sport', car = type === 'sport';
    const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.sport;
    activeVehicle.rotation.order = 'YXZ';
    const onRoad = isOnPavedRoad(player.x, player.y);
    const precision = car && runtime.parkAssist && !cinemaActive;
    const regularSport = car && !cinemaActive && !precision;
    const boost = regularSport && canBoost(fwd, brake);
    if (regularSport) state.sportBoosting = boost;
    const wet = regularSport && runtime.currentWeather === 'rain';

    // Speed-sensitive steering and extra yaw under handbraking.
    const prevYaw = player.yaw;
    const prevVFwd = player.vx * -Math.sin(prevYaw) + player.vy * Math.cos(prevYaw);
    const steerTarget = turn * .48 * (regularSport ? 1 - .23 * MathUtils.smoothstep(Math.abs(prevVFwd), 11, 27) : 1);
    player.steer += (steerTarget - player.steer) * Math.min(1, 11.5 * dt);
    const speedFactor = Math.min(1, Math.abs(prevVFwd) / 2) * (prevVFwd >= -.05 ? 1 : -1);
    const driftYawBoost = brake && Math.abs(prevVFwd) > 2.4 && Math.abs(player.steer) > .06 ? 1.32 : 1;
    const damp = regularSport ? 1 / (1 + .66 * Math.max(0, (prevVFwd - spec.maxSpeed) / (SPORT_BOOST_MAX - spec.maxSpeed))) : 1;
    player.yaw += (precision
      ? Math.tan(player.steer) * MathUtils.clamp(prevVFwd, -1.65, 1.65) / 2.16
      : player.steer * spec.steerRate * speedFactor * driftYawBoost * damp) * dt;

    // Project world velocity onto the new heading to retain lateral slip.
    const nfx = -Math.sin(player.yaw), nfy = Math.cos(player.yaw);
    const nrx = nfy, nry = -nfx;
    let vFwd = forwardSpeed(player.vx * nfx + player.vy * nfy, spec, fwd, brake, precision, regularSport, wet, boost);
    let vLat = player.vx * nrx + player.vy * nry;
    const handbrakeSlip = !precision && brake && Math.abs(vFwd) > 1.8;
    const grip = handbrakeSlip ? spec.driftGrip : (onRoad ? spec.normalGrip : spec.normalGrip * .68);
    const latGrip = precision ? 25 : (wet ? .79 : 1) * grip;
    vLat *= Math.exp(-latGrip * dt);
    if (regularSport) {
      const speed = Math.hypot(vFwd, vLat);
      if (speed > SPORT_BOOST_MAX) {
        const cap = SPORT_BOOST_MAX / speed;
        vFwd *= cap;
        vLat *= cap;
      }
    }

    player.vx = nfx * vFwd + nrx * vLat;
    player.vy = nfy * vFwd + nry * vLat;
    player.speed = vFwd;
    const absSpd = Math.abs(vFwd);
    state.driftSlipLat = vLat;
    state.isDrifting = (handbrakeSlip && (absSpd > 2.6 || Math.abs(vLat) > .45)) || Math.abs(vLat) > 1.15;
    const nx = player.x + player.vx * dt, ny = player.y + player.vy * dt;
    const sportSweep = regularSport && absSpd + Math.abs(vLat) + Math.abs(turn) > .001;
    if (!blocked(nx, ny, prevYaw, nfx, nfy, car, precision, sportSweep)) {
      const dx = nx - player.x, dy = ny - player.y;
      player.x = nx;
      player.y = ny;
      sweepContacts(dx, dy, dt);
    } else if (precision || sportSweep) {
      player.yaw = prevYaw;
      player.speed = player.vx = player.vy = 0;
      state.isDrifting = false;
      state.driftSlipLat = 0;
      if (sportSweep && Math.abs(prevVFwd) > 3) state.sportImpactCount++;
    } else {
      player.vx *= -.25;
      player.vy *= -.25;
      player.speed *= -.25;
    }

    const halfBase = car ? 1.08 : .64;
    const zRear = updateSuspension(spec, halfBase, nfx, nfy, onRoad, vFwd, prevVFwd, brake);
    const leanTarget = player.steer * Math.min(spec.maxLean, absSpd * .036) - MathUtils.clamp(vLat * .028, -.12, .12);
    player.lean += (leanTarget - player.lean) * Math.min(1, 9.5 * dt);
    if (state.isDrifting) {
      const rwx = player.x - nfx * halfBase, rwy = player.y - nfy * halfBase;
      if (Math.hypot(rwx - lastSkidX, rwy - lastSkidY) >= .28) {
        const moveYaw = Math.atan2(-player.vx, player.vy);
        const intensity = Math.min(1, Math.abs(vLat) * .55 + (brake ? .55 : 0));
        if (car) {
          for (const lateral of [-.665, .665]) {
            spawnSkidMark(rwx + nrx * lateral, rwy + nry * lateral, zRear + .047, moveYaw, state.slopePitch, intensity);
          }
        } else {
          spawnSkidMark(rwx, rwy, zRear, moveYaw, state.slopePitch, intensity);
        }
        lastSkidX = rwx;
        lastSkidY = rwy;
      }
    }
    state.distTravelled += absSpd * dt;
    state.pedalPhase += vFwd * dt * 2.6;
    const wheelSpin = vFwd / spec.wheelRadius * dt;
    if (car) {
      for (const wheel of vehicle.carWheelSpins) wheel.rotation.x -= wheelSpin;
    } else {
      vehicle.wRear.rotation.x -= wheelSpin;
      vehicle.wFront.rotation.x -= wheelSpin;
    }
    return onRoad;
  }
  return state;
}

// The dashboard and engine sound share the same shift points (km/h).
export function gearForSpeed(kmh) {
  return kmh < 24 ? 1 : kmh < 44 ? 2 : kmh < 68 ? 3 : kmh < 89 ? 4 : 5;
}

const rpmPerKmh = [0, 217, 119, 78, 59, 47];

export function engineRpm(kmh) {
  return 920 + kmh * rpmPerKmh[gearForSpeed(kmh)];
}
