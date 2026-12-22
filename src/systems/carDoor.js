import * as THREE from 'three';
import { DOOR_MAX, doorWorld } from './parking.js';

const DOOR_DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

const doorEase = (lo, hi, x) => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

function doorFrame(s, u, h, w) {
  const [x, y] = doorWorld(s.x, s.y, s.yaw, u, w);
  return new THREE.Vector3(x, s.z + h, -y);
}

// prettier-ignore
const doorRows = [
  // time, hip [outward, back, height], yaw, chest, neck, lead ankle [outward, back, height], trailing ankle.
  [0,    1.18,.38,.65, 1.42,-.49,-.24, 1.036,.29,.066,1.37,.47,.066],
  [.20,  1.037,.355,.468, 1.12,-.77,-.56, .881,.173,.236,1.368,.466,.066],
  [.43,  .818,.303,.341, .73,-.82,-.67, .477,-.136,.328,1.306,.437,.066],
  [.63,  .551,.25,.29, .34,-.792,-.51, .328,-.184,.229,1.001,.252,.186],
  [.82,  .336,.252,.266, .102,-.68,-.272, .308,-.187,.181,.578,-.072,.342],
  [.931,.252,.249,.276, .022,-.56,.235,.322,-.177,.169,.183,-.155,.221],
  [1,    .229,.23,.277, 0,-.384,.335, .319,-.192,.145,.151,-.171,.148]
].map(row => row.map((v, i) => {
  if ([1, 7, 10].includes(i)) return v * 1.36;
  if ([2, 8, 11].includes(i)) return v * 1.48;
  if (i === 3) return v * 1.24 + 0.035;
  if (i === 9 || i === 12) return 0.066 + (v - 0.066) * 1.21;
  return v;
}));

function doorPhase(entering, t) {
  if (t < 0.18) return entering ? '就位' : '转身';
  if (t < 0.375) return '开门';
  if (t < 0.758) return entering ? '落座' : '下车';
  if (t < 0.929) return '关门';
  return '完成';
}

function doorMixRow(a, b, w) {
  return a.map((v, i) => v + (b[i] - v) * w);
}

function doorRow(r) {
  let i = 1;
  while (i < doorRows.length - 1 && doorRows[i][0] < r) i++;
  const a = doorRows[i - 1],
    b = doorRows[i],
    p = doorRows[i - 2],
    q = doorRows[i + 1],
    span = b[0] - a[0];
  const t = THREE.MathUtils.clamp((r - a[0]) / span, 0, 1),
    u = 1 - t;
  return a.slice(1).map((v, j) => {
    const k = j + 1,
      delta = (b[k] - v) / span;
    function tangent(left, right) {
      const d = (right[k] - left[k]) / (right[0] - left[0]);
      return delta * d > 0 ? (2 * d * delta) / (d + delta) : 0;
    }
    return (
      v * u * u * (1 + 2 * t) +
      b[k] * t * t * (1 + 2 * u) +
      span * t * u * (u * (p ? tangent(p, a) : 0) - t * (q ? tangent(b, q) : 0))
    );
  });
}

function doorCabinRow(s, driver) {
  const r = doorRows.at(-1).slice(1),
    goal = (driver ? -s.side * 0.229 : 0.229) * 1.36,
    d = goal - r[0];
  for (const k of [0, 6, 9]) r[k] += d;
  return r;
}

function doorSlideRow(s, toDriver, t) {
  const from = doorCabinRow(s, !toDriver),
    to = doorCabinRow(s, toDriver),
    p = doorMixRow(from, to, t);
  if (s.side === 1) {
    const lift = Math.sin(Math.PI * t);
    p[2] += 0.041 * lift;
    p[4] -= 0.13 * lift;
    p[5] -= 0.085 * lift;
    p[7] -= 0.065 * lift;
    p[10] -= 0.093 * lift;
    p[8] += 0.076 * lift;
    p[11] += 0.085 * lift;
  }
  return p;
}

function doorBaseRow(s, actual) {
  const r = doorRows[0].slice(1);
  const u = actual ? s.startU * s.side : 1.86,
    w = actual ? s.startW : 0,
    z = actual ? s.startH : s.post.z - s.z;
  const yaw = actual ? s.startAngle * s.side : 0,
    feet = yaw * s.side;
  r[0] = u;
  r[1] = w;
  r[2] = z + 0.83;
  r[3] = yaw;
  r[4] = r[5] = 0;
  for (const [k, a] of [
    [6, s.side],
    [9, -s.side],
  ]) {
    r[k] = u + s.side * a * 0.105 * Math.cos(feet);
    r[k + 1] = w - a * 0.105 * Math.sin(feet);
    r[k + 2] = z + 0.065;
  }
  return r;
}

function doorApproachRow(s, t, into) {
  const target = doorRow(0),
    from = doorBaseRow(s, into);
  const p = doorMixRow(from, target, doorEase(0, 1, t));
  for (const [k, begin, end] of [
    [6, 0.02, 0.55],
    [9, 0.43, 0.99],
  ]) {
    const a = doorEase(begin, end, t);
    p[k] = from[k] + (target[k] - from[k]) * a;
    p[k + 1] = from[k + 1] + (target[k + 1] - from[k + 1]) * a;
    const step = Math.min(0.115, 0.17 * Math.hypot(target[k] - from[k], target[k + 1] - from[k + 1]));
    p[k + 2] = from[k + 2] + (target[k + 2] - from[k + 2]) * a + step * Math.sin(Math.PI * a);
  }
  return p;
}

// The walker rig is shared with the walking system. The vehicle can be swapped
// between transitions and is passed to each pose rather than captured at startup.
export function createCarDoorAnimation({
  parking,
  camera,
  player,
  getGroundHeight,
  resolveSafeChaseCamDist,
  walkMaxArm,
  drivingRestrictedHall,
  onPhase,
  walker,
}) {
  const { parkNeighbourhood, parkObstacleDepth } = parking;
  const { rig: walkRig, arms: walkerArms, legs: walkerLegs, thigh, shin } = walker;
  const { Hips: walkerSpine, Chest: walkerUpper, Neck: walkerNeck, Pack: pack } = walker.joints;
  const doorTarget = new THREE.Vector3(),
    doorLook = new THREE.Vector3(),
    doorCam = new THREE.Vector3();
  const kneeWorld = new THREE.Quaternion(),
    soleRotation = new THREE.Quaternion();

  function doorCameraPlan(s) {
    const near = parkNeighbourhood(s.x, s.y, s.z),
      aim = doorFrame(s, s.side * 0.76, 0.96, 0.09);
    for (const [u, h, w] of [
      [2.83, 1.75, 1.83],
      [2.02, 1.88, -2.5],
      [1.6, 2.25, 2.25],
      [0.9, 2.74, 1.38],
    ]) {
      const goal = doorFrame(s, s.side * u * 1.34, h * 1.1, w * 1.34);
      let clear = true;
      for (let i = 1; i <= 16; i++) {
        const t = i / 16,
          px = aim.x + (goal.x - aim.x) * t,
          py = -(aim.z + (goal.z - aim.z) * t),
          pz = aim.y + (goal.y - aim.y) * t;
        if (pz < getGroundHeight(px, py) + 0.22 || parkObstacleDepth(px, py, pz, 0.16, near) > 0.006) {
          clear = false;
          break;
        }
      }
      if (clear) return [goal, aim];
    }
    return [s.cam0, s.look0];
  }

  function doorTakeShot(s, t, chaseCamDist, ridingPov, walkPov) {
    if (s.short) return;
    const w = doorEase(0, 0.27, t);
    const tail = doorEase(s.in ? 0.881 : 0.866, 1, t);
    let out = s.cam0,
      target = s.look0;
    if (tail > 0.001) {
      if (s.in) {
        const d = chaseCamDist,
          h = s.z + 1.89 + d * 0.12;
        if (ridingPov === 'fpv') {
          out = doorFrame(s, -0.358, 1.078, 0.067);
          target = doorFrame(s, -0.358, 1.078 + Math.sin(player.pitch) * 8, -8);
        } else {
          const free = resolveSafeChaseCamDist(s.x, s.y, s.z, s.yaw, d, h);
          out = doorFrame(s, 0, 1.89 + free * 0.12, free);
          target = doorFrame(s, 0, 1.42 + player.pitch * 2.2, -4);
        }
      } else {
        const post = s.post,
          shelter =
            drivingRestrictedHall(post.x, post.y, post.z) ||
            (post.x > 525 && post.x < 549 && Math.abs(post.y + 56) < 5);
        const arm =
          walkPov === 'third' ? walkMaxArm(s.yaw, shelter ? 2.26 : 3.62, post.x, post.y, post.z) : 0;
        const near = arm > 1.12;
        const sy = Math.sin(s.yaw),
          cs = Math.cos(s.yaw);
        out = new THREE.Vector3(
          post.x + sy * (near ? arm : 0),
          post.z + (near ? 1.22 + 0.33 * arm : 1.65),
          -post.y + cs * (near ? arm : 0),
        );
        target = new THREE.Vector3(
          post.x - sy * (near ? 1.14 : 6),
          post.z + (near ? 1.38 - 0.08 * 1.7 : 1.65 + Math.sin(-0.08) * 6),
          -post.y - cs * (near ? 1.14 : 6),
        );
      }
    }
    doorCam.copy(s.cam0).lerp(s.cam1, w).lerp(out, tail);
    doorLook.copy(s.look0).lerp(s.look1, w).lerp(target, tail);
    // A high curb or wall can sit between two otherwise valid cameras; do not creep its lens through.
    const where = parkNeighbourhood(s.x, s.y, s.z);
    if (parkObstacleDepth(doorCam.x, -doorCam.z, doorCam.y, 0.11, where) < 0.007)
      camera.position.copy(doorCam);
    camera.lookAt(doorLook);
    const endFov = s.in ? (ridingPov === 'fpv' ? 66 : 54) : walkPov === 'third' ? 58 : 54;
    const framing = s.fov + (54 - s.fov) * w;
    camera.fov = framing + (endFov - framing) * tail;
    camera.updateProjectionMatrix();
  }

  const doorVector = new THREE.Vector3(),
    doorLine = new THREE.Vector3(),
    doorFirst = new THREE.Vector3(),
    doorSecond = new THREE.Vector3(),
    doorBend = new THREE.Vector3(),
    doorQuat = new THREE.Quaternion(),
    inverseJoint = new THREE.Quaternion();

  function doorIK(root, joint, at, pole, len1, len2, weight = 1) {
    const parent = root.parent;
    parent.updateWorldMatrix(true, false);
    doorVector.copy(at);
    parent.worldToLocal(doorVector);
    doorVector.sub(root.position);
    const d = Math.max(0.058, Math.min(len1 + len2 - 0.001, doorVector.length()));
    doorLine.copy(doorVector).normalize();
    parent.getWorldQuaternion(doorQuat).invert();
    doorBend.copy(pole).applyQuaternion(doorQuat);
    doorBend.addScaledVector(doorLine, -doorBend.dot(doorLine));
    if (doorBend.lengthSq() < 1e-6) doorBend.set(1, 0, 0).addScaledVector(doorLine, -doorLine.x);
    const a = (len1 * len1 + d * d - len2 * len2) / (2 * d);
    doorFirst
      .copy(doorBend)
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0.000001, len1 * len1 - a * a)))
      .addScaledVector(doorLine, a);
    doorQuat.setFromUnitVectors(DOOR_DOWN, doorVector.copy(doorFirst).normalize());
    doorSecond
      .copy(doorLine)
      .multiplyScalar(d)
      .sub(doorFirst)
      .applyQuaternion(inverseJoint.copy(doorQuat).invert())
      .normalize();
    root.quaternion.slerp(doorQuat, weight);
    joint.quaternion.slerp(doorQuat.setFromUnitVectors(DOOR_DOWN, doorSecond), weight);
  }

  function doorActor(s, p, activeVehicle, holdDoor = null, grip = 0) {
    const [u, w, hip, turn, chest, neck, ax, az, ah, bx, bz, bh] = p;
    const angle = turn * s.side,
      yaw = s.yaw + angle;
    walkRig.position.copy(doorFrame(s, s.side * u, hip - 0.85, w));
    walkRig.rotation.set(0, yaw, 0);
    walkRig.visible = true;
    walkerSpine.position.set(0, 0, 0);
    walkerSpine.rotation.set(0, 0, 0);
    for (const b of walkerArms) {
      b.clav.rotation.set(0, 0, 0);
      b.wrist.rotation.set(-0.102, 0, 0);
    }
    pack.rotation.set(0, 0, 0);
    pack.position.set(0, 0.374, 0.123);
    pack.scale.set(1, 1, 0.4 + 0.6 * doorEase(0.41, 0.61, hip));
    walker.resetPace();
    walkerUpper.rotation.set(
      chest,
      0.035 * s.side * Math.min(1, Math.abs(turn)),
      -0.07 * s.side * Math.min(1, Math.abs(turn)),
    );
    walkerNeck.rotation.set(neck, -0.07 * s.side * Math.min(1, Math.abs(turn)), 0);
    walkRig.updateWorldMatrix(true, true);
    const seated = doorEase(0.73, 0.406, hip),
      lead = s.side < 0 ? 0 : 1;
    for (let j = 0; j < 2; j++) {
      const { leg, knee, shoe } = walkerLegs[j],
        { arm, elbow } = walkerArms[j],
        a = j === 0 ? -1 : 1;
      const front = j === lead,
        ankle = front ? [ax, az, ah] : [bx, bz, bh];
      const foot = doorFrame(s, s.side * ankle[0], ankle[2], ankle[1]);
      if (ankle[0] > 0.845) foot.y = Math.max(foot.y, getGroundHeight(foot.x, -foot.z) + 0.065);
      leg.rotation.set(0, 0, 0);
      knee.rotation.set(0, 0, 0);
      const outward = 0.29 * a * seated + 0.14 * s.side * Math.sin(turn);
      const kneePole = new THREE.Vector3(
        -Math.sin(yaw) + outward * Math.cos(yaw),
        0.15 + seated * 0.95,
        -Math.cos(yaw) - outward * Math.sin(yaw),
      );
      doorIK(leg, knee, foot, kneePole, thigh, shin);
      knee.updateWorldMatrix(true, false);
      knee.getWorldQuaternion(kneeWorld).invert();
      soleRotation.setFromAxisAngle(UP, s.yaw + angle * (1 - seated * 0.82) - a * 0.09);
      shoe.quaternion.copy(kneeWorld).multiply(soleRotation);

      arm.rotation.set(0.14 + seated * 0.34, 0, a * (0.12 - 0.06 * seated));
      elbow.rotation.set(0.18 + 0.45 * seated, 0, 0);
      if (seated > 0.08) {
        const driver = u * s.side < -0.085;
        const wheelAngle = activeVehicle.userData.carWheel.rotation.z;
        const palm = driver
          ? doorFrame(
              s,
              -0.398 + a * 0.166 * Math.cos(wheelAngle),
              0.832 + a * 0.134 * Math.sin(wheelAngle),
              -0.322 - a * 0.084 * Math.sin(wheelAngle),
            )
          : doorFrame(s, s.side * u + a * 0.103, 0.475, -0.074);
        const elbowPole = new THREE.Vector3(a * 0.52, -0.77, 0.58).applyAxisAngle(UP, s.yaw);
        doorIK(arm, elbow, palm, elbowPole, 0.273, 0.214, seated);
      }
    }
    if (holdDoor && grip > 0.005) {
      const j = s.side < 0 ? 0 : 1,
        { arm, elbow } = walkerArms[j];
      const inner = hip < 0.436 || Math.abs(u) < 0.88;
      const hand = holdDoor.localToWorld(
        doorTarget.set(s.side * (inner ? -0.054 : 0.043), inner ? 0.48 : 0.51, inner ? 0.796 : 0.862),
      );
      const bend = new THREE.Vector3(s.side * 0.45, -0.8, 0.55).applyAxisAngle(UP, s.yaw);
      doorIK(arm, elbow, hand, bend, 0.273, 0.214, grip);
    }
  }

  function setDoorPose(s, t, activeVehicle) {
    // Torso/feet cross only in the full-open interval. Close only after the trailing shoe is inside/outside.
    const open = s.in
      ? doorEase(0.18, 0.365, t) * (1 - doorEase(0.765, 0.9, t))
      : doorEase(0.19, 0.375, t) * (1 - doorEase(0.773, 0.927, t));
    const door = activeVehicle.userData.carDoors[s.side < 0 ? 0 : 1];
    door.rotation.y = s.side * DOOR_MAX * open;
    let p,
      grip = 0;
    if (s.in) {
      if (t < 0.202) p = doorApproachRow(s, t / 0.202, true);
      else if (t < 0.388) p = doorRow(0);
      else if (t < 0.748) p = doorRow((t - 0.388) / 0.36);
      else p = doorSlideRow(s, true, doorEase(0.904, 1, t));
      grip =
        0.92 * doorEase(0.135, 0.185, t) * (1 - doorEase(0.27, 0.385, t)) +
        0.72 * doorEase(0.819, 0.86, t) * (1 - doorEase(0.899, 0.927, t));
    } else {
      if (t < 0.39) p = doorSlideRow(s, false, doorEase(0, 0.18, t));
      else if (t < 0.757) p = doorRow(1 - (t - 0.39) / 0.367);
      else p = doorApproachRow(s, 1 - doorEase(0.84, 1, t), false);
      grip =
        0.82 * doorEase(0.2, 0.241, t) * (1 - doorEase(0.3, 0.391, t)) +
        0.91 * doorEase(0.761, 0.795, t) * (1 - doorEase(0.875, 0.936, t));
    }
    doorActor(s, p, activeVehicle, door, grip);
    const phase = doorPhase(s.in, t);
    onPhase(phase);
    s.phase = phase;
    s.angle = open * DOOR_MAX;
  }

  function poseSeatedDriver(activeVehicle) {
    const s = {
      x: activeVehicle.position.x,
      y: -activeVehicle.position.z,
      z: activeVehicle.position.y,
      yaw: activeVehicle.rotation.y,
      side: -1,
    };
    doorActor(s, doorCabinRow(s, true), activeVehicle);
    walkerNeck.rotation.y = player.steer * 0.36;
    walkerUpper.rotation.z = -activeVehicle.rotation.z * 0.38;
  }

  return { doorCameraPlan, doorTakeShot, setDoorPose, poseSeatedDriver };
}
