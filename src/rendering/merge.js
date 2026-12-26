import { trackSpan } from '../world/structures.js';
import * as THREE from 'three';

export function mergeSolidVertexColored(meshes, indexed = false) {
  return mergeTriangles(meshes, { solid: true, indexed });
}

export function mergeStaticGeometries(meshes, indexed = false) {
  return mergeTriangles(meshes, { solid: false, indexed });
}

// Vehicle models retain their original winding, including mirrored parts.
export function mergeVehicleGeometry(meshes, inverseParent) {
  return mergeTriangles(meshes, { solid: true, indexed: true, vehicle: true, inverseParent });
}

// Keep shared vertices for smooth parts. Flat faces need separate corners.
function mergeTriangles(meshes, { solid, indexed, vehicle = false, inverseParent }) {
  const mirrored = matrix => !vehicle && matrix.determinant() < 0;
  let count = 0, corners = 0;
  let hasColor = solid;
  for (const { geometry, matrixWorld } of meshes) {
    if (!geometry?.attributes?.position) continue;
    const { position, normal, color } = geometry.attributes;
    const length = geometry.index?.count ?? position.count;
    corners += length;
    const share = indexed && normal && position.count < length && !mirrored(matrixWorld);
    count += share ? position.count : length;
    if (color) hasColor = true;
  }
  if (!count) return null;
  const IndexArray = count <= 65535 ? Uint16Array : Uint32Array;
  const outputIndex = count < corners ? new IndexArray(corners) : null;

  const merged = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const normals = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const uvs = solid ? null : new THREE.BufferAttribute(new Float32Array(count * 2), 2);
  const colors = hasColor ? new THREE.BufferAttribute(new Float32Array(count * 3), 3) : null;
  const vector = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const fallback = new THREE.Color(vehicle ? 0x94a3b8 : 0xffffff);
  const relative = new THREE.Matrix4();
  const flip = [0, 1, -1]; // Swap corners B and C, including their UVs and colors.
  let offset = 0, cursor = 0;
  for (const { geometry, matrixWorld, material, structure } of meshes) {
    if (!geometry?.attributes?.position) continue;
    const { position, normal, uv, color } = geometry.attributes;
    const matrix = inverseParent ? relative.multiplyMatrices(inverseParent, matrixWorld) : matrixWorld;
    const reverse = mirrored(matrix);
    const flat = reverse || !normal;
    const indices = geometry.index?.array;
    const size = indices?.length ?? position.count;
    const share = outputIndex && !flat && position.count < size;
    const length = share ? position.count : size;
    trackSpan(merged, structure, offset, length, outputIndex ? cursor : offset, size);
    if (outputIndex) {
      for (let i = 0; i < size; i++) outputIndex[cursor++] = offset + (share ? indices[i] : i);
    }
    if (!flat) normalMatrix.getNormalMatrix(matrix);
    const tint = solid && material?.color || fallback;

    for (let i = 0; i < length; i++) {
      const src = indices && !share ? indices[i] : i;
      const dst = offset + i + (reverse ? flip[i % 3] : 0);
      vector.fromBufferAttribute(position, src).applyMatrix4(matrix).toArray(positions.array, dst * 3);
      if (!flat) vector.fromBufferAttribute(normal, src).applyNormalMatrix(normalMatrix).toArray(normals.array, dst * 3);
      if (uvs && uv) uvs.copyAt(dst, uv, src);
      if (colors) {
        if (!solid && color) colors.copyAt(dst, color, src);
        else colors.setXYZ(dst, tint.r, tint.g, tint.b);
      }
    }
    if (flat) {
      // Compute face normals from the transformed, Float32-rounded positions.
      // subarray shares the output buffers, including the destination normals.
      const start = offset * 3, end = (offset + length) * 3;
      merged.setAttribute('position', new THREE.BufferAttribute(positions.array.subarray(start, end), 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normals.array.subarray(start, end), 3));
      merged.computeVertexNormals();
    }
    offset += length;
  }

  if (outputIndex) merged.setIndex(new THREE.BufferAttribute(outputIndex, 1));
  merged.setAttribute('position', positions);
  merged.setAttribute('normal', normals);
  if (uvs) merged.setAttribute('uv', uvs);
  if (colors) merged.setAttribute('color', colors);
  merged.computeBoundingSphere();
  return merged;
}

export function mergeBufferGeos(geos) {
  let totalV = 0, totalI = 0;
  geos.forEach(g => {
    totalV += g.attributes.position.count;
    totalI += g.index ? g.index.count : g.attributes.position.count;
  });
  const pos = new Float32Array(totalV * 3);
  const norm = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const idx = totalV <= 65535 ? new Uint16Array(totalI) : new Uint32Array(totalI);
  let vOff = 0, iOff = 0;
  geos.forEach(g => {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const u = g.attributes.uv ? g.attributes.uv.array : null;
    const vc = g.attributes.position.count;
    pos.set(p, vOff * 3);
    norm.set(n, vOff * 3);
    if (u) uv.set(u, vOff * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idx[iOff + k] = gi[k] + vOff;
      iOff += gi.length;
    } else {
      for (let k = 0; k < vc; k++) idx[iOff + k] = vOff + k;
      iOff += vc;
    }
    vOff += vc;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
