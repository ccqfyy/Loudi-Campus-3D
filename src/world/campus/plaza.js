import * as THREE from 'three';
import { addSlopedRampPrism } from './ramp.js';

export function buildPlaza({ streets61, worldGrp, M, addBox, addCyl }) {
  // Fan Ceremonial Plaza (True Radial Sector Lawns + Medallion + Grand Steps!)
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
}

export function buildForecourt({ worldGrp, M, addBox, surveyBlock }) {
  const applySurvey = surveyBlock(260,-11,255,-24,1.09,1);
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

  // Symmetrical Left & Right Upward Sloped Ramps + Triangular Red-and-Green Landscaped Islands!
  const redBedMat = new THREE.MeshStandardMaterial({ color: 0x6e241b, roughness: 0.88 });
  [-1, 1].forEach(side => {
    // 1. Sloped Asphalt Driveway Ramp rising from outer plaza (|dx|=66, y=-49.5, z=0.05) -> upper terrace (|dx|=28, y=-30.5, z=2.10)
    const r0in  = [260 + side * 58.0, -48.6, 0.14];
    const r0out = [260 + side * 66.2, -52.0, 0.14];
    const r1in  = [260 + side * 22.0, -31.8, mtPodiumZ + 0.02];
    const r1out = [260 + side * 30.2, -35.2, mtPodiumZ + 0.02];
    if (side === 1) {
      addSlopedRampPrism(worldGrp, r0in, r0out, r1in, r1out, M.asphalt, M.darkGranite);
    } else {
      addSlopedRampPrism(worldGrp, r0out, r0in, r1out, r1in, M.asphalt, M.darkGranite);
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

  // Parked Cars ascending the right sloped ramp (matching drone photo!)
  [[0.22, 0xf1f5f9], [0.50, 0x7f1d1d], [0.76, 0x334155]].forEach(([t, col]) => {
    const cx = (260 + 62.1) + ((260 + 26.1) - (260 + 62.1)) * t;
    const cy = -50.8 + (-33.5 - (-50.8)) * t;
    const cz = 0.06 + (mtPodiumZ - 0.04) * t;
    const ang = Math.atan2(-33.5 - (-50.8), (260 + 26.1) - (260 + 62.1));
    const cMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.35 });
    addBox(worldGrp, cx, cy, cz + 0.20, 4.1, 1.75, 0.72, cMat, ang, true, false);
    addBox(worldGrp, cx, cy, cz + 0.90, 2.15, 1.52, 0.56, M.glassWin, ang, true, false);
  });

  applySurvey();
}

export function buildRoundabout({ worldGrp, M, colliders, addBox, addCyl }) {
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
}
