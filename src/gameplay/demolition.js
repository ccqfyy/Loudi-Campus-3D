import * as THREE from 'three';
import { prepareFracture } from './fracture.js';

const stone = [0x756c61, 0x615548, 0x998e7a, 0xb7afa2, 0x894936, 0x53514e, 0x343538];

// A fractured slab with a dark lower edge. All rubble from a building
// shares one instance buffer, including after the last chunk comes to rest.
function crushedStone() {
  const shape = new THREE.Shape();
  shape.moveTo(-.5, -.27);
  for (const [x, y] of [[-.33,-.5],[.35,-.48],[.5,-.19],[.37,.45],[-.44,.5]]) shape.lineTo(x, y);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1, bevelEnabled: false, steps: 1,
  }).translate(0, 0, -.5).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i), x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, h * (.89 + .28 * x - .15 * z));
    const shade = .64 + .66 * h;
    colors.push(shade, shade, shade);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createDemolition(scene, structures, terrain, fx, camera) {
  const ruins = [], transform = new THREE.Object3D(), color = new THREE.Color();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const geometry = crushedStone();
  const heightMap = new Map(), pending = new Map();
  let revision = 0;
  const key = (x, z) => x * 4096 + z;
  // Approximate the resting rubble with a smooth, walkable height field.
  function terrainAndRubble(x, y) {
    const base = terrain(x, y);
    if (!heightMap.size) return base;
    const u = Math.floor(x), v = Math.floor(-y);
    function row(z) {
      return THREE.MathUtils.lerp(heightMap.get(key(u,z)) ?? 0, heightMap.get(key(u+1,z)) ?? 0, x-u);
    }
    return base + THREE.MathUtils.lerp(row(v), row(v+1), -y-v);
  }
  function height(x,y) {
    let level = terrainAndRubble(x,y);
    if (level >= .8) return level;
    for (const {owner,fracture} of ruins) {
      const {min,max} = owner.bounds;
      if (x>=min.x && x<=max.x && -y>=min.z && -y<=max.z)
        level = Math.max(level,fracture.slabHeight(x,y));
    }
    return level;
  }
  function settle(p) {
    revision++;
    const { x, z } = p.pos;
    const r = p.scale.x * .79 + .55;
    const top = p.pos.y - terrain(x, -z) + p.scale.y * .44;
    for (let u = Math.ceil(x-r); u <= x+r; u++) {
      for (let v = Math.ceil(z-r); v <= z+r; v++) {
        const h = Math.max(0, top - .88 * Math.hypot(u-x, v-z));
        const index = key(u,v);
        if (h > (heightMap.get(index) ?? 0)) heightMap.set(index, h);
      }
    }
  }
  // A shared, bounded pool keeps repeated window hits to a single draw.
  const splinters = [];
  const glass = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1),
    new THREE.MeshStandardMaterial({color:0xa4d2e4,roughness:.13,metalness:.48,flatShading:true}),96);
  glass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  function shatter(center, velocity) {
    if (!glass.parent) scene.add(glass);
    for (let j=0;j<12 && splinters.length<glass.instanceMatrix.count;j++) {
      const pos = center.clone().addScaledVector(new THREE.Vector3().randomDirection(),.82);
      const vel = velocity.clone().addScaledVector(new THREE.Vector3().randomDirection(),2+5*Math.random());
      splinters.push({pos,vel,angle:j,spin:6+Math.random()*15,size:.05+Math.random()*.18});
    }
  }
  function updateGlass(dt) {
    if (!splinters.length) return;
    let n = 0;
    for (const p of splinters) {
      p.vel.y -= 9.81*dt;
      p.pos.addScaledVector(p.vel,dt);
      if (p.pos.y <= height(p.pos.x,-p.pos.z)+.05) continue;
      splinters[n] = p;
      p.angle += dt*p.spin;
      transform.position.copy(p.pos);
      transform.rotation.set(p.angle,p.angle*.41,p.angle*1.33);
      transform.scale.set(p.size,p.size*.72,.019);
      transform.updateMatrix();
      glass.setMatrixAt(n++,transform.matrix);
    }
    glass.count=splinters.length=n;
    glass.instanceMatrix.needsUpdate=true;
    if (!n) glass.removeFromParent();
  }
  function addRuin(owner, fracture) {
    scene.add(fracture.mesh);
    const rubble = new THREE.InstancedMesh(geometry, material, fracture.pieces.length * 4);
    // Set up instanced colour before the first draw, even if the first
    // falling panel has yet to touch down.
    rubble.setColorAt(0, color);
    rubble.count = 0;
    rubble.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rubble.castShadow = rubble.receiveShadow = true;
    scene.add(rubble);
    const moving = [];
    // Limit the pile to a fraction of the roof height.
    const stackLimit = Math.min(4.2, owner.bounds.max.y * .16);
    function land(center, box, velocity, speed) {
      const extent = box.getSize(new THREE.Vector3());
      const size = Math.min(3.3, .4 + Math.max(extent.x, extent.y, extent.z) * .47);
      fx.dust(center, size, speed);
      for (let i = 0; i < 4; i++) {
        const radius = i === 0 ? size * 1.28 : size * (.16 + .62 * Math.random());
        const yaw = Math.random() * Math.PI * 2;
        const thickness = Math.min(1.1, radius * (.19 + Math.random() * .36));
        const scale = new THREE.Vector3(radius, thickness, radius * (.26 + Math.random() * .64));
        const pos = center.clone();
        pos.x += (Math.random() - .5) * size;
        pos.z += (Math.random() - .5) * size;
        pos.y = Math.max(pos.y, height(pos.x,-pos.z)) + thickness * .6;
        const scatter = (.05 + .2 * Math.random()) * speed / (1 + radius);
        const vel = new THREE.Vector3(Math.sin(yaw) * scatter, Math.min(5, scatter * 1.3), Math.cos(yaw) * scatter);
        vel.x += velocity.x * .42;
        vel.z += velocity.z * .42;
        const index = rubble.count++;
        rubble.setColorAt(index, color.setHex(stone[Math.floor(Math.random()*stone.length)]).convertSRGBToLinear());
        moving.push({ index, pos, vel, scale, yaw, spin: Math.random() * 9 - 4.5, tilt: Math.random() * .46 - .23 });
      }
      rubble.instanceColor.needsUpdate = true;
    }
    ruins.push({ owner, fracture, rubble, moving, land, stackLimit });
  }
  function damage(owner, hit, fracture) {
    if (!fracture.breakAt(hit,shatter)) {
      if (!owner.fracture) fracture.dispose();
      return;
    }
    if (!owner.fracture) addRuin(owner,fracture);
    structures.setFracture(owner,fracture);
  }
  function prepare(owner) {
    if (!owner || owner.fracture || owner.destroyed) return null;
    return pending.get(owner)?.prepare ?? prepareFracture(owner, height);
  }
  function impact(owner, point, cut) {
    if (owner.destroyed) return;
    if (owner.fracture) return damage(owner,point,owner.fracture);
    const job = pending.get(owner);
    if (job) job.points.push(point);
    else pending.set(owner, { points: [point], prepare: cut ?? prepare(owner) });
  }
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  function update(dt) {
    // A point-blank shot can arrive before cutting finishes. Keep the
    // original visible until all the faces in the replacement are ready.
    for (const [owner, job] of pending) {
      const fracture = job.prepare(THREE.MathUtils.clamp(dt * 600, 5, 40));
      if (!fracture) continue;
      pending.delete(owner);
      for (const point of job.points) damage(owner,point,fracture);
    }
    updateGlass(dt);
    if (camera && ruins.length) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    for (const ruin of ruins) {
      const { owner, fracture, rubble, moving, land, stackLimit } = ruin;
      if (camera) {
        const distance = owner.bounds.distanceToPoint(camera.position);
        fracture.mesh.visible = distance < 580 && frustum.intersectsSphere(fracture.mesh.geometry.boundingSphere);
        rubble.visible = distance < 265 && fracture.mesh.visible;
      }
      if (fracture.falling) fracture.update(dt, land);
      if (!moving.length) continue;
      for (let i = moving.length - 1; i >= 0; i--) {
        const p = moving[i];
        p.vel.y -= 13 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.yaw += p.spin * dt;
        const floor = Math.min(height(p.pos.x, -p.pos.z), terrain(p.pos.x, -p.pos.z) + stackLimit)
          + .065 + p.scale.y * .38;
        const airborne = Math.max(0, p.pos.y - floor);
        if (p.pos.y <= floor) {
          p.pos.y = floor;
          p.vel.y *= -.23;
          p.vel.x *= .48;
          p.vel.z *= .48;
          p.spin *= .55;
          if (p.vel.y < .54) {
            settle(p);
            moving[i] = moving.at(-1);
            moving.pop();
          }
        }
        transform.position.copy(p.pos);
        transform.rotation.set(p.tilt + p.spin * airborne, p.yaw, p.tilt * .55, 'YXZ');
        transform.scale.copy(p.scale);
        transform.updateMatrix();
        rubble.setMatrixAt(p.index, transform.matrix);
      }
      rubble.instanceMatrix.needsUpdate = true;
    }
  }
  function reset() {
    for (const { owner, fracture, rubble } of ruins) {
      structures.setFracture(owner, null);
      rubble.removeFromParent();
      rubble.dispose();
      fracture.dispose();
    }
    glass.removeFromParent();
    splinters.length = 0;
    ruins.length = 0;
    heightMap.clear();
    pending.clear();
  }
  return { prepare, impact, reset, update, height, terrainAndRubble, ruins,
    get damaged() { return pending.size > 0 || ruins.length > 0; },
    get revision() { return revision; },
  };
}
