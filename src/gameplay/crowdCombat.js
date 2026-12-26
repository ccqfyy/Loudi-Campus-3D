import * as THREE from 'three';

// Closed vertical capsule. Return the first intersection along the ray,
// including steep downward shots where the side is nearly parallel.
function capsule(origin, dir, x, z, low, high, radius) {
  const u = origin.x-x, v = origin.z-z;
  const a = dir.x*dir.x + dir.z*dir.z;
  const b = u*dir.x + v*dir.z;
  const c = u*u + v*v - radius*radius;
  const y = THREE.MathUtils.clamp(origin.y,low,high);
  if (c + (origin.y-y)**2 <= 0) return 0;
  const disc = b*b-a*c;
  if (disc >= 0 && a > 1e-9) {
    const t = (-b-Math.sqrt(disc))/a;
    const h = origin.y+dir.y*t;
    if (t >= 0 && h >= low && h <= high) return t;
  }
  let first = Infinity;
  for (const end of [low,high]) {
    const dy = origin.y-end, dot = b+dy*dir.y;
    const d = dot*dot-c-dy*dy;
    if (d >= 0 && dot < 0) first = Math.min(first,-dot-Math.sqrt(d));
  }
  return first;
}

const alive = a => a.show && !a.dead && !a.hidden12 && !a.rig?.level;

// The rendered crowd is instanced by body part. Use the same world positions,
// height and stride as the walker rig instead of raycasting the whole fleet.
export function tracePedestrians(contacts, origin, dir, range) {
  let distance = range, person = null;
  for (const a of contacts.people) {
    if (!alive(a)) continue;
    const x = a.x, z = -a.y, h = a.base, k = contacts.scale(a);
    const dx = x-origin.x, dz = z-origin.z;
    if (dx*dx+dz*dz > (distance+.55)**2 || Math.abs(dx*dir.z-dz*dir.x) > .57) continue;
    const y = h + k*(.845+.033*Math.abs(Math.sin(a.phase)*a.walk));
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    let t = Math.min(
      capsule(origin,dir,x,z,y-.04*k,y+.414*k,.225*k),
      capsule(origin,dir,x-.034*s*k,z-.034*c*k,y+.646*k,y+.704*k,.132*k),
    );
    for (const side of [-1,1]) {
      const sway = Math.sin(a.phase)*a.walk*side;
      const leg = k*.105*side, stride = -.165*k*sway;
      t = Math.min(t,
        capsule(origin,dir,x+leg*c+stride*s,z-leg*s+stride*c,h+.102*k,y-.12*k,.119*k),
        capsule(origin,dir,x+leg*c*2,z-leg*s*2,y+.014*k,y+.39*k,.078*k));
    }
    if (t < distance) {
      person = a;
      distance = t;
    }
  }
  if (!person) return null;
  return {
    person, distance, hit:true, building:null,
    point:origin.clone().addScaledVector(dir,distance), normal:dir.clone().negate(),
  };
}

export function createCrowdCombat(contacts, traceWorld) {
  const touched = new Set();
  let hits = 0, deaths = 0;
  function trace(origin,dir,range) {
    return tracePedestrians(contacts,origin,dir,range);
  }
  function alert(point, radius) {
    for (const a of contacts.people) {
      if (!alive(a) || (a.x-point.x)**2+(a.y+point.z)**2+(a.base-point.y)**2 > radius*radius) continue;
      touched.add(a);
      contacts.frighten(a,point.x,-point.z);
    }
  }
  function damage(a, amount, direction, blast) {
    if (!alive(a)) return;
    touched.add(a);
    hits++;
    a.health = Math.max(0,(a.health ?? 100)-amount);
    a.dead = !a.health;
    if (a.dead) deaths++;
    const d = Math.hypot(direction.x,direction.z);
    const x = d > .001 ? direction.x/d : -Math.sin(a.yaw);
    const y = d > .001 ? -direction.z/d : Math.cos(a.yaw);
    contacts.react(a,x,y,blast);
  }
  function shot(from, hit, dir, gun) {
    alert(from,gun.rocket ? 29 : 22);
    if (gun.rocket) return;
    if (hit.hit) alert(hit.point,12);
    if (hit.person) damage(hit.person,gun.damage,dir,false);
  }
  function blast(hit) {
    alert(hit.point,42);
    // Test from the exposed side of the surface, before removing any panels.
    const source = hit.point.clone().addScaledVector(hit.normal,.07);
    const direction = new THREE.Vector3();
    let struck = false;
    for (const a of contacts.people) {
      if (!alive(a)) continue;
      direction.set(a.x,a.base+contacts.scale(a),-a.y).sub(source);
      const d = direction.length();
      const direct = a === hit.person;
      if (!direct && d >= 8) continue;
      direction.normalize();
      if (!direct && d>.08 && traceWorld(source,direction,d-.04).hit) continue;
      damage(a,direct ? 100 : Math.ceil(180*(1-d/8)),direction,true);
      struck = true;
    }
    return struck;
  }
  function reset() {
    for (const a of touched) contacts.resetReaction(a);
    touched.clear();
    hits = deaths = 0;
  }
  function stats() {
    let fleeing = 0, down = 0;
    for (const a of touched) {
      if (a.fear>0 && !a.dead) fleeing++;
      if (a.dead && a.rig) down++;
    }
    return { hits, deaths, fleeing, down };
  }
  return { trace, shot, blast, reset, stats, get damaged() { return hits > 0; } };
}
