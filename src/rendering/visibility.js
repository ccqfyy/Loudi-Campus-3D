import { createStaticCells } from './staticCells.js';
import * as THREE from 'three';

// A far crown uses three intersecting leaf cards. Keep the species material,
// instance tint and parent visibility so winter and fallen trees stay in sync.
function createFarCrown(source) {
  const geometry = source.geometry;
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const center = geometry.boundingBox.getCenter(new THREE.Vector3());
  const positions = [], normals = [], uvs = [], colors = [];
  const width = Math.max(size.x, size.z) * .92;
  const vertex = new THREE.Vector3();
  for (let card = 0; card < 3; card++) {
    const angle = card * Math.PI / 3;
    for (const corner of [0, 1, 2, 2, 1, 3]) {
      const u = corner & 1, v = corner >> 1;
      const radius = (u - .5) * width;
      vertex.set(radius * Math.cos(angle), (v - .5) * size.y, radius * Math.sin(angle));
      positions.push(center.x + vertex.x, center.y + vertex.y, center.z + vertex.z);
      vertex.normalize();
      normals.push(vertex.x, vertex.y, vertex.z);
      uvs.push(u, v);
      const shade = v ? 1 : .73;
      colors.push(shade, shade, shade);
    }
  }
  const cards = new THREE.BufferGeometry();
  for (const [name, data] of Object.entries({ position: positions, normal: normals, color: colors, uv: uvs })) {
    cards.setAttribute(name, new THREE.Float32BufferAttribute(data, name === 'uv' ? 2 : 3));
  }
  return createFarInstances(source, cards, source.count);
}

function createFarInstances(source, geometry, capacity) {
  const far = new THREE.InstancedMesh(geometry, source.material, capacity);
  if (source.instanceColor) {
    far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity), 3);
    far.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  far.receiveShadow = source.receiveShadow;
  far.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  far.count = 0;
  far.frustumCulled = false;
  source.add(far);
  return far;
}

function upload(attribute, count) {
  if (!count) return;
  attribute.updateRange.count = count * attribute.itemSize;
  attribute.needsUpdate = true;
}

function swapInstances({ array, itemSize }, a, b) {
  for (let i = a * itemSize, j = b * itemSize; i < (a + 1) * itemSize; i++, j++) {
    const value = array[i];
    array[i] = array[j];
    array[j] = value;
  }
}

// The forest and street props have world-space transforms. Keep visible
// instances at the front of their own buffers, without copying the full set.
function createInstanceStream(mesh, parts) {
  const { instanceMatrix, instanceColor, geometry, count } = mesh;
  instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  instanceColor?.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4(), projection = new THREE.Matrix4();
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  const position = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const maxMove = 3, maxTurn = .04, minDot = Math.cos(maxTurn / 2);
  geometry.computeBoundingSphere();
  let maxScale = 0;
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, matrix);
    maxScale = Math.max(maxScale, matrix.getMaxScaleOnAxis());
  }
  const radius = maxScale * (geometry.boundingSphere.radius + geometry.boundingSphere.center.length());
  let previousRevision = -1;

  return (view, low, revision) => {
    // Higher tiers also draw shadows from off-screen props.
    if (parts && !low) {
      if (mesh.count < count) {
        mesh.count = count;
        upload(instanceMatrix, count);
        if (instanceColor) upload(instanceColor, count);
      }
      previousRevision = -1;
      return;
    }
    if (revision === previousRevision && projection.equals(view.projectionMatrix) &&
        position.distanceToSquared(view.position) < maxMove ** 2 && Math.abs(rotation.dot(view.quaternion)) > minDot) return;
    previousRevision = revision;
    projection.copy(view.projectionMatrix);
    position.copy(view.position);
    rotation.copy(view.quaternion);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(projection, view.matrixWorldInverse));
    let visible = 0, swapped = false;
    for (let i = 0; i < count; i++) {
      sphere.center.fromArray(instanceMatrix.array, i * 16 + 12);
      const distance = position.distanceTo(sphere.center);
      // Cover movement and camera roll until the next update. Also keep the
      // rear camera's entire range plus room for the chase camera and props.
      sphere.radius = radius + maxMove + maxTurn * distance;
      if (distance > (parts ? 72 : 120) && !frustum.intersectsSphere(sphere)) continue;
      if (i !== visible) {
        swapInstances(instanceMatrix, i, visible);
        if (instanceColor) swapInstances(instanceColor, i, visible);
        if (parts) {
          // Collisions write to part.i, including while a prop is tumbling.
          const displaced = parts[visible];
          parts[visible] = parts[i];
          parts[i] = displaced;
          if (parts[visible]) parts[visible].i = visible;
          if (displaced) displaced.i = i;
        }
        swapped = true;
      }
      visible++;
    }
    if (swapped || visible > mesh.count) {
      upload(instanceMatrix, visible);
      if (instanceColor) upload(instanceColor, visible);
    }
    mesh.count = visible;
  };
}

export function createVisibility({
    scene, camera, filmTier, M, worldGrp, crash12, bldGrp, vegGrp, camTreeObstacles,
    syncParkedVehicleInstances, batchedStaticGrp,
  }, runtime) {
  // The last two faces of a unit box are its front and back panels.
  // Keep their UVs, normals and depth, skipping the four thin edge strips.
  const panel = new THREE.BoxGeometry();
  panel.setDrawRange(24, 12);
  const trunkGroups = [];
  const groups=[], v=new THREE.Vector3(), f=new THREE.Vector3();
  const thinTrunk=new THREE.CylinderGeometry(.075,.20,5.4,5,1,true).translate(0,2.7,0);
  const fx=new THREE.InstancedMesh(thinTrunk,M.bark,camTreeObstacles.length+10);
  fx.frustumCulled=false; fx.count=0; scene.add(fx);
  const leafSet=new Set([M.camphorLeaf,M.cherryLeaf,M.osmanthusLeaf,M.ginkgoLeaf,M.metasequoiaLeaf]);
  const streams = [];
  const partsByMesh = new Map();
  for (const item of crash12.catalog ?? []) {
    for (const part of item.parts) {
      const mesh = part.obj;
      if (!mesh.userData.loose12 || mesh.count < 32 || mesh.material.transparent) continue;
      if (mesh.parent !== scene && mesh.parent !== bldGrp && mesh.parent !== vegGrp && mesh.parent !== worldGrp) continue;
      if (!partsByMesh.has(mesh)) partsByMesh.set(mesh, new Array(mesh.count));
      partsByMesh.get(mesh)[part.i] = part;
    }
  }
  for (const [mesh, parts] of partsByMesh) streams.push(createInstanceStream(mesh, parts));
  const gather=o=>{
    if(!o.isInstancedMesh||o.count<10||o.userData.loose12)return;
    if(o.userData.horizon){
      const stream = createInstanceStream(o);
      const normal = o.geometry, simple = new THREE.OctahedronGeometry(1);
      simple.computeBoundingSphere();
      streams.push((view, low, revision) => {
        o.geometry = low ? simple : normal;
        stream(view, low, revision);
      });
      return;
    }
    const bark=o.material===M.bark, leaf=leafSet.has(o.material);
    const detail=o.material===M.darkMetal && o.count>1000||o.userData.buildingKit6;
    const block = o.facadePanels || (o.geometry.type === 'BoxGeometry' && o.count >= 450);
    if(!bark&&!leaf&&!detail&&!block)return;
    const raw=o.instanceMatrix.array.slice(), cols=o.instanceColor?.array.slice(), cells=new Map();
    const size = bark || leaf ? 16 : 32;
    for(let i=0;i<o.count;i++){
      const x=raw[i*16+12], z=raw[i*16+14];
      const u=Math.floor(x/size)*size+size/2, w=Math.floor(z/size)*size+size/2;
      const k=u+','+w;
      if(!cells.has(k))cells.set(k,{x:u,z:w,idx:[]});
      cells.get(k).idx.push(i);
    }
    if (o.structureOwners) o.structureSource = { raw, cols };
    o.userData.streaming12=true;
    const group = {o,bark,leaf,detail,raw,cols,cells:[...cells.values()]};
    groups.push(group);
    if (bark) trunkGroups.push(group);
    o.frustumCulled=false;
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if(o.instanceColor)o.instanceColor.setUsage(THREE.DynamicDrawUsage);
  };
  [bldGrp,vegGrp,batchedStaticGrp,worldGrp].forEach(root=>root.traverse(gather));
  // Attach after traversal so the new instances are never gathered again.
  for (const group of groups) {
    const { o } = group;
    if (group.leaf && group.cols) group.far = createFarCrown(o);
    if (o.facadePanels) {
      const capacity = o.facadePanels.reduce((sum, flag) => sum + flag, 0);
      group.far = createFarInstances(o, panel, capacity);
    }
  }
  const streamFaces = createStaticCells(batchedStaticGrp.children, runtime.renderer);

  const prev=new THREE.Vector3(1e4,1e4,1e4),dir=new THREE.Vector3();
  let structureRevision = 0;
  let rev12=-1,quality='',aspect=0,previousFov9=0;
  return function(view=camera){
    const p=view.position;
    view.getWorldDirection(f);
    for (const stream of streams) stream(view, runtime.currentQuality === 'low', crash12.revision);
    const changed = structureRevision !== (runtime.structures?.revision ?? 0);
    structureRevision = runtime.structures?.revision ?? 0;
    if(!changed&&rev12===crash12.revision&&prev.distanceToSquared(p)<12 && dir.dot(f)>.994 && quality===runtime.currentQuality && view.aspect===aspect&&Math.abs(previousFov9-view.fov)<1.5)return;
    const force = rev12 !== crash12.revision || quality !== runtime.currentQuality;
    rev12=crash12.revision;previousFov9=view.fov;
    prev.copy(p);dir.copy(f);quality=runtime.currentQuality;aspect=view.aspect;
    const low=quality==='low', high=filmTier(quality);
    const spread=Math.min(1.48,Math.atan(Math.tan(view.fov*Math.PI/360)*Math.hypot(1,aspect))+.21);
    const cos = Math.cos(spread), rear = low ? 31 : high ? 65 : 48;
    syncParkedVehicleInstances(p, f, cos);
    streamFaces(p, f, cos, low ? 12 : high ? 78 : 54, low);
    const elevation = Math.min(420, Math.max(0, p.y - 42) * 1.65);
    const facadeRange = low ? 76 : high ? 265 : 145;
    const crownRange = (low ? 55 : high ? 235 : 145) + Math.max(0, p.y - 36);
    let rebuildTrunks = false;
    for(const g of groups){
      const {o,bark,leaf,detail,raw,cols}=g;
      const maxD=detail?(low?74:high?231:157):(bark||leaf?(low?225:high?485:370):(low?216:high?590:464));
      const arr=o.instanceMatrix.array, ca=o.instanceColor?.array;
      let n=0, farCount=0;
      const far = g.far;

      // Skip buffer copies and uploads if the same cells and LODs are still
      // visible. Trunks share one far buffer and must be packed together.
      let dirty = force || (changed && !!o.structureOwners);
      for (const cell of g.cells) {
        v.set(cell.x-p.x,6-p.y,cell.z-p.z);
        const dist=v.length();
        const visible = dist <= maxD + elevation && v.dot(f) >= dist * cos - rear;
        // A small hysteresis band avoids swapping geometry at every step.
        const margin = cell.level === 2 ? -4 : 4;
        const simplify = bark ? dist > (low ? 34 : high ? 133 : 82) + margin
          : leaf ? far && dist > crownRange + margin
          : far && p.y < 45 && dist > facadeRange + margin;
        const level = !visible ? 0 : simplify ? 2 : 1;
        if (level !== cell.level) dirty = true;
        cell.level = level;
      }
      if (!dirty) continue;
      if (bark) rebuildTrunks = true;
      for (const cell of g.cells) {
        if (!cell.level) continue;
        if (bark && cell.level === 2) continue;
        const distant = far && cell.level === 2;
        for(const i of cell.idx){
          if(o.userData.felled12?.has(i) || o.structureOwners?.[i]?.fracture)continue;
          const proxy = distant && (leaf || o.facadePanels[i]);
          const slot = proxy ? farCount++ : n++;
          const dst = proxy ? far.instanceMatrix.array : arr;
          const color = proxy ? far.instanceColor?.array : ca;
          for(let j=0;j<16;j++)dst[slot*16+j]=raw[i*16+j];
          if(cols)for(let j=0;j<3;j++)color[slot*3+j]=cols[i*3+j];
        }
      }
      if (far) {
        far.count = farCount;
        upload(far.instanceMatrix, farCount);
        if (far.instanceColor) upload(far.instanceColor, farCount);
      }
      o.count=n;
      upload(o.instanceMatrix, n);
      if (ca) upload(o.instanceColor, n);
    }
    if (!rebuildTrunks) return;
    let cursor = 0;
    for (const { cells, raw, o } of trunkGroups) {
      for (const cell of cells) {
        if (cell.level !== 2) continue;
        for (const i of cell.idx) {
          if (o.userData.felled12?.has(i)) continue;
          for (let j = 0; j < 16; j++) fx.instanceMatrix.array[cursor++] = raw[16*i+j];
        }
      }
    }
    fx.count = cursor / 16;
    upload(fx.instanceMatrix, fx.count);
  };
}
