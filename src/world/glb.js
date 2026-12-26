import * as THREE from 'three';
const HERO_NAMES = ["hero_south_gate", "hero_rotunda", "hero_gymnasium", "hero_pavilion"];
const stats = { loaded: 0, failed: 0, totalTris: 0, totalBytes: 0, items: {} };

function getAccessorData(gltf, binBuffer, accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const numComp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type] || 1;
  const count = acc.count * numComp;
  let array;
  if (acc.componentType === 5126) array = new Float32Array(binBuffer, byteOffset, count);
  else if (acc.componentType === 5125) array = new Uint32Array(binBuffer, byteOffset, count);
  else if (acc.componentType === 5123) array = new Uint16Array(binBuffer, byteOffset, count);
  else if (acc.componentType === 5121) array = new Uint8Array(binBuffer, byteOffset, count);
  else throw new Error("Unsupported accessor componentType: " + acc.componentType);
  return { array, itemSize: numComp, normalized: !!acc.normalized };
}

function decodeEmbeddedTexture(gltf, binBuffer, texIdx) {
  if (texIdx === undefined || !gltf.textures || !gltf.images) return null;
  const texDef = gltf.textures[texIdx];
  const imgDef = gltf.images[texDef.source];
  if (!imgDef || imgDef.bufferView === undefined) return null;
  const bv = gltf.bufferViews[imgDef.bufferView];
  const slice = new Uint8Array(binBuffer, bv.byteOffset || 0, bv.byteLength);
  const blob = new Blob([slice], { type: imgDef.mimeType || "image/png" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  const texture = new THREE.Texture(img);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace || undefined;
  img.onload = () => { texture.needsUpdate = true; URL.revokeObjectURL(url); };
  img.src = url;
  return texture;
}

function parseGlbBuffer(buffer, name) {
  const dv = new DataView(buffer);
  const magic = dv.getUint32(0, true);
  if (magic !== 0x46546c67) throw new Error("Invalid GLB magic for " + name);

  let offset = 12;
  let gltf = null;
  let binBuf = null;
  while (offset < buffer.byteLength) {
    const chunkLen = dv.getUint32(offset, true);
    const chunkType = dv.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    if (chunkType === 0x4e4f534a) {
      const jsonStr = new TextDecoder("utf-8").decode(new Uint8Array(buffer, chunkStart, chunkLen));
      gltf = JSON.parse(jsonStr);
    } else if (chunkType === 0x004e4942) {
      binBuf = buffer.slice(chunkStart, chunkStart + chunkLen);
    }
    offset = chunkStart + chunkLen;
  }
  if (!gltf || !binBuf) throw new Error("Incomplete GLB chunks in " + name);

  const materials = (gltf.materials || []).map(m => {
    const pbr = m.pbrMetallicRoughness || {};
    const c = pbr.baseColorFactor || [1, 1, 1, 1];
    const opts = {
      color: new THREE.Color(c[0], c[1], c[2]),
      roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.65,
      metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.08,
      transparent: m.alphaMode === "BLEND" || c[3] < 0.99,
      opacity: c[3] !== undefined ? c[3] : 1.0,
      side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (m.emissiveFactor) {
      opts.emissive = new THREE.Color(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2]);
    }
    if (pbr.baseColorTexture) {
      const t = decodeEmbeddedTexture(gltf, binBuf, pbr.baseColorTexture.index);
      if (t) opts.map = t;
    }
    if (m.occlusionTexture) {
      const aoTex = decodeEmbeddedTexture(gltf, binBuf, m.occlusionTexture.index);
      if (aoTex) { opts.aoMap = aoTex; opts.aoMapIntensity = 0.85; }
    }
    return new THREE.MeshStandardMaterial(opts);
  });

  const grp = new THREE.Group();
  grp.name = name;
  let tris = 0;

  (gltf.meshes || []).forEach(meshDef => {
    (meshDef.primitives || []).forEach(prim => {
      if (name==='hero_south_gate' && prim.material===0) return;
      const geom = new THREE.BufferGeometry();
      const attrs = prim.attributes || {};
      if (attrs.POSITION !== undefined) {
        const d = getAccessorData(gltf, binBuf, attrs.POSITION);
        geom.setAttribute("position", new THREE.BufferAttribute(d.array, d.itemSize));
      }
      if (attrs.NORMAL !== undefined) {
        const d = getAccessorData(gltf, binBuf, attrs.NORMAL);
        geom.setAttribute("normal", new THREE.BufferAttribute(d.array, d.itemSize));
      }
      if (attrs.TEXCOORD_0 !== undefined) {
        const d = getAccessorData(gltf, binBuf, attrs.TEXCOORD_0);
        geom.setAttribute("uv", new THREE.BufferAttribute(d.array, d.itemSize));
        geom.setAttribute("uv2", new THREE.BufferAttribute(d.array, d.itemSize));
      }
      let hasVertexAO = false;
      if (attrs.COLOR_0 !== undefined) {
        const d = getAccessorData(gltf, binBuf, attrs.COLOR_0);
        geom.setAttribute("color", new THREE.BufferAttribute(d.array, d.itemSize, d.normalized));
        hasVertexAO = true;
      }
      if (prim.indices !== undefined) {
        const d = getAccessorData(gltf, binBuf, prim.indices);
        geom.setIndex(new THREE.BufferAttribute(d.array, 1));
        tris += d.array.length / 3;
      } else if (attrs.POSITION !== undefined) {
        tris += geom.attributes.position.count / 3;
      }
      if (!attrs.NORMAL) geom.computeVertexNormals();

      const baseMat = materials[prim.material] || new THREE.MeshStandardMaterial({ color: 0xd8d8d8 });
      const mat = hasVertexAO ? baseMat.clone() : baseMat;
      if (hasVertexAO) mat.vertexColors = true;

      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData._baseColor = baseMat.color ? baseMat.color.clone() : new THREE.Color(1, 1, 1);
      mesh.userData._canBatch = !baseMat.map && !baseMat.aoMap && !baseMat.transparent && !(baseMat.emissive && (baseMat.emissive.r + baseMat.emissive.g + baseMat.emissive.b) > 0.05);
      grp.add(mesh);
    });
  });

  // Merge all untextured opaque primitives into 1 single vertex-colored Mesh (preserves Baked AO!)
  const batchables = grp.children.filter(ch => ch.isMesh && ch.userData._canBatch);
  if (batchables.length >= 2) {
    const prepped = [];
    let totalV = 0;
    batchables.forEach(m => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      const cnt = g.attributes.position.count;
      const bc = m.userData._baseColor;
      const colAttr = g.attributes.color;
      const outCol = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        const aoR = colAttr ? colAttr.getX(i) : 1.0;
        const aoG = colAttr ? colAttr.getY(i) : 1.0;
        const aoB = colAttr ? colAttr.getZ(i) : 1.0;
        outCol[i * 3] = bc.r * aoR;
        outCol[i * 3 + 1] = bc.g * aoG;
        outCol[i * 3 + 2] = bc.b * aoB;
      }
      g.setAttribute("color", new THREE.BufferAttribute(outCol, 3));
      totalV += cnt;
      prepped.push(g);
    });
    const pos = new Float32Array(totalV * 3);
    const norm = new Float32Array(totalV * 3);
    const col = new Float32Array(totalV * 3);
    let off = 0;
    prepped.forEach(g => {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      norm.set(g.attributes.normal.array, off * 3);
      col.set(g.attributes.color.array, off * 3);
      off += c;
      g.dispose();
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    merged.setAttribute("color", new THREE.BufferAttribute(col, 3));
    merged.computeBoundingSphere();
    const mergedMesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.12 }));
    mergedMesh.castShadow = true;
    mergedMesh.receiveShadow = true;
    batchables.forEach(m => { grp.remove(m); m.geometry.dispose(); });
    grp.add(mergedMesh);
  }

  return { grp, tris: Math.round(tris), bytes: buffer.byteLength };
}

export function mountAll(parentGroup,frames, models, structures) {

  HERO_NAMES.forEach(name => {
    try {
      if (models[name]) {
        const buf = models[name];
        const { grp, tris, bytes } = parseGlbBuffer(buf, name);
        const end = structures.begin(name);
        if(frames[name])grp.applyMatrix4(frames[name]);parentGroup.add(grp);
        end();
        stats.loaded += 1;
        stats.totalTris += tris;
        stats.totalBytes += bytes;
        stats.items[name] = { ok: true, source: "glb", tris, bytes };
      } else throw new Error("Missing GLB "+name);
    } catch (err) {
      stats.failed += 1;
      stats.items[name] = { ok: false, error: String(err) };
    }
  });
}

export function loadCourier8(buf) {
  const view=new DataView(buf);
  const length=view.getUint32(12,true);
  const asset=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,length)));
  const bytes=buf.slice(28+length),prim=asset.meshes[0].primitives[0],geo=new THREE.BufferGeometry();
  const decode=id=>{
    const a=getAccessorData(asset,bytes,id);
    return new THREE.BufferAttribute(a.array,a.itemSize,a.normalized);
  };
  for(const [name,key] of Object.entries({position:'POSITION',normal:'NORMAL',color:'COLOR_0',skinIndex:'JOINTS_0',skinWeight:'WEIGHTS_0'}))
    geo.setAttribute(name,decode(prim.attributes[key]));
  geo.setIndex(decode(prim.indices));
  const skin=asset.skins[0];
  const joints=skin.joints.map(i=>{
    const n=asset.nodes[i],b=new THREE.Bone();
    b.name=n.name;b.position.fromArray(n.translation);
    return b;
  });
  for(const i of skin.joints)for(const child of asset.nodes[i].children||[])joints[i].add(joints[child]);
  const a=asset.accessors[skin.inverseBindMatrices],v=asset.bufferViews[a.bufferView];
  const inverses=new Float32Array(bytes,v.byteOffset,16*a.count);
  const skel=new THREE.Skeleton(joints,joints.map((j,i)=>new THREE.Matrix4().fromArray(inverses,i*16)));
  const mesh=new THREE.SkinnedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:0}));
  mesh.name='月塘信使 · 深绿夹克';mesh.castShadow=mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.add(joints[0]);mesh.bind(skel,new THREE.Matrix4());
  return {mesh,joints:Object.fromEntries(joints.map(b=>[b.name,b]))};
}

window.__heroGlbStats = () => ({ ...stats, expected: HERO_NAMES.length });
