import { trackInstances } from './structures.js';
import * as THREE from 'three';

export function buildVegetation({
    structures, DATA, streets61, MOD, scene, M, batcher, crash12, bldGrp, minimapBuildings, DORM_BLDG_RECORDS,
    lakePts, bank6, adminZ0, adminH, f1H, pointInPoly2D, distToPolyEdge,
  }) {
  // Finalize all instanced architectural windows/mullions/balconies/books/seats!
  // =========================================================================
  // 建筑立面微细节合批：1) 空调外机与百叶格栅 (1 DC)  2) 屋顶通风井/太阳能热水管/楼梯间 (1 DC)
  // =========================================================================
  function buildColoredMergedBoxes(parts) {
    let totalVerts = 0;
    const geos = parts.map(pt => {
      const g = new THREE.BoxGeometry(pt.sx, pt.sy, pt.sz).toNonIndexed();
      if (pt.rx) g.rotateX(pt.rx);
      if (pt.ry) g.rotateY(pt.ry);
      g.translate(pt.x, pt.y, pt.z);
      totalVerts += g.attributes.position.count;
      return { g, col: new THREE.Color(pt.color) };
    });
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const col = new Float32Array(totalVerts * 3);
    let off = 0;
    geos.forEach(({ g, col: c }) => {
      const pArr = g.attributes.position.array, nArr = g.attributes.normal.array;
      const cnt = g.attributes.position.count;
      pos.set(pArr, off * 3);
      norm.set(nArr, off * 3);
      for (let i = 0; i < cnt; i++) {
        col[(off + i) * 3] = c.r; col[(off + i) * 3 + 1] = c.g; col[(off + i) * 3 + 2] = c.b;
      }
      off += cnt;
      g.dispose();
    });
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    mg.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    mg.setAttribute("color", new THREE.BufferAttribute(col, 3));
    mg.computeBoundingSphere();
    return mg;
  }

  const facadeMicroStats = { acCount: 0, roofEquipCount: 0, bannerCount: 5 };

  // 1) AC Outdoor Units + Louver Grilles (1 single InstancedMesh = 1 Draw Call!)
  const acUnitIM = (() => {
    const protoGeo = buildColoredMergedBoxes([
      { x: 0,     y: 0.28, z: 0.16, sx: 0.84, sy: 0.56, sz: 0.30, color: 0xe6e4de },
      { x: -0.14, y: 0.29, z: 0.315, sx: 0.42, sy: 0.42, sz: 0.03, color: 0x26313d },
      { x: 0.26,  y: 0.28, z: 0.312, sx: 0.20, sy: 0.40, sz: 0.02, color: 0xcbd5e1 },
      { x: -0.28, y: 0.00, z: 0.15, sx: 0.05, sy: 0.06, sz: 0.32, color: 0x475569 },
      { x: 0.28,  y: 0.00, z: 0.15, sx: 0.05, sy: 0.06, sz: 0.32, color: 0x475569 },
    ]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.26 });
    const list=batcher.mounts61;
    const im=new THREE.InstancedMesh(protoGeo,mat,list.length);
    im.userData.noBatch=true;
    list.forEach(({seat,offset},i)=>{
      const u=new THREE.Vector3().setFromMatrixColumn(seat,0).normalize();
      const n=new THREE.Vector3().setFromMatrixColumn(seat,2).normalize();
      const p=new THREE.Vector3(offset,-.304,.45).applyMatrix4(seat);
      const m=new THREE.Matrix4().makeBasis(u,new THREE.Vector3(0,1,0),n).setPosition(p);
      im.setMatrixAt(i,m);
    });
    im.instanceMatrix.needsUpdate = true;
    im.userData.buildingKit6=true;bldGrp.add(im);
    trackInstances(im, list.map(item => item.seat));
    facadeMicroStats.acCount = list.length;
    return im;
  })();

  // 2) Rooftop Equipment Clusters: Stairwell Penthouse + Solar Water Heater + HVAC Vents (1 single InstancedMesh = 1 DC!)
  const roofEquipIM = (() => {
    const protoGeo = buildColoredMergedBoxes([
      { x: -2.2, y: 1.25, z: 0.0,  sx: 3.4, sy: 2.5, sz: 3.0, color: 0xe2e0d8 },
      { x: -2.2, y: 2.58, z: 0.0,  sx: 3.7, sy: 0.18, sz: 3.3, color: 0x64748b },
      { x: -2.2, y: 1.05, z: 1.52, sx: 0.95, sy: 2.0, sz: 0.06, color: 0x334155 },
      { x: 2.2,  y: 0.85, z: 0.15, sx: 3.4, sy: 0.12, sz: 1.9, rx: 0.48, color: 0x1e3a5f },
      { x: 2.2,  y: 1.48, z: -0.58, sx: 3.2, sy: 0.52, sz: 0.52, color: 0xf1f5f9 },
      { x: 0.9,  y: 0.65, z: -0.55, sx: 0.12, sy: 1.3, sz: 0.12, color: 0x64748b },
      { x: 3.5,  y: 0.65, z: -0.55, sx: 0.12, sy: 1.3, sz: 0.12, color: 0x64748b },
      { x: 0.0,  y: 0.55, z: 1.3,  sx: 1.15, sy: 1.1, sz: 1.15, color: 0x94a3b8 },
      { x: 0.0,  y: 1.18, z: 1.3,  sx: 1.38, sy: 0.16, sz: 1.38, color: 0x475569 },
    ]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.28 });
    const list = [];
    for(const x of [220,290])list.push({structure: structures.buildings.get("main"),x,y:-24,z:adminZ0+adminH,yaw:0,sc:.95});
    for(const x of [12,48])list.push({structure: structures.buildings.get("first"),x,y:58.16,z:f1H,yaw:Math.PI,sc:.88});
    DORM_BLDG_RECORDS.forEach(b => {
      if (!b || b.isRedRoof || b.sx>30 || (b.style !== "dorm" && b.style !== "teaching" && b.style !== "modern")) return;
      const sx = b.sx || 20, sy = b.sy || 12, h = b.h || 18, ang = b.rotZ || 0;
      if (Math.min(sx, sy) < 9 || h < 8) return;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const alongX = sx >= sy;
      const longSpan = alongX ? sx : sy;
      const count = longSpan > 42 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const offset = count === 2 ? (k === 0 ? -longSpan * 0.24 : longSpan * 0.24) : 0;
        const lx = alongX ? offset : 0;
        const ly = alongX ? 0 : offset;
        list.push({
          structure: b.structure, x: b.cx + lx * ca - ly * sa,
          y: b.cy + lx * sa + ly * ca,
          z: h + 0.55,
          yaw: alongX ? ang : ang + Math.PI * 0.5,
          sc: Math.min(1.1, Math.max(0.72, Math.min(sx, sy) / 14)),
        });
      }
    });
    const im = new THREE.InstancedMesh(protoGeo, mat, list.length);
    im.userData.noBatch = true;
    const dummy = new THREE.Object3D();
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.z, -it.y);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(it.sc, it.sc, it.sc);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.userData.buildingKit6=true;bldGrp.add(im);
    trackInstances(im, list);
    facadeMicroStats.roofEquipCount = list.length;
    return im;
  })();

  window.__facadeRealismStats = () => ({
    wallAOCompiled: [M.terracotta, M.white, M.cream, M.darkGranite].map(m => Boolean(m && m.userData && m.userData.wallAOCompiled)),
    acCount: facadeMicroStats.acCount,
    roofEquipCount: facadeMicroStats.roofEquipCount,
    bannerCount: facadeMicroStats.bannerCount,
  });

  batcher.finalize(bldGrp, M);

  // 5. Organic Multi-Branch Alpha-Cutout Foliage, Streetlamps & Props
  const vegGrp = new THREE.Group();
  scene.add(vegGrp);

  const TREE_EXCLUSION_BOXES=[
   [-92,-78,61,134],[21,39,-25,19],
   [175,276,71,257],[98,163,98,138],[104,162,21,64],[484,557,166,273],
   [-445,-294,-2,89],[-165,-116,78,208],[285,381,156,258],[277,294,194,216],
   [322,402,14,107],[443,546,105,154],[355,481,-83,1],[-121,-49,84,214],
   [178,333,-63,-8],[74,151,-98,-53],[-13,74,0,69],[522,538,-60,-52],
   [157,183,244,271],[-535,-501,-113,-95],[230,290,-219,-174],[244,276,-171,-61],
   [508,532,46,70],[359,466,-132,-82],[395,474,18,87],[397,477,158,264]
  ];
  for(const b of minimapBuildings){
    const c=Math.abs(Math.cos(b.rotZ)),s=Math.abs(Math.sin(b.rotZ));
    const w=(c*b.sx+s*b.sy)/2+2.4,h=(c*b.sy+s*b.sx)/2+2.4;
    TREE_EXCLUSION_BOXES.push([b.cx-w,b.cx+w,b.cy-h,b.cy+h]);
  }
  const plantingLimits=DATA.internal_roads.flatMap(r=>r.pts.slice(1).map(([u,v],i)=>{
    const [x,y]=r.pts[i],a=u-x,b=v-y;return [x,y,a,b,a*a+b*b||1,r.w/2+2.72]
  }));
  function hitsBuildingOrEntrance(x,y,tree=false){
    if(x>527&&x<626&&y>-76&&y<-5&&(pointInPoly2D(x,y,lakePts)||distToPolyEdge(x,y,lakePts)<3.8))return true;
    if(x>113&&x<167&&y>-161&&y<-109&&Math.hypot(x-140,y+135)>16)return true;
    if(TREE_EXCLUSION_BOXES.some(([l,r,b,t])=>x>=l&&x<=r&&y>=b&&y<=t))return true;
    if(streets61.fanWalk(x,y))return true;
    if(tree&&streets61.lamps.some(([px,py])=>(x-px)**2+(y-py)**2<3.24))return true;
    if(tree)for(const [u,v,a,b,l,w] of plantingLimits){
      const s=Math.max(0,Math.min(1,((x-u)*a+(y-v)*b)/l));
      if((x-u-a*s)**2+(y-v-b*s)**2<=w*w)return true;
    }
    return false
  }

  M.lakeGround6=bank6.height;
  const { ginkgoCanopies, cherryCanopies, metasequoiaCanopies, treeStats } = MOD.buildCampusTreesAndProps(vegGrp, bldGrp, M, hitsBuildingOrEntrance, streets61,crash12);
  crash12.finish();
  // Collect tree trunks & campus railings for fast zero-raycast chase-camera anti-clipping
  const camTreeObstacles = [];
  {
    const _tm = new THREE.Matrix4();
    const _tp = new THREE.Vector3();
    vegGrp.traverse(obj => {
      if (obj.isInstancedMesh && obj.material === M.bark) {
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, _tm);
          _tp.setFromMatrixPosition(_tm);
          const tr={x:_tp.x,y:-_tp.z,r:.62,maxZ:5.2};
          camTreeObstacles.push(tr);
          if(obj.userData.treeItems?.[i])obj.userData.treeItems[i].obstacle=tr;
        }
      }
    });
  }
  const camRailObstacles = [];
  for (let i = 0; i < lakePts.length; i++) {
    if (i === lakePts.length - 1) continue; // open pier entry
    const p0 = lakePts[i], p1 = lakePts[(i + 1) % lakePts.length];
    camRailObstacles.push({ x0: p0[0], y0: p0[1], x1: p1[0], y1: p1[1], maxZ: 1.45 });
  }
  // Main Teaching Building forecourt terrace railings
  camRailObstacles.push(
    { x0: 180, y0: -45.2, x1: 241, y1: -45.2, maxZ: 3.3 },
    { x0: 269, y0: -45.2, x1: 330, y1: -45.2, maxZ: 3.3 }
  );

  // Seasonal Particles
  const PARTICLE_COUNT = 650;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pVel = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pPos[i * 3] = 260 + (Math.random() - 0.5) * 420;
    pPos[i * 3 + 1] = 1.0 + Math.random() * 14.0;
    pPos[i * 3 + 2] = -(Math.random() * 340 - 170);
    pVel.push({ vx: (Math.random() - 0.3) * 1.4, vy: -(0.6 + Math.random() * 0.9), vz: (Math.random() - 0.5) * 1.0 });
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xf9a8d4, size: 0.42, map: M.petalSprite,
    transparent: true, opacity: 0.85, alphaTest: 0.05, depthWrite: false,
  });
  const particleSys = new THREE.Points(pGeo, pMat);
  scene.add(particleSys);
  return { vegGrp, TREE_EXCLUSION_BOXES, ginkgoCanopies, cherryCanopies, camTreeObstacles, camRailObstacles, PARTICLE_COUNT, pGeo, pVel, pMat, particleSys };
}
