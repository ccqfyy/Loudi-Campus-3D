import { trackInstances } from './structures.js';
import * as THREE from 'three';
import DATA from '../data/campus.json';
import { mergeBufferGeos } from '../rendering/merge.js';
export { buildDetailedVehicle, updateVehicleRig } from './vehicles.js';

function createInstancedBatcher() {
  const lists = {
    winBack: [],
    winGlass: [],
    winGlassLit: [],
    mullion: [],
    acUnit: [],
    balconyRail: [],
    terracottaBox: [],
    whiteBox: [],
    creamBox: [],
    bookRed: [], bookBlue: [], bookGold: [], bookTeal: [],
  };
  const mounts61=[];
  const dummy = new THREE.Object3D();

  function push(key, cx, cy, cz, sx, sy, sz, rotY = 0, rotX = 0) {
    dummy.position.set(cx, cz, -cy);
    dummy.rotation.set(rotX, rotY, 0);
    dummy.scale.set(sx, sz, sy);
    dummy.updateMatrix();
    const transform = dummy.matrix.clone();
    lists[key].push(transform);
    return transform;
  }

  function addRecessedFacade(p0, p1, z0, floors, floorH, bays, opts = {}) {
    const pierRatio = opts.pierRatio ?? 0.26;
    const spandrelH = opts.spandrelH ?? 1.02;
    const recess = opts.recess ?? 0.26;
    const wallKey = opts.wallKey ?? "whiteBox";
    const frameKey = opts.frameKey ?? "mullion";
    const addAC = !!opts.addAC;
    const addBalcony = !!opts.addBalcony;
    const beltCourse = opts.beltCourse !== false;

    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len < 0.5 || bays < 1 || floors < 1) return;
    const tx = dx / len, ty = dy / len;
    const nx = ty, ny = -tx;
    const ang = Math.atan2(ty, tx);

    const bayW = len / bays;
    const pierW = bayW * pierRatio;
    const winW = bayW - pierW;
    const winH = Math.max(0.8, floorH - spandrelH);

    const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5;
    push("winBack", mx - nx * (recess + 0.10), my - ny * (recess + 0.10), z0 + floors * floorH * 0.5, len - 0.1, 0.14, floors * floorH - 0.1, ang);

    for (let fl = 0; fl < floors; fl++) {
      const fz = z0 + fl * floorH;
      push(wallKey, mx - nx * (recess * 0.35), my - ny * (recess * 0.35), fz + spandrelH * 0.5, len, recess * 0.72, spandrelH, ang).facadePanel = true;
      const seat61=lists[wallKey].at(-1);
      if (beltCourse) {
        push("whiteBox", mx + nx * 0.05, my + ny * 0.05, fz + spandrelH - 0.03, len + 0.08, 0.16, 0.10, ang).facadePanel = true;
      }
      for (let bi = 0; bi <= bays; bi++) {
        const px = p0[0] + tx * (bi * bayW);
        const py = p0[1] + ty * (bi * bayW);
        const pw = (bi === 0 || bi === bays) ? pierW * 0.5 : pierW;
        const offT = bi === 0 ? pierW * 0.25 : (bi === bays ? -pierW * 0.25 : 0);
        push(wallKey, px + tx * offT - nx * (recess * 0.35), py + ty * offT - ny * (recess * 0.35), fz + spandrelH + winH * 0.5, pw, recess * 0.72, winH + 0.04, ang).facadePanel = true;
      }
      for (let bi = 0; bi < bays; bi++) {
        const bx = p0[0] + tx * ((bi + 0.5) * bayW);
        const by = p0[1] + ty * ((bi + 0.5) * bayW);
        const lit = ((fl * 7 + bi * 13 + Math.round(bx)) % 5) < 2;
        push(lit ? "winGlassLit" : "winGlass", bx - nx * recess, by - ny * recess, fz + spandrelH + winH * 0.5, winW + 0.04, 0.05, winH + 0.02, ang).facadePanel = true;

        const mX = bx - nx * (recess - 0.04), mY = by - ny * (recess - 0.04);
        push(frameKey, mX, mY, fz + spandrelH + winH * 0.5, 0.07, 0.09, winH, ang);
        push(frameKey, mX, mY, fz + spandrelH + winH * 0.66, winW, 0.09, 0.06, ang);
        push(frameKey, mX, mY, fz + spandrelH + 0.03, winW, 0.09, 0.06, ang);

        if(addAC && fl>0 && bi%2===0 && winW>1.05){
          mounts61.push({seat:seat61,offset:((bi+.5)*bayW+winW*.19)/len-.5});
        }
        if (addBalcony && fl >= 1) {
          const rX = bx + nx * 0.18, rY = by + ny * 0.18;
          // Two returns connect the safety rail to the existing sill.
          push("balconyRail",rX,rY,fz+spandrelH+.34,winW*.94,.06,.05,ang);
          for(const side of [-1,1])push("balconyRail",rX+side*tx*winW*.456-nx*.085,rY+side*ty*winW*.456-ny*.085,fz+spandrelH+.155,.045,.212,.384,ang);
        }
      }
    }
  }

  function finalize(parent, M) {
    const matMap = {
      winBack: M.interiorBack,
      winGlass: M.glassWin,
      winGlassLit: M.glassLit,
      mullion: M.darkMetal,
      acUnit: M.white,
      balconyRail: M.silver,
      terracottaBox: M.terracotta,
      whiteBox: M.white,
      creamBox: M.cream,
      bookRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.68 }),
      bookBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.68 }),
      bookGold: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.68 }),
      bookTeal: new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.68 }),
    };
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const windowColor = new THREE.Color();
    Object.keys(lists).forEach(k => {
      const mats = lists[k];
      if (!mats.length) return;
      const im = new THREE.InstancedMesh(unitBox, matMap[k], mats.length);
      for (let i = 0; i < mats.length; i++) {
        im.setMatrixAt(i, mats[i]);
        if (k === "winGlass" || k === "winGlassLit") {
          const v = 0.72 + ((i * 37) % 11) * 0.045;
          const warm = (k === "winGlassLit") ? 1.08 : 0.92;
          im.setColorAt(i, windowColor.setRGB(v * warm, v, v * (k === "winGlassLit" ? 0.88 : 1.06)));
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = (k === "terracottaBox" || k === "whiteBox" || k === "creamBox");
      im.receiveShadow = true;
      // Only thin panels built along the facade tangent have outward +Z.
      // Solid boxes sharing the same wall material keep their side faces.
      if (mats.some(m => m.facadePanel)) im.facadePanels = Uint8Array.from(mats, m => +!!m.facadePanel);
      if (k === 'mullion' || k === 'balconyRail' || k.startsWith('book')) im.userData.buildingKit6 = true;
      trackInstances(im, mats);
      parent.add(im);
      // setMatrixAt copies every transform into the instance buffer.
      mats.length = 0;
    });
    // The AC meshes have already consumed the mounting positions.
    mounts61.length = 0;
  }

  return { lists,push, addRecessedFacade, finalize, mounts61 };
}

function buildLoftedQuadStrip(rings, closedLoop = false) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const nR = rings.length;
  const nC = rings[0].length;
  for (let ri = 0; ri < nR; ri++) {
    for (let ci = 0; ci < nC; ci++) {
      const p = rings[ri][ci];
      positions.push(p[0], p[2], -p[1]);
      uvs.push(ci / Math.max(1, nC - 1), ri / Math.max(1, nR - 1));
    }
  }
  const maxC = closedLoop ? nC : nC - 1;
  for (let ri = 0; ri < nR - 1; ri++) {
    for (let ci = 0; ci < maxC; ci++) {
      const cn = (ci + 1) % nC;
      const a = ri * nC + ci;
      const b = ri * nC + cn;
      const c = (ri + 1) * nC + cn;
      const d = (ri + 1) * nC + ci;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildRichInteriors(bldGrp, colliders, M, batcher, addBox, addCyl, structures) {
  const endLibrary = structures.begin('library');
  // 1. New Library 1F Reading Hall & Open Courtyard Atrium (X=398, Y=91)
  const libX = 362, libY = 71;
  addBox(bldGrp, libX, libY - 10, 0.02, 24, 46, 0.08, M.plazaGranite, 0, false);
  addBox(bldGrp, libX, libY - 10.0, 0.06, 17, 34, 0.04, M.woodFloor, 0, false);
  addBox(bldGrp, libX, libY - 22.0, 5.18, 23, 24, 0.28, M.interiorWall, 0, false);
  for (let ly = libY - 30; ly <= libY - 12; ly += 6) {
    addBox(bldGrp, libX, ly, 5.04, 18, 0.35, 0.08, M.lampBulb, 0, false);
  }
  [-7.6, 7.6].forEach(dx => {
    [libY - 28, libY - 18, libY - 8].forEach(cy => {
      addCyl(bldGrp, libX + dx, cy, 0.05, 5.2, 0.42, 0.44, 14, M.cream);
    });
  });
  // Entrance glass turnstile gates
  [-6.2, -3.2, 3.2, 6.2].forEach(gx => {
    addBox(bldGrp, libX + gx, libY - 29.8, 0.06, 0.22, 1.35, 0.96, M.silver, 0, true);
    addBox(bldGrp, libX + gx + (gx < 0 ? 0.55 : -0.55), libY - 29.8, 0.50, 0.85, 0.04, 0.45, M.glassBlue, 0, false);
  });
  // Sleek Wood & Cream Marble Circulation Desk with Dual Monitors (NO exterior brick!)
  addBox(bldGrp, libX, libY - 20.5, 0.06, 7.4, 1.5, 1.05, M.deskWood, 0, true, true);
  addBox(bldGrp, libX, libY - 20.5, 0.08, 7.46, 1.56, 0.14, M.darkGranite, 0, false);
  addBox(bldGrp, libX, libY - 20.5, 1.11, 7.6, 1.8, 0.08, M.cream, 0, false);
  [-1.8, 1.8].forEach(mx => {
    addBox(bldGrp, libX + mx, libY - 20.5, 1.25, 0.65, 0.08, 0.42, M.darkMetal, 0, false);
    addBox(bldGrp, libX + mx, libY - 20.45, 1.26, 0.58, 0.04, 0.36, M.glassBlue, 0, false);
  });
  // Open-Frame Double-Sided Bookshelves with Colorful Books Exposed on Both Sides!
  const bookKeys = ["bookRed", "bookBlue", "bookGold", "bookTeal"];
  [-9.2, 9.2].forEach(dx => {
    for (let by = libY - 26; by <= libY + 6; by += 5.2) {
      // Slim central spine + end uprights + top cap (open shelves so books are 100% visible!)
      addBox(bldGrp, libX + dx, by, 0.06, 0.16, 3.8, 2.32, M.darkGranite, 0, true, true);
      [-1.85, 1.85].forEach(ey => addBox(bldGrp, libX + dx, by + ey, 0.06, 1.12, 0.10, 2.35, M.darkGranite, 0, false));
      addBox(bldGrp, libX + dx, by, 2.36, 1.16, 3.86, 0.08, M.darkGranite, 0, false);
      for (let shelf = 0; shelf < 4; shelf++) {
        const sz = 0.42 + shelf * 0.48;
        addBox(bldGrp, libX + dx, by, sz - 0.14, 1.12, 3.7, 0.05, M.woodFloor, 0, false);
        for (let b = 0; b < 9; b++) {
          const key = bookKeys[(b + shelf + Math.abs(Math.round(by))) % bookKeys.length];
          const bPosY = by - 1.52 + b * 0.38;
          // Place books cleanly outside the 0.16m spine on the aisle-facing side!
          const aisleSide = dx > 0 ? -0.32 : 0.32;
          batcher.push(key, libX + dx + aisleSide, bPosY, sz + 0.03, 0.32, 0.28, 0.30 + ((b * 3) % 3) * 0.04, 0);
        }
      }
    }
  });
  // Reading tables with divider lamps & teal/wood chairs
  [-4.8, 4.8].forEach(dx => {
    for (let ty = libY - 15; ty <= libY + 5; ty += 5.8) {
      addBox(bldGrp, libX + dx, ty, 0.72, 2.8, 1.35, 0.08, M.woodFloor, 0, true);
      addBox(bldGrp, libX + dx - 1.1, ty, 0.06, 0.08, 1.1, 0.66, M.darkMetal, 0, false);
      addBox(bldGrp, libX + dx + 1.1, ty, 0.06, 0.08, 1.1, 0.66, M.darkMetal, 0, false);
      addBox(bldGrp, libX + dx, ty, 0.80, 2.4, 0.08, 0.28, M.cream, 0, false);
      addBox(bldGrp, libX + dx, ty, 1.08, 1.8, 0.14, 0.06, M.lampBulb, 0, false);
      [-0.85, 0.85].forEach(cxo => {
        [-0.9, 0.9].forEach(cyo => {
          addBox(bldGrp, libX + dx + cxo, ty + cyo, 0.42, 0.44, 0.44, 0.06, M.chairFabric, 0, false);
          addBox(bldGrp, libX + dx + cxo, ty + cyo + Math.sign(cyo) * 0.2, 0.62, 0.42, 0.06, 0.36, M.chairFabric, 0, false);
        });
      });
      colliders.push({ type: "obb", cx: libX + dx, cy: ty, hw: 1.4, hd: 0.7, cos: 1, sin: 0, maxZ: 1.2 });
    }
  });
  // Indoor potted ornamental plants by the lobby entrance
  [-8.8, 8.8].forEach(px => {
    addCyl(bldGrp, libX + px, libY - 30.8, 0.06, 0.62, 0.38, 0.32, 10, M.cream);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), M.shrubGreen);
    bush.position.set(libX + px, 1.05, -(libY - 30.8));
    bldGrp.add(bush);
  });
  const libLight = new THREE.PointLight(0xffdfb0, 1.45, 52);
  libLight.position.set(libX, 4.5, -(libY - 14));
  bldGrp.add(libLight);

  // 2. Gymnasium Indoor Basketball Arena (X=314, Y=205)
  endLibrary();
  const endGym = structures.begin('hero_gymnasium');
  const gymX = 332, gymY = 205;
  addBox(bldGrp, gymX, gymY, 0.02, 88, 66, 0.06, M.plazaGranite, 0, false);
  const courtGeo = new THREE.BoxGeometry(36, 0.08, 22.5);
  const courtMesh = new THREE.Mesh(courtGeo, M.indoorCourtMarked);
  courtMesh.position.set(gymX, 0.07, -gymY);
  courtMesh.receiveShadow = true;
  bldGrp.add(courtMesh);

  // Detailed Hydraulic Basketball Hoops with Crisp Framed Backboard + Orange Shooter's Square + Rim & Net
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32 });
  const netMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, wireframe: true });
  [-1, 1].forEach(side => {
    const bx = gymX + side * 16.2;
    addBox(bldGrp, bx, gymY, 0.1, 1.4, 1.2, 1.2, M.blueRoof, 0, true);
    addBox(bldGrp, bx - side * 0.75, gymY, 1.15, 0.26, 0.26, 2.25, M.darkMetal, 0, true);
    addBox(bldGrp, bx - side * 1.48, gymY, 3.22, 1.65, 0.22, 0.22, M.darkMetal, 0, true);
    const bbx = bx - side * 2.35;
    const bbMat = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.55, roughness: 0.08 });
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 1.85), bbMat);
    bb.position.set(bbx, 3.45, -gymY);
    bldGrp.add(bb);
    // Crisp white outer backboard border frame + shooter's box
    addBox(bldGrp, bbx, gymY, 4.01, 0.08, 1.89, 0.06, M.roadWhite, 0, false);
    addBox(bldGrp, bbx, gymY, 2.86, 0.08, 1.89, 0.06, M.roadWhite, 0, false);
    addBox(bldGrp, bbx, gymY - 0.92, 2.88, 0.08, 0.06, 1.18, M.roadWhite, 0, false);
    addBox(bldGrp, bbx, gymY + 0.92, 2.88, 0.08, 0.06, 1.18, M.roadWhite, 0, false);
    addBox(bldGrp, bbx - side * 0.04, gymY, 3.12, 0.03, 0.60, 0.46, rimMat, 0, false);
    addBox(bldGrp, bbx - side * 0.04, gymY, 3.16, 0.04, 0.50, 0.36, M.roadWhite, 0, false);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 18), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(bx - side * 2.66, 3.05, -gymY);
    bldGrp.add(rim);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.14, 0.44, 14, 3, true), netMat);
    net.position.set(bx - side * 2.66, 2.83, -gymY);
    bldGrp.add(net);
  });

  // Multi-tier Stadium Bleachers + Acoustic Wall Slats
  [-1, 1].forEach(sideY => {
    for (let st = 0; st < 5; st++) {
      const sy = gymY + sideY * (16.5 + st * 1.55);
      addBox(bldGrp, gymX, sy, st * 0.62, 44, 1.45, 0.62, M.cream);
      for (let sx = -19; sx <= 19; sx += 1.6) {
        batcher.push(st % 2 === 0 ? "bookBlue" : "bookRed", gymX + sx, sy, st * 0.62 + 0.72, 0.55, 0.45, 0.25, 0);
      }
    }
    for (let wx = -24; wx <= 24; wx += 4) {
      addBox(bldGrp, gymX + wx, gymY + sideY * 28.25, 1.5, 3.4, 0.16, 6.2, M.woodFloor, 0, false);
    }
  });

  // Overhead Steel Space-Frame Trusses (z = 12.8m, clearly visible!), High-Bay Arena Lights & Center Scoreboard
  for (let tx = -22; tx <= 22; tx += 8) {
    addBox(bldGrp, gymX + tx, gymY, 12.8, 0.36, 58, 0.45, M.silver, 0, false);
    addBox(bldGrp, gymX + tx, gymY, 14.1, 0.36, 58, 0.45, M.silver, 0, false);
    for (let wy = -24; wy <= 24; wy += 8) {
      addBox(bldGrp, gymX + tx, gymY + wy, 12.9, 0.24, 0.24, 1.35, M.silver, 0, false);
    }
    [-14, 0, 14].forEach(ly => {
      addBox(bldGrp, gymX + tx, gymY + ly, 12.5, 1.3, 1.3, 0.18, M.lampBulb, 0, false);
    });
  }
  // Center-hung 4-sided glowing arena scoreboard
  addBox(bldGrp, gymX, gymY, 9.8, 4.2, 4.2, 2.0, M.darkMetal, 0, false);
  addBox(bldGrp, gymX, gymY, 10.0, 4.35, 3.2, 1.4, M.glassBlue, 0, false);
  addBox(bldGrp, gymX, gymY, 10.0, 3.2, 4.35, 1.4, M.glassBlue, 0, false);
  addBox(bldGrp, gymX, gymY, 11.8, 0.4, 0.4, 2.4, M.silver, 0, false);
  const gymLight = new THREE.PointLight(0xfff1d6, 1.55, 72);
  gymLight.position.set(gymX, 11.5, -gymY);
  bldGrp.add(gymLight);
  endGym();
}

function buildTreePrototypes(sp) {
  // ez-tree inspired species-specific multi-level branching + crossed alpha-tested leaf tufts + spherical normals + canopy vertex AO
  const seedBase = sp === "camphor" ? 101 : (sp === "ginkgo" ? 211 : (sp === "metasequoia" ? 353 : (sp === "cherry" ? 409 : 307)));
  const sRand = (n) => {
    const v = Math.sin(seedBase * 12.9898 + n * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };

  const isMeta = sp === "metasequoia";
  const isGinkgo = sp === "ginkgo";
  const isCherry = sp === "cherry";
  const isCamphor = sp === "camphor" || sp === "osmanthus";

  const trunkH = isMeta ? 2.1 : (isGinkgo ? 3.1 : (isCherry ? 2.15 : 2.85));
  const rBase = isMeta ? 0.27 : (isCamphor ? 0.30 : (isGinkgo ? 0.24 : 0.21));
  const spread = isMeta ? 2.35 : (isCamphor ? 4.15 : (isCherry ? 3.75 : 2.85));
  const crownH = isMeta ? 8.4 : (isGinkgo ? 5.6 : (isCamphor ? 4.7 : 3.25));

  const limbGeos = [];
  function addLimb(p0, p1, r0, r1, segs = 5) {
    const v0 = new THREE.Vector3(p0[0], p0[1], p0[2]);
    const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const dv = v1.clone().sub(v0);
    const len = dv.length();
    if (len < 0.08) return;
    const g = new THREE.CylinderGeometry(r1, r0, len+.024, segs, 1, true);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
    const m = new THREE.Matrix4().compose(v0.clone().addScaledVector(dv, 0.5), q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    limbGeos.push(g);
  }

  const tips = [];
  const leanX = (sRand(1) - 0.5) * 0.22;
  const leanZ = (sRand(2) - 0.5) * 0.22;
  addLimb([0, -0.08, 0], [leanX * 0.35, trunkH * 0.38, leanZ * 0.35], rBase * 1.28, rBase * 0.88, 6);
  const split = [leanX, trunkH, leanZ];
  addLimb([leanX * 0.35, trunkH * 0.38, leanZ * 0.35], split, rBase * 0.88, rBase * 0.62, 6);

  if (isMeta) {
    const spireTop = [leanX * 0.6, trunkH + crownH, leanZ * 0.6];
    addLimb(split, [leanX * 0.8, trunkH + crownH * 0.52, leanZ * 0.8], rBase * 0.62, rBase * 0.34, 6);
    addLimb([leanX * 0.8, trunkH + crownH * 0.52, leanZ * 0.8], spireTop, rBase * 0.34, 0.05, 5);
    const tiers = 6;
    for (let ti = 0; ti < tiers; ti++) {
      const frac = ti / (tiers - 1);
      const yT = trunkH + 0.4 + frac * (crownH - 1.1);
      const tierR = spread * (1.0 - frac * 0.78) * (0.92 + sRand(ti + 10) * 0.16);
      const nB = ti < 3 ? 5 : 4;
      for (let bi = 0; bi < nB; bi++) {
        const a = (bi * Math.PI * 2) / nB + ti * 0.72 + (sRand(ti * 7 + bi) - 0.5) * 0.25;
        const pB = [leanX * 0.75 + Math.cos(a) * tierR, yT + 0.22 + frac * 0.35, leanZ * 0.75 + Math.sin(a) * tierR];
        addLimb([leanX * 0.75, yT, leanZ * 0.75], pB, rBase * (0.28 - frac * 0.14), 0.04, 4);
        tips.push([pB[0], pB[1], pB[2], 1.0 - frac * 0.38]);
      }
    }
    tips.push([spireTop[0], spireTop[1] - 0.25, spireTop[2], 0.58]);
  } else if (isGinkgo) {
    const leaderMid = [leanX * 0.8, trunkH + crownH * 0.48, leanZ * 0.8];
    const leaderTop = [leanX * 0.5, trunkH + crownH * 0.86, leanZ * 0.5];
    addLimb(split, leaderMid, rBase * 0.62, rBase * 0.38, 6);
    addLimb(leaderMid, leaderTop, rBase * 0.38, 0.08, 5);
    for (let li = 0; li < 5; li++) {
      const a = (li * Math.PI * 2) / 5 + (sRand(li + 4) - 0.5) * 0.35;
      const baseY = trunkH + (li % 2) * 0.95;
      const rad = (0.70 + sRand(li + 11) * 0.28) * spread;
      const pL = [leanX + Math.cos(a) * rad * 0.68, baseY + crownH * 0.36, leanZ + Math.sin(a) * rad * 0.68];
      addLimb([leanX, baseY, leanZ], pL, rBase * 0.38, rBase * 0.16, 5);
      tips.push([pL[0], pL[1], pL[2], 0.95]);
      for (let sb = 0; sb < 2; sb++) {
        const sa = a + (sb === 0 ? -0.52 : 0.52);
        const sl = 1.05 + sRand(li * 5 + sb + 20) * 0.55;
        const pS = [pL[0] + Math.cos(sa) * sl, pL[1] + 0.95 + sRand(sb + 33) * 0.6, pL[2] + Math.sin(sa) * sl];
        addLimb(pL, pS, rBase * 0.15, 0.06, 4);
        tips.push([pS[0], pS[1], pS[2], 0.88]);
      }
    }
    tips.push([leaderTop[0], leaderTop[1], leaderTop[2], 0.85]);
  } else {
    const nLimbs = isCamphor ? 5 : 4;
    for (let li = 0; li < nLimbs; li++) {
      const a = (li * Math.PI * 2) / nLimbs + (sRand(li + 3) - 0.5) * 0.42;
      const len = (0.64 + sRand(li + 11) * 0.28) * spread;
      const elev = (isCherry ? 0.36 : 0.48) * crownH + sRand(li + 19) * 0.85;
      const pL = [split[0] + Math.cos(a) * len * 0.64, trunkH + elev, split[2] + Math.sin(a) * len * 0.64];
      addLimb(split, pL, rBase * 0.48, rBase * 0.22, 5);
      tips.push([pL[0], pL[1], pL[2], 1.0]);
      for (let sb = 0; sb < 2; sb++) {
        const sa = a + (sb === 0 ? -0.60 : 0.60) + (sRand(li * 5 + sb) - 0.5) * 0.24;
        const sl = (isCherry ? 1.15 : 1.05) + sRand(li * 7 + sb + 30) * 0.72;
        const pS = [pL[0] + Math.cos(sa) * sl, pL[1] + (isCherry ? 0.28 : 0.62) + sRand(sb + 41) * 0.72, pL[2] + Math.sin(sa) * sl];
        addLimb(pL, pS, rBase * 0.21, rBase * 0.08, 4);
        tips.push([pS[0], pS[1], pS[2], 0.92]);
      }
    }
    const pTop = [split[0], trunkH + crownH * 0.82, split[2]];
    addLimb(split, pTop, rBase * 0.34, 0.09, 5);
    tips.push([pTop[0], pTop[1], pTop[2], 1.02]);
  }
  if(!isMeta)for(let j=0;j<4;j++){
    const a=j*1.571+sRand(730+j)*.51;
    addLimb([0,.39,0],[rBase*2.22*Math.cos(a),.005,rBase*2.22*Math.sin(a)],rBase*.74,.028,4);
  }
  const trunkGeo = mergeBufferGeos(limbGeos);

  const leafGeos = [];
  const crownCenterY = trunkH + crownH * (isMeta ? 0.44 : 0.52);
  const dummy = new THREE.Object3D();
  const baseSz = isMeta ? 2.46 : (isCamphor ? 3.62 : (isCherry ? 3.14 : 3.12));

  tips.forEach((tip, ti) => {
    const tipScale = tip[3] || 1.0;
    for (let sub = 0; sub < ((isCamphor||isCherry||isGinkgo)&&ti%3===1?3:2); sub++) {
      const k = ti * 7 + sub;
      const ox = (sRand(k + 61) - 0.5) * 0.65;
      const oy = (sRand(k + 71) - 0.35) * 0.55;
      const oz = (sRand(k + 81) - 0.5) * 0.65;
      const detail9=sub===2;
      const sz = (baseSz + sRand(k + 91) * 0.65) * tipScale*(detail9?.51:1);

      const g = new THREE.PlaneGeometry(sz, sz * (isMeta ? 0.78 : 0.92), isCherry?2:1, isCherry?2:1);
      if(isCherry){
        const attr=g.attributes.position;
        for(let l=0;l<attr.count;l++)attr.setZ(l,(1-Math.hypot(attr.getX(l),attr.getY(l))/sz*1.48)*sz*.26);
      }
      dummy.position.set(tip[0] + ox, Math.max(trunkH + 0.35, tip[1] + oy), tip[2] + oz);
      if(detail9){dummy.position.x*=1.24;dummy.position.z*=1.24;dummy.position.y-=.36;}
      dummy.rotation.set(
        (sRand(k * 2 + 101) - 0.5) * 0.85,
        sRand(ti * 13 + 113) * Math.PI + sub * (detail9?1.16:Math.PI * .5),
        (sRand(k * 2 + 127) - 0.5) * 0.65
      );
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      g.applyMatrix4(dummy.matrix);
      leafGeos.push(g);
    }
  });

  const canopyGeo = mergeBufferGeos(leafGeos);
  const cPos = canopyGeo.attributes.position;
  const cNorm = canopyGeo.attributes.normal;
  const vCols = new Float32Array(cPos.count * 3);
  const tmpN = new THREE.Vector3();
  const maxR = Math.max(spread, crownH * 0.58);
  for (let i = 0; i < cPos.count; i++) {
    const px = cPos.getX(i), py = cPos.getY(i), pz = cPos.getZ(i);
    tmpN.set(px, (py - crownCenterY) * 1.12 + 0.85, pz).normalize();
    cNorm.setXYZ(i, tmpN.x, tmpN.y, tmpN.z);
    const radFrac = Math.min(1.0, Math.hypot(px, (py - crownCenterY) * 0.85, pz) / maxR);
    const heightBias = Math.max(0.0, Math.min(1.0, (py - trunkH) / Math.max(1.0, crownH)));
    const ao = 0.53 + radFrac * 0.32 + heightBias * 0.26;
    vCols[i * 3] = ao;
    vCols[i * 3 + 1] = ao;
    vCols[i * 3 + 2] = ao;
  }
  cNorm.needsUpdate = true;
  canopyGeo.setAttribute("color", new THREE.BufferAttribute(vCols, 3));
  return { trunkGeo, canopyGeo };
}

function buildCampusTreesAndProps(vegGrp, bldGrp, M, hitsBuildingOrEntrance, streets61,crash12) {

  const ginkgoCanopies = [];
  const cherryCanopies = [];
  const osmanthusCanopies = [];
  const metasequoiaCanopies = [];
  const palmCrowns = [];
  const lampBulbs = [];
  const dummy = new THREE.Object3D();

  // 1. Per-species Instanced Tree Collections (procedural campus trees: 香樟/银杏/水杉/樱花)
  const buckets = {
    camphor: [],
    ginkgo: [],
    metasequoia: [],
    osmanthus: [],
    cherry: [],
  };
  const spNames = ["camphor", "ginkgo", "metasequoia", "cherry"];

  const _bPoly = (DATA && DATA.boundary) || [];
  function _inCampus(px, py) {
    if (!_bPoly.length) return true;
    let inside = false;
    for (let i = 0, j = _bPoly.length - 1; i < _bPoly.length; j = i++) {
      const xi = _bPoly[i][0], yi = _bPoly[i][1];
      const xj = _bPoly[j][0], yj = _bPoly[j][1];
      if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  function pushTree(x, y, sp, scale = 1.0, checkHit = true) {
    if (checkHit!=="pot" && checkHit!=="entry" && !_inCampus(x,y)) return;
    if (checkHit!=="pot" && hitsBuildingOrEntrance(x,y,true)) return;
    const sRand = (n) => {
      const v = Math.sin(x * 12.9898 + y * 78.233 + n * 43.12) * 43758.5453;
      return v - Math.floor(v);
    };
    if (sp === "palm") {
      // Subtropical Palm with curved trunk & 14 arching fronds
      const h = (5.2 + sRand(1) * 1.4) * scale;
      const g = new THREE.Group();
      g.position.set(x, 0, -y);
      const lean = (sRand(2) - 0.5) * 0.45;
      const segs = 6;
      let prev = [0, 0, 0];
      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const cur = [lean * t * t, 0, h * t];
        const r0 = (0.26 - 0.08 * ((s - 1) / segs)) * scale;
        const r1 = (0.26 - 0.08 * t) * scale;
        const dv = new THREE.Vector3(cur[0] - prev[0], cur[2] - prev[2], cur[1] - prev[1]);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, dv.length() + 0.04, 8), M.bark);
        cyl.position.set((prev[0] + cur[0]) * 0.5, (prev[2] + cur[2]) * 0.5, 0);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
        cyl.castShadow = true;
        g.add(cyl);
        prev = cur;
      }
      const topX = prev[0], topZ = prev[2];
      const frondMat = new THREE.MeshStandardMaterial({
        map: M.camphorLeaf.map, color: 0x2d6a22, alphaTest: 0.35, roughness: 0.72, side: THREE.DoubleSide,
      });
      for (let fi = 0; fi < 14; fi++) {
        const a = (fi * Math.PI * 2) / 14 + sRand(fi + 3) * 0.22;
        const elev = 0.24 + (fi % 3) * 0.22;
        const flen = (2.25 + sRand(fi + 9) * 0.45) * scale;
        const frondGrp = new THREE.Group();
        frondGrp.position.set(topX, topZ, 0);
        frondGrp.rotation.y = -a;
        for (let fs = 0; fs < 3; fs++) {
          const t0 = fs / 3, t1 = (fs + 1) / 3, tm = (t0 + t1) * 0.5;
          const r0 = flen * t0, r1 = flen * t1, rm = flen * tm;
          const y0 = r0 * Math.sin(elev) - 0.78 * t0 * t0 * flen;
          const y1 = r1 * Math.sin(elev) - 0.78 * t1 * t1 * flen;
          const ym = (y0 + y1) * 0.5;
          const pitch = Math.atan2(y1 - y0, r1 - r0);
          const segW = (fs === 1 ? 0.78 : 0.56) * scale;
          const segL = (flen / 3 + 0.14);
          const segGrp = new THREE.Group();
          segGrp.position.set(rm, ym, 0);
          segGrp.rotation.z = pitch;
          const leaf = new THREE.Mesh(new THREE.PlaneGeometry(segL, segW), frondMat);
          leaf.rotation.x = -Math.PI * 0.5;
          leaf.castShadow = true;
          segGrp.add(leaf);
          frondGrp.add(segGrp);
        }
        g.add(frondGrp);
      }
      vegGrp.add(g);
      palmCrowns.push(g);
      crash12.kit(crash12.make('tree',x,y),[g],'palm'+Math.round(x*10));
      return;
    }
    const rotY = sRand(7) * Math.PI * 2;
    const sx = scale * (0.90 + sRand(11) * 0.22);
    const sy = scale * (0.92 + sRand(13) * 0.20);
    dummy.position.set(x, 0, -y);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    const tint = 0.55 + sRand(17) * 0.55;
    const col = new THREE.Color(tint, Math.min(1.16, tint * (.92+sRand(8)*.17)), tint * (1.01+sRand(18)*.21));
    (buckets[sp] || buckets.camphor).push({ mat: dummy.matrix.clone(), col });
  }

  // 1A. Load all candidate campus trees
  (DATA.sat_trees || []).forEach(([tx, ty, spi, sc]) => {
    pushTree(tx, ty, spNames[spi] || "camphor", sc, true);
  });

  // 1C. Curated Avenue Tree Tunnels (INCLUDING First Teaching Building & New Library front avenues — skip logic REMOVED!)
  // Outer Fan Plaza flanking camphor avenues
  for (let y = -168; y <= -42; y += 8.0) {
    if(y<-123||y>-62)pushTree(173,y,"camphor",1.08);
    pushTree(341, y, "camphor", 1.08);
  }
  // A 7.4 m road with two clear footways along the west of the fan.
  for(let i=0;i<8;i++)for(const side of [-1,1]){
    const y=-119+7.6*i+(side>0?1.2:0);
    const x=166+side*(6.64+.20*Math.sin(i*7));
    pushTree(x,y,"cherry",1.10+.13*Math.cos(i*45+side),true);
  }
  // Cherry & Osmanthus accent trees flanking ceremonial plaza edges (photo_01/02)
  [[228,-152],[292,-152],[222,-126],[298,-126],[194,-86],[326,-86],[198,-64],[322,-64]].forEach(([tx, ty], i) => {
    pushTree(tx, ty, i % 2 === 0 ? "cherry" : "osmanthus", 0.96);
  });
  for(let x=-172;x<165;x+=7.8){
    pushTree(x,-12,'camphor');pushTree(x,-26,'ginkgo');
  }
  for(let x=174;x<638;x+=7.8){
    const axis=9+Math.max(0,Math.min(1,(x-227)/49));
    pushTree(x,axis-7.65,'camphor');pushTree(x,axis+7.65,'osmanthus');
  }
  for(let y=25;y<260;y+=8){
    for(const x of [80,94,161,388,476,555,569])pushTree(x,y,(x%2?'camphor':'ginkgo'));
  }

  // Off-campus Moon Pond Street outer tree rows removed per satellite boundary
  // West Palm Roundabout
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    pushTree(140 + 10.5 * Math.cos(a), -135 + 10.5 * Math.sin(a), "palm", 0.92, false);
  }
  // Xuehai Lake lush lakeside weeping/camphor/cherry/osmanthus ring
  const lakeRing = [
    [530, -28, "cherry"], [542, -14, "metasequoia"], [562, -10, "metasequoia"], [586, -10, "ginkgo"],
    [612, -18, "camphor"], [626, -34, "cherry"], [628, -56, "metasequoia"], [616, -74, "metasequoia"],
    [594, -82, "camphor"], [568, -80, "ginkgo"], [544, -82, "cherry"], [526, -72, "metasequoia"],
  ];
  lakeRing.forEach(([tx, ty, sp]) => pushTree(tx, ty, sp, 1.06, false));

  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const tx=260+s*(31.7+7.85*i);
      pushTree(tx,-189.2,i%3===0?"cherry":"camphor",1.12+(i%2)*.13,"entry");
      pushTree(tx,-213.1,i%2?"ginkgo":"camphor",1.25,"entry");
    }
    for(let i=0;i<3;i++)pushTree(260+s*(24.7-i*.36),-197-8.9*i,i%2===0?"cherry":"camphor",i===2?.93:.76,"pot");
  }
  // Materialize instanced tree meshes (only 10 draw calls for all branching trees!)
  const leafMatMap = {
    camphor: M.camphorLeaf,
    ginkgo: M.ginkgoLeaf,
    metasequoia: M.metasequoiaLeaf || M.camphorLeaf,
    osmanthus: M.osmanthusLeaf || M.camphorLeaf,
    cherry: M.cherryLeaf,
  };
  Object.keys(buckets).forEach(sp => {
    const arr = buckets[sp];
    if (!arr.length) return;
    const { trunkGeo, canopyGeo } = buildTreePrototypes(sp);
    const tIM = new THREE.InstancedMesh(trunkGeo, M.bark, arr.length);
    const cIM = new THREE.InstancedMesh(canopyGeo, leafMatMap[sp], arr.length);
    for (let i = 0; i < arr.length; i++) {
      // Ground both parts on the same mesh as the bicycle.
      const el=arr[i].mat.elements;
      if(el[12]>524 && el[14]>-4)el[13]+=M.lakeGround6(el[12],-el[14]);
      tIM.setMatrixAt(i, arr[i].mat);
      cIM.setMatrixAt(i, arr[i].mat);
      cIM.setColorAt(i, arr[i].col);
      const trunk12=crash12.make('tree',el[12],-el[14]);
      if(el[14]>195&&el[14]<216){
        const pot=crash12.catalog.find(a=>a.kind==='pot'&&Math.hypot(a.x-trunk12.x,a.y-trunk12.y)<.05);
        if(pot)pot.tree=trunk12;
      }
      (tIM.userData.treeItems??=[]).push(trunk12);
      crash12.bind(trunk12,tIM,i,true);crash12.bind(trunk12,cIM,i,true);
    }
    tIM.instanceMatrix.needsUpdate = true;
    cIM.instanceMatrix.needsUpdate = true;
    if (cIM.instanceColor) cIM.instanceColor.needsUpdate = true;
    const castSh = (sp !== "bg");
    tIM.castShadow = castSh;
    cIM.castShadow = castSh;
    cIM.receiveShadow = true;
    vegGrp.add(tIM);
    vegGrp.add(cIM);
    if (sp === "ginkgo") ginkgoCanopies.push(cIM);
    if (sp === "cherry") cherryCanopies.push(cIM);
    if (sp === "osmanthus") osmanthusCanopies.push(cIM);
    if (sp === "metasequoia") metasequoiaCanopies.push(cIM);
  });

  // =========================================================================
  // 2. INSTANCED ROAD CROSS-SECTIONS: Granite Curbs, Sidewalks, Tree Pits,
  //    Dual-Color Trimmed Hedges & Fan Plaza 6x3 Flowerbed Borders!
  // =========================================================================
  const inst = {
    granite: [], darkGranite: [], redBrick: [], mulch: [],
    holly: [], loro: [], ironBlack: [], ironPanel: [], fencePost: [], fencePanel: [],
    speedBump: [], signBlue: [], signWhite: [], floodLed: [],
    trashGreen: [], trashRed: [], trashGray: [],
  };
  let owner12=null;
  function pushBox(key, cx, cy, cz, sx, sy, sz, rotZ = 0) {
    dummy.position.set(cx, cz, -cy);
    dummy.rotation.set(0, rotZ, 0);
    dummy.scale.set(sx, sz, sy);
    dummy.updateMatrix();
    const m=dummy.matrix.clone();if(owner12)m.owner12=owner12;
    inst[key].push(m);
  }

  // 2A. Place short hedges behind the continuous sidewalk, leaving real trees in lawn.
  const trunks61=Object.values(buckets).flat().map(({mat:m})=>[m.elements[12],-m.elements[14]]);
  for(const g of palmCrowns)trunks61.push([g.position.x,-g.position.z]);
  for(const r of streets61.segments){
    if(r.id>=DATA.internal_roads.length||r.id===6||r.len<18)continue;
    const {x,y,len,tx,ty,nx,ny,h}=r,ang=Math.atan2(ty,tx);
    for(const side of [-1,1])for(let d=9;d<len-8;d+=8){
      const hx=x+tx*d+nx*side*(h+2.9),hy=y+ty*d+ny*side*(h+2.9);
      let clear=true;
      for(let k=-2.5;k<=2.5&&clear;k+=.5){
        const u=hx+tx*k,v=hy+ty*k;
        if(streets61.nearest(u,v).gap<2.82||streets61.access(u,v)||hitsBuildingOrEntrance(u,v)||
          trunks61.some(([a,b])=>(u-a)**2+(v-b)**2<1.35)||
          streets61.lamps.some(([a,b])=>(u-a)**2+(v-b)**2<1.3))clear=false;
      }
      if(!clear)continue;
      owner12=crash12.make('hedge',hx,hy,ang);
      pushBox("holly",hx,hy,.315,5,.66,.59,ang);
      pushBox("loro",hx+nx*side*.42,hy+ny*side*.42,.22,4.9,.32,.40,ang);
      owner12=null;streets61.hedges.push([hx,hy,tx,ty,side]);
    }
  }
  // 2B. Symmetrical Front Flowerbeds in front of First Teaching Building (photo_08) & New Library (photo_05)
  // First Teaching Building symmetrical stone-curbed beds flanking central entrance (X=-18..14 and X=38..70, Y=6..11)
  [[8, 2, 21, 4], [52, 2, 21, 4]].forEach(([fx, fy, fw, fd]) => {
    pushBox("granite", fx, fy, 0.15, fw + 0.5, fd + 0.5, 0.30, 0);
    pushBox("holly", fx, fy, 0.42, fw - 0.6, fd - 0.6, 0.52, 0);
    pushBox("loro", fx, fy, 0.52, fw - 2.6, fd - 2.2, 0.42, 0);
  });
  // New Library symmetrical stone-curbed beds flanking "图书馆" boulder (photo_05)
  [[335,21,16,3.4],[386,21,14,3.4],[362,28.5,10.8,3]].forEach(([fx, fy, fw, fd]) => {
    pushBox("granite", fx, fy, 0.14, fw + 0.45, fd + 0.45, 0.28, 0);
    pushBox("holly", fx, fy, 0.36, fw - 0.5, fd - 0.5, 0.44, 0);
    pushBox("loro", fx, fy, 0.44, fw - 2.2, fd - 1.8, 0.34, 0);
  });

  // 2C. South Gate Fan Plaza 6x3 Fan Green Beds: Stone Flowerbed Curbs + Trimmed Dual-Color Hedge Borders (photo_01/02)
  const fanCx = 260, fanCy = -78;
  const bAngles = [18, 30, 42, 54, 66, 78].map(d => d * Math.PI / 180);
  const fanTopiaries = [];
  [-1, 1].forEach(side => {
    for (let ai = 0; ai < bAngles.length - 1; ai++) {
      const a0 = bAngles[ai], a1 = bAngles[ai + 1] - 0.032;
      [[30, 48], [50.5, 70], [72.5, streets61.edge(a0,a1,side)]].forEach(([r0, r1], ri) => {
        // Radial curbs & hedges along a0 and a1
        [a0, a1].forEach(a => {
          const rm = (r0 + r1) * 0.5;
          const px = fanCx + side * rm * Math.cos(a);
          const py = fanCy - rm * Math.sin(a);
          const ang = Math.atan2(-Math.sin(a), side * Math.cos(a));
          pushBox("granite", px, py, 0.16, r1 - r0, 0.28, 0.24, ang);
        });
        // Inner & outer arc curbs + trimmed dual-color hedges (4 segments per arc)
        const steps = 4;
        for (let s = 0; s < steps; s++) {
          const ta0 = a0 + (a1 - a0) * (s / steps);
          const ta1 = a0 + (a1 - a0) * ((s + 1) / steps);
          [r0, r1].forEach((r, isOut) => {
            const p0x = fanCx + side * r * Math.cos(ta0), p0y = fanCy - r * Math.sin(ta0);
            const p1x = fanCx + side * r * Math.cos(ta1), p1y = fanCy - r * Math.sin(ta1);
            const segL = Math.hypot(p1x - p0x, p1y - p0y);
            const segA = Math.atan2(p1y - p0y, p1x - p0x);
            pushBox("granite", (p0x + p1x) * 0.5, (p0y + p1y) * 0.5, 0.16, segL + 0.15, 0.28, 0.24, segA);
            // Trimmed hedge ribbon tucked right inside the stone curb!
            const rIn = isOut ? r - 0.55 : r + 0.55;
            const h0x = fanCx + side * rIn * Math.cos(ta0), h0y = fanCy - rIn * Math.sin(ta0);
            const h1x = fanCx + side * rIn * Math.cos(ta1), h1y = fanCy - rIn * Math.sin(ta1);
            pushBox(ri === 1 ? "loro" : "holly", (h0x + h1x) * 0.5, (h0y + h1y) * 0.5, 0.34, segL, 0.56, 0.46, segA);
          });
        }
        // Center topiary ball inside each fan green wedge
        const am = (a0 + a1) * 0.5, rm = (r0 + r1) * 0.5;
        fanTopiaries.push([fanCx + side * rm * Math.cos(am), fanCy - rm * Math.sin(am), 0.72 + ri * 0.12, (ai + ri) % 2]);
      });
    }
  });

  // =========================================================================
  // 3. FULL CAMPUS PERIMETER WALL (Granite Plinth + Red Brick Pillars +
  //    Black Vertical Wrought-Iron Openwork Railings + Inner Hedge Strip)
  // =========================================================================
  const bnd = DATA.boundary || [];
  function isGateOpening(x, y) {
    if (y < -165 && x >= 214 && x <= 306) return true;      // 南门
    if (y > 248 && x >= 156 && x <= 180) return true;       // 北门
    if (x < -505 && y >= -116 && y <= -92) return true;     // 西北门
    return false;
  }
  for (let i = 0; i < bnd.length; i++) {
    const [x0, y0] = bnd[i];
    const [x1, y1] = bnd[(i + 1) % bnd.length];
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1.0) continue;
    const tx = dx / len, ty = dy / len;
    // Inward normal (campus boundary is CCW or CW; check centroid (150, 30))
    let inNx = -ty, inNy = tx;
    const mx0 = (x0 + x1) * 0.5, my0 = (y0 + y1) * 0.5;
    if ((150 - mx0) * inNx + (30 - my0) * inNy < 0) { inNx = -inNx; inNy = -inNy; }
    const ang = Math.atan2(dy, dx);
    const bay = 4.5;
    const nBays = Math.max(1, Math.round(len / bay));
    const stepL = len / nBays;

    for (let b = 0; b < nBays; b++) {
      const bx = x0 + tx * ((b + 0.5) * stepL);
      const by = y0 + ty * ((b + 0.5) * stepL);
      if (isGateOpening(bx, by)) continue;
      // Granite plinth base (花岗岩勒脚)
      pushBox("granite", bx, by, 0.24, stepL + 0.08, 0.42, 0.48, ang);
      // Brick-red square masonry pillar at bay start (砖红方柱 + 花岗岩压顶)
      const px = x0 + tx * (b * stepL), py = y0 + ty * (b * stepL);
      pushBox("redBrick", px, py, 1.30, 0.48, 0.48, 2.55, ang);
      pushBox("granite", px, py, 2.62, 0.58, 0.58, 0.12, ang);
      // Black wrought-iron vertical-picket openwork railing panel (1 quad per bay for 60fps!)
      pushBox("ironPanel", bx, by, 1.44, stepL - 0.40, 0.06, 1.92, ang);
      // Inner background evergreen hedge belt (内侧背景绿篱带)
      pushBox("holly", bx + inNx * 1.15, by + inNy * 1.15, 0.72, stepL + 0.1, 0.95, 1.40, ang);
    }
  }

  // =========================================================================
  // 4. 4m-HIGH DARK-GREEN CHAIN-LINK SPORTS FENCING & FLOODLIGHT TOWERS
  // =========================================================================
  function addRectChainlinkFence(cx, cy, w, d, gateSide = "west") {
    const h = 4.0;
    const hw = w * 0.5, hd = d * 0.5;
    const sides = [
      { p0: [cx - hw, cy - hd], p1: [cx + hw, cy - hd], name: "south" },
      { p0: [cx + hw, cy - hd], p1: [cx + hw, cy + hd], name: "east" },
      { p0: [cx + hw, cy + hd], p1: [cx - hw, cy + hd], name: "north" },
      { p0: [cx - hw, cy + hd], p1: [cx - hw, cy - hd], name: "west" },
    ];
    sides.forEach(s => {
      const dx = s.p1[0] - s.p0[0], dy = s.p1[1] - s.p0[1];
      const len = Math.hypot(dx, dy);
      const tx = dx / len, ty = dy / len;
      const ang = Math.atan2(dy, dx);
      const bays = Math.max(2, Math.round(len / 3.8));
      const bLen = len / bays;
      for (let bi = 0; bi < bays; bi++) {
        const offset = (bi + 0.5) * bLen;
        const mx = s.p0[0] + tx * offset, my = s.p0[1] + ty * offset;
        const isGate = (s.name === gateSide || cx === 226 && s.name === "east") && Math.abs(offset - len / 2) < 3.1;
        const px = s.p0[0] + tx * (bi * bLen), py = s.p0[1] + ty * (bi * bLen);
        pushBox("fencePost", px, py, h * 0.5, 0.11, 0.11, h, ang);
        if (isGate) {
          // Overhead gate header bar at z=3.2m
          pushBox("fencePost", mx, my, 3.2, bLen, 0.10, 0.10, ang);
          continue;
        }
        // Top, mid, bottom horizontal crossbeams
        pushBox("fencePost", mx, my, h - 0.06, bLen, 0.07, 0.07, ang);
        pushBox("fencePost", mx, my, h * 0.5, bLen, 0.06, 0.06, ang);
        pushBox("fencePost", mx, my, 0.14, bLen, 0.07, 0.07, ang);
        // Translucent dark-green diamond chain-link mesh panel
        pushBox("fencePanel", mx, my, h * 0.5, bLen - 0.08, 0.03, h - 0.16, ang);
      }
    });
  }

  addRectChainlinkFence(226,163,93,182,'west');
  addRectChainlinkFence(133,43,50.5,34.5,'east');
  addRectChainlinkFence(131,119,55.5,32.5,'east');
  addRectChainlinkFence(521,220,65.5,98.5,'south');

  // High-Mast Stadium Floodlight Towers (4 x 18m around 400m track + 12 x 9.5m around courts)
  [[179, 109, -0.6], [179, 217, -2.5], [273, 109, 0.6], [273, 217, 2.5]].forEach(([fx, fy, fang]) => {
    pushBox("granite", fx, fy, 0.4, 1.3, 1.3, 0.8, 0);
    pushBox("fencePost", fx, fy, 9.2, 0.38, 0.38, 18.0, 0);
    pushBox("ironBlack", fx, fy, 18.2, 3.4, 0.45, 0.45, fang);
    pushBox("ironBlack", fx, fy, 17.4, 3.4, 0.45, 0.45, fang);
    pushBox("floodLed", fx, fy, 18.2, 3.0, 0.52, 0.34, fang);
    pushBox("floodLed", fx, fy, 17.4, 3.0, 0.52, 0.34, fang);
  });
  [[106, 25], [158, 25], [106, 60], [158, 60], [106, 103], [158, 135],
   [488, 171], [554, 171], [488, 220], [554, 220], [488, 269], [554, 269]].forEach(([fx, fy]) => {
    pushBox("fencePost", fx, fy, 4.75, 0.16, 0.16, 9.5, 0);
    pushBox("ironBlack", fx, fy, 9.5, 1.4, 0.25, 0.22, 0);
    pushBox("floodLed", fx, fy, 9.42, 1.2, 0.32, 0.18, 0);
  });

  // =========================================================================
  // 5. STREET MICRO-PROPS: Speed Bumps, Blue-White Campus Signposts,
  //    Bulletin Boards (宣传栏), and Sorted Trash Bins (分类垃圾桶)
  // =========================================================================
  // Speed bumps across campus roads
  [[260,-175,0],[166,-120,Math.PI/2],[167,45,Math.PI/2],[171,225,Math.PI/2],[348,-50,Math.PI/2],[400,65,Math.PI/2],[562,85,Math.PI/2],[-6,-19,0],[58,-18.5,0],[220,9,0],[376,10,0],[420,10,0],[495,10,0],[-122,59,Math.PI/2]].forEach(([bx,by,ang])=>{

    pushBox("speedBump", bx, by, 0.075, 0.42, 2*streets61.nearest(bx,by).road.h-.42, 0.06, ang);
  });
  // Campus Blue-and-White Directional Signposts (校园蓝白指路牌)
  [[244,-168],[276,-168],[173,-11],[173,19],[341,16],[354,16],[80,-10],[-26,-12],[388,144],[555,18],[555,143],[163,251]].forEach(([sx,sy],i)=>{

    if(streets61.nearest(sx,sy).gap<1.1)return;
    owner12=crash12.make('pointer',sx,sy);
    pushBox("ironBlack", sx, sy, 1.55, 0.09, 0.09, 3.1, 0);
    for(const [key,d,z,w,k] of [['signBlue',.45,2.85,.95,i],['signWhite',-.38,2.52,.85,i],['signBlue',.38,2.20,.85,i+1]]){
      const a=k%2*Math.PI/2;
      pushBox(key,sx+d*Math.cos(a),sy+d*Math.sin(a),z,w,.06,.23,a);
    }owner12=null;
  });
  // Campus Bulletin Boards (宣传栏)
  const bulletinCoords = [
    [244, -142, Math.PI/2], [276, -142, Math.PI/2], [12, 5.5, 0], [42, 5.5, 0],
    [375,18,0],[490,87,0],[555,75,Math.PI/2],[176,185,Math.PI/2],
  ];
  const bulBoardGeo = new THREE.BoxGeometry(3.2, 1.35, 0.14);
  const bulBoardIM = new THREE.InstancedMesh(bulBoardGeo, M.bulletinBoard || M.white, bulletinCoords.length);
  bulletinCoords.forEach(([bx, by, ang], i) => {
    owner12=crash12.make('board',bx,by,ang);
    pushBox("redBrick", bx - Math.cos(ang)*1.65, by - Math.sin(ang)*1.65, 1.15, 0.14, 0.14, 2.3, ang);
    pushBox("redBrick", bx + Math.cos(ang)*1.65, by + Math.sin(ang)*1.65, 1.15, 0.14, 0.14, 2.3, ang);
    pushBox("redBrick", bx, by, 2.36, 3.65, 0.65, 0.14, ang);
    dummy.position.set(bx, 1.52, -by);
    dummy.rotation.set(0, ang, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bulBoardIM.setMatrixAt(i, dummy.matrix);crash12.bind(owner12,bulBoardIM,i);owner12=null;
  });
  bulBoardIM.instanceMatrix.needsUpdate = true;
  bldGrp.add(bulBoardIM);

  // Sorted Trash Bin Stations (分类垃圾桶: 蓝/绿/红/灰)
  [[245,-155],[275,-155],[245,-92],[275,-92],[-10,-9],[62,-9],[330,28],[390,28],[161,90],[163,180],[313.6,90],[378,162],[490,92],[510,92],[555,55],[555,165],[523,-68],[163,250]].forEach(([tx,ty])=>{

    if(streets61.nearest(tx,ty).gap<1.15)return;
    ['signBlue','trashGreen','trashRed','trashGray'].forEach((color,i)=>{
      const x=tx+(i-1.5)*.40;
      owner12=crash12.make('bin',x,ty);
      pushBox(color,x,ty,.46,.365,.372,.82);
      pushBox('ironBlack',x,ty,.888,.39,.406,.073);
      pushBox('ironBlack',x,ty,.707,.248,.385,.128);
      pushBox('signWhite',x,ty,.528,.145,.382,.071);
      owner12=null;
    });
  });

  // Finalize all instanced micro-environment & streetscape geometry
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const instMatMap = {
    granite: M.plazaGranite,
    darkGranite: M.darkGranite,
    redBrick: M.terracotta,
    mulch: M.mulchSoil || M.bark,
    holly: M.hedgeHolly || M.shrubGreen,
    loro: M.hedgeLoropetalum || M.shrubRed,
    ironBlack: M.darkMetal,
    ironPanel: M.ironFencePanel || M.darkMetal,
    fencePost: M.fenceGreenMetal || M.darkMetal,
    fencePanel: M.chainlinkFence || M.shrubGreen,
    speedBump: M.speedBump || M.roadYellow,
    signBlue: M.signBlue || M.blueRoof,
    signWhite: M.white,
    floodLed: M.floodlightLed || M.lampBulb,
    trashGreen: M.trashGreen || M.courtGreen,
    trashRed: M.trashRed || M.redRoof,
    trashGray: M.trashGray || M.darkMetal,
  };
  Object.keys(inst).forEach(k => {
    const arr = inst[k];
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(unitBox, instMatMap[k], arr.length);
    for (let i=0;i<arr.length;i++){
      im.setMatrixAt(i,arr[i]);if(arr[i].owner12)crash12.bind(arr[i].owner12,im,i);
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = (k === "redBrick" || k === "holly" || k === "loro" || k === "fencePost");
    im.receiveShadow = true;
    (k === "holly" || k === "loro" ? vegGrp : bldGrp).add(im);
  });

  // Sculpted Topiary Shrub Spheres (造型灌木球) in Roundabout, Fan Plaza, 1st Teaching & Library
  const greenShrubs = [], redShrubs = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16;
    (i % 2 === 0 ? greenShrubs : redShrubs).push([140 + 15.2 * Math.cos(a), -135 + 15.2 * Math.sin(a), 0.78]);
    if (i % 2 === 0) greenShrubs.push([140 + 5.6 * Math.cos(a), -135 + 5.6 * Math.sin(a), 0.58]);
  }
  fanTopiaries.forEach(([sx, sy, sr, isRed]) => (isRed ? redShrubs : greenShrubs).push([sx, sy, sr]));
  [1, 8, 16, 46, 52, 60].forEach((dx, idx) => (idx % 2 ? redShrubs : greenShrubs).push([dx, 2, 0.72]));
  [331, 339, 383, 389].forEach((lx, idx) => (idx % 2 ? redShrubs : greenShrubs).push([lx, 21, 0.65]));

  const topiaryGeo = new THREE.IcosahedronGeometry(0.65, 1);
  [[greenShrubs, M.hedgeHolly || M.shrubGreen], [redShrubs, M.hedgeLoropetalum || M.shrubRed]].forEach(([arr, mat]) => {
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(topiaryGeo, mat, arr.length);
    arr.forEach(([sx, sy, sr], i) => {
      dummy.position.set(sx, sr * 0.65, -sy);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(sr * 1.15, sr * 0.92, sr * 1.15);
      dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);
      crash12.bind(crash12.make('shrub',sx,sy),im,i);
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = true;
    vegGrp.add(im);
  });

  // Campus Streetlamps
  const lampCoords=streets61.lamps;
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.10, 5.2, 6);
  const armGeo = new THREE.BoxGeometry(0.95, 0.08, 0.08);
  const bulbGeo = new THREE.SphereGeometry(0.20, 8, 6);
  const poleIM = new THREE.InstancedMesh(poleGeo, M.darkMetal, lampCoords.length);
  const armIM = new THREE.InstancedMesh(armGeo, M.darkMetal, lampCoords.length);
  const bulbIM = new THREE.InstancedMesh(bulbGeo, M.lampBulb, lampCoords.length);
  lampCoords.forEach(([lx, ly, dir], i) => {
    dummy.position.set(lx, 2.6, -ly); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    poleIM.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx + dir * 0.42, 5.18, -ly); dummy.updateMatrix();
    armIM.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx + dir * 0.82, 5.02, -ly); dummy.updateMatrix();
    bulbIM.setMatrixAt(i, dummy.matrix);
    const light12=crash12.make('lamp',lx,ly);light12.lamp=i;
    for(const o of [poleIM,bulbIM,armIM])crash12.bind(light12,o,i);
  });
  poleIM.instanceMatrix.needsUpdate = true;
  armIM.instanceMatrix.needsUpdate = true;
  bulbIM.instanceMatrix.needsUpdate = true;
  bldGrp.add(poleIM); bldGrp.add(armIM); bldGrp.add(bulbIM);

  // Parked shared bikes & e-scooters
  function makeParkedVehicleFast(type) {
    const g = new THREE.Group();
    const isSc = type === "scooter";
    const col = type === "yellow" ? 0xeab308 : 0x059669;
    const bm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.30, metalness: 0.42 });
    const tm = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    if (isSc) {
      [-0.48, 0.48].forEach(z => {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.052, 6, 14), tm);
        w.rotation.y = Math.PI / 2; w.position.set(0, 0.252, z);
        g.add(w);
      });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.70), tm);
      deck.position.set(0, 0.25, 0); g.add(deck);
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.50, 0.20), bm);
      shield.position.set(0, 0.60, -0.44); shield.rotation.x = -0.18; g.add(shield);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.46), bm);
      box.position.set(0, 0.46, 0.36); g.add(box);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.44), tm);
      seat.position.set(0, 0.64, 0.34); g.add(seat);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.05), M.darkMetal);
      bar.position.set(0, 0.94, -0.40); g.add(bar);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M.lampBulb);
      head.position.set(0, 0.62, -0.56); g.add(head);
    } else {
      [-0.48, 0.48].forEach(z => {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 6, 14), tm);
        w.rotation.y = Math.PI / 2; w.position.set(0, 0.312, z);
        g.add(w);
      });
      const topT = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.62, 6), bm);
      topT.rotation.x = Math.PI / 2; topT.position.set(0, 0.72, 0.02); g.add(topT);
      const seatT = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.56, 6), bm);
      seatT.position.set(0, 0.58, 0.25); g.add(seatT);
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 6), bm);
      fork.rotation.x = -0.22; fork.position.set(0, 0.60, -0.40); g.add(fork);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.045), M.darkMetal);
      bar.position.set(0, 0.94, -0.34); g.add(bar);
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), M.darkMetal);
      bk.position.set(0, 0.80, -0.48); g.add(bk);
      const sd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.22), tm);
      sd.position.set(0, 0.89, 0.27); g.add(sd);
    }
    return g;
  }

  const bikeRows = [
    [232, -168, 7, 1.15, 1.57, "yellow", 0.06], [288, -168, 7, 1.15, 1.57, "yellow", 0.06],
    [327, 30, 10, 1.05, 1.57, "yellow", 0.055], [379, 30, 9, 1.05, 1.57, "yellow", 0.055],
    [-8, -12.2, 8, 1.05, 1.57, "yellow", 0.05], [52, -12.2, 8, 1.05, 1.57, "yellow", 0.05],
    [488, 94, 8, 1.1, 1.57, "yellow", 0.055], [567, 110, 8, 1.15, 0.0, "yellow", 0.05],
  ];
  bikeRows.forEach(([bx, by, count, step, yaw, btype, ySurf]) => {
    for (let i = 0; i < count; i++) {
      const bm = makeParkedVehicleFast(i % 4 === 0 ? "scooter" : btype);
      const px = yaw > 1.0 ? bx + i * step : bx;
      const py = yaw > 1.0 ? by : by + i * step;
      bm.position.set(px, ySurf, -py);
      bm.rotation.y = yaw + ((i % 3) - 1) * 0.08;
      const kind12=i%4===0?'scooter':'bicycle';
      crash12.kit(crash12.make(kind12,px,py,bm.rotation.y),[bm],kind12);
    }
  });

  // Campus stone benches
  const benchCoords = [
    [246, -135], [274, -135], [246, -80], [274, -80],
    [343, 19], [376, 19], [408, -96], [445, -96],
    [514, 45], [536, 45], [525, -68], [10, 4.5], [42, 4.5],
  ];
  const bSeatGeo = new THREE.BoxGeometry(1.8, 0.12, 0.52);
  const bSeatIM = new THREE.InstancedMesh(bSeatGeo, M.woodFloor, benchCoords.length);
  const bLegGeo = new THREE.BoxGeometry(1.5, 0.42, 0.42);
  const bLegIM = new THREE.InstancedMesh(bLegGeo, M.plazaGranite, benchCoords.length);
  benchCoords.forEach(([bx, by], i) => {
    dummy.position.set(bx, 0.46, -by); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    bSeatIM.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bx, 0.21, -by); dummy.updateMatrix();
    bLegIM.setMatrixAt(i, dummy.matrix);
    const item12=crash12.make('bench',bx,by);
    crash12.bind(item12,bLegIM,i);crash12.bind(item12,bSeatIM,i);
  });
  bSeatIM.instanceMatrix.needsUpdate = true; bLegIM.instanceMatrix.needsUpdate = true;
  vegGrp.add(bSeatIM); vegGrp.add(bLegIM);

  return { ginkgoCanopies, cherryCanopies, osmanthusCanopies, lampBulbs };
}

export {
  createInstancedBatcher,
  buildLoftedQuadStrip,
  buildRichInteriors,
  buildCampusTreesAndProps,
};
