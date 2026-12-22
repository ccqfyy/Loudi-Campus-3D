import * as THREE from 'three';

// Helper to build a solid sloped 3D quad-prism strip (top surface + solid retaining walls down to Z=0)
export function addSlopedRampPrism(worldGrp, p0L, p0R, p1L, p1R, matTop, matSide) {
  // Points in Blender (x, y, z) -> Three.js (x, z, -y)
  const toV = p => [p[0], p[2], -p[1]];
  const t0L = toV(p0L), t0R = toV(p0R), t1L = toV(p1L), t1R = toV(p1R);
  const b0L = [p0L[0], 0, -p0L[1]], b0R = [p0R[0], 0, -p0R[1]];
  const b1L = [p1L[0], 0, -p1L[1]], b1R = [p1R[0], 0, -p1R[1]];
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute("position", new THREE.Float32BufferAttribute([...t0L, ...t0R, ...t1R, ...t0L, ...t1R, ...t1L], 3));
  topGeo.setAttribute("uv",new THREE.Float32BufferAttribute([0,0,0,.66,.54,.66,0,0,.54,.66,.54,0],2));
  topGeo.computeVertexNormals();
  const topMesh = new THREE.Mesh(topGeo, matTop);
  topMesh.receiveShadow = true; topMesh.castShadow = true;
  worldGrp.add(topMesh);

  const sidePos = [
    // Left skirt
    ...b0L, ...t0L, ...t1L, ...b0L, ...t1L, ...b1L,
    // Right skirt
    ...b0R, ...t1R, ...t0R, ...b0R, ...b1R, ...t1R,
    // Back skirt
    ...b1L, ...t1L, ...t1R, ...b1L, ...t1R, ...b1R,
    // Front skirt
    ...b0R, ...t0R, ...t0L, ...b0R, ...t0L, ...b0L,
  ];
  const sideGeo = new THREE.BufferGeometry();
  sideGeo.setAttribute("position", new THREE.Float32BufferAttribute(sidePos, 3));
  sideGeo.computeVertexNormals();
  const sideMesh = new THREE.Mesh(sideGeo, matSide);
  sideMesh.receiveShadow = true; sideMesh.castShadow = true;
  worldGrp.add(sideMesh);
}
