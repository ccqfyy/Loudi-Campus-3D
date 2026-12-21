import * as THREE from 'three';

// Batch by material first, then update only the index of visible triangles.
// Keep full position buffers for lake reflection extraction and picking.
function partition(position) {
  const groups = new Map();
  const edgeSquared = (a, b) =>
    (position[a] - position[b]) ** 2 +
    (position[a + 1] - position[b + 1]) ** 2 +
    (position[a + 2] - position[b + 2]) ** 2;

  for (let i = 0; i < position.length; i += 9) {
    const x = (position[i] + position[i + 3] + position[i + 6]) / 3;
    const z = (position[i + 2] + position[i + 5] + position[i + 8]) / 3;
    const cx = Math.floor(x / 32) * 32 + 16;
    const cz = Math.floor(z / 32) * 32 + 16;
    // Only cull fine detail at distance. Never cut an elongated wall or
    // road just because its centroid lies beyond the radius of a cell.
    const extent = Math.max(edgeSquared(i, i+3), edgeSquared(i+3, i+6), edgeSquared(i+6, i));
    const range = extent < .25 ? 85 : extent < 2.56 ? 175 : Infinity;
    const key = cx + ',' + cz + ',' + range;
    let cell = groups.get(key);
    if (!cell) {
      cell = {cx, cz, range, radius: 0, indices: []};
      groups.set(key, cell);
    }
    const j = i / 3;
    cell.indices.push(j, j + 1, j + 2);
    for (let t = i; t < i + 9; t += 3) {
      const r2 = (position[t] - cx) ** 2 + (position[t + 1] - 10) ** 2 + (position[t + 2] - cz) ** 2;
      if (r2 > cell.radius ** 2) cell.radius = Math.sqrt(r2);
    }
  }
  return Array.from(groups.values(), cell => {
    cell.indices = Uint32Array.from(cell.indices);
    return cell;
  });
}

export function createStaticCells(meshes, renderer) {
  const pages = [];
  const offset = new THREE.Vector3();
  if (renderer.capabilities.isWebGL2 || renderer.extensions.has('OES_element_index_uint')) {
    for (const mesh of meshes) {
      const g = mesh.geometry;
      const positions = g?.attributes?.position;
      if (mesh.isInstancedMesh || !positions || g.index || positions.count < 9000 || mesh.material.transparent) continue;
      const cells = partition(positions.array);
      const index = new THREE.BufferAttribute(new Uint32Array(positions.count), 1);
      g.setIndex(index.setUsage(THREE.DynamicDrawUsage));
      g.userData.stream5 = true;
      pages.push({g, cells});
    }
  }

  return function update(position, direction, cos, guard, low) {
    // Aerial views keep the full level of detail.
    const cullDetail = low && position.y < 45;
    for (const {g, cells} of pages) {
      let dirty = false;
      for (const cell of cells) {
        offset.set(cell.cx - position.x, 10 - position.y, cell.cz - position.z);
        const distance = offset.length();
        const visible = (!cullDetail || distance < cell.range + cell.radius) &&
          offset.dot(direction) >= distance * cos - guard - cell.radius;
        if (visible !== cell.visible) dirty = true;
        cell.visible = visible;
      }
      if (!dirty) continue;
      let count = 0;
      for (const cell of cells) {
        if (!cell.visible) continue;
        g.index.array.set(cell.indices, count);
        count += cell.indices.length;
      }
      g.setDrawRange(0, count);
      if (count) {
        g.index.updateRange.count = count;
        g.index.needsUpdate = true;
      }
    }
  };
}
