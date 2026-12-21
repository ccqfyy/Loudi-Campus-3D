import * as THREE from 'three';

export function buildCampus({
    DATA, streets61, MOD, scene, M, batcher, colliders, addBox, addContactAO, addCyl, makeSignPlane,
    worldGrp, ridge8, crash12, bldGrp, minimapBuildings, DORM_BLDG_RECORDS, surveyBlock,
    pointInPoly2D, distToPolyEdge, mergeSolidVertexColored,
  }) {
  function addOutdoorBballHoop(cx, cy, dirY) {
    const first12=bldGrp.children.length;
    addCyl(bldGrp, cx, cy, 0.05, 3.05, 0.09, 0.11, 8, M.silver);
    addBox(bldGrp, cx, cy + dirY * 0.75, 2.95, 0.12, 1.5, 0.12, M.silver);
    addBox(bldGrp, cx, cy + dirY * 1.45, 2.55, 1.65, 0.06, 1.05, M.white);
    addBox(bldGrp, cx, cy + dirY * 1.72, 2.82, 0.42, 0.42, 0.04, M.terracotta);
    crash12.kit(crash12.make('hoop',cx,cy),bldGrp.children.slice(first12),'hoop'+dirY);
  }
  function addVolleyballNet(cx, cy, spanX) {
    const first12=bldGrp.children.length;
    [-spanX * 0.5, spanX * 0.5].forEach(dx => addCyl(bldGrp, cx + dx, cy, 0.05, 2.45, 0.05, 0.05, 8, M.silver));
    addBox(bldGrp, cx, cy, 1.55, spanX, 0.04, 0.90, M.roadWhite, 0, false);
    crash12.kit(crash12.make('net',cx,cy),bldGrp.children.slice(first12),'net');
  }

  function courtBank(cx,cy,w,d,cols,rows,blue=false){
    addBox(worldGrp,cx,cy,.019,w,d,.05,M.track,0,false);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=cx+w*((i+.5)/cols-.5),y=cy+d*((j+.5)/rows-.5);
      const m=new THREE.Mesh(new THREE.BoxGeometry(Math.min(w/cols-1.5,16),.028,28),blue?M.courtBballBlue:M.courtBball);
      m.position.set(x,.085,-y);m.receiveShadow=true;worldGrp.add(m);
      addOutdoorBballHoop(x,y-13.2,1);addOutdoorBballHoop(x,y+13.2,-1)
    }
  }
  courtBank(133,43,50,34,2,1);
  addBox(worldGrp,131,119,.02,55,32,.05,M.courtGreen,0,false);
  for(const x of [113,131,149]){
    const vb=new THREE.Mesh(new THREE.BoxGeometry(24,.03,14),M.courtVball);
    vb.position.set(x,.09,-119);vb.rotation.y=Math.PI/2;worldGrp.add(vb);addVolleyballNet(x,119,11)
  }
  courtBank(521,207,65,72,3,2,true);
  addBox(worldGrp,521,256,.019,65,26,.05,M.track,0,false);
  for(const x of [497,513,529,545]){
    const m=new THREE.Mesh(new THREE.BoxGeometry(21,.028,12),M.courtVball);
    m.rotation.y=Math.PI/2;m.position.set(x,.085,-256);m.receiveShadow=true;worldGrp.add(m);
    addVolleyballNet(x,256,11)
  }
  addBox(worldGrp,283,205,.02,12,79,.06,M.plazaGranite,0,false);

  // 3. Fan Ceremonial Plaza (True Radial Sector Lawns + Medallion + Grand Steps!)
  addBox(worldGrp, 260, -104, 0.03, 24, 154, 0.07, M.plazaGranite, 0, false);
  addBox(worldGrp, 249.2, -104, 0.04, 1.8, 146, 0.07, M.redGranite, 0, false);
  addBox(worldGrp, 270.8, -104, 0.04, 1.8, 146, 0.07, M.redGranite, 0, false);
  addBox(worldGrp,260,-87,.03,133,40,.07,M.plazaGranite,0,false);
  addBox(worldGrp,260,-110,.031,80,21,.064,M.plazaGranite,0,false);
  for(const sign of [-1,1]){
    const x0=260+sign*17,y0=-45,x1=260+sign*85,y1=-85;
    addBox(worldGrp,(x0+x1)/2,(y0+y1)/2,.028,Math.hypot(x1-x0,y1-y0),6,.046,M.plazaGranite,Math.atan2(y1-y0,x1-x0),false);
  }
  addCyl(worldGrp, 260, -98, 0.03, 0.115, 11.5, 11.5, 36, M.redGranite, false);
  addCyl(worldGrp, 260, -98, 0.03, 0.125, 9.0, 9.0, 36, M.plazaGranite, false);
  addCyl(worldGrp, 260, -98, 0.03, 0.135, 5.6, 5.6, 36, M.redGranite, false);
  addCyl(worldGrp, 260, -98, 0.03, 0.145, 3.2, 3.2, 36, M.plazaGranite, false);

  // Radial Granite Fan Base & 6x3 Curved Annular Grass Sectors
  const fanCx = 260, fanCy = -78;
  [-1, 1].forEach(side => {
    const fBase = new THREE.Shape();
    for (let s = 0; s <= 12; s++) {
      const a = (16 + 64 * (s / 12)) * Math.PI / 180;
      const px = fanCx + side * 28 * Math.cos(a), py = fanCy - 28 * Math.sin(a);
      s === 0 ? fBase.moveTo(px, py) : fBase.lineTo(px, py);
    }
    for (let s = 12; s >= 0; s--) {
      const a = (16 + 64 * (s / 12)) * Math.PI / 180;
      fBase.lineTo(fanCx + side * 94 * Math.cos(a), fanCy - 94 * Math.sin(a));
    }
    fBase.closePath();
    const fbMesh = new THREE.Mesh(new THREE.ShapeGeometry(fBase), M.plazaGranite);
    fbMesh.rotation.x = -Math.PI / 2; fbMesh.position.y = 0.055; fbMesh.receiveShadow = true;
    worldGrp.add(fbMesh);

    const bAngles = [18, 30, 42, 54, 66, 78].map(d => d * Math.PI / 180);
    for (let ai = 0; ai < bAngles.length - 1; ai++) {
      const a0 = bAngles[ai], a1 = bAngles[ai + 1] - 0.032;
      [[30, 48], [50.5, 70], [72.5, streets61.edge(a0,a1,side)]].forEach(([r0, r1]) => {
        const sec = new THREE.Shape();
        for (let s = 0; s <= 4; s++) {
          const a = a0 + (a1 - a0) * (s / 4);
          const px = fanCx + side * r0 * Math.cos(a), py = fanCy - r0 * Math.sin(a);
          s === 0 ? sec.moveTo(px, py) : sec.lineTo(px, py);
        }
        for (let s = 4; s >= 0; s--) {
          const a = a0 + (a1 - a0) * (s / 4);
          sec.lineTo(fanCx + side * r1 * Math.cos(a), fanCy - r1 * Math.sin(a));
        }
        sec.closePath();
        const secGeo = new THREE.ShapeGeometry(sec);
        const spAttr = secGeo.attributes.position;
        const sUv = new Float32Array(spAttr.count * 2);
        for (let k = 0; k < spAttr.count; k++) {
          sUv[k * 2] = spAttr.getX(k) * 0.10;
          sUv[k * 2 + 1] = spAttr.getY(k) * 0.10;
        }
        secGeo.setAttribute("uv", new THREE.BufferAttribute(sUv, 2));
        const sm = new THREE.Mesh(secGeo, M.grass);
        sm.rotation.x = -Math.PI / 2; sm.position.y = 0.11; sm.receiveShadow = true;
        worldGrp.add(sm);
      });
    }
  });

  const applySurvey6465=surveyBlock(260,-11,255,-24,1.09,1);
  // === Main Teaching Building Forecourt (1:1 Drone Photo: Elevated Terrace Z=2.1m + 3-Flight Grand Stairs + Symmetrical Triangular Islands + Left/Right Sloped Ramps) ===
  const mtPodiumZ = 2.10;
  // Upper drop-off terrace apron in front of Main Teaching Building (X=192..328, Y=-32.0..-21.0, Z=0..2.10)
  addBox(worldGrp, 260, -26.5, 0, 138, 11.2, mtPodiumZ, M.darkGranite, 0, true, false);
  addBox(worldGrp, 260, -26.5, mtPodiumZ - 0.06, 138.4, 11.4, 0.08, M.plazaGranite, 0, false, false);
  // Subtle red-granite center carpet strip on upper apron leading under portico
  addBox(worldGrp, 260, -26.5, mtPodiumZ + 0.025, 25.0, 10.6, 0.02, M.plazaGranite, 0, false, false);

  // Central 3-Flight Grand Ceremonial Staircase (X=247..273, Y=-48.5..-31.5, Z=0.05..2.10)
  const mtStairFlights = [
    { y0: -48.5, y1: -44.0, z0: 0.05, z1: 0.72, n: 6 },
    { y0: -42.2, y1: -37.7, z0: 0.72, z1: 1.40, n: 6 },
    { y0: -35.9, y1: -31.5, z0: 1.40, z1: 2.10, n: 6 },
  ];
  mtStairFlights.forEach(fl => {
    const dy = (fl.y1 - fl.y0) / fl.n;
    const dz = (fl.z1 - fl.z0) / fl.n;
    for (let i = 0; i < fl.n; i++) {
      const sy = fl.y0 + (i + 0.5) * dy;
      const sz = fl.z0 + (i + 1) * dz;
      addBox(worldGrp, 260, sy, 0, 26.0, dy + 0.06, sz, M.plazaGranite, 0, true, false);
    }
  });
  // Two wide intermediate granite landings
  addBox(worldGrp, 260, -43.1, 0, 26.2, 2.0, 0.72, M.plazaGranite, 0, true, false);
  addBox(worldGrp, 260, -36.8, 0, 26.2, 2.0, 1.40, M.plazaGranite, 0, true, false);
  // Stepped dark-red planted cheek walls flanking both sides of the central grand staircase
  [-1, 1].forEach(side => {
    for (let s = 0; s < 10; s++) {
      const t = (s + 0.5) / 10;
      const cy = -48.5 + t * 17.0;
      const ch = 0.25 + t * (mtPodiumZ - 0.15);
      addBox(worldGrp, 260 + side * 14.1, cy, 0, 2.2, 1.85, ch, M.darkGranite, 0, true, false);
      addBox(worldGrp, 260 + side * 14.1, cy, ch, 1.5, 1.75, 0.34, M.hedgeLoropetalum || M.shrubRed, 0, true, false);
    }
  });

  // Helper to build a solid sloped 3D quad-prism strip (top surface + solid retaining walls down to Z=0)
  function addSlopedRampPrism(p0L, p0R, p1L, p1R, matTop, matSide) {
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

  // Symmetrical Left & Right Upward Sloped Ramps + Triangular Red-and-Green Landscaped Islands!
  const redBedMat = new THREE.MeshStandardMaterial({ color: 0x6e241b, roughness: 0.88 });
  [-1, 1].forEach(side => {
    // 1. Sloped Asphalt Driveway Ramp rising from outer plaza (|dx|=66, y=-49.5, z=0.05) -> upper terrace (|dx|=28, y=-30.5, z=2.10)
    const r0in  = [260 + side * 58.0, -48.6, 0.14];
    const r0out = [260 + side * 66.2, -52.0, 0.14];
    const r1in  = [260 + side * 22.0, -31.8, mtPodiumZ + 0.02];
    const r1out = [260 + side * 30.2, -35.2, mtPodiumZ + 0.02];
    if (side === 1) {
      addSlopedRampPrism(r0in, r0out, r1in, r1out, M.asphalt, M.darkGranite);
    } else {
      addSlopedRampPrism(r0out, r0in, r1out, r1in, M.asphalt, M.darkGranite);
    }
    // Crisp white granite edge curbs flanking each sloped ramp
    [0, 1].forEach(edge => {
      const a = edge === 0 ? r0in : r0out;
      const b = edge === 0 ? r1in : r1out;
      const steps = 14;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const cx = a[0] + (b[0] - a[0]) * t;
        const cy = a[1] + (b[1] - a[1]) * t;
        const cz = a[2] + (b[2] - a[2]) * t;
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) / steps + 0.15;
        addBox(worldGrp, cx, cy, cz, segLen, 0.42, 0.22, M.plazaGranite, ang, true, false);
      }
    });

    // 2. Symmetrical Triangular Landscaped Island between central staircase and sloped ramp
    // Triangle corners: A (inner bottom near stairs), B (outer bottom near ramp base), C (inner top near upper apron)
    const A = [260 + side * 15.6, -48.4, 0.18];
    const B = [260 + side * 55.8, -48.4, 0.18];
    const C = [260 + side * 15.6, -32.2, mtPodiumZ + 0.02];
    const triPts = side === 1 ? [A, B, C] : [B, A, C];
    // Green sloped turf triangle
    const turfGeo = new THREE.BufferGeometry();
    turfGeo.setAttribute("position", new THREE.Float32BufferAttribute([
      triPts[0][0], triPts[0][2], -triPts[0][1],
      triPts[1][0], triPts[1][2], -triPts[1][1],
      triPts[2][0], triPts[2][2], -triPts[2][1],
    ], 3));
    turfGeo.computeVertexNormals();
    const turfMesh = new THREE.Mesh(turfGeo, M.grass);
    turfMesh.receiveShadow = true;
    worldGrp.add(turfMesh);
    // Solid stone curb skirt along the front base A-B and outer hypotenuse B-C
    [[A, B], [B, C]].forEach(([p0, p1]) => {
      const steps = 12;
      const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      const segLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / steps + 0.12;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const cx = p0[0] + (p1[0] - p0[0]) * t;
        const cy = p0[1] + (p1[1] - p0[1]) * t;
        const cz = p0[2] + (p1[2] - p0[2]) * t;
        addBox(worldGrp, cx, cy, 0, segLen, 0.55, cz + 0.14, M.plazaGranite, ang, true, false);
      }
    });
    // Signature inner red-foliage triangular flowerbed (红花檵木色块) inset inside the green turf triangle
    const inset = (p, ctr, f) => [ctr[0] + (p[0] - ctr[0]) * f, ctr[1] + (p[1] - ctr[1]) * f, ctr[2] + (p[2] - ctr[2]) * f + 0.08];
    const ctr = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
    const rA = inset(A, ctr, 0.62), rB = inset(B, ctr, 0.62), rC = inset(C, ctr, 0.62);
    const rPts = side === 1 ? [rA, rB, rC] : [rB, rA, rC];
    const redGeo = new THREE.BufferGeometry();
    redGeo.setAttribute("position", new THREE.Float32BufferAttribute([
      rPts[0][0], rPts[0][2], -rPts[0][1],
      rPts[1][0], rPts[1][2], -rPts[1][1],
      rPts[2][0], rPts[2][2], -rPts[2][1],
    ], 3));
    redGeo.computeVertexNormals();
    const redMesh = new THREE.Mesh(redGeo, redBedMat);
    redMesh.receiveShadow = true;
    worldGrp.add(redMesh);

    // Sculpted round trimmed shrubs along the base & upper corner of each triangular island
    [[0.22, 0.12, 0.95], [0.42, 0.12, 1.10], [0.64, 0.12, 0.88], [0.20, 0.45, 1.05], [0.22, 0.78, 1.15]].forEach(([u, v, rad], idx) => {
      const sx = A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v;
      const sy = A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v;
      const sz = A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v;
      const sh = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), idx % 2 === 0 ? M.shrubGreen : M.shrubRed);
      sh.scale.set(1.15, 0.72, 1.15);
      sh.position.set(sx, sz + rad * 0.42, -sy);
      sh.castShadow = true;
      worldGrp.add(sh);
    });
  });

  // 3 Parked Cars ascending the right sloped ramp (matching drone photo!)
  [[0.22, 0xf1f5f9], [0.50, 0x7f1d1d], [0.76, 0x334155]].forEach(([t, col]) => {
    const cx = (260 + 62.1) + ((260 + 26.1) - (260 + 62.1)) * t;
    const cy = -50.8 + (-33.5 - (-50.8)) * t;
    const cz = 0.06 + (mtPodiumZ - 0.04) * t;
    const ang = Math.atan2(-33.5 - (-50.8), (260 + 26.1) - (260 + 62.1));
    const cMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.35 });
    addBox(worldGrp, cx, cy, cz + 0.20, 4.1, 1.75, 0.72, cMat, ang, true, false);
    addBox(worldGrp, cx, cy, cz + 0.90, 2.15, 1.52, 0.56, M.glassWin, ang, true, false);
  });

  applySurvey6465();
  // West Palm Roundabout (granite curb + cross paths + sculpted central monument matching photo_04)
  addCyl(worldGrp, 140, -135, 0.01, 0.07, 25.3, 25.3, 36, M.asphalt, false);
  addCyl(worldGrp, 140, -135, 0.015, 0.13, 18.6, 18.6, 36, M.plazaGranite, false);
  addCyl(worldGrp, 140, -135, 0.02, 0.16, 17.6, 17.6, 36, M.grass, false);
  addBox(worldGrp, 140, -135, 0.12, 34, 2.6, 0.08, M.plazaGranite, 0, false);
  addBox(worldGrp, 140, -135, 0.12, 2.6, 34, 0.08, M.plazaGranite, 0, false);
  addCyl(worldGrp, 140, -135, 0.14, 0.36, 4.4, 4.6, 24, M.plazaGranite, true);
  addCyl(worldGrp, 140, -135, 0.36, 1.55, 1.35, 1.75, 16, M.white, true);
  addBox(worldGrp, 140, -135, 1.55, 1.25, 1.25, 2.65, M.white, 0.35, true);
  addBox(worldGrp, 140, -135, 4.20, 0.72, 0.72, 1.05, M.gold, 0.35, true);
  colliders.push({type:"obb",cx:140,cy:-135,hw:4.5,hd:4.5,cos:1,sin:0,maxZ:1.7});

  // 400m Track (true semicircular ends, clean elevation separation — zero Z-fighting!) & FIFA Soccer Pitch + 3D Goals
  addBox(worldGrp,226,163,.012,92,181,.023,M.track,0,false);
  addBox(worldGrp, 226, 163, 0.02, 92, 84.4, 0.05, M.track, 0, false);
  addCyl(worldGrp, 226, 205.2, 0.02, 0.05, 46, 46, 40, M.track, false);
  addCyl(worldGrp, 226, 120.8, 0.02, 0.05, 46, 46, 40, M.track, false);
  for (let lane = 0; lane < 7; lane++) {
    const r = 36.5 + lane * 1.35;
    [-1, 1].forEach(sx => addBox(worldGrp, 226 + sx * r, 163, 0.076, 0.12, 84.4, 0.016, M.roadWhite, 0, false));
    [120.8, 205.2].forEach(cy => {
      const arc = new THREE.Mesh(new THREE.RingGeometry(r - 0.07, r + 0.07, 32, 1, cy > 163 ? 0 : Math.PI, Math.PI), M.roadWhite);
      arc.rotation.x = -Math.PI / 2; arc.position.set(226, 0.088, -cy);
      worldGrp.add(arc);
    });
  }
  const pitchMesh = new THREE.Mesh(new THREE.BoxGeometry(68, 0.06, 104), M.soccerPitch);
  pitchMesh.position.set(226, 0.105, -163); pitchMesh.receiveShadow = true;
  worldGrp.add(pitchMesh);
  // Twin 3D Soccer Goals
  [112, 214].forEach(gy => {
    [-3.6, 3.6].forEach(gx => addCyl(bldGrp, 226 + gx, gy, 0.08, 2.5, 0.07, 0.07, 8, M.roadWhite));
    addBox(bldGrp, 226, gy, 2.46, 7.3, 0.14, 0.14, M.roadWhite);
  });

  const applySurvey6666=surveyBlock(-131,147,-141,145,.8,1.1);
  // Auto Driving Training Pad (对照高德高清卫星图：浅灰水泥场地 + 西侧S弯 + 倒车入库/侧方停车库位 + 坡道直线)
  (function buildDrivingPad() {
    const dp = new THREE.Shape();
    // 严格贴合西北斜向围墙内侧的多边形水泥场（Y=96..204）
    [[-154, 96], [-109, 96], [-109, 204], [-141, 204], [-156, 134]].forEach((p, i) => i === 0 ? dp.moveTo(p[0], p[1]) : dp.lineTo(p[0], p[1]));
    dp.closePath();
    const dGeo = new THREE.ShapeGeometry(dp);
    const posA = dGeo.attributes.position, uvA = new Float32Array(posA.count * 2);
    for (let i = 0; i < posA.count; i++) { uvA[i * 2] = posA.getX(i) * 0.08; uvA[i * 2 + 1] = posA.getY(i) * 0.08; }
    dGeo.setAttribute("uv", new THREE.BufferAttribute(uvA, 2));
    const dm = new THREE.Mesh(dGeo, M.plazaGranite);
    dm.rotation.x = -Math.PI / 2; dm.position.y = 0.055; dm.receiveShadow = true;
    worldGrp.add(dm);
  })();
  // 西侧S弯（曲线行驶）弧形绿化岛与弯道标线
  addCyl(worldGrp, -149.5, 140, 0.04, 0.10, 6.5, 6.5, 18, M.grass, false);
  addCyl(worldGrp, -144.0, 122, 0.04, 0.10, 5.2, 5.2, 16, M.grass, false);
  const sCurvePts = [[-144,102],[-148,114],[-140,126],[-145,138],[-150,150],[-144,166],[-141,184],[-140,198]];
  for (let i = 0; i < sCurvePts.length - 1; i++) {
    const [x0, y0] = sCurvePts[i], [x1, y1] = sCurvePts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
    [-2.4, 2.4].forEach(off => {
      const nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off;
      addBox(worldGrp, (x0 + x1) * 0.5 + nx, (y0 + y1) * 0.5 + ny, 0.074, len + 0.4, 0.18, 0.015, M.roadYellow, ang, false);
    });
  }
  // 中部倒车入库与东侧坡道/直线训练车道
  [-134, -126, -118, -112].forEach(lx => addBox(worldGrp, lx, 152, 0.074, 0.18, 96, 0.015, M.roadWhite, 0, false));
  for (let py = 108; py <= 194; py += 12) {
    addBox(worldGrp, -130, py, 0.074, 8.0, 0.16, 0.015, M.roadWhite, 0, false);
    addBox(worldGrp, -122, py + 4, 0.074, 8.0, 0.16, 0.015, M.roadYellow, 0, false);
  }
  // 驾训场南端低矮蓝顶/灰顶实训管理用房（对应卫星图驾训场底边条形建筑）
  addBox(bldGrp, -131.5, 90.5, 0, 44, 8.2, 3.8, M.white, 0, true, true);
  addBox(bldGrp, -131.5, 90.5, 3.8, 45.0, 9.0, 0.65, M.blueRoof, 0, true, false);

  applySurvey6666();
  // West Campus Secondary Track & 7-a-Side Soccer Pitch (西区小足球场: shifted SW to -385, 41 to clear road hedge, crisp white lanes + striped FIFA turf + 3D goals!)
  (function buildWestTrack() {
    const wtGrp = new THREE.Group();
    wtGrp.position.set(-370,0,-42);wtGrp.scale.set(1.63,1,1.29);
    wtGrp.rotation.y=-.326;
    const halfS = 23, outerR = 19.2;

    // 1. Red rubberized 200m running track oval
    const wt = new THREE.Shape();
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI * 0.5 + (Math.PI * i) / 24;
      const x = halfS + outerR * Math.cos(a), y = outerR * Math.sin(a);
      i === 0 ? wt.moveTo(x, y) : wt.lineTo(x, y);
    }
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * 0.5 + (Math.PI * i) / 24;
      wt.lineTo(-halfS + outerR * Math.cos(a), outerR * Math.sin(a));
    }
    wt.closePath();
    const wMesh = new THREE.Mesh(new THREE.ShapeGeometry(wt), M.track);
    wMesh.rotation.x = -Math.PI / 2;
    wMesh.position.y = 0.065;
    wMesh.receiveShadow = true;
    wtGrp.add(wMesh);

    // 2. Crisp white concentric running-track lane lines (5 lanes)
    for (let lane = 0; lane < 5; lane++) {
      const r = 13.4 + lane * 1.25;
      [-1, 1].forEach(sz => {
        const str = new THREE.Mesh(new THREE.BoxGeometry(halfS * 2, 0.014, 0.11), M.roadWhite);
        str.position.set(0, 0.082, sz * r);
        wtGrp.add(str);
      });
      [-1, 1].forEach(sx => {
        const arc = new THREE.Mesh(
          new THREE.RingGeometry(r - 0.06, r + 0.06, 28, 1, sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, Math.PI),
          M.roadWhite
        );
        arc.rotation.x = -Math.PI / 2;
        arc.position.set(sx * halfS, 0.084, 0);
        wtGrp.add(arc);
      });
    }

    // 3. Realistic striped green turf soccer pitch with crisp white markings (rotated so goals sit at ±X ends)
    const wi = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.05, 45.6), M.soccerPitch);
    wi.rotation.y = Math.PI / 2;
    wi.position.y = 0.095;
    wi.receiveShadow = true;
    wtGrp.add(wi);

    // 4. Twin 3D white soccer goals with back frames & nets at both ends
    const netMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, wireframe: true, transparent: true, opacity: 0.72 });
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8);
    [-1, 1].forEach(side => {
      const gx = side * 22.1;
      [-2.8, 2.8].forEach(gz => {
        const post = new THREE.Mesh(postGeo, M.roadWhite);
        post.position.set(gx, 1.18, gz);
        post.castShadow = true;
        wtGrp.add(post);
        // Rear stanchion support
        const backP = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), M.roadWhite);
        backP.position.set(gx + side * 1.15, 1.15, gz);
        wtGrp.add(backP);
        const topTie = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.08), M.roadWhite);
        topTie.position.set(gx + side * 0.58, 2.24, gz);
        wtGrp.add(topTie);
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 5.72), M.roadWhite);
      bar.position.set(gx, 2.26, 0);
      bar.castShadow = true;
      wtGrp.add(bar);
      const net = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.15, 5.6), netMat);
      net.position.set(gx + side * 0.58, 1.16, 0);
      wtGrp.add(net);
    });

    worldGrp.add(wtGrp);
  })();

  // Track & Lake & Minimap building registry

  // SE Xuehai Lake + Animated Water + Sloped Grass Embankment + Riprap Shore + Balustrades + Octagonal Pavilion
  const lakePts=[[532,-53.8],[533,-48],[536,-43],[542,-38],[548,-35],[560,-32],[565,-29],[568,-23],[571,-13],[574,-10],[594,-10],[600,-13],[612,-17],[619,-23],[620,-30],[619,-39],[621,-53],[620,-68],[616,-71],[605,-69],[598,-65],[592,-60],[586,-56],[581,-54],[576,-56],[572,-61],[569,-68],[563,-71],[551,-71],[543,-70],[537,-67],[533,-62],[532,-58.2]];
  const lShape = new THREE.Shape();
  lakePts.forEach((p, i) => i === 0 ? lShape.moveTo(p[0], p[1]) : lShape.lineTo(p[0], p[1]));
  lShape.closePath();
  const lakeMesh = new THREE.Mesh(new THREE.ShapeGeometry(lShape), M.waterMat); lakeMesh.userData.noBatch = true;
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.y = 0.12;
  worldGrp.add(lakeMesh);

  // Sloped green lawn embankment along north/east shores (photo_11) + stepped granite SW shoreline apron
  const bank6=(()=>{
    const ox=524,oy=-88,nx=63,ny=47,step=2,H=new Float32Array(nx*ny);
    const smooth=(v,a,b)=>THREE.MathUtils.smoothstep(v,a,b);
    const ridge=[[543,-30,1.4],[557,-25,1.5],[568,-5,1.2],[596,-3,1.4],[625,-14,1.5],[629,-41,1.35],[629,-68,.95]];
    const hills=[[636,-44,9,20,1.05],[599,-79,14,6,.82],[537,-18,10,9,1.12]];
    function level(x,y){
      if(y>=3||pointInPoly2D(x,y,lakePts))return -.046;
      const shore=distToPolyEdge(x,y,lakePts);
      let z=0;
      for(const [u,v,a,b,h] of hills)z=Math.max(z,h*Math.max(0,1-((x-u)/a)**2-((y-v)/b)**2)**1.65);
      for(let k=1;k<ridge.length;k++){
        const [u,v,h]=ridge[k-1],[a,b,l]=ridge[k],dx=a-u,dy=b-v;
        const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)));
        const d=Math.hypot(x-u-t*dx,y-v-t*dy);
        z=Math.max(z,(h+(l-h)*t)*(1-smooth(d,.45,5.87)));
      }
      const limit=smooth(shore,2.6,5.75)*smooth(-y,-3,3)*smooth(646-x,0,4);
      return z*limit*(1+.055*Math.cos(.72*x-.17*y)+.035*Math.sin(y*.83))-.046;
    }
    const pos=[],uv=[],idx=[];
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const x=ox+i*step,y=oy+j*step,k=j*nx+i;
      H[k]=level(x,y);pos.push(x,H[k],-y);uv.push(x*.1,y*.1)
    }
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const a=j*nx+i,b=a+1,c=b+nx,d=a+nx;
      if(Math.max(H[a],H[b],H[c],H[d])>0)idx.push(a,b,c,a,c,d);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,M.grass);mesh.receiveShadow=true;worldGrp.add(mesh);
    function height(x,y){
      const u=(x-ox)/step,v=(y-oy)/step;
      if(u<0||v<0||u>=nx-1||v>=ny-1)return 0;
      const i=Math.floor(u),j=Math.floor(v),a=j*nx+i,b=a+1,c=b+nx,d=a+nx,r=u-i,t=v-j;
      return Math.max(0,r>t?H[a]*(1-r)+H[b]*(r-t)+H[c]*t:H[a]*(1-t)+H[c]*r+H[d]*(t-r))
    }
    return {height,faces:idx.length/3};
  })();
  // SW & West lakeside granite promenade apron
  addBox(worldGrp, 525, -56, 0.02, 12, 34, 0.08, M.plazaGranite, 0, false);
  addBox(worldGrp, 547, -76, 0.02, 40, 5, 0.07, M.plazaGranite, 0, false);

  // Natural riprap shoreline rocks & open-baluster white Chinese stone balustrades (open pier entry at i===12!)
  for (let i = 0; i < lakePts.length; i++) {
    if (i === lakePts.length - 1) continue; // Open 4.4m gateway directly onto the pier (y=-58.2..-53.8)!
    const p0 = lakePts[i], p1 = lakePts[(i + 1) % lakePts.length];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], segL = Math.hypot(dx, dy);
    const midX=(p0[0]+p1[0])*0.5,midY=(p0[1]+p1[1])*0.5,inX = dy / segL,inY = -dx / segL;

    const steps = Math.max(2, Math.floor(segL / 2.2));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const rx = p0[0] + dx * t + inX * 0.72, ry = p0[1] + dy * t + inY * 0.72;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56 + (s % 3) * 0.20, 0), M.boulder);
      rock.scale.set(1.30, 0.52, 1.05); rock.position.set(rx, 0.14, -ry); rock.rotation.y = s * 1.1;
      bldGrp.add(rock);
    }
    const ang = Math.atan2(dy, dx);
    addBox(bldGrp, midX, midY, 0.96, segL, 0.14, 0.11, M.white, ang, false);
    addBox(bldGrp, midX, midY, 0.34, segL, 0.14, 0.10, M.white, ang, false);
    const nBal = Math.max(2, Math.floor(segL / 0.75));
    for (let b = 0; b < nBal; b++) {
      const bt = (b + 0.5) / nBal;
      addBox(bldGrp, p0[0] + dx * bt, p0[1] + dy * bt, 0.42, 0.08, 0.08, 0.54, M.white, ang, false);
    }
    for (let s = 0; s <= Math.floor(segL / 3.2); s++) {
      const t = s / Math.max(1, Math.floor(segL / 3.2));
      const px = p0[0] + dx * t, py = p0[1] + dy * t;
      addBox(bldGrp, px, py, 0.20, 0.24, 0.24, 0.96, M.white, 0, true);
    }
  }
  const lotusGrp=new THREE.Group();lotusGrp.userData.noBatch=true;worldGrp.add(lotusGrp);
  const padMat6=new THREE.MeshStandardMaterial({color:0x477638,roughness:.56,side:THREE.DoubleSide});
  const budMat6=new THREE.MeshStandardMaterial({color:0xf7a4a4,roughness:.75});
  const petal6=new THREE.SphereGeometry(1,6,4);
  const pad6=new THREE.CircleGeometry(1,18,.12,5.96);
  for(let i=0;i<42;i++){
    const a=i*2.39996,r=10+i%7*3.4,lx=582+Math.cos(a)*r*1.2,ly=-46+Math.sin(a)*r*.8;
    if(!pointInPoly2D(lx,ly,lakePts)||distToPolyEdge(lx,ly,lakePts)<1.5)continue;
    const p=new THREE.Mesh(pad6,padMat6);p.rotation.set(-Math.PI/2,0,a);p.scale.set(.24+.035*(i%6),.32,.32);
    p.position.set(lx,.154,-ly);lotusGrp.add(p);
    if(i%4===0)for(let j=0;j<7;j++){
      const u=j*6.283/7,m=new THREE.Mesh(petal6,budMat6);
      m.scale.set(.047,.098,.036);m.position.set(lx+.062*Math.sin(u),.225,-ly+.062*Math.cos(u));
      m.rotation.set(.71,u,0,'YXZ');lotusGrp.add(m)
    }
  }
  // Match the gentle approach already defined by getGroundHeight.
  addSlopedRampPrism([524,-54.10,.09],[524,-57.90,.09],[527,-54.10,.50],[527,-57.90,.50],M.plazaGranite,M.darkGranite);
  const applySurvey6864=surveyBlock(558,-56,541,-56,1,1,0,'hero_pavilion');
  // Pier, Octagonal Island + Open-Baluster Stone Railings + 8 Vermilion Columns + Flared Pagoda Roof + Ridge Ribs!
  addBox(bldGrp, 551, -56, 0.05, 14, 3.8, 0.45, M.plazaGranite, 0, true);
  [-1.7, 1.7].forEach(dy => {
    addBox(bldGrp, 549, -56 + dy, 0.98, 9, 0.12, 0.10, M.white, 0, false);
    addBox(bldGrp, 549, -56 + dy, 0.48, 9, 0.12, 0.10, M.white, 0, false);
    for (let bx = 544.5; bx <= 552.5; bx += 0.8) addBox(bldGrp, bx, -56 + dy, 0.52, 0.08, 0.08, 0.48, M.white, 0, false);
    for (let px = 544.5; px <= 553; px += 2.6) addBox(bldGrp, px, -56 + dy, 0.48, 0.20, 0.20, 0.92, M.white, 0, true);
  });
  addCyl(bldGrp, 558, -56, 0.0, 0.55, 6.2, 6.2, 8, M.plazaGranite, true);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    addCyl(bldGrp, 558 + 3.6 * Math.cos(a), -56 + 3.6 * Math.sin(a), 0.55, 4.1, 0.18, 0.18, 10, M.terracotta);
    if (k !== 4) { // Keep West pier threshold (k=4, a=PI) open for seamless riding onto the pavilion!
      addBox(bldGrp, 558 + 5.7 * Math.cos(a), -56 + 5.7 * Math.sin(a), 0.55, 0.20, 0.20, 0.92, M.white, 0, true);
    }
    const kn = (k + 1) % 8;
    if (k !== 3 && k !== 4) {
      const an = kn * Math.PI / 4;
      const px0 = 558 + 5.7 * Math.cos(a), py0 = -56 + 5.7 * Math.sin(a);
      const px1 = 558 + 5.7 * Math.cos(an), py1 = -56 + 5.7 * Math.sin(an);
      const rl = Math.hypot(px1 - px0, py1 - py0), ra = Math.atan2(py1 - py0, px1 - px0);
      addBox(bldGrp, (px0 + px1) * 0.5, (py0 + py1) * 0.5, 1.32, rl, 0.12, 0.10, M.white, ra, false);
      addBox(bldGrp, (px0 + px1) * 0.5, (py0 + py1) * 0.5, 0.72, rl, 0.12, 0.08, M.white, ra, false);
    }
  }
  addCyl(bldGrp, 558, -56, 3.85, 4.15, 3.7, 3.7, 8, M.terracotta);
  const pavLant = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), M.redRoof);
  pavLant.position.set(558, 3.45, 56); bldGrp.add(pavLant);

  function addFlaredPagodaRoof(zBase, rOut, rMid, rTop, hTot) {
    const specs = [
      [rOut, zBase + 0.52, 0.28],
      [rMid, zBase + 0.05, 0.08],
      [rMid * 0.72, zBase + hTot * 0.36, 0.05],
      [rMid * 0.44, zBase + hTot * 0.68, 0.02],
      [rTop, zBase + hTot, 0.0],
    ];
    const rings = specs.map(([rad, zz, lift]) => {
      const r = [];
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + Math.PI / 8;
        r.push([558 + rad * Math.cos(a), -56 + rad * Math.sin(a), zz + lift]);
      }
      return r;
    });
    const roofMesh = new THREE.Mesh(MOD.buildLoftedQuadStrip(rings, true), M.redRoof);
    roofMesh.castShadow = true; roofMesh.receiveShadow = true;
    bldGrp.add(roofMesh);
    // 8 Upturned hip-ridge ribs (垂脊翘角)
    for (let k = 0; k < 8; k++) {
      for (let ri = 0; ri < rings.length - 1; ri++) {
        const pa = rings[ri][k], pb = rings[ri + 1][k];
        const v0 = new THREE.Vector3(pa[0], pa[2] + 0.05, -pa[1]);
        const v1 = new THREE.Vector3(pb[0], pb[2] + 0.05, -pb[1]);
        const dv = v1.clone().sub(v0);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, dv.length() + 0.06, 0.13), M.terracotta);
        rib.position.copy(v0).addScaledVector(dv, 0.5);
        rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
        bldGrp.add(rib);
      }
    }
  }
  addFlaredPagodaRoof(4.0, 5.4, 4.2, 2.2, 1.55);
  addFlaredPagodaRoof(5.45, 3.8, 2.8, 0.25, 2.05);
  addCyl(bldGrp, 558, -56, 7.4, 8.5, 0.12, 0.12, 10, M.gold);

  applySurvey6864();
  const applySurvey6930=surveyBlock(260,-181,260,-187,1,1,0,'hero_south_gate');
  // 4. Hero Landmarks (Full Blender-Parity Architectural Geometry)
  // 4.1 South Gate (260, -181)
  addBox(bldGrp, 260, -181, 0, 22.6, 1.5, 0.24, M.darkGranite, 0, true, true);
  addBox(bldGrp, 260, -181, 0.24, 22.0, 1.2, 2.06, M.plazaGranite, 0, true, true);
  addBox(bldGrp, 260, -181, 2.30, 22.4, 1.4, 0.16, M.darkGranite, 0, true);
  addContactAO(260, -181, 24.4, 1.6, 0, 0.9);
  minimapBuildings.push({ cx: 260, cy: -181, sx: 26, sy: 3, rotZ: 0, kind: "landmark" });

  // High-contrast 3D-look embossed gold lettering on South Gate stone wall (photo_02!)
  addBox(bldGrp, 260, -181.62, 0.62, 20.6, 0.10, 1.38, M.darkGranite, 0, false, false);
  (function() {
    const c = document.createElement("canvas");
    c.width = 2048; c.height = 196;
    const ctx = c.getContext("2d");
    ctx.font = "bold 151px STKaiti, KaiTi, 'Noto Serif CJK SC', serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    // Deep relief drop shadow + bronze edge bevel + bright gold face
    ctx.fillStyle = "rgba(18, 10, 2, 0.85)";
    ctx.fillText("娄 底 职 业 技 术 学 院", c.width / 2 + 5, c.height / 2 + 6);
    ctx.lineWidth = 8; ctx.strokeStyle = "#451a03";
    ctx.strokeText("娄 底 职 业 技 术 学 院", c.width / 2, c.height / 2);
    const grd = ctx.createLinearGradient(0, 56, 0, 200);
    grd.addColorStop(0.0, "#fef9c3");
    grd.addColorStop(0.45, "#facc15");
    grd.addColorStop(1.0, "#b45309");
    ctx.fillStyle = grd;
    ctx.fillText("娄 底 职 业 技 术 学 院", c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const gateSign = new THREE.Mesh(
      new THREE.PlaneGeometry(19.8, 1.9),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, metalness: 0.55, roughness: 0.24 })
    );
    gateSign.position.set(260, 1.32, 181.72);
    gateSign.userData.noBatch=true;
    gateSign.material.emissiveMap=tex;
    gateSign.material.emissive.setHex(0xffb748);
    gateSign.material.emissiveIntensity=.34;
    tex.anisotropy=4;
    bldGrp.add(gateSign);
  })();

  for(const z of [180.06,181.94]){
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(239,8.98,z),new THREE.Vector3(260,14.53,z),new THREE.Vector3(281,8.98,z));
    const fascia=new THREE.Mesh(new THREE.TubeGeometry(curve,68,.218,12,false),M.gold);
    fascia.castShadow=true;fascia.receiveShadow=true;bldGrp.add(fascia);
    for(let i=1;i<22&&z<181;i++){
      const p=curve.getPoint(i/22);
      addBox(bldGrp,p.x,-181,p.y-.05,.105,1.9,.11,M.gold,0,true);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=260+side*(24.7-i*.36),y=-191-8.9*i;
      const potStart=worldGrp.children.length;
      addCyl(worldGrp,x,y,.07,.35,1.83,1.73,18,M.plazaGranite,true);
      addCyl(worldGrp,x,y,.35,.47,1.68,1.68,18,M.hedgeHolly,true);
      addCyl(worldGrp,x,y,.47,.51,.97,1.02,18,M.hedgeLoropetalum,false);
      crash12.kit(crash12.make('pot',x,y),worldGrp.children.slice(potStart),'pot');
    }
  }
  // Cultural Plaza entrance granite spherical bollards (visible flanking gate openings + plaza threshold, photo_02!)
  for (let bx = 249.5; bx <= 270.5; bx += 3.0) {
    const first12=bldGrp.children.length;
    addCyl(bldGrp, bx, -173.6, 0.04, 0.36, 0.22, 0.24, 10, M.darkGranite);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), M.plazaGranite);
    ball.position.set(bx, 0.60, 173.6);
    ball.castShadow = true; ball.receiveShadow = true;
    bldGrp.add(ball);
    crash12.kit(crash12.make('stone',bx,-173.6),bldGrp.children.slice(first12),'stone1');
  }
  [244.0, 246.2, 273.8, 276.0].forEach(bx => {
    [-184.2, -177.2].forEach(by => {
      const first12=bldGrp.children.length;
      addCyl(bldGrp, bx, by, 0.04, 0.36, 0.20, 0.22, 10, M.darkGranite);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), M.plazaGranite);
      ball.position.set(bx, 0.58, -by);
      ball.castShadow = true;
      bldGrp.add(ball);
      crash12.kit(crash12.make('stone',bx,by),bldGrp.children.slice(first12),'stone2');
    });
  });

  [-1, 1].forEach(s => {
    addBox(bldGrp, 260 + s * 12.2, -181, 0, 2.4, 1.5, 2.56, M.redGranite, 0, true, true);
    const portSign = makeSignPlane(s < 0 ? "出口" : "进口", 1.8, 0.85, "transparent", "#fde047", "bold 115px Microsoft YaHei, sans-serif", 512, 256);
    portSign.position.set(260 + s * 12.2, 1.8, 181.78);
    bldGrp.add(portSign);
    [-1.2, 1.2].forEach(dy => {
      addBox(bldGrp, 260 + s * 21.0, -181 + dy, 0, 2.4, 1.4, 11.2, M.darkGranite, 0, true, true);
      addBox(bldGrp, 260 + s * 21.0, -181 + dy, 11.2, 2.6, 1.6, 0.25, M.silver);
    });
    [3.5, 7.0, 10.2].forEach(rz => addBox(bldGrp, 260 + s * 21.0, -181, rz, 1.8, 1.2, 0.45, M.darkGranite));
    addBox(bldGrp, 260 + s * 42.2, -181, 0, 2.4, 3.0, 0.44, M.darkGranite);

    // Smooth lofted continuous golden cantilevered wing arches (high shoulder start + bold fascia matching photo_02!)
    const segsA = 28;
    const archX = t => 260 + s * (19.6 + t * 22.6);
    const archZ = t => 8.95 + 0.90 * Math.sin(t * Math.PI * 0.58) - 9.35 * Math.pow(t, 1.58);
    [-1.05, 1.05].forEach(ay => {
      const rings = [];
      for (let i = 0; i <= segsA; i++) {
        const t = i / segsA;
        const ax = archX(t), az = archZ(t);
        const dt = 0.01;
        const dx = archX(Math.min(1, t + dt)) - archX(Math.max(0, t - dt));
        const dz = archZ(Math.min(1, t + dt)) - archZ(Math.max(0, t - dt));
        const dlen = Math.hypot(dx, dz) || 1;
        const nx = -dz / dlen, nz = dx / dlen;
        const bw = 0.28, bh = (t > 0.05 && t < 0.90) ? 0.44 : 0.28;
        rings.push([
          [ax - nx * bh * s, -181 + ay - bw, az - nz * bh * s],
          [ax - nx * bh * s, -181 + ay + bw, az - nz * bh * s],
          [ax + nx * bh * s, -181 + ay + bw, az + nz * bh * s],
          [ax + nx * bh * s, -181 + ay - bw, az + nz * bh * s],
        ]);
      }
      const wMesh = new THREE.Mesh(MOD.buildLoftedQuadStrip(rings, true), M.gold);
      wMesh.castShadow = true; wMesh.receiveShadow = true;
      bldGrp.add(wMesh);
    });
    // Slope-aligned transverse louver ribs (no stair-step protrusion above pylon top!)
    for (let i = 1; i < segsA; i++) {
      const t = i / segsA;
      const ax = archX(t), az = archZ(t);
      const dx = archX(t + 0.01) - archX(t - 0.01);
      const dz = archZ(t + 0.01) - archZ(t - 0.01);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 2.02), M.gold);
      rib.position.set(ax, az, 181);
      rib.rotation.z = Math.atan2(dz, dx);
      rib.castShadow = true;
      bldGrp.add(rib);
    }
    [0.12, 0.42, 0.68].forEach(tc => {
      const pTop = new THREE.Vector3(260 + s * 21.0, 10.6, 181);
      const pBot = new THREE.Vector3(archX(tc), archZ(tc), 181);
      const dv = pBot.clone().sub(pTop);
      const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, dv.length(), 6), M.silver);
      cab.position.copy(pTop).addScaledVector(dv, 0.5);
      cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
      bldGrp.add(cab);
    });
    // Guardhouse with recessed glass & boom barrier
    const gx = 260 + s * 26.5;
    addBox(bldGrp, gx, -181, 0, 6.2, 4.0, 3.3, M.terracotta, 0, true, true);
    addBox(bldGrp, gx, -181, 1.1, 4.4, 4.15, 1.6, M.glassWin);
    addBox(bldGrp, gx, -181, 3.3, 7.6, 5.0, 0.32, M.white);
    addBox(bldGrp, gx, -181, 3.62, 7.8, 5.2, 0.16, M.terracotta);
    // Operable barrier below.
  });
  [-9, -5.4, -1.8, 1.8, 5.4, 9].forEach(lx => {
    addCyl(bldGrp, 260 + lx, -181, 2.42, 2.75, 0.06, 0.06, 8, M.silver);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), M.lampBulb);
    bulb.position.set(260 + lx, 2.95, 181);
    bldGrp.add(bulb);
  });
  applySurvey6930();
  // 3 Main Teaching Building Ceremonial Flagpoles + 2 Track Stadium Flagpoles (1 Draw Call Vertex-Shader Wind Flags!)
  addBox(bldGrp, 260, -125, 0, 8.0, 2.6, 0.7, M.redGranite,0,true,true);
  const flagDefs = [
    { x: 257.6, y: -125, h: 13.0, w: 1.95, fh: 1.24, col: 0x1d4ed8, phase: 0.0 },
    { x: 260.0, y: -125, h: 14.6, w: 2.35, fh: 1.52, col: 0xdc2626, phase: 1.1 },
    { x: 262.4, y: -125, h: 13.0, w: 1.95, fh: 1.24, col: 0xf8fafc, phase: 2.2 },
    { x: 222.0, y: 82,  h: 12.0, w: 1.85, fh: 1.18, col: 0xdc2626, phase: 3.1 },
    { x: 226.0, y: 82,  h: 11.2, w: 1.70, fh: 1.10, col: 0x0ea5e9, phase: 4.3 },
  ];
  flagDefs.forEach(fd => {
    const pole=addCyl(bldGrp, fd.x, fd.y, fd.y < 0 ? 0.7 : 0.0, fd.h, 0.08, 0.09, 10, M.silver);
    const a=fd.body12=crash12.make('flag',fd.x,fd.y);a.h=fd.h/2;
    crash12.kit(a,[pole],'flag'+fd.h);
  });
  const windFlagMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uSunCol: { value: new THREE.Color(0xfff4e0) },
      uAmbient: { value: 0.52 },
    },
    vertexShader: `
      uniform float uTime;
      attribute vec3 aColor;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vWaveSlope;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vColor = aColor;
        float pin = uv.x * uv.x;
        float gust = 0.82 + 0.28 * sin(uTime * 0.95 + aPhase);
        float w1 = sin(uv.x * 7.5 - uTime * 4.4 + aPhase) * 0.24 * pin * gust;
        float w2 = sin(uv.x * 13.0 - uTime * 7.1 + uv.y * 2.5 + aPhase) * 0.07 * pin;
        float droop = -0.14 * pin * (1.0 - 0.35 * gust);
        vec3 p = position;
        p.z += w1 + w2;
        p.y += droop;
        vWaveSlope = cos(uv.x * 7.5 - uTime * 4.4 + aPhase) * pin;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunCol;
      uniform float uAmbient;
      varying vec3 vColor;
      varying float vWaveSlope;
      varying vec2 vUv;
      void main() {
        float foldShade = clamp(0.86 + vWaveSlope * 0.28, 0.58, 1.18);
        vec3 lit = vColor * (uAmbient + (1.0 - uAmbient) * foldShade) * mix(vec3(1.0), uSunCol, 0.45);
        // Subtle golden emblem accent on red flag upper-hoist corner
        float isRed = step(0.7, vColor.r) * step(vColor.g, 0.35);
        float starMask = smoothstep(0.18, 0.14, length(vUv - vec2(0.18, 0.72))) * isRed;
        lit = mix(lit, vec3(1.0, 0.86, 0.24), starMask * 0.85);
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
  const windFlagsMesh = (() => {
    const parts = [];
    let totalV = 0;
    flagDefs.forEach(fd => {
      const g = new THREE.PlaneGeometry(fd.w, fd.fh, 18, 6).toNonIndexed();
      // Shift so hoist edge (uv.x = 0) sits right on the flagpole at x = fd.x
      g.translate(fd.x + fd.w * 0.5 + 0.08, fd.h - fd.fh * 0.5 - 0.18, -fd.y);
      const cnt = g.attributes.position.count;
      const c = new THREE.Color(fd.col);
      const colA = new Float32Array(cnt * 3);
      const phA = new Float32Array(cnt);
      for (let i = 0; i < cnt; i++) {
        colA[i * 3] = c.r; colA[i * 3 + 1] = c.g; colA[i * 3 + 2] = c.b;
        phA[i] = fd.phase;
      }
      g.setAttribute("aColor", new THREE.BufferAttribute(colA, 3));
      g.setAttribute("aPhase", new THREE.BufferAttribute(phA, 1));
      fd.body12.fabric={start:totalV,count:cnt,rest:g.attributes.position.array.slice()};
      totalV += cnt;
      parts.push(g);
    });
    const pos = new Float32Array(totalV * 3), uv = new Float32Array(totalV * 2);
    const col = new Float32Array(totalV * 3), ph = new Float32Array(totalV);
    let off = 0;
    parts.forEach(g => {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      uv.set(g.attributes.uv.array, off * 2);
      col.set(g.attributes.aColor.array, off * 3);
      ph.set(g.attributes.aPhase.array, off);
      off += c;
      g.dispose();
    });
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    mg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    mg.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    mg.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    mg.computeBoundingSphere();
    const m = new THREE.Mesh(mg, windFlagMat);
    m.userData.noBatch = true;
    m.frustumCulled = false;
    bldGrp.add(m);
    return m;
  })();

  const applySurvey7184=surveyBlock(260,-11,255,-24,1.09,1);
  // 4.2 Main Teaching Building (主教学楼, 260, -11 — sitting on elevated Z=2.10m terrace with 2-story red-brick portico)
  const adminZ0 = 2.10;
  const adminH = 23.1;
  addBox(bldGrp, 260, -11, 0, 130.5, 24.5, adminZ0, M.darkGranite, 0, true, true);
  addContactAO(260, -11, 130.5, 24.5, 0, 2.2, 0.108);
  minimapBuildings.push({ cx: 260, cy: -11, sx: 130.5, sy: 24.5, rotZ: 0, kind: "landmark" });
  addBox(bldGrp, 260, -11, adminZ0, 89.2, 20.6, adminH, M.terracotta, 0, true, true);
  [[214.5, 246.5], [273.5, 305.5]].forEach(([x0, x1]) => {
    batcher.addRecessedFacade([x0, -22.6], [x1, -22.6], adminZ0, 6, 3.85, 9, { addAC:true, wallKey: "terracottaBox", frameKey: "whiteBox", pierRatio: 0.34, spandrelH: 1.1, recess: 0.32 });
    batcher.addRecessedFacade([x1, 0.6], [x0, 0.6], adminZ0, 6, 3.85, 9, { addAC:true, wallKey: "terracottaBox", frameKey: "whiteBox", pierRatio: 0.34, spandrelH: 1.1, recess: 0.32 });
    [x0 + 3.6, x1 - 3.6].forEach(vx => addBox(bldGrp, vx, -22.72, adminZ0, 1.4, 0.36, adminH, M.white));
  });
  // Shaded recesses, drip caps and small-hardware reveals on existing teaching bays.
  for(const [l,r] of [[214.5,246.5],[273.5,305.5]]){
    for(let j=0;j<6;j++){
      const h=adminZ0+3.85*j;
      batcher.push('terracottaBox',(l+r)/2,-22.68,h+3.765,r-l,.48,.165);
      batcher.push('mullion',(l+r)/2,-22.785,h+3.663,r-l,.19,.042);
      for(let k=0;k<9;k++){
        const x=l+(k+.5)*(r-l)/9;
        batcher.push('whiteBox',x,-22.555,h+1.095,2.53,.52,.144);
        batcher.push('mullion',x,-22.402,h+2.98,2.36,.09,.078);
      }
    }
  }
  for(let k=-4;k<=4;k++){
    const x=260+k*1.97;
    for(const s of [-1,1])batcher.push('mullion',x+s*.92,-22.949,adminZ0+1.73,.086,.15,3.47);
    batcher.push('mullion',x,-23.006,adminZ0+2.63,1.9,.20,.111);
    batcher.push('balconyRail',x+.71,-23.09,adminZ0+1.16,.038,.12,.62);
  }
  // Central blue glass atrium + mullions + framing pilasters + 2-story projecting red-brick portico (matching drone photo!)
  addBox(bldGrp, 260, -21.7, adminZ0, 26, 0.4, adminH - 1.0, M.interiorBack);
  addBox(bldGrp, 260, -22.1, adminZ0 + 1.5, 25.4, 0.10, adminH - 3.5, M.glassBlue);
  for (let mi = 0; mi < 7; mi++) addBox(bldGrp, 247.8 + mi * (24.4 / 6), -22.16, adminZ0 + 1.5, 0.16, 0.22, adminH - 3.5, M.darkMetal);
  for (let fl = 1; fl <= 6; fl++) addBox(bldGrp, 260, -22.16, adminZ0 + fl * 3.85, 25.6, 0.24, 0.18, M.darkMetal);
  [-1, 1].forEach(s => addBox(bldGrp, 260 + s * 14.5, -22.3, adminZ0, 3.8, 1.8, 25.6, M.terracotta));
  addBox(bldGrp, 260, -22.3, adminZ0 + 23.1, 32.0, 1.8, 2.2, M.terracotta);
  // 2-story projecting red-brick portico with upper white ribbon windows
  addBox(bldGrp, 260, -25.8, adminZ0 + 3.6, 28.6, 7.2, 3.8, M.terracotta, 0, true, false);
  addBox(bldGrp, 260, -29.45, adminZ0 + 4.7, 18.8, 0.16, 1.65, M.glassWin, 0, false, false);
  for (let wi = -4; wi <= 4; wi++) addBox(bldGrp, 260 + wi * 2.3, -29.52, adminZ0 + 4.65, 0.16, 0.14, 1.75, M.white, 0, false, false);
  addBox(bldGrp, 260, -25.8, adminZ0 + 7.4, 30.2, 7.9, 0.35, M.darkMetal, 0, true, false);
  [246.8, 252.6, 267.4, 273.2].forEach(px => addBox(bldGrp, px, -28.6, adminZ0, 1.15, 1.15, 3.8, M.terracotta));
  addBox(bldGrp, 260, -22.8, adminZ0, 18.0, 0.14, 3.8, M.glassBlue);
  const motto = makeSignPlane("学以致用  自强不息", 14.0, 1.2, "transparent", "#fbbf24", "bold 105px Microsoft YaHei, sans-serif");
  motto.position.set(260, adminZ0 + 6.7, 29.52);
  bldGrp.add(motto);
  [[195, 214], [306, 325]].forEach(([x0, x1]) => {
    addBox(bldGrp, (x0 + x1) * 0.5, -10.0, adminZ0, 17.2, 18.2, adminH * 0.96, M.white);
    batcher.addRecessedFacade([x0, -20.0], [x1, -20.0], adminZ0, 6, 3.70, 5, { wallKey: "whiteBox", frameKey: "mullion", pierRatio: 0.30, spandrelH: 1.1, recess: 0.28 });
    batcher.addRecessedFacade([x1, 0.0], [x0, 0.0], adminZ0, 6, 3.70, 5, { wallKey: "whiteBox", frameKey: "mullion", pierRatio: 0.30, spandrelH: 1.1, recess: 0.28 });
  });
  [230, 290].forEach(sx => addBox(bldGrp, sx, -22.15, adminZ0 + 23.8, 25.0, 0.32, 1.55, M.redRoof));
  // Authentic Main Teaching Building Red-and-White Banners (1 single 2048x1024 Atlas + 1 Mesh = 1 Draw Call!)
  const mainBannersMesh = (() => {
    const items = [
      { text: "国家乡村振兴人才培养优质校", x: 230.0, y: -22.36, z: adminZ0 + 24.58, w: 24.6, h: 1.48 },
      { text: "青年有担当  国家有前途  民族有希望", x: 260.0, y: -23.25, z: adminZ0 + 24.22, w: 26.8, h: 1.72 },
      { text: "湖南省楚怡高水平高职学校", x: 290.0, y: -22.36, z: adminZ0 + 24.58, w: 24.6, h: 1.48 },
      { text: "弘扬精益求精的工匠精神", x: 230.5, y: -22.92, z: adminZ0 + 3.55, w: 22.4, h: 1.06 },
      { text: "走技能成才技能报国之路", x: 289.5, y: -22.92, z: adminZ0 + 3.55, w: 22.4, h: 1.06 },
    ];
    const cw = 2048, ch = 1024, rows = items.length, rowH = Math.floor(ch / rows);
    const cv = document.createElement("canvas");
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext("2d");
    items.forEach((it, idx) => {
      const y0 = idx * rowH;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + rowH);
      g.addColorStop(0, "#c81e1e");
      g.addColorStop(0.5, "#b31919");
      g.addColorStop(1, "#991515");
      ctx.fillStyle = g;
      ctx.fillRect(0, y0, cw, rowH);
      ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
      ctx.lineWidth = 6;
      ctx.strokeRect(8, y0 + 8, cw - 16, rowH - 16);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const fSize = it.text.length > 15 ? 92 : 108;
      ctx.font = `900 ${fSize}px 'PingFang SC', 'Microsoft YaHei', 'SimHei', sans-serif`;
      ctx.shadowColor = "rgba(0,0,0,0.42)";
      ctx.shadowBlur = 8;
      ctx.fillText(it.text, cw * 0.5, y0 + rowH * 0.52);
      ctx.shadowBlur = 0;
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0.05 });
    const pos = new Float32Array(items.length * 6 * 3);
    const norm = new Float32Array(items.length * 6 * 3);
    const uv = new Float32Array(items.length * 6 * 2);
    items.forEach((it, i) => {
      const x0 = it.x - it.w * 0.5, x1 = it.x + it.w * 0.5;
      const y0 = it.z - it.h * 0.5, y1 = it.z + it.h * 0.5;
      const z = -it.y;
      const vTop = 1.0 - (i * rowH) / ch;
      const vBot = 1.0 - ((i + 1) * rowH) / ch;
      const verts = [
        [x0, y0, z, 0, vBot], [x1, y0, z, 1, vBot], [x1, y1, z, 1, vTop],
        [x0, y0, z, 0, vBot], [x1, y1, z, 1, vTop], [x0, y1, z, 0, vTop],
      ];
      verts.forEach((v, k) => {
        const pi = (i * 6 + k) * 3, ui = (i * 6 + k) * 2;
        pos[pi] = v[0]; pos[pi + 1] = v[1]; pos[pi + 2] = v[2];
        norm[pi] = 0; norm[pi + 1] = 0; norm[pi + 2] = 1;
        uv[ui] = v[3]; uv[ui + 1] = v[4];
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.noBatch = true;
    bldGrp.add(mesh);
    return mesh;
  })();
  // Continue the side wings at the back with recessed stairwell glazing.
  batcher.addRecessedFacade([273.5,.6],[246.5,.6],adminZ0,6,3.85,8,
    {wallKey:'terracottaBox',frameKey:'mullion',pierRatio:.21,spandrelH:1.06,recess:.32});
  for(const side of [-1,1]){
    for(const d of [5.95,13.44])addBox(bldGrp,260+side*d,.74,adminZ0,.52,.84,23.34,M.white);
    addBox(bldGrp,260+side*9.65,.97,adminZ0+23.1,7.88,1.05,.45,M.white);
  }
  addBox(bldGrp,260,.95,adminZ0+23.1,12.4,1.12,.43,M.white);
  for(const dx of [-11.9,-8,-4,0,4,8,11.9]){
    addBox(bldGrp,260+dx,-11,28.55,.46,11.42,.39+2.5*(dx/24.5)**2,M.darkMetal)
  }
  // Smooth lofted upturned white crescent flying roof!
  addBox(bldGrp, 260, -11, adminZ0 + 23.1, 26.0, 12.0, 3.4, M.white);
  const cresRings = [];
  for (let i = 0; i <= 24; i++) {
    const t = -1.0 + 2.0 * i / 24;
    const x = 260 + t * 24.5, z = adminZ0 + 26.7 + 2.5 * t * t;
    cresRings.push([[x, -20.5, z], [x, -3.5, z], [x, -3.5, z + 0.85], [x, -20.5, z + 0.85]]);
  }
  // Closed, outward-facing roof shell including both exposed end caps.
  const cresShell61=MOD.buildLoftedQuadStrip(cresRings,true);
  const ids61=Array.from(cresShell61.index.array);
  ids61.push(0,2,1,0,3,2,96,97,98,96,98,99);
  cresShell61.setIndex(ids61);cresShell61.computeVertexNormals();
  const cresSurface61=cresShell61.toNonIndexed();cresSurface61.computeVertexNormals();
  const cresMesh = new THREE.Mesh(cresSurface61,M.white);
  cresMesh.castShadow = true;
  bldGrp.add(cresMesh);

  applySurvey7184();
  const applySurvey7299=surveyBlock(131.5,-78.2,109,-77,1.05,1.05,0.07,'hero_rotunda');
  // 4.3 Comprehensive Building (综合楼 — 1:1 对照无人机实拍: 7层米黄折面两翼 + 左右对称砖红端塔 + 弧形二层门廊大台阶 + 倒锥形玻璃观景塔顶)
  const rotSwAng = 22 * Math.PI / 180;
  const rotEAng = -4 * Math.PI / 180;
  const rotH = 24.5; // 7 floors * 3.5m
  const rotWallMat = new THREE.MeshStandardMaterial({ color: 0xe6d7ae, roughness: 0.78 });
  const rotDarkGlass = new THREE.MeshStandardMaterial({ color: 0x1e434d, roughness: 0.16, metalness: 0.65 });
  // SW Wing (cx=115, cy=-76, 32x14.5m, 7F warm cream-yellow + left bold terracotta stair tower)
  addBox(bldGrp, 115, -76, 0, 30.8, 13.4, rotH, rotWallMat, rotSwAng, true, true);
  addContactAO(115, -76, 32.5, 14.8, rotSwAng, 1.8);
  minimapBuildings.push({ cx: 115, cy: -76, sx: 32, sy: 14.5, rotZ: rotSwAng, kind: "landmark" });
  const toSwW = (lx, ly) => [115 + lx * Math.cos(rotSwAng) - ly * Math.sin(rotSwAng), -76 + lx * Math.sin(rotSwAng) + ly * Math.cos(rotSwAng)];
  const [gbX, gbY] = toSwW(-12.6, 0.2);
  addBox(bldGrp, gbX, gbY, 0, 8.6, 15.2, rotH + 1.0, M.terracotta, rotSwAng, true, true);
  addBox(bldGrp, toSwW(-10.0, 5.2)[0], toSwW(-10.0, 5.2)[1], rotH, 7.5, 4.2, 2.6, M.terracotta, rotSwAng, true, false);
  batcher.addRecessedFacade(toSwW(-17.4, 4.8), toSwW(-17.4, -4.8), 0.4, 7, 3.45, 2, { wallKey: "terracottaBox", frameKey: "mullion", pierRatio: 0.50, spandrelH: 1.2 });
  batcher.addRecessedFacade(toSwW(-7.6, -7.4), toSwW(15.2, -7.4), 0.4, 7, 3.45, 7, { wallKey: "creamBox", frameKey: "mullion", pierRatio: 0.24, spandrelH: 1.0 });
  batcher.addRecessedFacade(toSwW(15.2, 7.4), toSwW(-7.6, 7.4), 0.4, 7, 3.45, 7, { wallKey: "creamBox", frameKey: "mullion", pierRatio: 0.24, spandrelH: 1.0 });
  addBox(bldGrp, 115, -76, rotH, 32.6, 15.0, 0.65, M.darkGranite, rotSwAng, false);

  // East Wing (cx=147, cy=-73, 28x14.5m, 7F warm cream-yellow + symmetrical RIGHT bold terracotta end tower!)
  addBox(bldGrp, 147, -73, 0, 26.8, 13.4, rotH, rotWallMat, rotEAng, true, true);
  addContactAO(147, -73, 28.5, 14.8, rotEAng, 1.7);
  minimapBuildings.push({ cx: 147, cy: -73, sx: 28, sy: 14.5, rotZ: rotEAng, kind: "landmark" });
  const toEW = (lx, ly) => [147 + lx * Math.cos(rotEAng) - ly * Math.sin(rotEAng), -73 + lx * Math.sin(rotEAng) + ly * Math.cos(rotEAng)];
  const [gbEX, gbEY] = toEW(11.4, 0.2);
  addBox(bldGrp, gbEX, gbEY, 0, 7.2, 15.2, rotH + 1.0, M.terracotta, rotEAng, true, true);
  addBox(bldGrp, toEW(9.2, 5.2)[0], toEW(9.2, 5.2)[1], rotH, 6.8, 4.2, 2.6, M.terracotta, rotEAng, true, false);
  batcher.addRecessedFacade(toEW(15.4, -4.8), toEW(15.4, 4.8), 0.4, 7, 3.45, 2, { wallKey: "terracottaBox", frameKey: "mullion", pierRatio: 0.50, spandrelH: 1.2 });
  batcher.addRecessedFacade(toEW(-13.2, -7.4), toEW(7.6, -7.4), 0.4, 7, 3.45, 6, { wallKey: "creamBox", frameKey: "mullion", pierRatio: 0.24, spandrelH: 1.0 });
  batcher.addRecessedFacade(toEW(7.6, 7.4), toEW(-13.2, 7.4), 0.4, 7, 3.45, 6, { wallKey: "creamBox", frameKey: "mullion", pierRatio: 0.24, spandrelH: 1.0 });
  addBox(bldGrp, 147, -73, rotH, 28.6, 15.0, 0.65, M.darkGranite, rotEAng, false);

  // Central Tall Dark-Teal Glass Cylinder + White Louver Collar + Flared Inverted-Cone Glass Observation Crown!
  const drX = 131.5, drY = -78.2;
  addCyl(bldGrp, drX, drY, 0, 24.8, 4.55, 4.55, 28, rotDarkGlass);
  for (let fl = 1; fl <= 7; fl++) addCyl(bldGrp, drX, drY, fl * 3.45 - 0.10, fl * 3.45 + 0.10, 4.68, 4.68, 28, M.darkMetal);
  for (let ma = 0; ma < 12; ma++) {
    const rad = ma * (Math.PI * 2 / 12);
    addBox(bldGrp, drX + Math.sin(rad) * 4.62, drY - Math.cos(rad) * 4.62, 0, 0.14, 0.18, 24.8, M.darkMetal, rad);
  }
  // White horizontal louvered collar ring (Z=24.6..25.8)
  addCyl(bldGrp, drX, drY, 24.6, 25.8, 4.95, 4.85, 28, M.white);
  addCyl(bldGrp, drX, drY, 25.05, 25.35, 5.02, 5.02, 28, M.darkMetal);
  // Iconic Flared Inverted-Cone Glass Observation Deck (bottom r=4.85 -> top r=6.55, Z=25.8..29.6!)
  addCyl(bldGrp, drX, drY, 25.8, 29.6, 6.55, 4.85, 28, rotDarkGlass);
  for (let ma = 0; ma < 16; ma++) {
    const rad = ma * (Math.PI * 2 / 16);
    const mGeo = new THREE.BoxGeometry(0.14, 4.1, 0.22);
    const mMesh = new THREE.Mesh(mGeo, M.silver);
    mMesh.position.set(drX + Math.sin(rad) * 5.75, 27.7, -(drY - Math.cos(rad) * 5.75));
    mMesh.rotation.order = "YXZ";
    mMesh.rotation.y = rad;
    mMesh.rotation.x = -0.38;
    bldGrp.add(mMesh);
  }
  // Crown dark roof slab + stepped white circular lantern + lightning spire
  addCyl(bldGrp, drX, drY, 29.6, 30.15, 6.75, 6.65, 28, M.white);
  addCyl(bldGrp, drX, drY, 30.15, 30.35, 6.1, 6.1, 28, M.darkGranite);
  addCyl(bldGrp, drX, drY, 30.35, 31.8, 2.2, 2.5, 20, M.white);
  addCyl(bldGrp, drX, drY, 31.8, 32.3, 1.3, 1.5, 16, M.silver);
  addCyl(bldGrp, drX, drY, 32.3, 35.4, 0.08, 0.14, 8, M.silver);
  colliders.push({ type: "obb", cx: drX, cy: drY, hw: 4.8, hd: 4.8, cos: 1, sin: 0, maxZ: 29 });

  // Curved 2-Story Cream-Stone Semicircular Colonnade Portico + Grand Ceremonial Steps (1797611331423.jpg!)
  const podAng = 0.16;
  for (let k = -4; k <= 4; k++) {
    const a = podAng + k * 0.24;
    const px = drX + Math.sin(a) * 9.8, py = drY - Math.cos(a) * 9.8;
    addBox(bldGrp, px, py, 0, 0.72, 0.72, 7.2, rotWallMat, a, true, false);
  }
  // Curved portico spandrel beams (1F & 2F parapet bands)
  for (let k = -4; k < 4; k++) {
    const a = podAng + (k + 0.5) * 0.24;
    const px = drX + Math.sin(a) * 9.8, py = drY - Math.cos(a) * 9.8;
    addBox(bldGrp, px, py, 3.4, 2.55, 0.75, 0.75, rotWallMat, a, true, false);
    addBox(bldGrp, px, py, 6.6, 2.55, 0.75, 1.15, rotWallMat, a, true, false);
  }
  addCyl(bldGrp, drX, drY, 6.9, 7.3, 9.9, 9.9, 24, M.darkGranite);
  // Wide Grand Grey Granite Ceremonial Staircase descending toward Palm Roundabout
  addBox(bldGrp, 133.0, -86.2, 0, 16.5, 4.5, 2.2, M.plazaGranite, podAng, true, false);
  for (let st = 0; st < 10; st++) {
    const off = 2.4 + st * 0.82;
    addBox(bldGrp, 133.0 + Math.sin(podAng) * off, -86.2 - Math.cos(podAng) * off, 0, 15.8, 0.88, Math.max(0.18, 2.1 - st * 0.20), M.plazaGranite, podAng, true, false);
  }
  [-8.3, 8.3].forEach(sx => {
    addBox(bldGrp, 133.0 + sx * Math.cos(podAng) + Math.sin(podAng) * 6.2, -86.2 + sx * Math.sin(podAng) - Math.cos(podAng) * 6.2, 0, 0.9, 8.8, 1.25, M.plazaGranite, podAng, true, false);
  });

  applySurvey7299();
  const applySurvey7387=surveyBlock(26,42,30,38,.84,.84);
  // 4.4 First Teaching Building (第一教学楼, cx=26, cy=42 — clear of X=-28 road & unobstructed vista)
  const f1X = 26, f1H = 22.5;
  addBox(bldGrp, f1X, 66, 0, 85, 14.0, f1H, M.terracotta, 0, true, true);
  addContactAO(f1X, 66, 86, 15.2, 0, 1.6);
  minimapBuildings.push({ cx: f1X, cy: 66, sx: 86, sy: 15.2, rotZ: 0, kind: "landmark" });
  batcher.addRecessedFacade([f1X - 36, 58.2], [f1X + 36, 58.2], 0.3, 6, 3.75, 16, { addAC:true, wallKey: "whiteBox", frameKey: "mullion", pierRatio: 0.25, spandrelH: 1.05 });
  batcher.addRecessedFacade([f1X + 36, 73.8], [f1X - 36, 73.8], 0.3, 6, 3.75, 16, { addAC:true, wallKey: "whiteBox", frameKey: "mullion", pierRatio: 0.25, spandrelH: 1.05 });
  addBox(bldGrp, f1X, 42, 0, 17.5, 36, f1H, M.white, 0, true, true);
  minimapBuildings.push({ cx: f1X, cy: 42, sx: 17.5, sy: 36, rotZ: 0, kind: "landmark" });
  addBox(bldGrp, f1X, 21, 0, 18, 9.0, f1H + 2.4, M.terracotta, 0, true, true);
  addBox(bldGrp, f1X, 16.4, 0.8, 11.5, 0.22, f1H + 1.2, M.glassBlue);
  [-4.2, -2.1, 0, 2.1, 4.2].forEach(mx => addBox(bldGrp, f1X + mx, 16.26, 0.8, 0.14, 0.18, f1H + 1.2, M.darkMetal));
  for (let fl = 1; fl <= 6; fl++) addBox(bldGrp, f1X, 16.26, fl * 3.75, 11.5, 0.18, 0.14, M.darkMetal);
  [-1, 1].forEach(s => {
    addBox(bldGrp, f1X + s * 8.8, 15.2, 0, 1.4, 2.2, 26.8, M.white);
    addBox(bldGrp, f1X + s * 5.8, 15.6, 0, 0.7, 1.4, 26.4, M.white);
  });
  [21.5, 22.3, 23.1, 23.9].forEach(lz => addBox(bldGrp, f1X, 15.7, lz, 11.2, 0.55, 0.16, M.white));
  addBox(bldGrp, f1X, 15.8, 26.4, 20.4, 6.2, 0.7, M.white);
  // Diagonal cable-stayed glass canopy + front steps
  addBox(bldGrp, f1X, 14.2, 4.5, 11.0, 4.2, 0.14, M.glassBlue);
  addBox(bldGrp, f1X, 12.15, 4.5, 11.0, 0.16, 0.22, M.darkMetal);
  [-1, 1].forEach(s => {
    const pW = new THREE.Vector3(f1X + s * 4.4, 7.6, -16.2), pT = new THREE.Vector3(f1X + s * 4.4, 4.7, -12.4);
    const dv = pT.clone().sub(pW);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, dv.length(), 6), M.silver);
    rod.position.copy(pW).addScaledVector(dv, 0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
    bldGrp.add(rod);
  });
  for (let st = 0; st < 3; st++) addBox(bldGrp, f1X, 14.2 - st * 0.7, 0.22 - st * 0.10, 14, 0.8, 0.22, M.plazaGranite);
  [-1, 1].forEach(s => {
    const ang = -s * 11 * Math.PI / 180;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const wcx = f1X + s * 25.5, wcy = 20.5;
    addBox(bldGrp, wcx, wcy, 0, 32, 13.5, f1H, M.white, ang, true, true);
    addContactAO(wcx, wcy, 32, 13.5, ang, 1.5);
    minimapBuildings.push({ cx: wcx, cy: wcy, sx: 32, sy: 13.5, rotZ: ang, kind: "landmark" });
    const gx = wcx + s * 16.0 * ca, gy = wcy + s * 16.0 * sa;
    addBox(bldGrp, gx, gy, 0, 8.0, 14.8, f1H + 0.8, M.terracotta, ang, true, true);
    for (let fl = 1; fl <= 6; fl++) addBox(bldGrp, gx, gy, fl * 3.75, 8.3, 15.1, 0.24, M.white, ang, false);
    const pL = [wcx - 12 * ca + 7.2 * sa, wcy - 12 * sa - 7.2 * ca];
    const pR = [wcx + 12 * ca + 7.2 * sa, wcy + 12 * sa - 7.2 * ca];
    batcher.addRecessedFacade(pL, pR, 0.3, 6, 3.75, 8, { wallKey: "whiteBox", frameKey: "mullion", pierRatio: 0.22, spandrelH: 1.0, addAC: true });
    for (let ci = 0; ci < 7; ci++) {
      const lx = -12 + ci * 4;
      addBox(bldGrp, wcx + lx * ca + 8.6 * sa, wcy + lx * sa - 8.6 * ca, 0, 0.58, 0.58, f1H + 1.2, M.white, ang);
    }
    addBox(bldGrp, wcx + 7.8 * sa, wcy - 7.8 * ca, f1H + 1.0, 28.0, 2.8, 0.32, M.white, ang);
    for (let li = -12; li <= 12; li += 2) {
      addBox(bldGrp, wcx + li * ca + 7.8 * sa, wcy + li * sa - 7.8 * ca, f1H + 0.72, 0.22, 2.6, 0.32, M.white, ang, false);
    }
  });

  for(const side of [-1,1]){
    const face=(x,y1,y2,n,key)=>{
      const p=[x,y1],q=[x,y2];
      batcher.addRecessedFacade(side>0?p:q,side>0?q:p,.3,6,3.75,n,{wallKey:key,frameKey:'mullion',pierRatio:.31,spandrelH:1.14,recess:.23});
    };
    face(f1X+side*42.87,59.22,72.78,3,'terracottaBox');
    face(f1X+side*9.12,26.32,57.9,7,'whiteBox');
    const angle=-side*11*Math.PI/180,ca=Math.cos(angle),sa=Math.sin(angle);
    const end=(u,v)=>[f1X+side*25.5+u*ca-v*sa,20.5+u*sa+v*ca];
    batcher.addRecessedFacade(end(11.91,7.12),end(-11.91,7.12),.3,6,3.75,7,{wallKey:'whiteBox',frameKey:'mullion',pierRatio:.25,spandrelH:1.0,recess:.22});
    const from=end(side*20.29,-side*5.2),to=end(side*20.29,side*5.2);
    batcher.addRecessedFacade(from,to,.32,6,3.75,3,{wallKey:'terracottaBox',frameKey:'mullion',pierRatio:.42,spandrelH:1.18,recess:.2});
  }
  applySurvey7387();
  const applySurvey7441=surveyBlock(398,91,362,71,1.025,.91);
  // 4.5 New 20,000m2 Library (398, 91) + Irregular "Barcode" Vertical Louvers + Propped Awning Windows + Craggy Boulder
  const libX = 398, libY = 91;
  minimapBuildings.push({ cx: libX, cy: libY, sx: 68, sy: 72, rotZ: 0, kind: "landmark" });
  addBox(bldGrp, libX, libY + 24.5, 5.4, 66.2, 22.0, 17.0, M.cream);
  addBox(bldGrp, libX, libY - 24.5, 5.4, 66.2, 22.0, 17.0, M.cream);
  addBox(bldGrp, libX - 23, libY, 5.4, 21.0, 26.0, 17.0, M.cream);
  addBox(bldGrp, libX + 23, libY, 5.4, 21.0, 26.0, 17.0, M.cream);

  // Irregular "Barcode" shading fins & dark room glazing + propped-open awning windows (photo_05!)
  let libSeed = 202407;
  const libRand = () => { libSeed = (libSeed * 1664525 + 1013904223) >>> 0; return libSeed / 4294967296; };
  const finWidths = [.39,.72,.83,1.27,.53];
  const gapWidths = [.45,.70,1.16,1.59,.61];
  function addLibraryBarcodeFacade(p0, p1) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const L = Math.hypot(dx, dy);
    const tx = dx / L, ty = dy / L;
    const nx = ty, ny = -tx;
    const ang = Math.atan2(ty, tx);
    const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5;

    // Continuous dark glass curtain & interior backing behind irregular cream stone fins
    batcher.push("winBack", mx - nx * 0.42, my - ny * 0.42, 5.4 + 8.5, L - 0.6, 0.14, 16.6, ang);
    batcher.push("winGlass", mx - nx * 0.22, my - ny * 0.22, 5.4 + 8.5, L - 0.6, 0.05, 16.6, ang);

    for (let fl = 0; fl < 5; fl++) {
      const fz = 5.4 + fl * 4.25;
      const spH = fl < 4 ? 0.85 : 1.25;
      batcher.push("creamBox", mx + nx * 0.14, my + ny * 0.14, fz + spH * 0.5, L + 0.2, 0.64, spH, ang);
    }
    for (let fl = 0; fl < 4; fl++) {
      const fz = 5.4 + fl * 4.25 + 0.85;
      const winH = 4.25 - 0.85;
      batcher.push('mullion',mx-nx*.123,my-ny*.123,fz+1.02,L-.54,.13,.064,ang);
      batcher.push('mullion',mx+nx*.11,my+ny*.11,fz+.014,L-.51,.67,.069,ang);
      let s = 0.8;
      while (s < L - 1.0) {
        const fw = Math.min(L-s-.16,finWidths[Math.floor(libRand() * finWidths.length)]);
        const fx = p0[0] + tx * (s + fw * 0.5) + nx * 0.18;
        const fy = p0[1] + ty * (s + fw * 0.5) + ny * 0.18;
        batcher.push("creamBox", fx, fy, fz + winH * 0.5, fw, 0.58, winH + 0.04, ang);
        const gap = gapWidths[Math.floor(libRand() * gapWidths.length)];
        if (gap > 0.95 && s + fw + gap < L - 0.5 && libRand() < 0.42) {
          const ax = p0[0] + tx * (s + fw + gap * 0.5) - nx * 0.04;
          const ay = p0[1] + ty * (s + fw + gap * 0.5) - ny * 0.04;
          batcher.push("mullion", ax, ay, fz + 0.65, gap * 0.85, 0.06, 0.85, ang, -0.38);
        }
        s += fw + gap;
      }
    }
  }
  addLibraryBarcodeFacade([libX - 34, libY - 36], [libX + 34, libY - 36]);
  addLibraryBarcodeFacade([libX + 34, libY - 36], [libX + 34, libY + 36]);
  addLibraryBarcodeFacade([libX + 34, libY + 36], [libX - 34, libY + 36]);
  addLibraryBarcodeFacade([libX - 34, libY + 36], [libX - 34, libY - 36]);

  // 2024 library panorama. Preserve the calibrated footprint, central public passage and indoor exhibits.
  const libBay6=(dx,d,h,w,thick,height,key)=>batcher.push(key,libX+dx,libY-36-d,h,w,thick,height);
  for(const side of [-1,1]){
    const mid=side*22.5;
    addBox(bldGrp,libX+mid,libY+.24,0,23,71.52,5.4,M.darkGranite,0,true,true);
    libBay6(mid,-.18,2.78,22.9,.09,4.96,'winGlass');
    libBay6(mid,.04,.59,23,.57,1.18,'creamBox');
    libBay6(mid,.05,1.2,23,.86,.11,'mullion');
    libBay6(mid,.04,4.98,23,.62,.84,'creamBox');
    libBay6(mid,.02,3.56,22.9,.11,.088,'mullion');
    for(let i=0;i<=10;i++){
      const px=side*(11.34+i*2.226);
      libBay6(px,.04,2.74,i%2===0?.61:.108,.55,4.35,i%2===0?'creamBox':'mullion');
    }
    // Shallow projecting entrance with clerestory, side reveals and canopy.
    libBay6(side*11.28,.27,2.8,.76,1.33,5.6,'creamBox');
    libBay6(side*11.28,.42,.41,.87,1.21,.82,'mullion');
    colliders.push({type:'obb',cx:libX+side*10.0,cy:libY-35.52,hw:1.43,hd:.48,cos:1,sin:0,maxZ:4.3});
    colliders.push({type:'obb',cx:libX+side*22.5,cy:libY-36,hw:11.5,hd:.48,cos:1,sin:0,maxZ:5.4});
    libBay6(side*9.82,-.78,2.12,2.42,.08,4.17,'winGlass');
    for(const x of [8.63,9.8,10.94])libBay6(side*x,-.64,2.25,.102,.22,4.48,'mullion');
    libBay6(side*9.82,-.64,2.78,2.5,.18,.11,'mullion');
    libBay6(side*9.82,-.65,.34,2.5,.24,.68,'creamBox');
    for(let i=0;i<3;i++){
      const h=.10+(3-i)*.082;
      addBox(bldGrp,libX+side*7.15,libY-36.32-i*.64,0,8.3,.64,h,M.darkGranite);
    }
  }
  libBay6(0,-.76,4.9,22,.09,1.04,'winGlass');
  libBay6(0,1.23,4.32,23.66,3.77,.24,'mullion');
  libBay6(0,3.13,4.39,23.71,.095,.13,'balconyRail');
  for(let i=-8;i<=8;i++){
    libBay6(i*1.31,.99,4.161,.074,3.86,.115,'balconyRail');
    libBay6(i*1.31,-.67,4.94,.082,.11,1.02,'mullion');
    if(i%3===0)addBox(bldGrp,libX+i*1.31,libY-37.82,4.08,.135,1.6,.04,M.lampBulb,0,false);
  }
  addBox(bldGrp,libX,libY+24.5,0,22,23,5.4,M.darkGranite,0,true,true);
  addContactAO(libX, libY, 68, 72, 0, 1.8);
  // The public passage remains open. Smooth transitions to the existing lobby floor.
  addBox(bldGrp,libX,libY-34.55,0,21.84,2.92,.346,M.darkGranite);
  addSlopedRampPrism([387.08,47.82,.057],[408.92,47.82,.057],[387.08,53.08,.101],[408.92,53.08,.101],M.plazaGranite,M.darkGranite);
  addSlopedRampPrism([395,53.08,.101],[401,53.08,.101],[395,55,.346],[401,55,.346],M.plazaGranite,M.darkGranite);
  addSlopedRampPrism([387.08,57.91,.346],[408.92,57.91,.346],[387.08,59.9,.101],[408.92,59.9,.101],M.plazaGranite,M.darkGranite);

  // Craggy Sculpted "圖書館" Boulder (displaced icosphere matching photo_05!)
  const rockGeo = new THREE.IcosahedronGeometry(1.0, 3);
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i), y = rPos.getY(i), z = rPos.getZ(i);
    const ridge = .88+.056*Math.sin(x*11)+.08*Math.sin(x*5.5)+.09*x;
    rPos.setXYZ(i, x * 4.22, Math.max(0.0,(y+.71)*1.44*ridge)+.12, z<0 ? z*1.08 : Math.min(.91,z*1.65)+.016*Math.sin(x*17)*Math.cos(y*14));
  }
  rockGeo.computeVertexNormals();
  const boulder = new THREE.Mesh(rockGeo, M.boulder);
  boulder.position.set(libX, 0.1, -(libY - 46.5));
  boulder.castShadow = true; boulder.receiveShadow = true;
  bldGrp.add(boulder);
  addBox(bldGrp, libX, libY - 46.5, 0, 8.8, 3.4, 0.26, M.plazaGranite);
  colliders.push({type:"obb",cx:libX,cy:libY-46.5,hw:5.3,hd:1.9,cos:1,sin:0,maxZ:2.8});
  [-4.9, 4.9].forEach(px => {
    addBox(bldGrp, libX + px, libY - 46.5, 0, 0.52, 0.52, 5.8, M.deskWood);
    addBox(bldGrp, libX + px, libY - 46.5, 5.8, 0.62, 0.62, 0.18, M.lampBulb);
  });
  (function() {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.font = "bold 124px KaiTi, STKaiti, FangSong, serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(45, 10, 10, 0.48)";
    ctx.fillText("圖  書  館", c.width / 2 + 3, c.height / 2 + 4);
    ctx.lineWidth = 4; ctx.strokeStyle = "#7f1d1d";
    ctx.strokeText("圖  書  館", c.width / 2, c.height / 2);
    ctx.fillStyle = "#dc2626";
    ctx.fillText("圖  書  館", c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const libSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.35),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.45 })
    );
    libSign.position.set(libX, 1.32, -(libY - 47.47));
    libSign.rotation.x = 0;
    bldGrp.add(libSign);
  })();

  applySurvey7441();
  const applySurvey7544=surveyBlock(358,212,332,205,.845,.875,0,'hero_gymnasium');
  // 4.6 Gymnasium (体育馆 — 1:1 对照无人机实拍 1797611350359.jpg: 深灰石材架空基座 + 北侧五段大台阶与四条绿篱坡道 + 错落米黄竖向石材立柱墙 + 奥运五环玻璃幕墙 + 银灰带脊天窗屋顶)
  const gymX = 358, gymY = 212;
  minimapBuildings.push({ cx: gymX, cy: gymY, sx: 92, sy: 70, rotZ: 0, kind: "landmark" });
  const gymStoneMat = new THREE.MeshStandardMaterial({ color: 0xd6c39e, roughness: 0.76 });
  const gymDarkPodium = new THREE.MeshStandardMaterial({ color: 0x45494e, roughness: 0.82 });
  const gymSkylightMat = new THREE.MeshStandardMaterial({ color: 0xeadfa8, roughness: 0.45, metalness: 0.15 });
  const gymRoofSpineMat = new THREE.MeshStandardMaterial({ color: 0x383e45, roughness: 0.65, metalness: 0.35 });

  // Hollow Raised Dark-Charcoal Stone Podium Perimeter Ring (Z=0..3.65m, keeping 90x68m indoor arena & West/South entrances 100% open!)
  // North apron (supports the 5 grand staircases)
  addBox(bldGrp, gymX, gymY + 37.5, 0, 104, 5.0, 3.4, gymDarkPodium, 0, true, false);
  addBox(bldGrp, gymX, gymY + 37.75, 3.4, 105, 5.5, 0.25, M.plazaGranite, 0, false, false);
  // South apron (split around South walkable entrance X=gymX-10..gymX+6)
  addBox(bldGrp, gymX - 31, gymY - 37.5, 0, 42, 5.0, 3.4, gymDarkPodium, 0, true, false);
  addBox(bldGrp, gymX - 31.25, gymY - 37.75, 3.4, 42.5, 5.5, 0.25, M.plazaGranite, 0, false, false);
  addBox(bldGrp, gymX + 29, gymY - 37.5, 0, 46, 5.0, 3.4, gymDarkPodium, 0, true, false);
  addBox(bldGrp, gymX + 29.25, gymY - 37.75, 3.4, 46.5, 5.5, 0.25, M.plazaGranite, 0, false, false);
  // East apron
  addBox(bldGrp, gymX + 49, gymY, 0, 6.0, 70, 3.4, gymDarkPodium, 0, true, false);
  addBox(bldGrp, gymX + 49.25, gymY, 3.4, 6.5, 70, 0.25, M.plazaGranite, 0, false, false);
  // West apron (split around West walkable entrance Y=gymY-8..gymY+8)
  addBox(bldGrp, gymX - 49, gymY + 21.5, 0, 6.0, 27, 3.4, gymDarkPodium, 0, true, false);
  addBox(bldGrp, gymX - 49.25, gymY + 21.5, 3.4, 6.5, 27, 0.25, M.plazaGranite, 0, false, false);
  addBox(bldGrp, gymX - 49, gymY - 21.5, 0, 6.0, 27, 3.4, gymDarkPodium, 0, true, false);
  addBox(bldGrp, gymX - 49.25, gymY - 21.5, 3.4, 6.5, 27, 0.25, M.plazaGranite, 0, false, false);
  // Perimeter terrace railings (split at West entrance)
  addBox(bldGrp, gymX - 52, gymY + 24, 3.65, 0.14, 32, 1.05, M.silver, 0, false, false);
  addBox(bldGrp, gymX - 52, gymY - 24, 3.65, 0.14, 32, 1.05, M.silver, 0, false, false);
  addBox(bldGrp, gymX + 52, gymY, 3.65, 0.14, 80, 1.05, M.silver, 0, false, false);

  // North Grand Stepped Entrance Plaza (5 wide staircases + 4 sloped dark-green planter dividers, matching 1797611350359.jpg!)
  addBox(bldGrp, gymX, gymY + 46, 0.02, 108, 16, 0.08, M.plazaGranite, 0, false, false);
  const stairFlights = [
    { cx: gymX, w: 18.0 },
    { cx: gymX - 18.5, w: 13.5 }, { cx: gymX + 18.5, w: 13.5 },
    { cx: gymX - 34.0, w: 9.5 },  { cx: gymX + 34.0, w: 9.5 },
  ];
  stairFlights.forEach(sf => {
    for (let st = 0; st < 9; st++) {
      addBox(bldGrp, sf.cx, gymY + 40.5 + st * 1.15, 0, sf.w, 1.25, Math.max(0.25, 3.4 - st * 0.36), M.plazaGranite, 0, true, false);
    }
  });
  // 4 sloped dark-green planter ramps separating the 5 staircases
  [-10.2, 10.2, -27.2, 27.2].forEach(dx => {
    addBox(bldGrp, gymX + dx, gymY + 45.2, 0, 2.8, 10.5, 1.55, M.plazaGranite, 0, true, false);
    addBox(bldGrp, gymX + dx, gymY + 45.2, 1.55, 2.1, 9.6, 0.72, M.hedgeHolly || M.shrubGreen, 0, true, false);
  });

  // Main 92x70m Gymnasium Core Hall (Z=0..18.5m, keeping West & South walkable openings)
  addBox(bldGrp, gymX, gymY + 34, 0, 90, 2.2, 18.8, gymStoneMat, 0, true, true);
  addBox(bldGrp, gymX - 28, gymY - 34, 0, 36, 2.2, 18.8, gymStoneMat, 0, true, true);
  addBox(bldGrp, gymX + 26, gymY - 34, 0, 40, 2.2, 18.8, gymStoneMat, 0, true, true);
  addBox(bldGrp, gymX - 2, gymY - 34, 5.2, 16, 2.4, 13.6, gymStoneMat);
  addBox(bldGrp, gymX - 2, gymY - 36.8, 4.6, 22, 5.2, 0.6, M.white);
  addBox(bldGrp, gymX + 45, gymY, 0, 2.2, 68, 18.8, gymStoneMat, 0, true, true);
  addBox(bldGrp, gymX - 45, gymY + 20, 0, 2.2, 28, 18.8, gymStoneMat, 0, true, true);
  addBox(bldGrp, gymX - 45, gymY - 20, 0, 2.2, 28, 18.8, gymStoneMat, 0, true, true);
  addBox(bldGrp, gymX - 45, gymY, 4.8, 2.4, 16, 14.0, gymStoneMat);
  addBox(bldGrp, gymX - 47.5, gymY, 4.5, 5.0, 18, 0.6, M.white);
  addContactAO(gymX, gymY, 104, 80, 0, 1.8);

  // Monumental Staggered Vertical Sandstone Fins + Recessed Blue-Grey Curtain Glass on BOTH North & South Facades (1797611350359.jpg!)
  const finOffsets = [-42, -36, -30, -24, -18, -12, 12, 18, 24, 30, 36, 42];
  const finHeights = [16.8, 18.4, 17.2, 19.2, 17.6, 18.8, 18.8, 17.6, 19.2, 17.2, 18.4, 16.8];
  const finDepths  = [2.6,  3.8,  2.8,  4.0,  3.0,  3.6,  3.6,  3.0,  4.0,  2.8,  3.8,  2.6];
  [-1, 1].forEach(sideY => {
    const fy = gymY + sideY * 35.0;
    // Recessed full-height dark blue-grey glass backing between fins
    addBox(bldGrp, gymX, fy - sideY * 0.4, 3.6, 86, 0.6, 15.2, M.glassBlue, 0, false, false);
    finOffsets.forEach((fx, idx) => {
      addBox(bldGrp, gymX + fx, fy + sideY * (finDepths[idx] * 0.25), 3.6, 3.4, finDepths[idx], finHeights[idx] - 1.2, gymStoneMat, 0, true, false);
    });
    // Central monumental dark-blue glass curtain bay (16m wide)
    addBox(bldGrp, gymX, fy + sideY * 0.9, 3.6, 15.5, 0.8, 16.8, M.glassBlue, 0, false, false);
    addBox(bldGrp, gymX, fy + sideY * 1.4, 3.6, 15.8, 0.25, 0.5, M.darkMetal, 0, false, false);
  });

  // Iconic Olympic Five Rings (奥运五环) on North Facade Central Glass Bay!
  const ringSpecs = [
    [-3.6, 15.8, 0x0081c8], [0.0, 15.8, 0x151515], [3.6, 15.8, 0xee334e],
    [-1.8, 14.3, 0xfcb131], [1.8, 14.3, 0x00a651],
  ];
  const ringGeo = new THREE.TorusGeometry(1.45, 0.14, 10, 28);
  ringSpecs.forEach(([rx, rz, col]) => {
    const rMesh = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.25 }));
    rMesh.position.set(gymX + rx, rz, -(gymY + 36.6));
    bldGrp.add(rMesh);
  });

  // Gently Arched Silver Corrugated Metal Roof + Dark Center Spine + 5 Pairs of Cream-Yellow Skylight Strips (1797611350359.jpg!)
  const gymRings = [];
  for (let i = 0; i <= 18; i++) {
    const t = -1.0 + 2.0 * i / 18;
    const x = gymX + t * 47.0, z = 18.8 + 3.4 * (1 - t * t);
    gymRings.push([[x, gymY - 35.0, z], [x, gymY + 35.0, z], [x, gymY + 35.0, z + 0.55], [x, gymY - 35.0, z + 0.55]]);
  }
  const gymRoofMesh = new THREE.Mesh(MOD.buildLoftedQuadStrip(gymRings, true), M.silver);
  gymRoofMesh.castShadow = true; bldGrp.add(gymRoofMesh);
  // Dark N-S central roof spine
  addBox(bldGrp, gymX, gymY, 22.75, 1.35, 70.5, 0.28, gymRoofSpineMat, 0, false, false);
  // 5 pairs of translucent cream-yellow horizontal skylight strips flanking center spine
  [-22, -11, 0, 11, 22].forEach(sy => {
    addBox(bldGrp, gymX - 11.5, gymY + sy, 22.35, 19.5, 2.2, 0.18, gymSkylightMat, 0, false, false);
    addBox(bldGrp, gymX + 11.5, gymY + sy, 22.35, 19.5, 2.2, 0.18, gymSkylightMat, 0, false, false);
  });

  applySurvey7544();
  // Paved approach on the south side of the arena. No roof in the imaged NW corner.
  addBox(worldGrp,331,161,.015,95,12,.04,M.plazaGranite,0,false);

  // Build Rich Walkable Interiors (New Library 1F + Gymnasium 1F)
  MOD.buildRichInteriors(bldGrp, colliders, M, batcher, addBox, addCyl);

  const applySurvey7682=surveyBlock(524,151,493,132,1.10,1.12,-.024);
  // 4.7 Curved Student Canteen (一、二食堂, 524, 128 — 对照卫星图东移至小圆坪正北、四连球场正南，西侧留出2栋与3栋间绿化小花园!)
  const canX = 524, canY = 151;
  minimapBuildings.push({ cx: canX, cy: canY, sx: 76, sy: 28, rotZ: 0, kind: "landmark" });
  addContactAO(canX, canY, 78, 30, 0, 1.9);
  const canLight = new THREE.PointLight(0xffcf88, 1.45, 44);
  canLight.position.set(canX, 2.8, -(canY - 11.5));
  bldGrp.add(canLight);
  // Left & Right solid red-brick corner stair towers with vertical white window stripe (photo_09!)
  [-1, 1].forEach(side => {
    const tx = canX + side * 36.5, ty = canY + 3.5;
    addBox(bldGrp, tx, ty, 0, 7.2, 16.5, 16.2, M.terracotta, side * 0.14, true, true);
    addBox(bldGrp, tx - side * 0.6, ty - 8.32, 1.2, 2.6, 0.24, 14.0, M.white, side * 0.14, false);
    [4.2, 7.8, 11.4].forEach(wz => addBox(bldGrp, tx - side * 0.6, ty - 8.44, wz, 2.2, 0.10, 1.1, M.glassWin, side * 0.14, false));
  });
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7 - 0.5, ang = t * 0.34;
    const bx = canX + t * 68, by = canY - 5.0 * Math.cos(t * Math.PI) + 3.5;
    const segW = 84 / 7 + 0.8;
    // 1F Recessed lit dining hall back wall + varied warm interior stalls + transparent glass storefront & sliding doors!
    addBox(bldGrp, bx, by + 4.8, 0, segW, 20.5, 3.8, M.interiorWall, ang, true, true);
    addBox(bldGrp, bx + 6.8 * Math.sin(ang), by - 6.8 * Math.cos(ang), 0.15, segW - 0.4, 0.2, 3.3, M.canteenInterior, ang, false, false);
    addBox(bldGrp, bx + 12.8 * Math.sin(ang), by - 12.8 * Math.cos(ang), 0.15, segW - 0.2, 0.10, 3.3, M.glassStorefront, ang, false, false);
    if (i === 2 || i === 4) {
      // Wide glass double entrance doors with silver frames
      addBox(bldGrp, bx + 13.0 * Math.sin(ang), by - 13.0 * Math.cos(ang), 0.1, 3.4, 0.16, 2.6, M.silver, ang, false);
      addBox(bldGrp, bx + 13.05 * Math.sin(ang), by - 13.05 * Math.cos(ang), 0.15, 3.0, 0.08, 2.4, M.glassBlue, ang, false);
    }
    [-4.0, 0, 4.0].forEach(mx => {
      addBox(bldGrp, bx + mx * Math.cos(ang) + 12.8 * Math.sin(ang), by + mx * Math.sin(ang) - 12.8 * Math.cos(ang), 0.1, 0.08, 0.12, 3.4, M.darkMetal, ang, false);
    });
    addBox(bldGrp, bx, by, 3.8, segW, 29.6, 7.3, M.terracotta, ang, true, false);
    // 1F Round concrete colonnade pillars (with orange pillar wrap band) + 4F Open Loggia colonnade!
    const colX = bx - 5.2 * Math.cos(ang) + 15.6 * Math.sin(ang);
    const colY = by - 5.2 * Math.sin(ang) - 15.6 * Math.cos(ang);
    addCyl(bldGrp, colX, colY, 0, 3.9, 0.34, 0.36, 10, M.cream);
    addCyl(bldGrp, colX, colY, 1.1, 2.7, 0.36, 0.36, 10, M.terracotta, false);
    addCyl(bldGrp, colX, colY, 11.1, 14.5, 0.26, 0.26, 10, M.white);
    addBox(bldGrp, bx, by + 2.6, 11.1, segW, 25.0, 3.4, M.terracotta, ang, true, false);
    const p0 = [bx - 6.0 * Math.cos(ang) + 16.0 * Math.sin(ang), by - 6.0 * Math.sin(ang) - 16.0 * Math.cos(ang)];
    const p1 = [bx + 6.0 * Math.cos(ang) + 16.0 * Math.sin(ang), by + 6.0 * Math.sin(ang) - 16.0 * Math.cos(ang)];
    batcher.addRecessedFacade(p0, p1, 3.8, 2, 3.65, 3, { wallKey: "terracottaBox", frameKey: "whiteBox", pierRatio: 0.18, spandrelH: 0.95 });
    addBox(bldGrp, bx + 15.5 * Math.sin(ang), by - 15.5 * Math.cos(ang), 3.45, 84 / 7 + 0.6, 0.65, 0.7, M.terracotta, ang, false);
    addBox(bldGrp, bx + 15.4 * Math.sin(ang), by - 15.4 * Math.cos(ang), 14.3, 84 / 7 + 0.6, 1.4, 0.45, M.white, ang, false);
  }
  // Exterior 1F->2F open diagonal staircase on East side (photo_09 right!)
  for (let st = 0; st < 10; st++) {
    addBox(bldGrp, canX + 16 + st * 0.65, canY - 14.8, st * 0.36, 0.72, 2.0, 0.24, M.plazaGranite, 0, true);
  }
  for (let st = 0; st < 3; st++) {
    addBox(bldGrp, canX, canY - 15.5 - st * 0.75, 0.24 - st * 0.08, 62, 0.85, 0.18, M.plazaGranite);
  }
  addBox(bldGrp, canX, canY, 14.5, 70, 26, 0.45, M.white);
  const skyRoof = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 48, 3), M.silver);
  skyRoof.rotation.z = Math.PI / 2; skyRoof.scale.set(0.32, 1.0, 1.2);
  skyRoof.position.set(canX - 8, 16.5, -canY);
  bldGrp.add(skyRoof);
  const tSign = (1 + 0.5) / 7 - 0.5, aSign = tSign * 0.34;
  const sxCan = canX + tSign * 68 + 14.2 * Math.sin(aSign);
  const syCan = canY - 6.0 * Math.cos(tSign * Math.PI) + 4.0 - 15.85 * Math.cos(aSign);
  addBox(bldGrp, sxCan, syCan, 3.3, 4.4, 0.24, 2.1, M.blueRoof, aSign, false);
  const canSign = makeSignPlane("餐卡充值处", 4.0, 1.8, "transparent", "#ffffff", "bold 100px Microsoft YaHei, sans-serif", 512, 256);
  canSign.position.set(sxCan, 4.35, -(syCan - 0.18));
  canSign.rotation.y = aSign;
  bldGrp.add(canSign);
  // Central main canteen sign
  addBox(bldGrp, canX, canY - 17.6, 3.4, 12.0, 0.24, 1.4, M.terracotta, 0, false);
  const mainCanSign = makeSignPlane("学生一二食堂 · 菜鸟驿站", 11.2, 1.2, "transparent", "#fde68a", "bold 88px Microsoft YaHei, sans-serif", 1024, 192);
  mainCanSign.position.set(canX, 4.10, -(canY - 17.75));
  bldGrp.add(mainCanSign);
  // Lamppost pole + curved bracket arm + realistic vertical string of oval ribbed red lanterns with gold caps & tassels!
  const lPoleX = canX - 8, lPoleY = canY - 21.5;
  const first12=bldGrp.children.length;
  addCyl(bldGrp, lPoleX, lPoleY, 0, 5.8, 0.08, 0.10, 8, M.silver);
  addBox(bldGrp, lPoleX + 0.55, lPoleY, 5.65, 1.25, 0.07, 0.07, M.silver, 0, false);
  addCyl(bldGrp, lPoleX + 1.05, lPoleY, 2.85, 5.65, 0.014, 0.014, 6, M.darkMetal, false);
  [3.25, 3.90, 4.55, 5.20].forEach(lz => {
    const lant = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), M.redRoof);
    lant.scale.set(1.0, 0.80, 1.0);
    lant.position.set(lPoleX + 1.05, lz, -lPoleY);
    bldGrp.add(lant);
    addCyl(bldGrp, lPoleX + 1.05, lPoleY, lz + 0.16, lz + 0.22, 0.11, 0.11, 8, M.gold, false);
    addCyl(bldGrp, lPoleX + 1.05, lPoleY, lz - 0.22, lz - 0.16, 0.11, 0.11, 8, M.gold, false);
  });
  addCyl(bldGrp, lPoleX + 1.05, lPoleY, 2.75, 3.05, 0.03, 0.01, 6, M.gold, false);

  crash12.kit(crash12.make('lamp',lPoleX,lPoleY),bldGrp.children.slice(first12),'lampFestival');
  applySurvey7682();
  // 4.8 Modular 4-Facade Recessed Buildings (Dorms 1-19, Tech Bldg, New Training Bldg, Workshops, Hotels)

  function addDorm(cx, cy, sx, sy, floors = 6, style = "dorm", rotZ = 0, addToMinimap = true) {
    const fh = style === "dorm" ? 3.25 : 3.65;
    const h = floors * fh;
    DORM_BLDG_RECORDS.push({ cx, cy, sx, sy, floors, h, style, rotZ, isRedRoof: false });
    const wallMat = style === "teaching" ? M.terracotta : M.white;
    const wallKey = style === "teaching" ? "terracottaBox" : "whiteBox";
    const accentMat = style === "modern" ? M.silver : M.terracotta;

    addBox(bldGrp, cx, cy, 0, Math.max(2, sx - 0.8), Math.max(2, sy - 0.8), h, wallMat, rotZ, true, false);
    addBox(bldGrp, cx, cy, 0, sx + 0.3, sy + 0.3, 0.65, M.plazaGranite, rotZ, false);
    addBox(bldGrp, cx, cy, h, sx + 0.5, sy + 0.5, 0.55, accentMat, rotZ, false);
    addContactAO(cx, cy, sx, sy, rotZ, 1.4);

    const ca = Math.cos(rotZ), sa = Math.sin(rotZ);
    const toW = (lx, ly) => [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca];
    if (sx > 30) {
      [-0.28, 0.28].forEach(s => {
        const [px, py] = toW(sx * s, 0);
        addBox(bldGrp, px, py, h + 0.55, 4.4, 4.0, 2.2, M.white, rotZ, true);
        addBox(bldGrp, px, py, h + 2.75, 4.8, 4.4, 0.22, accentMat, rotZ, false);
      });
    }

    if (style === "dorm") {
      if (sx >= sy) {
        [-1, 1].forEach(s => {
          const [gx, gy] = toW(s * (sx * 0.5 - 1.3), 0);
          addBox(bldGrp, gx, gy, 0, 2.6, sy + 0.25, h + 0.8, M.terracotta, rotZ, true);
        });
      } else {
        [-1, 1].forEach(s => {
          const [gx, gy] = toW(0, s * (sy * 0.5 - 1.3));
          addBox(bldGrp, gx, gy, 0, sx + 0.25, 2.6, h + 0.8, M.terracotta, rotZ, true);
        });
      }
    }

    const baysX = Math.max(4, Math.round(sx / 4.2));
    const baysY = Math.max(2, Math.round(sy / 4.8));
    const xIn = style === "dorm" && sx >= sy ? 2.6 : 0.6;
    const yIn = style === "dorm" && sy > sx ? 2.6 : 0.6;

    if (sx >= sy || style !== "dorm") {
      batcher.addRecessedFacade(toW(-sx * 0.5 + xIn, -sy * 0.5), toW(sx * 0.5 - xIn, -sy * 0.5), 0.65, floors, fh, baysX, {
        wallKey, frameKey: "mullion", pierRatio: 0.24, spandrelH: 1.0, addAC: style === "dorm", addBalcony: style === "dorm",
      });
      batcher.addRecessedFacade(toW(sx * 0.5 - xIn, sy * 0.5), toW(-sx * 0.5 + xIn, sy * 0.5), 0.65, floors, fh, baysX, {
        wallKey, frameKey: "mullion", pierRatio: 0.24, spandrelH: 1.0, addAC: style === "dorm", addBalcony: style === "dorm",
      });
    }
    if (sy > sx || style !== "dorm") {
      batcher.addRecessedFacade(toW(-sx * 0.5, sy * 0.5 - yIn), toW(-sx * 0.5, -sy * 0.5 + yIn), 0.65, floors, fh, baysY, {
        wallKey, frameKey: "mullion", pierRatio: 0.28, spandrelH: 1.05, addAC: style === "dorm", addBalcony: style === "dorm",
      });
      batcher.addRecessedFacade(toW(sx * 0.5, -sy * 0.5 + yIn), toW(sx * 0.5, sy * 0.5 - yIn), 0.65, floors, fh, baysY, {
        wallKey, frameKey: "mullion", pierRatio: 0.28, spandrelH: 1.05, addAC: style === "dorm", addBalcony: style === "dorm",
      });
    }

    // Register exact OBB collider for ALL buildings regardless of angle!
    colliders.push({ type: "obb", cx, cy, hw: sx * 0.5, hd: sy * 0.5, cos: ca, sin: sa, maxZ: h });
    if (addToMinimap) {
      minimapBuildings.push({ cx, cy, sx, sy, rotZ, kind: style });
    }
  }

  const applySurvey7834=surveyBlock(438,-28,420,-39,1.04,1.01,.022);
  // 新培训楼 / 农林工程系 (438, -32) — 1:1 对照无人机实拍 1797703046406.jpg & 卫星图：
  // 暖陶砖红阶梯式体块 + 西南角双层灰白大方柱门廊与玻璃幕墙大堂 + 西侧二层大平顶裙房 + 中北段五层竖向窄窗主楼与屋顶拱形天窗列 + 东侧三层围合院落翼楼
  (function buildNewTrainingBuilding() {
    const ntX = 438, ntY = -32;
    const ntRed=M.terracotta;
    const ntRedDark = new THREE.MeshStandardMaterial({ color: 0x8f331f, roughness: 0.78, metalness: 0.04 });
    const ntRoof = new THREE.MeshStandardMaterial({ color: 0x353940, roughness: 0.86, metalness: 0.08 });
    const ntStone=M.white;
    const ntGlass=M.glassBlue;
    const ntMullion = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.22 });

    // Minimap footprint
    minimapBuildings.push({ cx: ntX, cy: -28, sx: 108, sy: 72, rotZ: 0, kind: "landmark" });
    addContactAO(ntX, ntY, 112, 76, 0, 1.8);

    // Inner courtyard light granite paving (X=434..478, Y=-46..-10)
    addBox(bldGrp, 456, -28, 0.03, 46, 38, 0.06, M.plazaGranite, 0, false, false);

    // 1. West 2-Story Flat-Roof Podium Hall (X=384..432, Y=-58..-14, H=8.8m)
    addBox(bldGrp, 408, -36, 0, 48, 44, 8.6, ntRed, 0, true, true);
    addBox(bldGrp, 408, -36, 8.6, 46.8, 42.8, 0.22, ntRoof, 0, false, false);
    // Low terracotta parapet rim around the 2-story flat roof
    addBox(bldGrp, 384.4, -36, 8.6, 0.8, 44, 0.85, ntRed, 0, false, false);
    addBox(bldGrp, 408, -57.6, 8.6, 48, 0.8, 0.85, ntRed, 0, false, false);
    // Ground-floor continuous white-framed glass curtain wall along West road facade (X=384)
    addBox(bldGrp, 383.85, -36, 0.35, 0.35, 36, 4.8, ntGlass, 0, false, false);
    for (let wy = -52; wy <= -20; wy += 2.2) {
      addBox(bldGrp, 383.68, wy, 0.35, 0.14, 0.12, 4.85, ntMullion, 0, false, false);
    }
    addBox(bldGrp, 383.68, -36, 2.75, 0.14, 36.2, 0.14, ntMullion, 0, false, false);
    addBox(bldGrp, 383.68, -36, 5.15, 0.16, 36.2, 0.18, ntMullion, 0, false, false);
    // SW corner recessed vertical glass bay on podium
    addBox(bldGrp, 386.8, -58.05, 0.35, 4.6, 0.35, 5.2, ntGlass, 0, false, false);
    // Neat row of white AC units tucked along the west roof edge (matching drone photo!)
    for (let ay = -52; ay <= -22; ay += 3.6) {
      addBox(bldGrp, 386.2, ay, 8.82, 0.75, 1.15, 0.72, ntStone, 0, false, false);
    }

    // 2. Southwest Monumental 2-Story Light-Grey Stone Colonnade Portico (X=402..436, Y=-68..-56, H=8.4m)
    // Recessed 2-story dark glass lobby behind the columns
    addBox(bldGrp, 419, -58.5, 0, 32, 3.2, 8.0, ntGlass, 0, true, true);
    for (let lx = 404; lx <= 434; lx += 3.0) {
      addBox(bldGrp, lx, -60.15, 0, 0.14, 0.14, 8.0, ntMullion, 0, false, false);
    }
    addBox(bldGrp, 419, -60.15, 4.0, 32.2, 0.16, 0.16, ntMullion, 0, false, false);
    // Thick overhanging light-grey stone roof canopy beam
    addBox(bldGrp, 419, -63.0, 7.6, 36.5, 10.6, 1.15, ntStone, 0, true, false);
    addBox(bldGrp, 419, -63.0, 8.75, 35.2, 9.6, 0.18, ntRoof, 0, false, false);
    // 6 monumental square light-grey stone columns along South front + 2 return columns on West side
    [401.5, 408.5, 415.5, 422.5, 429.5, 436.5].forEach(cx => {
      addBox(bldGrp, cx, -67.6, 0, 1.05, 1.05, 7.65, ntStone, 0, true, true);
      addBox(bldGrp, cx, -67.6, 0, 1.25, 1.25, 0.45, M.darkGranite, 0, false, false);
    });
    [-64.2, -60.8].forEach(cy => {
      addBox(bldGrp, 401.5, cy, 0, 1.05, 1.05, 7.65, ntStone, 0, true, true);
    });
    // Portico stone steps & flanking trimmed green boxwood hedges
    addBox(bldGrp, 419, -68.5, 0.02, 36, 2.2, 0.36, M.plazaGranite, 0, false, false);
    [405.0, 412.0, 426.0, 433.0].forEach(hx => {
      addBox(bldGrp, hx, -69.2, 0.05, 3.6, 1.35, 0.85, M.hedgeHolly || M.shrubGreen, 0, true, false);
    });

    // 3. Northwest 5-Story Corner Block (X=384..414, Y=-14..+4, H=18.8m)
    addBox(bldGrp, 399, -5, 0, 30, 18, 18.8, ntRed, 0, true, true);
    addBox(bldGrp, 399, -5, 18.8, 28.8, 16.8, 0.25, ntRoof, 0, false, false);
    addBox(bldGrp, 399, -5, 18.8, 30, 18, 0.7, ntRed, 0, false, false);
    // Windows on NW block (South-facing over podium & West-facing)
    for (let fl = 2; fl <= 4; fl++) {
      const wz = 2.4 + fl * 3.35;
      for (let wx = 388; wx <= 410; wx += 4.4) {
        addBox(bldGrp, wx, -14.08, wz, 2.1, 0.22, 1.95, ntGlass, 0, false, false);
        addBox(bldGrp, wx, -14.16, wz - 0.1, 2.25, 0.12, 0.14, ntStone, 0, false, false);
      }
      for (let wy = -10; wy <= 1; wy += 4.4) {
        addBox(bldGrp, 383.92, wy, wz, 0.22, 2.1, 1.95, ntGlass, 0, false, false);
      }
    }

    // 4. Central 5-Story Main Spine with Vertical Narrow Slot Windows + Crowning Terracotta Barrel-Vault Skylights!
    // (X=414..450, Y=-58..+4, H=18.8m)
    addBox(bldGrp, 432, -27, 0, 36, 62, 18.8, ntRed, 0, true, true);
    addBox(bldGrp, 432, -27, 18.8, 34.5, 60.5, 0.25, ntRoof, 0, false, false);
    // Iconic West-facing vertical narrow slot windows on floors 3-5 overlooking the 2-story flat roof!
    for (let wy = -52; wy <= -14; wy += 2.75) {
      for (let fl = 2; fl <= 4; fl++) {
        const wz = 2.6 + fl * 3.35;
        addBox(bldGrp, 413.92, wy, wz, 0.24, 1.15, 2.25, ntGlass, 0, false, false);
        addBox(bldGrp, 413.84, wy, wz + 2.2, 0.16, 1.28, 0.14, ntStone, 0, false, false);
      }
    }
    // Iconic row of 11 terracotta barrel-vault rooftop skylights crowning the 5-story spine (matching 1797703046406.jpg!)
    const vaultGeo = new THREE.CylinderGeometry(1.45, 1.45, 22, 12, 1, false, 0, Math.PI);
    vaultGeo.rotateZ(Math.PI / 2);
    for (let vy = -50; vy <= -6; vy += 4.4) {
      const vm = new THREE.Mesh(vaultGeo, ntRedDark);
      vm.position.set(430, 19.05, -vy);
      vm.castShadow = true;
      bldGrp.add(vm);
    }
    // Neat AC units along base of 5-story spine on the 2-story roof
    for (let ay = -50; ay <= -18; ay += 4.2) {
      addBox(bldGrp, 412.6, ay, 8.82, 0.85, 1.15, 0.72, ntStone, 0, false, false);
    }

    // 5. South-Central Tall Corner Glass Curtain-Wall Atrium Bay (X=438..452, Y=-60..-46, H=19.2m)
    addBox(bldGrp, 444, -58.2, 0, 13.5, 2.0, 19.2, ntRed, 0, true, false);
    addBox(bldGrp, 449.8, -52, 0, 2.2, 14, 19.2, ntRed, 0, true, false);
    addBox(bldGrp, 444.5, -59.2, 8.8, 10.5, 0.35, 9.2, ntGlass, 0, false, false);
    for (let gx = 440; gx <= 449; gx += 2.2) {
      addBox(bldGrp, gx, -59.35, 8.8, 0.12, 0.14, 9.2, ntMullion, 0, false, false);
    }
    addBox(bldGrp, 444.5, -59.35, 13.4, 10.6, 0.14, 0.16, ntMullion, 0, false, false);
    // Vertical narrow windows on South-facing upper tower beside portico
    for (let fl = 2; fl <= 4; fl++) {
      const wz = 2.6 + fl * 3.35;
      for (let gx = 420; gx <= 436; gx += 3.2) {
        addBox(bldGrp, gx, -58.08, wz, 1.25, 0.24, 2.25, ntGlass, 0, false, false);
      }
    }

    // 6. East 3-Story Courtyard Wings (North, East, South wings, H=12.4m, horizontal ribbon windows!)
    // North 3F wing (X=450..492, Y=-10..+4)
    addBox(bldGrp, 471, -3, 0, 42, 14, 12.4, ntRed, 0, true, true);
    addBox(bldGrp, 471, -3, 12.4, 40.8, 12.8, 0.22, ntRoof, 0, false, false);
    // East 3F wing (X=478..492, Y=-60..-10)
    addBox(bldGrp, 485, -35, 0, 14, 50, 12.4, ntRed, 0, true, true);
    addBox(bldGrp, 485, -35, 12.4, 12.8, 48.8, 0.22, ntRoof, 0, false, false);
    // South 3F wing (X=450..478, Y=-60..-46)
    addBox(bldGrp, 464, -53, 0, 28, 14, 12.4, ntRed, 0, true, true);
    addBox(bldGrp, 464, -53, 12.4, 26.8, 12.8, 0.22, ntRoof, 0, false, false);

    // Continuous 3-story white-framed ribbon windows on South, East, and North courtyard wings
    for (let fl = 0; fl < 3; fl++) {
      const wz = 1.2 + fl * 3.55;
      // South wing south facade (Y=-60)
      addBox(bldGrp, 468, -60.08, wz, 34, 0.24, 1.95, ntGlass, 0, false, false);
      addBox(bldGrp, 468, -60.18, wz - 0.12, 34.4, 0.14, 0.18, ntStone, 0, false, false);
      for (let wx = 452; wx <= 484; wx += 3.2) {
        addBox(bldGrp, wx, -60.16, wz, 0.14, 0.14, 2.0, ntMullion, 0, false, false);
      }
      // East wing east facade (X=492)
      addBox(bldGrp, 492.08, -31, wz, 0.24, 54, 1.95, ntGlass, 0, false, false);
      addBox(bldGrp, 492.18, -31, wz - 0.12, 0.14, 54.4, 0.18, ntStone, 0, false, false);
      for (let wy = -56; wy <= -6; wy += 3.6) {
        addBox(bldGrp, 492.16, wy, wz, 0.14, 0.14, 2.0, ntMullion, 0, false, false);
      }
      // North wing north facade (Y=+4)
      addBox(bldGrp, 471, 4.08, wz, 38, 0.24, 1.95, ntGlass, 0, false, false);
      addBox(bldGrp, 471, 4.18, wz - 0.12, 38.4, 0.14, 0.18, ntStone, 0, false, false);
    }

    // 7. South Forecourt Entrance Plaza & Parked Cars in front of SW Portico (strictly north of Y=-78 road!)
    addBox(bldGrp, 434, -68.2, 0.025, 92, 10.8, 0.055, M.plazaGranite, 0, false, false);
    [[416, -71.2, 0xf1f5f9], [428, -71.2, 0x1e293b], [448, -71.2, 0xe2e8f0]].forEach(([cx, cy, col]) => {
      const cMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.32 });
      addBox(bldGrp, cx, cy, 0.24, 4.3, 1.85, 0.72, cMat, 0.08, true, false);
      addBox(bldGrp, cx - 0.15, cy, 0.94, 2.25, 1.62, 0.56, M.glassWin, 0.08, true, false);
    });
  })();
  applySurvey7834();
  addDorm(359,141,60,13,4,"modern");
  addBox(bldGrp,359,141,15.15,60.6,13.6,.42,M.darkGranite);
  addDorm(211,54,76,21,2,"modern");
  addBox(bldGrp,211,54,7.6,77,22,1.2,M.redRoof);
  addBox(bldGrp,254,53,0,10,18,6.9,M.cream,0,true,true);
  minimapBuildings.push({cx:254,cy:53,sx:10,sy:18,rotZ:0,kind:'modern'});

  // 北门 & 西北门
  [-1, 1].forEach(s => {
    addBox(bldGrp, 171 + s * 5.8, 260, 0, 2.0, 1.6, 4.8, M.darkGranite, 0, true, true);
    addBox(bldGrp, 171 + s * 5.8, 260, 4.8, 2.4, 2.0, 0.3, M.gold);
    addBox(bldGrp, -524, -104 + s * 4.8, 0, 1.6, 1.8, 4.2, M.darkGranite, 0, true, true);
    addBox(bldGrp, -524, -104 + s * 4.8, 4.2, 2.0, 2.1, 0.3, M.gold);
  });
  addBox(bldGrp, 161, 258, 0, 3.6, 3.2, 3.0, M.terracotta, 0, true, true);
  addBox(bldGrp, 161, 258, 1.1, 2.2, 3.32, 1.2, M.glassWin, 0, false);
  addBox(bldGrp, 161, 258, 3.0, 4.4, 4.0, 0.28, M.white);
  addBox(bldGrp, -522, -96.5, 0, 3.2, 3.2, 3.0, M.terracotta, 0, true, true);
  addBox(bldGrp, -522, -96.5, 1.1, 3.32, 2.2, 1.2, M.glassWin, 0, false);
  addBox(bldGrp, -522, -96.5, 3.0, 3.8, 3.8, 0.26, M.white);

  const applySurvey8012=surveyBlock(-68,147.5,-85,151,1.10,1.24);
  // 现代制造(3栋/2栋) & 机电工程学院实训群（对照高德高清卫星图逐栋精细还原）
  // 3栋（最北深蓝屋面实训厂房，Y=174..194）
  addBox(bldGrp, -68, 184, 0, 58, 19.2, 8.8, M.white, 0, true, true);
  addBox(bldGrp, -68, 184, 8.8, 59.4, 20.4, 1.15, M.blueRoof);
  addBox(bldGrp, -68, 184, 9.95, 56.0, 2.2, 0.35, M.silver, 0, false); // 屋脊采光带
  minimapBuildings.push({ cx: -68, cy: 184, sx: 58, sy: 20, rotZ: 0, kind: "modern" });

  // 2栋（中部深蓝多跨厂房 + 南侧及东缘砖红边带，Y=145..172）
  addBox(bldGrp, -68, 158.5, 0, 58, 26.5, 9.2, M.white, 0, true, true);
  addBox(bldGrp, -70.5, 162.5, 9.2, 54.0, 18.6, 1.15, M.blueRoof);      // 主体深蓝厂房屋面
  addBox(bldGrp, -41.5, 158.5, 9.2, 5.2, 26.8, 1.15, M.terracotta);    // 东侧窄砖红檐带
  addBox(bldGrp, -68, 148.5, 9.2, 59.4, 7.6, 1.15, M.terracotta);      // 南侧砖红条带
  minimapBuildings.push({ cx: -68, cy: 158.5, sx: 58, sy: 27, rotZ: 0, kind: "modern" });

  // 机电工程学院浅蓝弧形钢架拱顶主厅（Y=131..144）
  addBox(bldGrp, -68, 137.5, 0, 58, 12.2, 8.2, M.white, 0, true, true);
  const mechArch = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 59.2, 16, 1, false, 0, Math.PI), M.glassBlue);
  mechArch.rotation.z = Math.PI / 2;
  mechArch.scale.set(0.36, 1.0, 1.0);
  mechArch.position.set(-68, 8.2, -137.5);
  mechArch.castShadow = true; mechArch.receiveShadow = true;
  bldGrp.add(mechArch);
  minimapBuildings.push({ cx: -68, cy: 137.5, sx: 58, sy: 13, rotZ: 0, kind: "modern" });

  // 西侧南北向浅蓝弧形连廊翼楼（围合机电工程学院东侧绿化中庭，Y=111..131）
  addBox(bldGrp, -90.5, 121, 0, 13.0, 19.5, 7.4, M.white, 0, true, true);
  const mechWestArch = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 19.8, 14, 1, false, 0, Math.PI), M.glassBlue);
  mechWestArch.rotation.order = "YXZ";
  mechWestArch.rotation.y = Math.PI / 2;
  mechWestArch.rotation.z = Math.PI / 2;
  mechWestArch.scale.set(0.34, 1.0, 1.0);
  mechWestArch.position.set(-90.5, 7.4, -121);
  mechWestArch.castShadow = true; mechWestArch.receiveShadow = true;
  bldGrp.add(mechWestArch);
  // 机电工程系 · 现代制造技术实训中心南门楼实景还原（对照实拍图：浅天蓝双塔门楼、镂空通廊、金色竖排大字、顶廊三柱与中轴水泥入园步道）
  (function buildMechGateWing() {
    const skyBlueWall = new THREE.MeshStandardMaterial({ color: 0x7bcbe6, roughness: 0.72, metalness: 0.04 });
    const darkOculus  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
    const gY = 106.0, gD = 9.6, wingH = 8.4, towerH = 12.6;

    // 左右两翼（保留中央 6.4m 宽底层真正镂空通道，可直望中庭与蓝色拱顶厂房）
    [-85.0, -51.0].forEach(wx => {
      addBox(bldGrp, wx, gY, 0, 22.8, gD, 0.45, M.darkGranite, 0, true, false);
      addBox(bldGrp, wx, gY, 0.45, 22.6, gD - 0.1, wingH - 0.45, skyBlueWall, 0, true, true);
      addBox(bldGrp, wx, gY, 4.10, 22.85, gD + 0.08, 0.36, M.white, 0, false, false); // 层间白色装饰腰线
      addBox(bldGrp, wx, gY, wingH, 23.2, gD + 0.5, 0.42, M.plazaGranite, 0, true, false);
      // 1F & 2F 大面积格栅窗
      [-7.2, 0.0, 7.2].forEach(dx => {
        [1.15, 4.95].forEach(wz => {
          addBox(bldGrp, wx + dx, gY - gD * 0.5 - 0.04, wz, 5.2, 0.14, 2.55, M.glassWin, 0, false, false);
          [-1.7, 0, 1.7].forEach(mx => addBox(bldGrp, wx + dx + mx, gY - gD * 0.5 - 0.09, wz, 0.08, 0.08, 2.55, M.silver, 0, false, false));
          addBox(bldGrp, wx + dx, gY - gD * 0.5 - 0.09, wz + 1.25, 5.25, 0.08, 0.08, M.silver, 0, false, false);
        });
      });
    });

    // 左右对称双门楼塔柱（高出两翼，顶部圆形镂空孔 + 三道白色横百叶 + 避雷针）
    [-72.9, -63.1].forEach((tx, idx) => {
      const sideSign = idx === 0 ? -1 : 1;
      addBox(bldGrp, tx, gY - 0.55, 0, 3.6, gD + 1.2, 0.45, M.darkGranite, 0, true, false);
      addBox(bldGrp, tx, gY - 0.55, 0.45, 3.5, gD + 1.1, towerH - 0.45, skyBlueWall, 0, true, true);
      addBox(bldGrp, tx, gY - 0.55, 4.10, 3.62, gD + 1.22, 0.36, M.white, 0, false, false);
      addBox(bldGrp, tx, gY - 0.55, towerH, 3.7, gD + 1.3, 0.24, M.plazaGranite, 0, true, false);
      // 塔顶圆形窗洞 + 3道水平白百叶 + 顶部细避雷针
      const oc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.22, 16), darkOculus);
      oc.rotation.x = Math.PI / 2;
      oc.position.set(tx - sideSign * 0.65, 11.45, -(gY - gD * 0.5 - 1.12));
      bldGrp.add(oc);
      [11.05, 11.35, 11.65].forEach(lz => {
        addBox(bldGrp, tx + sideSign * 0.72, gY - gD * 0.5 - 1.15, lz, 1.35, 0.14, 0.12, M.white, 0, false, false);
      });
      addCyl(bldGrp, tx, gY - 0.55, towerH + 0.24, towerH + 2.6, 0.035, 0.055, 8, M.silver, false);
      // 门柱底部单位牌匾与空调外机
      addBox(bldGrp, tx - sideSign * 1.15, gY - gD * 0.5 - 1.15, 0.85, 0.95, 0.10, 1.75, M.darkGranite, 0, false, false);
      addBox(bldGrp, tx + sideSign * 0.95, gY - gD * 0.5 - 1.27, 0.95, 0.92, 0.38, 0.62, M.white, 0, true, false);
    });

    // 中央二层连廊桥 + 宽幅四格玻璃窗 + 顶部三柱漏空门楣
    addBox(bldGrp, -68, gY, 4.65, 6.4, gD - 0.2, 3.75, skyBlueWall, 0, true, false);
    addBox(bldGrp, -68, gY - gD * 0.5 + 0.05, 5.75, 5.8, 0.16, 2.15, M.glassWin, 0, false, false);
    [-1.45, 0, 1.45].forEach(mx => addBox(bldGrp, -68 + mx, gY - gD * 0.5, 5.75, 0.08, 0.10, 2.15, M.silver, 0, false, false));
    addBox(bldGrp, -68 - 1.75, gY - gD * 0.5 - 0.08, 4.95, 0.95, 0.40, 0.64, M.white, 0, true, false); // 二层窗下空调外机
    // 顶部三柱镂空横梁
    addBox(bldGrp, -68, gY - gD * 0.5 - 0.1, 10.15, 6.6, 0.55, 0.55, skyBlueWall, 0, true, false);
    [-1.65, 0, 1.65].forEach(px => addBox(bldGrp, -68 + px, gY - gD * 0.5 - 0.1, 8.40, 0.34, 0.38, 1.75, M.white, 0, true, false));

    // Open folding gates kept inside the two piers.
    for(const k of [-1,1]){
      const y=gY-gD*.5+.2;
      for(let i=0;i<4;i++)addCyl(bldGrp,-68+k*(2.7+i*.125),y,.05,3.05,.035,.035,6,M.silver,false);
      for(const z of [.4,1.3,2.87])addBox(bldGrp,-68+k*2.89,y,z,.47,.08,.09,M.silver,0,false);
    }
    // 竖排金色大字招牌（自动合批进 signAtlasItems，0 新增 Draw Call！）
    function makeVertSign(chars, w, h) {
      // 使用 512x128 横向画布 + 旋转绘制并旋转平面，完美契合 signAtlasItems 512x128 图集格，竖排金字清晰锐利且 0 新增 Draw Call
      const c = document.createElement("canvas");
      c.width = 512; c.height = 128;
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, 512, 128);
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#713f12";
      ctx.lineWidth = 4;
      const step = 480 / chars.length;
      const fSize = Math.min(82, Math.floor(step * 0.84));
      ctx.font = `bold ${fSize}px "KaiTi", "STKaiti", "Microsoft YaHei", serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 5; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 2;
      for (let i = 0; i < chars.length; i++) {
        const px = 16 + step * (i + 0.5);
        ctx.save();
        ctx.translate(px, 64);
        ctx.rotate(-Math.PI / 2);
        ctx.strokeText(chars[i], 0, 0);
        ctx.fillText(chars[i], 0, 0);
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(h, w),
        new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.08, roughness: 0.35, metalness: 0.45 })
      );
      m.rotation.z = -Math.PI / 2;
      return m;
    }
    const leftSign = makeVertSign("机电工程系", 1.35, 5.2);
    leftSign.position.set(-72.9, 7.25, -(gY - gD * 0.5 - 1.18));
    bldGrp.add(leftSign);
    const rightSign = makeVertSign("现代制造技术实训中心", 1.35, 7.4);
    rightSign.position.set(-63.1, 6.45, -(gY - gD * 0.5 - 1.18));
    bldGrp.add(rightSign);

    minimapBuildings.push({ cx: -68, cy: gY, sx: 58, sy: 10, rotZ: 0, kind: "modern" });
  })();

  applySurvey8012();
  // Start on the actual north edge of Sakura Road, after the gate transform.
  addBox(worldGrp,-85,99.85,.013,6.38,56.3,.073,M.plazaGranite,0,false);
  for(const k of [-1,1]){
    addBox(worldGrp,-85+k*4,83.5,.016,1.28,15.5,.18,M.plazaGranite,0,false);
    addBox(worldGrp,-85+k*4,83.5,.18,1.06,15.28,.47,M.hedgeHolly);
  }
  // 智控大楼 / 农林实训 / 园林花卉 / 商学院实训 / 汽车学院 / 建筑艺术中心 / 第三食堂 / 后勤中心 / 教职工食堂 / 篮球场北教学楼
  addDorm(26,99,89,26,4,'modern');
  // Low service roofs and greenhouse rows, no inferred department or room numbers.
  function roofMass(cx,cy,sx,sy,H,mat,rotZ=0){
    addBox(bldGrp,cx,cy,0,sx,sy,H,M.cream,rotZ,true,true);
    addBox(bldGrp,cx,cy,H,sx+.4,sy+.4,.38,mat,rotZ,true);
    minimapBuildings.push({cx,cy,sx,sy,rotZ,kind:'modern'});
  }
  roofMass(9,137,31,10,5,M.blueRoof);roofMass(9,155,32,12,5,M.blueRoof);
  roofMass(48,155,27,13,5,M.blueRoof);
  roofMass(16,209,19,34,3.6,M.glassBlue);roofMass(49,218,18,26,3.6,M.glassBlue);
  roofMass(50,190,32,19,3.5,M.glassBlue);roofMass(-19,208,17,33,4,M.plazaGranite);
  addDorm(-79,50,75,19,3,"modern");
  addBox(bldGrp,-79,50,11.50,75.6,19.6,.4,M.plazaGranite);
  addDorm(-79,21,75,22,3,"modern");
  addBox(bldGrp,-96,21,11.50,41,22.5,.55,M.blueRoof);
  addBox(bldGrp,-58.5,21,11.50,34,22.5,.4,M.plazaGranite);

  const applySurvey8167=surveyBlock(-136,65,-156,55,1.29,1.17);
  // 建筑与艺术设计中心（对照高德卫星图：北栋红坡顶教学楼 + 南栋灰顶带采光天窗实训楼 + 西南方形景观水池）
  addBox(bldGrp, -136, 65, 0, 46, 12.6, 9.6, M.white, 0, true, true);
  const archSlopeGeo = new THREE.BoxGeometry(47.4, 0.32, 7.2);
  [-1, 1].forEach(side => {
    const sm = new THREE.Mesh(archSlopeGeo, M.redRoof);
    sm.position.set(-136, 10.65, -(65 + side * 3.1));
    sm.rotation.x = -side * 0.34;
    sm.castShadow = true; sm.receiveShadow = true;
    bldGrp.add(sm);
  });
  batcher.addRecessedFacade([-158, 58.6], [-114, 58.6], 0.8, 3, 2.9, 8, { wallKey: "whiteBox", frameKey: "mullion", pierRatio: 0.28, spandrelH: 0.9 });
  minimapBuildings.push({ cx: -136, cy: 65, sx: 46, sy: 13, rotZ: 0, kind: "teaching" });

  addDorm(-136, 36, 44, 14, 3, "modern");
  addBox(bldGrp, -136, 36, 11.50, 36, 6.2, 0.65, M.glassBlue, 0, true, false); // 南栋屋顶条形采光天窗

  addBox(worldGrp, -146, 14, 0.02, 15.5, 13.5, 0.35, M.plazaGranite, 0, true, false);
  addBox(worldGrp, -146, 14, 0.22, 13.2, 11.2, 0.18, M.glassBlue, 0, false, false);
  applySurvey8167();

  addDorm(-275,15,53,14,2,"dorm",-.31);
  addDorm(-145,-42,43,15,3,"teaching");

  function addRedRoofBldg(cx, cy, sx, sy, fl, style = "dorm") {
    addDorm(cx, cy, sx, sy, fl, style);
    if (DORM_BLDG_RECORDS.length) DORM_BLDG_RECORDS[DORM_BLDG_RECORDS.length - 1].isRedRoof = true;
    const hTop=fl*(style==="dorm"?3.25:3.65)+.55+sy*.26*Math.sin(.34)-1.05;
    const slopeGeo = new THREE.BoxGeometry(sx + 1.4, 0.32, sy * 0.56);
    [-1, 1].forEach(side => {
      const m = new THREE.Mesh(slopeGeo, M.redRoof);
      m.position.set(cx, hTop + 1.05, -(cy + side * sy * 0.25));
      m.rotation.x=side*.34;
      m.castShadow = true; m.receiveShadow = true;
      bldGrp.add(m);
    });
  }
  addRedRoofBldg(298,115,36,13,4);
  addRedRoofBldg(298,84,30,10,4);
  addRedRoofBldg(293,48,23,13,4);
  addRedRoofBldg(124,78,53,10,3,"teaching");
  // Eastern residence halls. Preserve aliases as a group, no numbering inferred from roofs.
  [[605,33],[604,76],[605,116],[606,156],[607,192],[610,230]].forEach(([x,y])=>addDorm(x,y,67,20,6,'dorm',-.019));
  addDorm(649,66,12,54,5,'dorm',-.079);
  addDorm(653,134,12,57,5,'dorm',-.079);
  [[439,32],[439,69],[439,180],[439,212]].forEach(([x,y])=>addDorm(x,y,71,15,6,'dorm'));
  addDorm(439,247,74,23,5,'modern');
  [[130,245],[130,214]].forEach(([x,y])=>addDorm(x,y,59,15,6,'dorm'));
  addDorm(130,180,58,16,5,'modern');
  addRedRoofBldg(-354,-15,127,15,6,'dorm');
  addRedRoofBldg(-354,-43,127,14,6,'dorm');
  addDorm(-493,-84,59,13,6,'dorm');
  addDorm(-493,-114,59,13,4,'teaching');
  addDorm(-493,-146,60,15,5,'teaching');
  addRedRoofBldg(24,-65,74,13,4,'teaching');
  addRedRoofBldg(24,-94,74,13,4,'teaching');
  addRedRoofBldg(30,-172,61,13,4,'teaching');
  addRedRoofBldg(144,-193,111,16,4,'dorm');
  roofMass(37,-108,48,9,6,M.redRoof);
  roofMass(53,-138,13,24,6,M.redRoof);
  // Two extra short red roofs and a blue-roof outbuilding visible south of the arena.
  roofMass(266,59,14,9,5,M.redRoof);roofMass(299,135,31,9,5,M.blueRoof);
  // Parallel roof on the west link. Use a neutral mass; use not identified.
  roofMass(-266,-14,40,13,6,M.plazaGranite,-.33);

  // Dark rectangular roof between the lower court and the west-east avenue.
  roofMass(130,10,57,13,8,M.darkGranite);
  roofMass(-143,-8,26,13,5,M.plazaGranite);

  // Natural misty Hunan distant hills + perimeter forest belt (replaces abrupt isolated outer white towers!)
  const distantHillMat = new THREE.MeshStandardMaterial({ color: 0x3b5944, roughness: 0.96 });
  [
    [-820, 920, 620, 68], [-150, 980, 680, 76], [480, 960, 660, 72], [1120, 840, 580, 64],
    [1440, 120, 520, 58], [1340, -540, 540, 54], [-1340, 140, 540, 56], [-1120, -620, 580, 52],
  ].forEach(([hx, hy, hr, hz]) => {
    const hMesh = new THREE.Mesh(ridge8(hx,hy), distantHillMat);
    hMesh.scale.set(hr, hz, hr * 0.62);
    hMesh.position.set(hx, -4, -hy);
    worldGrp.add(hMesh);
  });

  // === Aesthetic Upgrade: Campus Micro-Details (AC Units, Stone Benches, Bulletin Boards, Shared Bike Racks) ===
  const acUnitMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.55, metalness: 0.25 });
  const acFanMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.8 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.72 });
  const boardFrameMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.48, metalness: 0.25 });
  const boardGlassMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  let microPropCount = 0;

  // (Comprehensive Building rotated facade AC units removed so zero boxes protrude from glass rotunda or wings)
  // Shaded stone benches + campus bulletin boards along Cultural Plaza, Library Plaza & Xuehai Lake
  [[246, -158, 0], [274, -158, 0], [340, 27, 0], [383, 27, 0], [525, -48, Math.PI / 2], [525, -64, Math.PI / 2]].forEach(([bx, by, rot]) => {
    const first12=bldGrp.children.length;
    addBox(bldGrp, bx, by, 0, 2.2, 0.62, 0.46, benchMat, rot, true, false);
    addBox(bldGrp, bx, by, 0.46, 2.35, 0.72, 0.10, M.plazaGranite, rot, true, false);
    crash12.kit(crash12.make('bench',bx,by,rot),bldGrp.children.slice(first12),'stoneBench');
    microPropCount += 1;
  });
  [[244, -142, 0], [343, 34, 0], [358, 162, 0]].forEach(([px, py, rot]) => {
    const first12=bldGrp.children.length;
    addBox(bldGrp, px - 1.35, py, 0, 0.14, 0.14, 2.45, boardFrameMat, rot, true, false);
    addBox(bldGrp, px + 1.35, py, 0, 0.14, 0.14, 2.45, boardFrameMat, rot, true, false);
    addBox(bldGrp, px, py, 0.85, 2.75, 0.18, 1.48, boardFrameMat, rot, true, false);
    addBox(bldGrp, px, py - 0.08, 0.96, 2.45, 0.05, 1.24, boardGlassMat, rot, false, false);
    addBox(bldGrp, px, py, 2.42, 3.1, 0.65, 0.14, boardFrameMat, rot, true, false);
    crash12.kit(crash12.make('board',px,py,rot),bldGrp.children.slice(first12),'poster');
    microPropCount += 1;
  });
  // Parked shared-bike rack strips near Library & Gymnasium front plaza
  [[332, 30], [310, 162]].forEach(([rx, ry]) => {
    addBox(bldGrp, rx, ry, 0.02, 7.6, 1.8, 0.03, M.roadWhite, 0, false, false);
    for (let i = 0; i < 6; i++) {
      const bx = rx - 3.0 + i * 1.2;
      const bCol = i % 2 === 0 ? 0x0ea5e9 : 0xfacc15;
      const bm = new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.4, metalness: 0.45 });
      const first12=bldGrp.children.length;
      addBox(bldGrp, bx, ry, 0.48, 0.12, 1.35, 0.45, bm, 0.08, true, false);
      crash12.kit(crash12.make('bicycle',bx,ry,.08),bldGrp.children.slice(first12),'bikeRack'+i%2);
      microPropCount += 1;
    }
  });

  // Preserve the calibrated footprints. Trim and plant the existing six stone pots.
  (()=>{
    const trim=new THREE.MeshStandardMaterial({color:0x203038,roughness:.62});
    const lime=new THREE.MeshStandardMaterial({color:0xaab4b3,roughness:.42});
    const crowns6=[];
    for(const side of [-1,1]){
      const gx=260+side*26.5;
      for(const u of [-2.20,-1.09,0,1.09,2.20]){
        addBox(bldGrp,gx+u,-189.12,1.08,.066,.09,1.65,trim)
      }
      for(const z of [1.04,2.21,2.71])addBox(bldGrp,gx,-189.12,z,4.53,.1,.076,trim);
      addBox(bldGrp,gx,-189.19,1.01,4.86,.4,.096,M.white);
      addBox(bldGrp,gx,-189.28,2.83,5.13,.72,.08,trim);
      addBox(bldGrp,gx,-189.28,2.92,5.25,.75,.052,lime);
      addBox(bldGrp,gx,-189.02,0,6.2,.13,.4,M.darkGranite);
      for(const dx of [-2.7,2.7]){
        addBox(bldGrp,gx+dx,-189.08,.54,.064,.092,2.78,lime);
        addBox(bldGrp,gx+dx,-189.16,2.04,.21,.18,.37,trim);
        addBox(bldGrp,gx+dx,-189.26,2.09,.166,.052,.28,M.lampBulb)
      }
      for(const dx of [-.77,.77])addBox(bldGrp,260+side*21+dx,-188.31,.25,.055,.08,8.50,M.gold);
      addBox(bldGrp,260+side*21,-188.32,.17,2.38,.16,.42,M.darkGranite);
      for(const z of [1.25,3.36,5.47,7.58])addBox(bldGrp,260+side*21,-188.311,z,2.28,.033,.021,trim);
      // Speckled flower clusters sit on a low, irregular shrub canopy.
      const seeds=[0x2b4b23,0x375d29,0x46681f,0x214f30,0x456c36,0x692f43,0x884341,0xb44447,0xe3a89a,0xe8c871];
      let state=side*15553;const r=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
      const stone=new THREE.IcosahedronGeometry(1,0),list=[];
      const normal=stone.attributes.normal, pt=stone.attributes.position;
      for(let k=0;k<pt.count;k++)normal.setXYZ(k,pt.getX(k),pt.getY(k),pt.getZ(k));
      function crown(x,y,z,d,c,sy){
        const mtx=new THREE.Matrix4().makeRotationY(r()*6.283);
        mtx.scale(new THREE.Vector3(d,d*sy,d*(.76+r()*.41)));mtx.setPosition(x,z,-y);
        list.push({geometry:stone,matrixWorld:mtx,material:{color:new THREE.Color(seeds[c]).convertSRGBToLinear()}})
      }
      for(let i=0;i<3;i++){
        const x=260+side*(24.7-i*.36),y=-197-8.9*i;
        const pot=crash12.catalog.find(a=>a.kind==='pot'&&Math.hypot(a.x-x,a.y-y)<.03),start12=list.length;
        pot.obstacle={type:'obb',cx:x,cy:y,hw:1.68,hd:1.68,cos:1,sin:0,maxZ:1.92,loose12:true};
        colliders.push(pot.obstacle);
        for(let j=0;j<69;j++){
          const dx=r()*6.283,off=.14+r()*1.31,xx=x+Math.cos(dx)*off,yy=y+Math.sin(dx)*off,d=.202+r()*.19;
          const h=.53+.37*(1-off/1.65);
          crown(xx,yy,h,d,Math.floor(r()*5),.69);
          if(j%2===0)for(let k=0;k<3;k++)crown(xx+r()*.24-.12,yy+r()*.24-.12,h+d*.61,.068+r()*.065,7+((j+k+i)%3),.84);
        }
        const batch=list.splice(start12);
        for(const item of batch)item.matrixWorld.premultiply(new THREE.Matrix4().makeTranslation(-x,0,y));
        const foliage=new THREE.InstancedMesh(mergeSolidVertexColored(batch),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}),1);
        foliage.setMatrixAt(0,new THREE.Matrix4().makeTranslation(x,0,-y));foliage.castShadow=foliage.receiveShadow=true;
        crash12.bind(pot,foliage,0);scene.add(foliage);
      }
      for(let i=0;i<111;i++){
        const x=260+side*(9.2+(i%2?.73:-.73)),y=-212.78+i*.222;
        crown(x,y,.744+r()*.087,.262+r()*.164,i%2?5+i%3:i%5,.64);
        if(i%2)for(let j=0;j<3;j++)crown(x-.18+r()*.36,y-.14+r()*.28,.98,.071+r()*.052,7+((i+Math.floor(j/2))%3),.69)
      }
      crowns6.push(...list);
      if(side<0)continue;
      const clumps=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});
      clumps.onBeforeCompile=sh=>{
        sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        #ifdef USE_FOG
        vec3 pos5=32.*vAerialWPos.xyz;
        vec2 canopy6=pos5.xz+vec2(pos5.y*.63,-pos5.y*.79);
        float veins5=.46+.37*sin(canopy6.x+2.4*sin(canopy6.y))*cos(canopy6.y*1.83)+.15*cos(3.3*canopy6.x+canopy6.y*1.2);
        diffuseColor.rgb*=mix(1.,.53+veins5*.84,1.-smoothstep(24.,53.,vFogDepth));
        #endif`);
      };
      const flower=new THREE.Mesh(mergeSolidVertexColored(crowns6),clumps);
      flower.userData.noBatch=true;flower.receiveShadow=flower.castShadow=true;
      worldGrp.add(flower);stone.dispose();
    }
    // Road utility artwork, worn tar seams and cast iron covers in one texture.
    const cv=document.createElement('canvas');cv.width=cv.height=1024;
    const c=cv.getContext('2d');let seed=47;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    function circle(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,6.284);c.fill()}
    for(const [r,col] of [[235,'#272728'],[220,'#555353'],[211,'#201f1d'],[204,'#3a3936'],[197,'#292a29'],[180,'#393b38']])circle(256,256,r,col);
    for(let i=0;i<48;i++){
      const a=6.283*i/48;c.save();c.translate(256,256);c.rotate(a);
      c.fillStyle='#68635c';c.fillRect(-6,151,12,22);c.fillStyle='#222325';c.fillRect(-6,147,12,4);c.restore();
    }
    for(const dx of [-1,1])for(const k of [0,1,2,3,4]){
      c.fillStyle='#5b5653';c.fillRect(246+dx*(25+k*22),178+(k%2)*11,11,36);c.fillRect(246+dx*(25+k*22),299-(k%2)*11,11,36)
    }
    c.fillStyle='#a49d89';c.font='bold 64px sans-serif';c.textAlign='center';c.fillText('雨 水',256,281);
    c.fillStyle='#1c201d';c.fillRect(533,20,470,470);c.fillStyle='#575955';c.fillRect(540,27,456,455);
    for(let j=0;j<11;j++)for(let i=0;i<2;i++){
      c.fillStyle='#a5a396';c.fillRect(553+i*221,42+39*j,208,28);
      c.fillStyle='#151816';c.fillRect(553+i*221,46+39*j,208,26)
    }
    for(let k=0;k<37000;k++){
      c.fillStyle=rand()<.5?'#27272877':'#8d7a6c55';
      c.fillRect(rand()*1024,rand()*509,1+rand()*4,1+rand()*5)
    }
    for(let k=0;k<6;k++){
      c.beginPath();let x=43+rand()*65,y=668+rand()*174;c.moveTo(x,y);
      for(let j=0;j<180;j++){x+=rand()*8.23;y=Math.max(549,Math.min(986,y+rand()*20-10));c.lineTo(x,y)}
      for(const [w,v] of [[12,'#36343680'],[2.8,'#222224bf']]){c.lineWidth=w;c.strokeStyle=v;c.stroke()}
    }
    const points=[],uv=[];
    function decal(x,y,z,w,h,ang,slot){
      const u=Math.cos(ang),v=Math.sin(ang);
      for(const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const s=(i-.5)*w,t=(j-.5)*h;
        points.push(x+s*u-t*v,z,-y-s*v-t*u);uv.push(slot===2?.004+i*.992:slot*.5+.006+i*.488,slot===2?.006+j*.488:.506+j*.488)
      }
    }
    for(const r of DATA.internal_roads)for(let j=1;j<r.pts.length;j++){
      const [x,y]=r.pts[j-1],[a,b]=r.pts[j],L=Math.hypot(a-x,b-y),u=(a-x)/L,v=(b-y)/L,angle=Math.atan2(v,u);
      for(let t=10+rand()*16;t<L-6;t+=20+rand()*15){
        const q=rand()>.5?1:-1,off=(r.w*.5-.37)*q,X=x+t*u,Y=y+t*v;
        decal(X-off*v,Y+off*u,.082,.69,.42,angle,1);
        if(rand()>.53)decal(X+.86*v,Y-.86*u,.083,.83,.83,angle+rand()*2,0);
        if(rand()>.33)decal(X+2*u+.58*q*v,Y+2*v-.58*q*u,.079,1.64+rand()*2.41,.92,angle+rand(),2);
      }
    }
    for(const s of [-1,1]){
      decal(260+19.03*s,-212.4,.070,.93,.93,.34,0);
      decal(260+16.7*s,-206.6,.062,4.8,1.8,.26*s,2);
      decal(260+15.71*s,-221.45,.071,4.4,.81,-.97*s,2);
      for(let j=0;j<3;j++)decal(260+11.22*s,-194.5-8.72*j,.061,.78,.448,1.57,1)
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,roughness:.79,metalness:.23,alphaTest:.53,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    m.receiveShadow=true;worldGrp.add(m)
  })();
  return { lakePts, bank6, lotusGrp, flagDefs, windFlagMat, windFlagsMesh, adminZ0, adminH, f1H, microPropCount };
}
