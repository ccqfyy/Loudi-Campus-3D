import * as THREE from 'three';

function clouds() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 180; i++) {
    const a = Math.random() * 6.28, d = Math.random() * 41;
    const x = 64 + d * Math.cos(a), y = 64 + d * Math.sin(a);
    const gradient = ctx.createRadialGradient(x,y,0,x,y,10 + Math.random() * 13);
    gradient.addColorStop(0, 'rgba(255,255,255,.36)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x-24,y-24,48,48);
  }
  return new THREE.CanvasTexture(canvas);
}

// One draw call for the smoke trail, blast, sparks, and rolling dust fronts.
export function createWeaponEffects(scene, camera, sound, reduced) {
  const limit = 320;
  const geometry = new THREE.PlaneGeometry();
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(limit * 4), 4);
  geometry.setAttribute('smokeTint', tint);
  const material = new THREE.ShaderMaterial({
    uniforms: { cloud: { value: clouds() } },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 smokeTint;
      varying vec4 shade;
      varying vec2 tex;
      void main(){
        shade=smokeTint;
        tex=uv;
        vec4 mv=modelViewMatrix*instanceMatrix[3];
        mv.xy+=mat2(instanceMatrix)*position.xy;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec4 shade;
      varying vec2 tex;
      uniform sampler2D cloud;
      void main(){
        float a=texture2D(cloud,tex).a;
        gl_FragColor=vec4(shade.rgb*(.72+.41*a),shade.a*a);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
  });
  const cloud = new THREE.InstancedMesh(geometry, material, limit);
  cloud.frustumCulled = false;
  cloud.renderOrder = 5;
  cloud.visible = false;
  scene.add(cloud);
  const puffs = [], matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  const tracer = new THREE.Mesh(new THREE.CylinderGeometry(.012, .022, 1, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd483, transparent: true, depthWrite: false }));
  tracer.visible = false;
  scene.add(tracer);
  // A circular pool of shallow chips. Discard every mark with its wall.
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 8),
    new THREE.MeshBasicMaterial({color:0x30271f,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3}), 64);
  holes.visible = false;
  holes.count = 0;
  const marks = [], decal = new THREE.Object3D();
  const forward = new THREE.Vector3(0,0,1);
  function flushMarks() {
    holes.count = marks.length;
    holes.visible = !!holes.count;
    marks.forEach((m,i) => holes.setMatrixAt(i, m.matrix));
    holes.instanceMatrix.needsUpdate = true;
  }
  scene.add(holes);
  const up = new THREE.Vector3(0,1,0);
  let life = 0, shock = 0, rumble = 0;
  function puff(origin, vel, width, growth, duration, hex, alpha, gravity = 0) {
    if (puffs.length >= limit) puffs.shift();
    puffs.push({ pos: origin.clone(), vel, width, growth, duration, color: new THREE.Color(hex).convertSRGBToLinear(),
      alpha, gravity, angle: Math.random()*6, age: 0 });
  }
  function trail(origin) {
    puff(origin, new THREE.Vector3(.24,.63,0), .23, 1.35, 1.42, 0xd5d1c7, .73);
  }
  function shot(origin, hit, gun) {
    sound(gun.id, 1);
    puff(origin, new THREE.Vector3(0,.47,0), .37, .43, .15, 0xffbd47, 1);
    if (gun.rocket) return;
    const delta = hit.point.clone().sub(origin);
    tracer.position.copy(origin).lerp(hit.point, .5);
    tracer.scale.y = delta.length();
    tracer.quaternion.setFromUnitVectors(up, delta.normalize());
    life = .065;
    if (hit.building) {
      decal.position.copy(hit.point).addScaledVector(hit.normal,.014);
      decal.quaternion.setFromUnitVectors(forward,hit.normal);
      decal.scale.set(.065,.085,1);
      decal.updateMatrix();
      marks.push({building:hit.building,point:hit.point.clone(),matrix:decal.matrix.clone()});
      if (marks.length > holes.instanceMatrix.count) marks.shift();
      flushMarks();
    }
    if (hit.hit && !hit.person) {
      puff(hit.point, hit.normal.clone().multiplyScalar(.9), .2, .88, .6, 0xb7ac9a, .9);
      for (let j = 0; j < 5; j++) {
        const velocity = new THREE.Vector3().randomDirection().multiplyScalar(Math.random()*4).addScaledVector(hit.normal, 2);
        puff(hit.point, velocity, .096, 0, .28, 0xffb947, 1, 9);
      }
    }
  }
  function blast(hit) {
    if (hit.building) {
      for (let i=marks.length-1; i>=0; i--) {
        if (marks[i].building === hit.building && marks[i].point.distanceTo(hit.point)<4.8) marks.splice(i,1);
      }
      flushMarks();
    }
    const center = hit.point.clone().addScaledVector(hit.normal, .55);
    const power = Math.min(1, 23 / camera.position.distanceTo(center));
    sound('blast', power);
    shock = power;
    for (let i = 0; i < 23; i++) {
      const vel = new THREE.Vector3().randomDirection().multiplyScalar(1 + Math.random()*5);
      vel.y += 2.8;
      puff(center, vel, .9, 5, 1.4 + Math.random()*2.2, i%2 ? 0x403935 : 0x726557, .83);
    }
    for (let i = 0; i < 18; i++) {
      const vel = new THREE.Vector3().randomDirection().multiplyScalar(2 + Math.random()*9);
      puff(center.clone().addScaledVector(vel,.18), vel, 3.4, 4.4, .31 + Math.random() * .64,
        i%2 ? 0xff5b08 : 0xffb623, 1);
    }
    for (let i = 0; i < 45; i++) {
      const vel = new THREE.Vector3().randomDirection().multiplyScalar(6 + Math.random()*15);
      vel.y += 3;
      puff(center, vel, .21, 0, .43 + Math.random() * .76, 0xffb635, 1, 13);
    }
    puff(center, up.clone(), 4.2, 2, .18, 0xffe098, 1);
  }
  function dust(pos, size, speed) {
    const power = Math.min(1, 14 / camera.position.distanceTo(pos)) * Math.min(1, speed/17);
    if (rumble <= 0 && power > .055) {
      sound('rumble', power);
      rumble = .27;
    }
    shock = Math.max(shock, power * .38);
    const dir = Math.random() * Math.PI * 2;
    for (let j=0; j<2; j++) {
      const angle = dir + Math.PI*j, v = speed * .16;
      const drift = new THREE.Vector3(Math.sin(angle)*v, 1.26 + Math.random()*2.4, Math.cos(angle)*v);
      puff(pos, drift, 1.2 + size, 9 + size, 3 + Math.random()*2.6, j ? 0xb7a58f : 0x7c7166, .78);
    }
  }
  function update(dt) {
    rumble -= dt;
    tracer.visible = life > 0;
    if (tracer.visible) {
      tracer.material.opacity = life / .065;
      life -= dt;
    }
    if (shock > .001 && !reduced.matches) {
      camera.rotateX((Math.random() - .5) * .05 * shock);
      camera.rotateZ((Math.random() - .5) * .026 * shock);
    }
    shock *= Math.exp(-6 * dt);
    let count = 0;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const f = p.age / p.duration;
      if (f >= 1) continue;
      puffs[count] = p;
      const radius = p.width + p.growth * Math.sqrt(f);
      matrix.makeRotationZ(p.angle + f*.56).scale(scale.set(radius,radius,1)).setPosition(p.pos);
      cloud.setMatrixAt(count, matrix);
      tint.setXYZW(count++, p.color.r, p.color.g, p.color.b, p.alpha * (1-f)**1.5);
      p.age += dt;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
    }
    cloud.visible = !!count;
    cloud.count = puffs.length = count;
    if (count) cloud.instanceMatrix.needsUpdate = tint.needsUpdate = true;
  }
  function clear() {
    puffs.length = life = shock = rumble = marks.length = holes.count = 0;
    cloud.visible = tracer.visible = holes.visible = false;
  }
  return { blast, dust, shot, trail, update, clear };
}
