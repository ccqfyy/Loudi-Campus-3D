import * as THREE from 'three';

function mergeSolidVertexColored(meshList) {
  const prepared = [];
  let totalVerts = 0;
  for (let i = 0; i < meshList.length; i++) {
    const m = meshList[i];
    const srcGeo = m.geometry;
    if (!srcGeo || !srcGeo.attributes || !srcGeo.attributes.position) continue;
    const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
    g.applyMatrix4(m.matrixWorld);
    if (m.matrixWorld.determinant() < 0) {
      const posArr = g.attributes.position.array;
      for (let v = 0; v < g.attributes.position.count; v += 3) {
        for (let k = 0; k < 3; k++) {
          const a = (v + 1) * 3 + k, b = (v + 2) * 3 + k;
          const tp = posArr[a]; posArr[a] = posArr[b]; posArr[b] = tp;
        }
      }
      g.computeVertexNormals();
    } else if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const cnt = g.attributes.position.count;
    const c = m.material.color || new THREE.Color(0xffffff);
    const col = new Float32Array(cnt * 3);
    for (let v = 0; v < cnt; v++) { col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    totalVerts += cnt;
    prepared.push(g);
  }
  if (!totalVerts) return null;
  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);
  let off = 0;
  for (let i = 0; i < prepared.length; i++) {
    const g = prepared[i];
    const cnt = g.attributes.position.count;
    posOut.set(g.attributes.position.array, off * 3);
    normOut.set(g.attributes.normal.array, off * 3);
    colOut.set(g.attributes.color.array, off * 3);
    off += cnt;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(posOut, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normOut, 3));
  merged.setAttribute("color", new THREE.BufferAttribute(colOut, 3));
  merged.computeBoundingSphere();
  return merged;
}

export { mergeSolidVertexColored };

export function mergeBufferGeos(geos) {
  let totalV = 0, totalI = 0;
  geos.forEach(g => {
    totalV += g.attributes.position.count;
    totalI += g.index ? g.index.count : g.attributes.position.count;
  });
  const pos = new Float32Array(totalV * 3);
  const norm = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const idx = new Uint32Array(totalI);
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
