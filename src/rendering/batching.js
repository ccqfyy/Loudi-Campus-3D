import { mergeSolidVertexColored } from "./merge.js";
import * as THREE from 'three';

export function batchCampus({ scene, M, worldGrp, bldGrp, lotusGrp, vegGrp }) {
  // =========================================================================
  // 静态场景按材质合批优化器 (BufferGeometry Material Batching — Target < 80 Draw Calls)
  // 自动合并 worldGrp / bldGrp / lotusGrp 中同材质的静态建筑墙体、屋顶、路标、台阶、
  // 斜坡、路面标线、护栏与球场网格，保留动态/动画/实例化网格不变并释放旧几何体内存。
  // =========================================================================
  const perfBatchStats = { beforeStaticMeshes: 0, afterBatchedMeshes: 0, mergedBuckets: 0, skippedMeshes: 0 };

  function mergeStaticGeometries(meshList) {
    const prepared = [];
    let totalVerts = 0;
    let hasAnyColor = false;

    for (let i = 0; i < meshList.length; i++) {
      const m = meshList[i];
      const srcGeo = m.geometry;
      if (!srcGeo || !srcGeo.attributes || !srcGeo.attributes.position) continue;
      const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
      g.applyMatrix4(m.matrixWorld);
      // Fix triangle winding if mirrored transform (negative determinant)
      if (m.matrixWorld.determinant() < 0) {
        const posArr = g.attributes.position.array;
        const normArr = g.attributes.normal ? g.attributes.normal.array : null;
        const uvArr = g.attributes.uv ? g.attributes.uv.array : null;
        const colArr = g.attributes.color ? g.attributes.color.array : null;
        for (let v = 0; v < g.attributes.position.count; v += 3) {
          for (let k = 0; k < 3; k++) {
            const a = (v + 1) * 3 + k, b = (v + 2) * 3 + k;
            const tp = posArr[a]; posArr[a] = posArr[b]; posArr[b] = tp;
            if (normArr) { const tn = normArr[a]; normArr[a] = normArr[b]; normArr[b] = tn; }
            if (colArr) { const tc = colArr[a]; colArr[a] = colArr[b]; colArr[b] = tc; }
          }
          if (uvArr) {
            for (let k = 0; k < 2; k++) {
              const a = (v + 1) * 2 + k, b = (v + 2) * 2 + k;
              const tu = uvArr[a]; uvArr[a] = uvArr[b]; uvArr[b] = tu;
            }
          }
        }
        g.computeVertexNormals();
      } else if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      if (g.attributes.color) hasAnyColor = true;
      totalVerts += g.attributes.position.count;
      prepared.push(g);
    }
    if (totalVerts === 0) return null;

    const posOut = new Float32Array(totalVerts * 3);
    const normOut = new Float32Array(totalVerts * 3);
    const uvOut = new Float32Array(totalVerts * 2);
    const colOut = hasAnyColor ? new Float32Array(totalVerts * 3) : null;
    let offset = 0;
    for (let i = 0; i < prepared.length; i++) {
      const g = prepared[i];
      const cnt = g.attributes.position.count;
      posOut.set(g.attributes.position.array, offset * 3);
      normOut.set(g.attributes.normal.array, offset * 3);
      if (g.attributes.uv) uvOut.set(g.attributes.uv.array, offset * 2);
      if (colOut) {
        if (g.attributes.color) colOut.set(g.attributes.color.array, offset * 3);
        else colOut.fill(1.0, offset * 3, (offset + cnt) * 3);
      }
      offset += cnt;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(posOut, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(normOut, 3));
    merged.setAttribute("uv", new THREE.BufferAttribute(uvOut, 2));
    if (colOut) merged.setAttribute("color", new THREE.BufferAttribute(colOut, 3));
    merged.computeBoundingSphere();
    return merged;
  }

  function batchGroupByMaterial(rootGrp, targetParent, allowSubNoBatch = false) {
    rootGrp.updateMatrixWorld(true);
    const buckets = new Map();
    const toRemove = [];

    function walk(node) {
      if (!node || (!allowSubNoBatch && node.userData && node.userData.noBatch)) return;
      if (node.isMesh && !node.isInstancedMesh && !node.isSkinnedMesh) {
        const mat = node.material;
        if (!node.visible || !mat || Array.isArray(mat) || mat.isShaderMaterial || !node.geometry) {
          perfBatchStats.skippedMeshes++;
          return;
        }
        perfBatchStats.beforeStaticMeshes++;
        // Group by material UUID + shadow flags so flat ground never self-shadows
        const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}`;
        let b = buckets.get(key);
        if (!b) {
          b = { mat, castShadow: !!node.castShadow, receiveShadow: !!node.receiveShadow, meshes: [] };
          buckets.set(key, b);
        }
        b.meshes.push(node);
        return;
      }
      const children = node.children ? node.children.slice() : [];
      for (let i = 0; i < children.length; i++) walk(children[i]);
    }
    walk(rootGrp);

    buckets.forEach(b => {
      if (b.meshes.length < 2) {
        perfBatchStats.afterBatchedMeshes += b.meshes.length;
        return;
      }
      const mergedGeo = mergeStaticGeometries(b.meshes);
      if (!mergedGeo) return;
      const mergedMesh = new THREE.Mesh(mergedGeo, b.mat);
      mergedMesh.castShadow = b.castShadow;
      mergedMesh.receiveShadow = b.receiveShadow;
      mergedMesh.userData.isBatchedStatic = true;
      targetParent.add(mergedMesh);
      perfBatchStats.mergedBuckets++;
      perfBatchStats.afterBatchedMeshes++;
      b.meshes.forEach(m => {
        if (!m._fromIM) { if (m.parent) m.parent.remove(m); if (m.geometry) m.geometry.dispose(); }
      });
    });
  }

  // Run batching across worldGrp + bldGrp (into one shared static group) and inside lotusGrp!
  const batchedStaticGrp = new THREE.Group();
  batchedStaticGrp.userData.noBatch = true;
  scene.add(batchedStaticGrp);
  // Dynamic/seasonal materials that mutate color/emissive at runtime (must keep their own material bucket!)
  const dynamicMatSet = new Set([
    M.grass, M.camphorLeaf, M.ginkgoLeaf, M.osmanthusLeaf, M.metasequoiaLeaf,
    M.winLit, M.glassBlue, M.glassWin, M.glassLit, M.lampBulb, M.floodlightLed, M.asphalt, M.plazaGranite,
  ].filter(Boolean).map(m => m.uuid));

  function isPlainSolidMaterial(mat) {
    if (!mat || (!mat.isMeshStandardMaterial && !mat.isMeshLambertMaterial && !mat.isMeshPhongMaterial)) return false;
    if (dynamicMatSet.has(mat.uuid)) return false;
    if (mat.map || mat.normalMap || mat.roughnessMap || mat.metalnessMap || mat.alphaMap || mat.emissiveMap) return false;
    if (mat.transparent || mat.opacity < 0.99 || mat.alphaTest > 0) return false;
    if (mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.01 && mat.emissiveIntensity > 0.05) return false;
    if (mat.vertexColors) return false;
    return true;
  }

  // Batch worldGrp, bldGrp & vegGrp static meshes together (untextured solid colors -> 2 vertex-colored Draw Calls;
  // textured/seasonal materials -> 1 Draw Call per material; untextured BoxGeometry InstancedMeshes -> 1 InstancedMesh!)
  (function runFullStaticBatch() {
    worldGrp.updateMatrixWorld(true);
    bldGrp.updateMatrixWorld(true);
    vegGrp.updateMatrixWorld(true);

    const combinedBuckets = new Map();
    const solidBuckets = { cast: [], nocast: [] };
    const unitBoxIMs = [];

    function collect(node) {
      if (!node || (node.userData && node.userData.noBatch)) return;
      if (node.isInstancedMesh) {
        const geo = node.geometry;
        const mat = node.material;
        const vCount = geo && geo.attributes && geo.attributes.position ? geo.attributes.position.count : 9999;
        // Bake low-poly static street-prop InstancedMeshes (lamps, benches, fences, curbs, speed bumps, signs, topiaries)
        // directly into the shared static material buckets (keeping high-poly/high-count trees as InstancedMesh!)
        if (node.visible && geo && mat && !Array.isArray(mat) && !node.instanceColor && vCount <= 260 && node.count * vCount <= 65000) {
          const tmpM = new THREE.Matrix4();
          const worldM = node.matrixWorld;
          const bakedList = [];
          for (let i = 0; i < node.count; i++) {
            node.getMatrixAt(i, tmpM);
            const mFull = worldM.clone().multiply(tmpM);
            bakedList.push({ geometry: geo, material: mat, matrixWorld: mFull, castShadow: node.castShadow, receiveShadow: node.receiveShadow, _fromIM: true });
          }
          if (isPlainSolidMaterial(mat)) {
            const target = node.castShadow ? solidBuckets.cast : solidBuckets.nocast;
            for (let i = 0; i < bakedList.length; i++) target.push(bakedList[i]);
          } else {
            const key = mat.map
              ? `map:${mat.map.uuid}|a:${mat.alphaTest > 0 ? 1 : 0}|t:${mat.transparent ? 1 : 0}|s:${mat.side}`
              : mat.uuid;
            let b = combinedBuckets.get(key);
            if (!b) {
              b = { mat, castShadow: false, receiveShadow: false, meshes: [] };
              combinedBuckets.set(key, b);
            }
            if (node.castShadow) b.castShadow = true;
            if (node.receiveShadow) b.receiveShadow = true;
            for (let i = 0; i < bakedList.length; i++) b.meshes.push(bakedList[i]);
          }
          if (node.parent) node.parent.remove(node);
          perfBatchStats.bakedPropIMs = (perfBatchStats.bakedPropIMs || 0) + 1;
          return;
        }
        return;
      }
      if (node.isMesh && !node.isSkinnedMesh) {
        const mat = node.material;
        if (!node.visible || !mat || Array.isArray(mat) || mat.isShaderMaterial || !node.geometry) {
          perfBatchStats.skippedMeshes++;
          return;
        }
        perfBatchStats.beforeStaticMeshes++;
        if (isPlainSolidMaterial(mat)) {
          (node.castShadow ? solidBuckets.cast : solidBuckets.nocast).push(node);
          return;
        }
        const key = mat.map
          ? `map:${mat.map.uuid}|a:${mat.alphaTest > 0 ? 1 : 0}|t:${mat.transparent ? 1 : 0}|s:${mat.side}`
          : mat.uuid;
        let b = combinedBuckets.get(key);
        if (!b) {
          b = { mat, castShadow: false, receiveShadow: false, meshes: [] };
          combinedBuckets.set(key, b);
        }
        if (node.castShadow) b.castShadow = true;
        if (node.receiveShadow) b.receiveShadow = true;
        b.meshes.push(node);
        return;
      }
      const children = node.children ? node.children.slice() : [];
      for (let i = 0; i < children.length; i++) collect(children[i]);
    }
    collect(worldGrp);
    collect(bldGrp);
    collect(vegGrp);

    // 1. Merge solid-color untextured static meshes into 2 vertex-colored draw calls (cast + nocast)
    const solidBatchMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
    [["cast", true], ["nocast", false]].forEach(([k, castFlag]) => {
      const arr = solidBuckets[k];
      if (!arr.length) return;
      const mergedGeo = mergeSolidVertexColored(arr);
      if (!mergedGeo) return;
      const m = new THREE.Mesh(mergedGeo, solidBatchMat);
      m.castShadow = castFlag;
      m.receiveShadow = true;
      m.userData.isBatchedStatic = true;
      batchedStaticGrp.add(m);
      perfBatchStats.mergedBuckets++;
      perfBatchStats.afterBatchedMeshes++;
      arr.forEach(old => {
        if (!old._fromIM) { if (old.parent) old.parent.remove(old); if (old.geometry) old.geometry.dispose(); }
      });
    });

    // 2a. Pack standalone CanvasTexture signage plaques into ONE shared 2048x1024 Texture Atlas (15-20 DC -> 1 DC!)
    const signAtlasItems = [];
    combinedBuckets.forEach((b, key) => {
      if (b.meshes.length <= 8 && b.mat && b.mat.map && b.mat.map.isCanvasTexture && b.mat.map.image) {
        const img = b.mat.map.image;
        const isRepeating = b.mat.map.wrapS === THREE.RepeatWrapping || b.mat.map.wrapT === THREE.RepeatWrapping;
        const uvsUnit = b.meshes.every(bm => {
          const uv = bm.geometry && bm.geometry.attributes && bm.geometry.attributes.uv;
          if (!uv) return false;
          for (let i = 0; i < uv.count; i++) {
            const u = uv.getX(i), v = uv.getY(i);
            if (u < -0.02 || u > 1.02 || v < -0.02 || v > 1.02) return false;
          }
          return true;
        });
        if (uvsUnit && img.width <= 1024 && img.height <= 512 && b.mat.map.repeat.x === 1 && b.mat.map.repeat.y === 1) {
          b.meshes.forEach(bm => signAtlasItems.push({ key, mesh: bm, mat: b.mat, img }));
        }
      }
    });
    if (signAtlasItems.length >= 2) {
      const cols = 4, rows = Math.ceil(signAtlasItems.length / cols);
      const cellW = 512, cellH = 128;
      const atlasCanvas = document.createElement("canvas");
      atlasCanvas.width = cols * cellW;
      atlasCanvas.height = Math.max(256, rows * cellH);
      const actx = atlasCanvas.getContext("2d");
      actx.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);

      const prepped = [];
      let totalV = 0;
      signAtlasItems.forEach((item, idx) => {
        const col = idx % cols, row = Math.floor(idx / cols);
        actx.drawImage(item.img, col * cellW, row * cellH, cellW, cellH);
        const u0 = (col * cellW) / atlasCanvas.width;
        const u1 = ((col + 1) * cellW) / atlasCanvas.width;
        // Canvas Y=0 is top, Three.js UV v=1 is top
        const v1 = 1.0 - (row * cellH) / atlasCanvas.height;
        const v0 = 1.0 - ((row + 1) * cellH) / atlasCanvas.height;

        const m = item.mesh;
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        if (!g.attributes.normal) g.computeVertexNormals();
        const cnt = g.attributes.position.count;
        const uvIn = g.attributes.uv;
        const uvNew = new Float32Array(cnt * 2);
        for (let v = 0; v < cnt; v++) {
          const su = uvIn ? uvIn.getX(v) : 0;
          const sv = uvIn ? uvIn.getY(v) : 0;
          uvNew[v * 2] = u0 + su * (u1 - u0);
          uvNew[v * 2 + 1] = v0 + sv * (v1 - v0);
        }
        g.setAttribute("uv", new THREE.BufferAttribute(uvNew, 2));
        totalV += cnt;
        prepped.push(g);
        combinedBuckets.delete(item.key);
      });

      const posOut = new Float32Array(totalV * 3);
      const normOut = new Float32Array(totalV * 3);
      const uvOut = new Float32Array(totalV * 2);
      let off = 0;
      prepped.forEach(g => {
        const c = g.attributes.position.count;
        posOut.set(g.attributes.position.array, off * 3);
        normOut.set(g.attributes.normal.array, off * 3);
        uvOut.set(g.attributes.uv.array, off * 2);
        off += c;
        g.dispose();
      });
      const atlasGeo = new THREE.BufferGeometry();
      atlasGeo.setAttribute("position", new THREE.BufferAttribute(posOut, 3));
      atlasGeo.setAttribute("normal", new THREE.BufferAttribute(normOut, 3));
      atlasGeo.setAttribute("uv", new THREE.BufferAttribute(uvOut, 2));
      atlasGeo.computeBoundingSphere();
      const atlasTex = new THREE.CanvasTexture(atlasCanvas);
      atlasTex.encoding = THREE.sRGBEncoding;
      const atlasMat = new THREE.MeshStandardMaterial({
        map: atlasTex, transparent: true, alphaTest: 0.08, roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide
      });
      atlasMat.forceSinglePass=true;
      const atlasMesh = new THREE.Mesh(atlasGeo, atlasMat);
      atlasMesh.userData.isBatchedStatic = true;
      batchedStaticGrp.add(atlasMesh);
      perfBatchStats.signAtlasCount = signAtlasItems.length;
      perfBatchStats.mergedBuckets++;
      perfBatchStats.afterBatchedMeshes++;
      signAtlasItems.forEach(it => {
        if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
        if (it.mesh.geometry) it.mesh.geometry.dispose();
      });
    }

    // 2a2. Merge untextured non-dynamic transparent glass meshes into 1 single vertex-colored glass Draw Call
    const glassMeshes = [];
    combinedBuckets.forEach((b, key) => {
      if (b.mat && !b.mat.map && b.mat.transparent && !dynamicMatSet.has(b.mat.uuid)) {
        b.meshes.forEach(m => glassMeshes.push(m));
        combinedBuckets.delete(key);
      }
    });
    if (glassMeshes.length >= 2) {
      const gGeo = mergeSolidVertexColored(glassMeshes);
      if (gGeo) {
        const gMat = new THREE.MeshStandardMaterial({
          vertexColors: true, transparent: true, opacity: 0.52, roughness: 0.14, metalness: 0.42, side: THREE.DoubleSide
        });
        const gMesh = new THREE.Mesh(gGeo, gMat);
        gMesh.userData.isBatchedStatic = true;
        batchedStaticGrp.add(gMesh);
        perfBatchStats.mergedGlassCount = glassMeshes.length;
        perfBatchStats.mergedBuckets++;
        perfBatchStats.afterBatchedMeshes++;
        glassMeshes.forEach(m => {
          if (!m._fromIM) { if (m.parent) m.parent.remove(m); if (m.geometry) m.geometry.dispose(); }
        });
      }
    }

    // 2b. Merge remaining textured / seasonal / transparent static meshes 1 bucket per material
    combinedBuckets.forEach(b => {
      if (b.meshes.length < 2) {
        perfBatchStats.afterBatchedMeshes += b.meshes.length;
        return;
      }
      const mergedGeo = mergeStaticGeometries(b.meshes);
      if (!mergedGeo) return;
      const mergedMesh = new THREE.Mesh(mergedGeo, b.mat);
      mergedMesh.castShadow = b.castShadow;
      mergedMesh.receiveShadow = b.receiveShadow;
      mergedMesh.userData.isBatchedStatic = true;
      batchedStaticGrp.add(mergedMesh);
      perfBatchStats.mergedBuckets++;
      perfBatchStats.afterBatchedMeshes++;
      b.meshes.forEach(m => {
        if (!m._fromIM) { if (m.parent) m.parent.remove(m); if (m.geometry) m.geometry.dispose(); }
      });
    });

    // 3. Combine solid-color BoxGeometry InstancedMeshes into 1 single color-instanced InstancedMesh!
    if (unitBoxIMs.length >= 2) {
      let totalInst = 0;
      unitBoxIMs.forEach(im => { totalInst += im.count; });
      const combinedGeo = new THREE.BoxGeometry(1, 1, 1);
      const combinedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.16 });
      const combinedIM = new THREE.InstancedMesh(combinedGeo, combinedMat, totalInst);
      combinedIM.castShadow = true;
      combinedIM.receiveShadow = true;
      const tmpM = new THREE.Matrix4(), tmpScale = new THREE.Matrix4();
      const tmpCol = new THREE.Color();
      let cursor = 0;
      unitBoxIMs.forEach(im => {
        const gp = im.geometry.parameters || { width: 1, height: 1, depth: 1 };
        tmpScale.makeScale(gp.width || 1, gp.height || 1, gp.depth || 1);
        tmpCol.copy(im.material.color);
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, tmpM);
          tmpM.multiply(tmpScale);
          combinedIM.setMatrixAt(cursor, tmpM);
          combinedIM.setColorAt(cursor, tmpCol);
          cursor++;
        }
        if (im.parent) im.parent.remove(im);
        if (im.geometry) im.geometry.dispose();
      });
      combinedIM.instanceMatrix.needsUpdate = true;
      if (combinedIM.instanceColor) combinedIM.instanceColor.needsUpdate = true;
      batchedStaticGrp.add(combinedIM);
      perfBatchStats.mergedInstancedBoxes = unitBoxIMs.length;
    }

    // 3b. Also merge textured BoxGeometry InstancedMeshes that share the exact same material (e.g. woodFloor, plazaGranite, darkMetal)
    const texBoxIMGroups = new Map();
    [worldGrp, bldGrp, vegGrp].forEach(root => {
      root.traverse(n => {
        if (n.isInstancedMesh && n.visible && !(n.userData && n.userData.noBatch) && n.geometry && n.geometry.type === "BoxGeometry" && n.material && n.material.map && !n.instanceColor) {
          const k = n.material.uuid;
          if (!texBoxIMGroups.has(k)) texBoxIMGroups.set(k, []);
          texBoxIMGroups.get(k).push(n);
        }
      });
    });
    texBoxIMGroups.forEach(list => {
      if (list.length < 2) return;
      let total = 0; list.forEach(im => total += im.count);
      const imOut = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), list[0].material, total);
      imOut.castShadow = list.some(im => im.castShadow);
      imOut.receiveShadow = true;
      const mTmp = new THREE.Matrix4(), sTmp = new THREE.Matrix4();
      let cur = 0;
      list.forEach(im => {
        const gp = im.geometry.parameters || { width: 1, height: 1, depth: 1 };
        sTmp.makeScale(gp.width || 1, gp.height || 1, gp.depth || 1);
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, mTmp);
          mTmp.multiply(sTmp);
          imOut.setMatrixAt(cur++, mTmp);
        }
        if (im.parent) im.parent.remove(im);
        if (im.geometry) im.geometry.dispose();
      });
      imOut.instanceMatrix.needsUpdate = true;
      batchedStaticGrp.add(imOut);
    });

    // 4. Also batch lotusGrp internally (pads + flowers -> 2 meshes while keeping summer visibility toggle)
    batchGroupByMaterial(lotusGrp, lotusGrp, true);
  })();
  return { perfBatchStats, batchedStaticGrp };
}
