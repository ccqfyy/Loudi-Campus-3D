import * as THREE from 'three';
import { mergeSolidVertexColored } from './merge.js';

const iron = 0x27323b, black = 0x131d23, brass = 0xe5a844, metal = 0x657582, jade = 0x34665a;
const up = new THREE.Vector3(0,1,0);

// Local -Z points down the sight line. Small bevels and bands read at both
// shoulder and first-person distances. Each assembled prop costs one draw.
function prop(draw) {
  const parts = [];
  function add(geometry, color, x, y, z, tilt) {
    const matrixWorld = new THREE.Matrix4().makeRotationX(tilt).setPosition(x,y,z);
    parts.push({ geometry, matrixWorld, material: { color: new THREE.Color(color) } });
  }
  const box = (x,y,z,w,h,d,c,tilt=0) => add(new THREE.BoxGeometry(w,h,d),c,x,y,z,tilt);
  const tube = (z,len,r,c,end=r,x=0,y=0) => add(new THREE.CylinderGeometry(end,r,len,16),c,x,y,z,-Math.PI/2);
  draw(box,tube);
  const mesh = new THREE.Mesh(mergeSolidVertexColored(parts, true),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .52, metalness: .32 }));
  mesh.castShadow = true;
  return mesh;
}

export function createWeaponModels(scene) {
  const launcher = prop((box,tube) => {
    tube(.035,1.08,.066,jade);
    tube(.565,.2,.12,iron,.067);
    tube(.659,.035,.121,black);
    tube(.68,.008,.102,brass);
    tube(.685,.012,.093,black);
    tube(.19,.34,.077,0x87492b);
    for (const z of [-.51,-.28,-.03,.04,.35,.45]) tube(z,.042,.082,iron);
    for (const z of [-.44,-.405,.39]) tube(z,.017,.068,brass);
    box(0,-.119,-.14,.057,.169,.069,iron,.2);
    box(0,-.1,-.295,.05,.145,.053,black);
    box(-.052,.08,-.065,.038,.09,.05,metal);
    tube(-.06,.18,.031,iron,.031,-.056,.127);
    tube(.034,.014,.035,black,.035,-.056,.127);
    tube(.043,.005,.023,0x54dac7,.023,-.056,.127);
    box(0,.096,-.48,.012,.05,.012,iron);
  });
  const rocket = prop((box,tube) => {
    tube(-.06,.18,.044,metal,.093);
    tube(-.165,.04,.094,brass);
    tube(-.29,.22,.094,0x75925b,.028);
    tube(-.413,.037,.028,iron,.014);
    tube(.16,.26,.044,black);
    for (const s of [-1,1]) {
      box(s*.05,0,.235,.07,.012,.13,jade);
      box(0,s*.05,.235,.012,.07,.13,jade);
    }
  });
  const head = rocket.clone();
  head.position.z = -.55;
  launcher.add(head);
  const pistol = prop((box,tube) => {
    box(0,-.057,.034,.039,.137,.058,black,-.22);
    box(0,.012,-.026,.045,.047,.203,iron);
    box(0,.035,-.029,.042,.024,.2,metal);
    tube(-.131,.018,.014,black, .014,0,.022);
    box(0,.056,-.102,.009,.018,.012,brass);
    for (const x of [-.014,.014]) box(x,.055,.061,.009,.014,.022,black);
    for (let i=0;i<6;i++) box(0,.023,.012+.008*i,.046,.034,.003,black);
  });
  const rifle = prop((box,tube) => {
    box(0,0,.18,.053,.057,.32,iron);
    box(0,-.03,.295,.054,.125,.085,black);
    box(0,-.077,.027,.044,.143,.067,black,-.27);
    box(0,0,-.062,.068,.108,.27,jade);
    box(0,-.11,-.136,.048,.178,.078,iron,.19);
    tube(-.42,.51,.022,metal);
    tube(-.674,.083,.034,black);
    box(0,.004,-.316,.052,.074,.243,iron);
    for (let i=0;i<9;i++) box(0,.012,-.206-.026*i,.057,.077,.009,black);
    box(0,.074,-.027,.041,.047,.07,black);
    tube(-.037,.136,.033,iron,.033,0,.098);
    tube(.035,.008,.023,0x67b8b2,.023,0,.098);
    for (const z of [-.625,-.6]) tube(z,.015,.023,brass);
  });
  const held = [pistol,rifle,launcher];
  for (const m of [...held, rocket]) {
    m.visible = false;
    scene.add(m);
  }
  const jet = new THREE.Mesh(new THREE.ConeGeometry(.075,.56,8),
    new THREE.MeshBasicMaterial({color: 0xffb331}));
  jet.rotation.x = Math.PI/2;
  jet.position.z = .55;
  rocket.add(jet);
  return { held, head, rocket };
}

// Two-link arm IK. Aim at a grip in world space while the spine keeps the
// walking animation. The elbow pole points out and down from each shoulder.
const joint = new THREE.Vector3(), target = joint.clone(), pole = joint.clone(), elbowPos = joint.clone();
const base = new THREE.Quaternion(), axis = joint.clone();
function grip(limb, goal, side) {
  const {arm, elbow, wrist} = limb;
  arm.getWorldPosition(joint);
  target.copy(goal).sub(joint);
  const upper = elbow.position.length(), lower = wrist.position.length() + .054;
  const d = THREE.MathUtils.clamp(target.length(), Math.abs(upper-lower)+.001, upper+lower-.001);
  target.normalize();
  const across = (upper*upper + d*d - lower*lower)/(2*d);
  arm.parent.getWorldQuaternion(base);
  pole.set(side*.7,-1,.42).applyQuaternion(base);
  pole.addScaledVector(target,-target.dot(pole)).normalize();
  elbowPos.copy(target).multiplyScalar(across).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-across*across)));
  arm.quaternion.setFromUnitVectors(axis.copy(elbow.position).normalize(), joint.copy(elbowPos).applyQuaternion(base.invert()).normalize());
  arm.getWorldQuaternion(base).invert();
  elbow.quaternion.setFromUnitVectors(axis.copy(wrist.position).normalize(),target.multiplyScalar(d).sub(elbowPos).applyQuaternion(base).normalize());
  wrist.rotation.set(0,0,0);
}

export function poseWeapon(mesh, slot, walking, arms, camera, pitch, recoil, reload) {
  const first = walking.walkEffective !== 'third';
  const launcher = slot === 2, pistol = slot === 0;
  if (first) {
    const frame = Math.min(1, camera.aspect * 1.16);
    const x = (launcher ? .23 : .154) * frame;
    const y = launcher ? -.205 : pistol && walking.zoom ? -.115 : -.158;
    mesh.position.set(x, y, pistol ? -.475 : -.21)
      .applyQuaternion(camera.quaternion).add(camera.position);
    mesh.quaternion.copy(camera.quaternion);
    mesh.rotateY(.065 * frame);
    mesh.rotateX(.06);
  } else {
    arms[1].arm.getWorldPosition(mesh.position);
    mesh.quaternion.setFromAxisAngle(up, walking.walkCameraYaw);
    mesh.translateX(launcher ? .026 : -.078);
    mesh.translateY(launcher ? .075 : .018);
    mesh.rotateX(pitch);
    mesh.translateZ(pistol ? -.41 : launcher ? -.032 : -.26);
  }
  mesh.translateZ(recoil*.56);
  mesh.rotateX(recoil - reload*.36);
  mesh.rotateZ(-reload*.38);
  if (!first) {
    const right = launcher ? [0,-.133,-.14] : [0,-.057,.03];
    const left = launcher ? [-.04,-.121,-.29] : pistol ? [-.033,-.068,.02] : [-.036,-.046,-.168];
    grip(arms[1], mesh.localToWorld(new THREE.Vector3(...right)), 1);
    grip(arms[0], mesh.localToWorld(new THREE.Vector3(...left)), -1);
  }
}
