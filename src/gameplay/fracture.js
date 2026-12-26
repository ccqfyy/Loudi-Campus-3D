import * as THREE from 'three';
import { pointInPoly2D } from '../world/geometry.js';
import { createIndex } from '../systems/spatial.js';
import { visitFaces } from './ballistics.js';

const floorStep = 2.85;
const axisKeys = [64 * 2048, 2048, 1];
const glazing = material => !!material.userData.imShared || (material.transparent && material.roughness < .18);

// Only an exposed cut gets a chipped lip. Keeping these separate prevents
// edges from one skin showing through the glazing of an intact facade.
function makeRim(pieces, cells, center) {
  const verts = [], colors = [];
  function tri(a,b,c,tint) {
    verts.push(a.x,a.y,a.z, b.x,b.y,b.z, c.x,c.y,c.z);
    for (let i=0;i<3;i++) colors.push(tint,tint*.84,tint*.71);
  }
  for (const p of pieces) {
    if (p.broken || !p.edges) continue;
    for (const { key, a, b, inside } of p.edges) {
      if (!cells.get(key)?.broken) continue;
      const outward = inside.clone().cross(b.clone().sub(a)).normalize();
      const n = Math.ceil(a.distanceTo(b) / .28);
      // Opposite faces of thin cladding must not protrude over a window.
      const inward = inside.dot(center.clone().sub(a)) > 0;
      const ledge = inward && Math.abs(inside.y) < .12 && Math.abs(outward.y) > .9 && a.y > 2.2;
      let start, lip, back, inner;
      for (let k=0; k<=n; k++) {
        const v = a.clone().lerp(b,k/n);
        // A stable edge profile avoids reshuffling old holes on a new hit.
        const grain = Math.abs(Math.sin(v.x*52.17+v.y*19.31+v.z*41.65));
        const edge = v.clone().addScaledVector(outward,-.07-grain*.22).addScaledVector(inside,-.012);
        const tip = v.clone().addScaledVector(outward,.012+grain**3*.26).addScaledVector(inside,.035+grain*.13);
        const end = v.clone().addScaledVector(inside,inward ? .37+grain*.21 : .11+grain*.045);
        const slab = ledge && v.clone().addScaledVector(inside,1.26+grain*.28)
          .addScaledVector(outward,-.18-grain*.18);
        if (k) {
          if (ledge) {
            tri(back,end,slab,.055+grain*.026);
            tri(back,slab,inner,.038);
          }
          tri(start,edge,tip,.039+grain*.057);
          tri(start,tip,lip,.068+grain*.08);
          tri(lip,tip,end,.17+grain*.15);
          tri(lip,end,back,.084+grain*.11);
        }
        start=edge; lip=tip; back=end; inner=slab;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

// Cut large wall and roof triangles at the same planes as the adjacent
// windows. Interpolate UVs and baked vertex colours at each new seam.
function split(poly, axis, size, emit) {
  if (axis === 3) return emit(poly);
  const step = axis === 1 ? floorStep : size;
  let min = Infinity, max = -Infinity;
  for (const v of poly) {
    min = Math.min(min, v[axis]);
    max = Math.max(max, v[axis]);
  }
  const plane = (Math.floor((min + 1e-5) / step) + 1) * step;
  if (plane >= max - 1e-5) return split(poly, axis + 1, size, emit);
  const left = [], right = [];
  let prev = poly.at(-1);
  for (const v of poly) {
    if ((prev[axis] < plane && v[axis] > plane) || (prev[axis] > plane && v[axis] < plane)) {
      const f = (plane - prev[axis]) / (v[axis] - prev[axis]);
      const cut = prev.map((n, i) => n + f * (v[i] - n));
      left.push(cut);
      right.push(cut);
    }
    if (v[axis] <= plane) left.push(v);
    if (v[axis] >= plane) right.push(v);
    prev = v;
  }
  split(left, axis + 1, size, emit);
  split(right, axis, size, emit);
}

// Start on launch and share the cutting work across the flight. Nothing in
// the live building is changed until contact. A close hit finishes immediately.
export function prepareFracture(building, terrain, random = Math.random) {
  const work = cut(building, terrain, random);
  let result;
  return (budget = Infinity) => {
    const end = performance.now() + budget;
    while (!result && performance.now() < end) result = work.next().value;
    return result;
  };
}

function* cut(building, terrain, random) {
  const size = THREE.MathUtils.clamp(building.bounds.max.y * .2, 2.2, 3.45);
  const cells = new Map(), batches = new Map();
  const lining = new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide,
  });
  const inset = new THREE.Vector3();
  let batch, thick, shell, vertexCount = 0;
  function cellAt(x,y,z) {
    const key = (Math.floor(x/size) * 64 + Math.floor(y/floorStep)) * 2048 + Math.floor(z/size);
    let cell = cells.get(key);
    if (!cell) {
      cell = { key, bounds: new THREE.Box3(), spans: [], details: [], broken: false };
      cells.set(key, cell);
    }
    return cell;
  }
  function emit(poly) {
    let x = 0, y = 0, z = 0;
    for (const v of poly) { x += v[0]; y += v[1]; z += v[2]; }
    const n = poly.length;
    const cell = cellAt(x/n, y/n, z/n);
    vertexCount += (n-2)*3;
    let group = batch.get(cell);
    if (!group) batch.set(cell, group = []);
    for (const v of poly) cell.bounds.expandByPoint(point.fromArray(v, 3));
    if (shell) {
      group.shell ??= [];
      group.shell.push(group.length, (n-2)*3);
    }
    for (let j = 2; j < n; j++) group.push(poly[0], poly[j - 1], poly[j]);
    if (!thick) return;
    cell.solid = true;
    // A breached exterior can expose a raised ground-floor slab. Keep
    // its actual clipped footprint so the player can step onto the part
    // that remains without walking on a removed section.
    const level = poly[0][4];
    if (shell && inset.y < -.99999 && level > .1 && level <= .8) {
      cell.slabs ??= [];
      cell.slabs.push({level, polygon:poly.map(v=>[v[3],-v[5]])});
    }
    // Store the matching grid neighbour for every cut in a solid face.
    let a = poly[n - 1];
    for (const b of poly) {
      for (let k = 0; k < 3; k++) {
        const d = a[k] / (k === 1 ? floorStep : size);
        if (Math.abs(a[k]-b[k]) > 1e-5 || Math.abs(d-Math.round(d)) > 1e-5) continue;
        const step = Math.sign(a[k] - [x,y,z][k]/n);
        if (step) {
          cell.edges ??= [];
          cell.edges.push({key:cell.key+step*axisKeys[k],
            a:new THREE.Vector3().fromArray(a,3), b:new THREE.Vector3().fromArray(b,3), inside:inset.clone()});
        }
        break;
      }
      a = b;
    }
  }
  const point = new THREE.Vector3(), dims = point.clone();
  const details = [];
  const tintColor = new THREE.Color();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  for (const part of building.parts) {
    const { mesh } = part;
    const { uv, color } = mesh.geometry.attributes;
    const tint = mesh.structureSource?.cols ?? mesh.instanceColor?.array;
    const material = mesh.material;
    if (!batches.has(material)) batches.set(material, new Map());
    batch = batches.get(material);
    function vertex(p, i, instance) {
      // Slightly oblique vertical fractures, with horizontal floor joints.
      return [p.x + p.y * .21, p.y - p.x * .074 + p.z * .063, p.z - p.y * .15, p.x, p.y, p.z,
        uv?.getX(i) ?? 0, uv?.getY(i) ?? 0,
        color?.getX(i) ?? tint?.[instance * 3] ?? 1,
        color?.getY(i) ?? tint?.[instance * 3 + 1] ?? 1,
        color?.getZ(i) ?? tint?.[instance * 3 + 2] ?? 1];
    }
    // Windows, rails and AC units can travel intact. Only cut the long
    // beams that actually span multiple bays. Reuse the prototype geometry.
    let copies;
    function keepInstance(i, matrix, box) {
      box.getSize(dims);
      if (dims.x > size || dims.z > size || dims.y > 3.7) return false;
      if (!copies) {
        copies = new THREE.InstancedMesh(mesh.geometry, material, part.count);
        copies.count = 0;
        copies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        copies.castShadow = mesh.castShadow;
        copies.receiveShadow = true;
        details.push(copies);
      }
      box.getCenter(point);
      const cell = cellAt(point.x + .21*point.y, point.y - point.x*.074 + point.z*.063, point.z - .15*point.y);
      cell.bounds.union(box);
      const slot = copies.count++;
      copies.setMatrixAt(slot, matrix);
      if (tint) copies.setColorAt(slot, tintColor.fromArray(tint,i*3));
      cell.details.push({copies,slot,bounds:box.clone()});
      return true;
    }
    function cutFace(a, b, c, i, j, k, instance) {
      inset.crossVectors(ab.subVectors(b,a), ac.subVectors(c,a));
      thick = !material.transparent && !glazing(material) && inset.lengthSq() > 36;
      shell = thick && inset.lengthSq() > 48*48 && material.side === THREE.FrontSide;
      if (thick) inset.normalize().negate();
      split([vertex(a, i, instance), vertex(b, j, instance), vertex(c, k, instance)], 0, size, emit);
    }
    const limit = mesh.isInstancedMesh ? 128 : 3 * 256;
    let offset = 0;
    while (visitFaces(part, cutFace, null, keepInstance, offset, limit)) {
      offset += limit;
      yield;
    }
    yield;
  }

  const geometry = new THREE.BufferGeometry();
  const backFaces = [];
  const materials = [], positions = new Float32Array(vertexCount*3);
  const uvs = new Float32Array(vertexCount*2), colors = new Float32Array(vertexCount*3);
  let cursor = 0, checkpoint = 0;
  for (const [material, groups] of batches) {
    const first = cursor;
    for (const [cell, vertices] of groups) {
      const lo = cursor * 3, hi = (cursor + vertices.length) * 3;
      cell.spans.push({ lo, hi, material });
      const shell = vertices.shell;
      if (shell) for (let i=0;i<shell.length;i+=2) {
        for (let j=0;j<shell[i+1];j++) backFaces.push(cursor+shell[i]+j);
      }
      for (const v of vertices) {
        const at = cursor*3;
        positions[at] = v[3]; positions[at+1] = v[4]; positions[at+2] = v[5];
        uvs[2*cursor] = v[6]; uvs[2*cursor+1] = v[7];
        colors[at] = v[8]; colors[at+1] = v[9]; colors[at+2] = v[10];
        cursor++;
      }
      if (cursor - checkpoint > 8192) {
        checkpoint = cursor;
        yield;
      }
    }
    groups.clear();
    if (cursor === first) continue;
    geometry.addGroup(first, cursor - first, materials.length);
    materials.push(material);
    yield;
  }
  const pos = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Non-indexed faces share a flat normal at all three corners. Splitting
  // this pass also keeps a large roof from monopolising a render frame.
  const normals = new Float32Array(positions.length);
  for (let start = 0; start < positions.length; start += 9 * 2048) {
    const end = Math.min(start + 9 * 2048, positions.length);
    for (let i = start; i < end; i += 9) {
      point.fromArray(positions, i);
      ab.fromArray(positions, i+3).sub(point);
      ac.fromArray(positions, i+6).sub(point);
      ab.cross(ac).normalize();
      for (let j = i; j < i+9; j += 3) ab.toArray(normals,j);
    }
    yield;
  }
  const normal = new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('normal', normal);
  const mesh = new THREE.Mesh(geometry, materials);
  geometry.boundingSphere = building.bounds.getBoundingSphere(new THREE.Sphere());
  geometry.boundingSphere.radius += 16;
  mesh.receiveShadow = mesh.castShadow = true;

  // A shell that looks solid from the street can be transparent from
  // inside. Reuse its position and normal buffers for the shadowed reverse
  // faces of large opaque walls and roofs. Windows remain transparent.
  let interior;
  if (backFaces.length) {
    const innerGeometry = new THREE.BufferGeometry();
    innerGeometry.setAttribute('position',pos);
    innerGeometry.setAttribute('normal',normal);
    innerGeometry.setIndex(backFaces);
    innerGeometry.boundingSphere = geometry.boundingSphere;
    interior = new THREE.Mesh(innerGeometry,new THREE.MeshLambertMaterial({
      side:THREE.BackSide, color:new THREE.Color(0x604f46).convertSRGBToLinear(),
      emissive:new THREE.Color(.033,.029,.026),
    }));
    interior.receiveShadow = true;
    mesh.add(interior);
  }
  for (const copy of details) mesh.add(copy);
  const rim = new THREE.Mesh(new THREE.BufferGeometry(),lining);
  rim.castShadow = rim.receiveShadow = true;
  mesh.add(rim);
  const pieces = [...cells.values()];

  const active = [], hits = [], dirty = new Set();
  const inner = new THREE.Matrix4(), world = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0,0,0);
  let intact = pieces.length;
  for (const p of pieces) {
    p.center = p.bounds.getCenter(new THREE.Vector3());
    p.half = p.bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
  }

  // While a building is standing, sight, impacts and body collision all
  // consult the same cells. A falling panel stops blocking the opening.
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  function trace(ray, visit) {
    for (const p of pieces) {
      if (p.broken || !ray.intersectsBox(p.bounds)) continue;
      for (const {lo,hi} of p.spans) {
        for (let i=lo; i<hi; i+=9) {
          visit(a.fromArray(positions,i), b.fromArray(positions,i+3), c.fromArray(positions,i+6));
        }
      }
      for (const {copies,slot,bounds} of p.details) {
        if (ray.intersectsBox(bounds)) visitFaces({mesh:copies,start:slot,count:1}, visit);
      }
    }
  }
  const nearby = createIndex(pieces, ({bounds:{min,max}}) => [min.x,-max.z,max.x,-min.z],1,5);
  function slabHeight(x,y) {
    let ground = 0;
    for (const p of nearby(x,y)) {
      if (p.broken || !p.slabs) continue;
      for (const slab of p.slabs) {
        if (slab.level > ground && pointInPoly2D(x,y,slab.polygon)) ground = slab.level;
      }
    }
    return ground;
  }
  const probe = new THREE.Box3(), face = new THREE.Triangle();
  function isOpen(x,y,z,h,r) {
    probe.min.set(x-r,z,-y-r);
    probe.max.set(x+r,z+h,-y+r);
    for (const p of nearby(x,y,r)) {
      if (p.broken || !probe.intersectsBox(p.bounds)) continue;
      for (const {lo,hi} of p.spans) {
        for (let i=lo; i<hi; i+=9) {
          face.a.fromArray(positions,i);
          face.b.fromArray(positions,i+3);
          face.c.fromArray(positions,i+6);
          if (h > 1 && p.slabs && face.a.y === face.b.y && face.a.y === face.c.y &&
              p.slabs.some(s=>Math.abs(s.level-face.a.y)<.001)) continue;
          if (probe.intersectsTriangle(face)) return false;
        }
      }
      for (const detail of p.details) if (probe.intersectsBox(detail.bounds)) return false;
    }
    return true;
  }

  function detach(p, impact, loose, shatter) {
    p.broken = true;
    intact--;
    active.push(p);
    // Glazing shatters into separate slivers instead of falling as part
    // of a concrete slab. Retain the frames and equipment on the slab.
    let glass = false;
    p.spans = p.spans.filter(({lo,hi,material}) => {
      if (!glazing(material)) return true;
      positions.fill(0,lo,hi);
      glass = true;
      return false;
    });
    p.details = p.details.filter(({copies,slot}) => {
      if (!glazing(copies.material)) return true;
      copies.setMatrixAt(slot,hidden);
      dirty.add(copies);
      glass = true;
      return false;
    });
    // Only cells in motion need a second copy of their rest pose.
    for (const span of p.spans) {
      span.rest = positions.slice(span.lo,span.hi);
      span.normals = normals.slice(span.lo,span.hi);
    }
    const {center} = p;
    for (const detail of p.details) {
      const rest = detail.rest = new THREE.Matrix4();
      detail.copies.getMatrixAt(detail.slot,rest);
      rest.elements[12] -= center.x;
      rest.elements[13] -= center.y;
      rest.elements[14] -= center.z;
    }
    const delta = center.clone().sub(impact);
    const distance = delta.length();
    const burst = loose ? .06 : Math.exp(-distance / 3.65);
    p.time = -(loose ? .31 + random() * .36 : distance * .032 + random() * .07);
    p.spin = new THREE.Vector3(random() - .5, (random() - .5) * .54, random() - .5)
      .multiplyScalar(1.2 + random() * .9 + burst * 5);
    p.velocity = delta.normalize().multiplyScalar(loose ? -1.1 : 6.5 * burst);
    p.velocity.x += (random() - .5) * 2.2;
    p.velocity.z += (random() - .5) * 2.2;
    p.velocity.y = 3.8 * burst - .55;
    if (glass) shatter?.(p.center,p.velocity);
  }

  function breakAt(point,shatter) {
    const affected = [], neighbours = new Set();
    for (const p of pieces) {
      if (p.broken) continue;
      const gap = p.bounds.distanceToPoint(point);
      if (gap < 1.32 || (gap < 2.95 && p.center.distanceTo(point) < 3.84)) {
        affected.push(p);
        for (const offset of [2048, -1, 1, -64*2048, 64*2048]) neighbours.add(p.key + offset);
      }
    }
    if (!affected.length) return false;
    hits.push(point.clone());
    for (const p of affected) detach(p,point,false,shatter);
    // One bounded pass drops unsupported frames, ledges and trim. Never
    // propagate from one remote bay or storey to the next.
    for (const key of neighbours) {
      const p = cells.get(key);
      if (!p || p.broken || p.solid || p.center.distanceTo(point) > 5.8) continue;
      const supported = [-2048, -1, 1, -64*2048, 64*2048].some(offset => {
        const other = cells.get(key + offset);
        return other?.solid && !other.broken;
      });
      if (!supported) detach(p,point,true,shatter);
    }
    rim.geometry.dispose();
    rim.geometry = makeRim(pieces,cells,geometry.boundingSphere.center);
    return true;
  }

  const rotation = new THREE.Euler(), transform = new THREE.Matrix4(), shift = new THREE.Vector3();
  function update(dt, land) {
    if (!active.length) return false;
    for (let n = active.length - 1; n >= 0; n--) {
      const p = active[n];
      const t = p.time += dt;
      if (t <= 0) continue;
      for (const {copies} of p.details) dirty.add(copies);
      const { center, spin, velocity } = p;
      shift.copy(center).addScaledVector(velocity, t);
      shift.y -= 4.905 * t * t;
      transform.makeRotationFromEuler(rotation.set(spin.x * t, spin.y * t, spin.z * t));
      // The pile can grow while an upper floor is still in the air.
      const floor = terrain(shift.x, -shift.z) + .08;
      // On contact, hand the fractured panel over to the rubble simulation.
      const m = transform.elements;
      const halfHeight = Math.abs(m[1])*p.half.x + Math.abs(m[5])*p.half.y + Math.abs(m[9])*p.half.z;
      if (shift.y - halfHeight <= floor && velocity.y < 9.81 * t) {
        active[n] = active.at(-1);
        active.pop();
        shift.y = floor;
        if (p.spans.length || p.details.length) land(shift, p.bounds, velocity, 9.81 * t - velocity.y);
        for (const {lo,hi} of p.spans) pos.array.fill(0, lo, hi);
        for (const {copies,slot} of p.details) copies.setMatrixAt(slot,hidden);
        p.spans.length = p.details.length = 0;
        continue;
      }
      if (p.details.length) {
        world.copy(transform).setPosition(shift);
        for (const {copies,slot,rest} of p.details) copies.setMatrixAt(slot,inner.multiplyMatrices(world,rest));
      }
      // One affine transform per panel. Inner loops touch only the buffers
      // of moving faces, including those of the newly exposed side walls.
      const tx = shift.x - (m[0]*center.x + m[4]*center.y + m[8]*center.z);
      const ty = shift.y - (m[1]*center.x + m[5]*center.y + m[9]*center.z);
      const tz = shift.z - (m[2]*center.x + m[6]*center.y + m[10]*center.z);
      const dst = pos.array, dstN = normal.array;
      for (const {lo, hi, rest, normals} of p.spans) {
        for (let i = lo; i < hi; i += 3) {
          const j = i - lo;
          const x = rest[j], y = rest[j+1], z = rest[j+2];
          dst[i]   = tx + m[0]*x + m[4]*y + m[8]*z;
          dst[i+1] = ty + m[1]*x + m[5]*y + m[9]*z;
          dst[i+2] = tz + m[2]*x + m[6]*y + m[10]*z;
          const nx = normals[j], ny = normals[j+1], nz = normals[j+2];
          dstN[i]   = m[0]*nx + m[4]*ny + m[8]*nz;
          dstN[i+1] = m[1]*nx + m[5]*ny + m[9]*nz;
          dstN[i+2] = m[2]*nx + m[6]*ny + m[10]*nz;
        }
      }
    }
    for (const copy of dirty) copy.instanceMatrix.needsUpdate = true;
    dirty.clear();
    pos.needsUpdate = normal.needsUpdate = true;
    return active.length > 0;
  }
  function dispose() {
    mesh.removeFromParent();
    geometry.dispose();
    for (const copy of details) copy.dispose();
    rim.geometry.dispose();
    interior?.geometry.dispose();
    interior?.material.dispose();
    lining.dispose();
  }
  return { mesh, rim, pieces, hits, trace, isOpen, slabHeight, breakAt, update, dispose,
    get intact() { return intact; },
    get falling() { return active.length; },
  };
}
