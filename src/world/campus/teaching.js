import * as THREE from 'three';

export function buildMainBuilding({
  MOD, bldGrp, M, batcher, addBox,
  addContactAO, makeSignPlane, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(260,-11,255,-24,1.09,1);
  // Main Teaching Building (主教学楼, 260, -11 — sitting on elevated Z=2.10m terrace with 2-story red-brick portico)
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
  addMainBanners(bldGrp, adminZ0);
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
  const roofShell=MOD.buildLoftedQuadStrip(cresRings,true);
  const roofIndices=Array.from(roofShell.index.array);
  roofIndices.push(0,2,1,0,3,2,96,97,98,96,98,99);
  roofShell.setIndex(roofIndices);roofShell.computeVertexNormals();
  const roofSurface=roofShell.toNonIndexed();roofSurface.computeVertexNormals();
  const cresMesh = new THREE.Mesh(roofSurface,M.white);
  cresMesh.castShadow = true;
  bldGrp.add(cresMesh);

  applySurvey();
  return { adminZ0, adminH };
}

// Draw all five banners with a single atlas and mesh.
function addMainBanners(bldGrp, adminZ0) {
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
}

export function buildComprehensiveBuilding({
  bldGrp, M, batcher, colliders, addBox,
  addCyl, addContactAO, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(131.5,-78.2,109,-77,1.05,1.05,0.07,'hero_rotunda');
  // Comprehensive Building (综合楼 — 1:1 对照无人机实拍: 7层米黄折面两翼 + 左右对称砖红端塔 + 弧形二层门廊大台阶 + 倒锥形玻璃观景塔顶)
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

  applySurvey();
}

export function buildFirstTeachingBuilding({
  bldGrp, M, batcher, addBox,
  addContactAO, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(26,42,30,38,.84,.84);
  // First Teaching Building (第一教学楼, cx=26, cy=42 — clear of X=-28 road & unobstructed vista)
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
  applySurvey();
  return f1H;
}
