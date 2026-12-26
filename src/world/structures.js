import * as THREE from 'three';

// The renderer batches by material, not by building. Retain spans, never a
// second copy of the entire campus. Offsets refer to vertices before culling.
export function trackSpan(geometry, owner, start, count, first, corners) {
  if (!owner) return;
  const spans = geometry.structureSpans ??= [];
  const last = spans.at(-1);
  if (last?.owner === owner && last.start + last.count === start) {
    last.count += count;
    last.corners += corners;
  } else spans.push({ owner, start, count, first, corners });
}

// Instance order changes every time the camera crosses a streaming cell.
// Associate the original transforms with buildings before that first shuffle.
export function trackInstances(mesh, sources) {
  const owners = sources.map(source => source.structure);
  if (!owners.some(Boolean)) return;
  mesh.userData.noBatch = true;
  mesh.structureOwners = owners;
}

export function createStructures(bldGrp, colliders, batcher, footprints = []) {
  const buildings = new Map();
  const batches = Object.values(batcher.lists);
  function begin(id = 'block-' + buildings.size) {
    if (!buildings.has(id)) buildings.set(id, {
      id, bounds: new THREE.Box3(), parts: [], boxes: [], lights: [], fracture: null, destroyed: false,
    });
    const owner = buildings.get(id);
    const start = bldGrp.children.length, boxStart = colliders.length, mapStart = footprints.length;
    const offsets = batches.map(list => list.length);
    return () => {
      for (let i = start; i < bldGrp.children.length; i++) {
        bldGrp.children[i].traverse(node => {
          if (node.isMesh && !node.userData.loose12) node.structure = owner;
          if (node.isLight) owner.lights.push(node);
        });
      }
      for (let i = boxStart; i < colliders.length; i++) {
        const box = colliders[i];
        if (!box.loose12) owner.boxes.push({ box, height: box.maxZ });
      }
      for (let i = mapStart; i < footprints.length; i++) footprints[i].structureId = id;
      batches.forEach((list, i) => {
        for (let j = offsets[i]; j < list.length; j++) list[j].structure = owner;
      });
      return owner;
    };
  }

  function build(id, builder, context) {
    const end = begin(id);
    const result = builder(context);
    end();
    return result;
  }

  function bind(batched) {
    const p = new THREE.Vector3();
    for (const root of [bldGrp, batched]) {
      root.updateMatrixWorld(true);
      root.traverse(mesh => {
        if (!mesh.isMesh) return;
        const g = mesh.geometry;
        if (mesh.structureOwners) {
          const matrix = new THREE.Matrix4(), bounds = new THREE.Box3();
          if (!g.boundingBox) g.computeBoundingBox();
          let last;
          mesh.structureOwners.forEach((owner, i) => {
            if (!owner) return;
            mesh.getMatrixAt(i, matrix);
            owner.bounds.union(bounds.copy(g.boundingBox).applyMatrix4(matrix));
            if (last?.owner === owner && last.start + last.count === i) last.count++;
            else {
              last = { owner, mesh, start: i, count: 1 };
              owner.parts.push(last);
            }
          });
        } else if (mesh.structure) {
          const owner = mesh.structure;
          owner.parts.push({ mesh, direct: true });
          owner.bounds.expandByObject(mesh);
        } else if (g.structureSpans) {
          for (const span of g.structureSpans) {
            const { owner, start, count, first, corners } = span;
            // Static cells will repack the index buffer, leaving positions intact.
            const index = g.index?.array.slice(first, first + corners);
            owner.parts.push({ mesh, start, count, index });
            for (let i = start; i < start + count; i++) {
              owner.bounds.expandByPoint(p.fromBufferAttribute(g.attributes.position, i));
            }
          }
          delete g.structureSpans;
        }
      });
    }
  }

  // Swap the batched surfaces once. Later impacts change only the replacement
  // mesh, keeping the original spatial index and the other owners intact.
  function setFracture(owner, fracture) {
    const value = !!fracture;
    const swap = !!owner.fracture !== value;
    owner.fracture = fracture;
    owner.destroyed = fracture?.intact === 0;
    for (const { box, height } of owner.boxes) {
      box.maxZ = owner.destroyed ? -Infinity : height;
      if (fracture) box.isOpen = fracture.isOpen;
      else delete box.isOpen;
    }
    for (const light of owner.lights) {
      if (swap && value) light.structureVisible = light.visible;
      light.visible = !owner.destroyed && light.structureVisible !== false;
    }
    api.revision++;
    if (!swap) return;
    for (const part of owner.parts) {
      const { mesh, start, count, direct } = part;
      if (direct) {
        if (value) part.visible = mesh.visible;
        mesh.visible = !value && part.visible;
      } else if (!mesh.structureSource) {
        const attr = mesh.isInstancedMesh ? mesh.instanceMatrix : mesh.geometry.attributes.position;
        const slice = attr.array.subarray(start * attr.itemSize, (start + count) * attr.itemSize);
        if (value) {
          part.backup = slice.slice();
          slice.fill(0); // degenerate triangles cannot cast shadows or reappear on a cell refresh
          if (mesh.isInstancedMesh) for (let i = 15; i < slice.length; i += 16) slice[i] = 1;
        } else {
          slice.set(part.backup);
          delete part.backup;
        }
        attr.needsUpdate = true;
      }
    }
  }
  const api = { begin, build, bind, buildings, setFracture, revision: 0 };
  return api;
}
