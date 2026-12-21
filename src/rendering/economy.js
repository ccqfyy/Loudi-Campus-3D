import * as THREE from 'three';

// Only replace opaque, static building materials. Animated objects, windows,
// decals, water and the wet road shader keep their gameplay-specific uniforms.
export function createEconomyMaterials(staticGroup, materials) {
  const preserve = new Set([
    materials.asphalt, materials.plazaGranite, materials.glassWin,
    materials.glassLit, materials.glassBlue, materials.winLit, materials.lampBulb,
  ]);
  const variants = new Map();
  const entries = [];
  for (const mesh of staticGroup.children) {
    const source = mesh.material;
    if (!source?.isMeshStandardMaterial || preserve.has(source) || source.transparent ||
        source.alphaTest || source.emissiveMap || source.emissive.getHex() !== 0) continue;
    if (!variants.has(source)) {
      const simple = new THREE.MeshLambertMaterial({
        map: source.map, vertexColors: source.vertexColors, side: source.side,
        polygonOffset: source.polygonOffset, polygonOffsetFactor: source.polygonOffsetFactor,
        polygonOffsetUnits: source.polygonOffsetUnits, depthWrite: source.depthWrite,
        fog: source.fog, flatShading: source.flatShading,
      });
      // Seasonal tint changes must propagate even when the original is inactive.
      simple.color = source.color;
      variants.set(source, simple);
    }
    entries.push({ mesh, source, simple: variants.get(source) });
  }
  return enabled => {
    for (const { mesh, source, simple } of entries) mesh.material = enabled ? simple : source;
  };
}
