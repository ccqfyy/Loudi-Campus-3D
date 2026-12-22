import * as THREE from 'three';

// Reflections need all faces even when only a few cells are on screen.
// Each cell views a slice of this same array.
const fullIndices = new WeakMap();
export function fullTriangleIndex(geometry) {
  return fullIndices.get(geometry) ?? geometry.index?.array;
}

function partition(position, source, full) {
  const groups = new Map();
  const edgeSquared = (a, b) =>
    (position[a] - position[b]) ** 2 +
    (position[a + 1] - position[b + 1]) ** 2 +
    (position[a + 2] - position[b + 2]) ** 2;

  for (let t = 0; t < full.length; t += 3) {
    const a = source ? source[t] : t;
    const b = source ? source[t + 1] : t + 1;
    const c = source ? source[t + 2] : t + 2;
    const i = 3 * a, j = 3 * b, k = 3 * c;
    const x = (position[i] + position[j] + position[k]) / 3;
    const z = (position[i + 2] + position[j + 2] + position[k + 2]) / 3;
    const cx = Math.floor(x / 32) * 32 + 16;
    const cz = Math.floor(z / 32) * 32 + 16;
    // Only cull fine detail at distance. Never cut an elongated wall or
    // road just because its centroid lies beyond the radius of a cell.
    const extent = Math.max(edgeSquared(i, j), edgeSquared(j, k), edgeSquared(k, i));
    const range = extent < .25 ? 85 : extent < 2.56 ? 175 : Infinity;
    const key = cx + ',' + cz + ',' + range;
    let cell = groups.get(key);
    if (!cell) {
      cell = {cx, cz, range, radius: 0, indices: []};
      groups.set(key, cell);
    }
    cell.indices.push(a, b, c);
    for (const q of [i, j, k]) {
      const r2 = (position[q] - cx) ** 2 + (position[q + 1] - 10) ** 2 + (position[q + 2] - cz) ** 2;
      if (r2 > cell.radius ** 2) cell.radius = Math.sqrt(r2);
    }
  }
  let cursor = 0;
  return Array.from(groups.values(), cell => {
    full.set(cell.indices, cursor);
    cell.indices = full.subarray(cursor, cursor + cell.indices.length);
    cursor += cell.indices.length;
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
      const count = g?.index?.count ?? positions?.count;
      if (mesh.isInstancedMesh || !positions || count < 9000 || mesh.material.transparent) continue;
      const IndexArray = positions.count <= 65535 ? Uint16Array : Uint32Array;
      const full = new IndexArray(count);
      const cells = partition(positions.array, g.index?.array, full);
      fullIndices.set(g, full);
      const index = g.index ?? new THREE.BufferAttribute(new IndexArray(count), 1);
      g.setIndex(index.setUsage(THREE.DynamicDrawUsage));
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
