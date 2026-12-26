import * as THREE from 'three';

// Read the complete source even when the other side of a building is culled.
// A finite limit processes a slice (instances or triangle corners) and
// returns whether more work remains. Sight rays read the whole span.
export function visitFaces(part, visit, ray = null, keepInstance = null, offset = 0, limit = Infinity) {
  const { mesh, direct, start, count } = part;
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  function faces(index, first, size, matrix, instance) {
    for (let i = first; i < first + size; i += 3) {
      const u = index ? index[i] : i, v = index ? index[i + 1] : i + 1, w = index ? index[i + 2] : i + 2;
      a.fromBufferAttribute(pos, u);
      b.fromBufferAttribute(pos, v);
      c.fromBufferAttribute(pos, w);
      if (matrix) {
        a.applyMatrix4(matrix);
        b.applyMatrix4(matrix);
        c.applyMatrix4(matrix);
      }
      visit(a, b, c, u, v, w, instance);
    }
  }
  if (mesh.isInstancedMesh) {
    const matrix = new THREE.Matrix4(), box = new THREE.Box3();
    const raw = mesh.structureSource?.raw ?? mesh.instanceMatrix.array;
    const end = Math.min(count, offset + limit);
    for (let i = start + offset; i < start + end; i++) {
      matrix.fromArray(raw, i * 16);
      box.copy(g.boundingBox).applyMatrix4(matrix);
      if (ray && !ray.intersectsBox(box)) continue;
      if (keepInstance?.(i, matrix, box)) continue;
      faces(g.index?.array, 0, g.index?.count ?? pos.count, matrix, i);
    }
    return end < count;
  }
  const index = direct ? g.index?.array : part.index;
  const total = index?.length ?? (direct ? pos.count : count);
  const first = (direct || index ? 0 : start) + offset;
  faces(index, first, Math.min(total - offset, limit), direct ? mesh.matrixWorld : null);
  return offset + limit < total;
}

// Segment test against actual triangles so a gate opening, doorway or courtyard
// remains open. Ground samples use the same ramps and steps as the player.
export function traceShot(buildings, terrain, origin, direction, range) {
  const ray = new THREE.Ray(origin, direction);
  const point = new THREE.Vector3(), normal = new THREE.Vector3(0, 1, 0);
  let distance = range, building = null, hit = false;
  for (const owner of buildings.values()) {
    if (owner.destroyed || owner.bounds.distanceToPoint(origin) > distance || !ray.intersectsBox(owner.bounds)) continue;
    function check(a, b, c) {
      if (!ray.intersectTriangle(a, b, c, false, point)) return;
      const d = origin.distanceTo(point);
      if (d < .001 || d > distance) return;
      building = owner;
      distance = d;
      hit = true;
      THREE.Triangle.getNormal(a, b, c, normal);
      if (normal.dot(direction) > 0) normal.negate();
    }
    if (owner.fracture) owner.fracture.trace(ray, check);
    else for (const part of owner.parts) visitFaces(part, check, ray);
  }
  const grounded = t => {
    ray.at(t, point);
    return point.y <= Math.max(.06, terrain(point.x, -point.z));
  };
  for (let t = 0; t < distance; t += .75) {
    const end = Math.min(t + .75, distance);
    if (!grounded(end)) continue;
    let lo = t, hi = end;
    for (let j = 0; j < 9; j++) {
      const mid = (lo + hi) * .5;
      if (grounded(mid)) hi = mid;
      else lo = mid;
    }
    hit = true;
    building = null;
    distance = hi;
    normal.set(0, 1, 0);
    break;
  }
  return { distance, building, normal, hit, point: ray.at(distance, point) };
}

export const weapons = [
  { name: '手枪', id: 'pistol', damage: 50, capacity: 12, reload: 1.05, interval: .24, recoil: .032 },
  { name: '自动步枪', id: 'rifle', damage: 34, capacity: 30, reload: 1.55, interval: .105, recoil: .019, automatic: true },
  { name: 'RPG', id: 'rpg', capacity: 1, reload: 2.4, interval: .8, recoil: .082, rocket: true },
];

export function createLoadout() {
  const rounds = weapons.map(w => w.capacity);
  const cooldowns = weapons.map(() => 0);
  let selected = 2, reload = 0, held = false, pressed = false;
  function release() { held = pressed = false; }
  function refill() {
    const gun = weapons[selected];
    if (rounds[selected] < gun.capacity && !reload) reload = gun.reload;
  }
  function select(slot) {
    release();
    reload = 0;
    selected = slot;
    if (!rounds[selected]) refill();
  }
  function advance(dt) {
    // Carry the fraction of a frame past the last automatic shot into
    // the next cycle, so a burst has the same cadence at 30 and 60 fps.
    const offset = held && !pressed && cooldowns[selected] > 0 ? Math.min(0, cooldowns[selected] - dt) : 0;
    for (let i = 0; i < cooldowns.length; i++) cooldowns[i] = Math.max(0, cooldowns[i] - dt);
    if (reload) {
      reload = Math.max(0, reload - dt);
      if (!reload) rounds[selected] = weapons[selected].capacity;
    }
    const trigger = pressed || (held && weapons[selected].automatic);
    pressed = false;
    if (!trigger || cooldowns[selected] || reload) return false;
    cooldowns[selected] = Math.max(0, weapons[selected].interval + offset);
    if (!--rounds[selected]) refill();
    return true;
  }
  return {
    advance, select, release, refill,
    press() { held = pressed = true; },
    lift() { held = false; },
    get gun() { return weapons[selected]; },
    get slot() { return selected; },
    get ammo() { return rounds[selected]; },
    get reload() { return reload; },
    get cooldown() { return cooldowns[selected]; },
  };
}
