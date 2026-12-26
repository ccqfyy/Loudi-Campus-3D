import * as THREE from 'three';

export function buildTrainingBuilding({
  bldGrp, M, addBox,
  addContactAO, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(438,-28,420,-39,1.04,1.01,.022);
  // 新培训楼 / 农林工程系 (438, -32) — 1:1 对照无人机实拍 1797703046406.jpg & 卫星图：
  // 暖陶砖红阶梯式体块 + 西南角双层灰白大方柱门廊与玻璃幕墙大堂 + 西侧二层大平顶裙房 + 中北段五层竖向窄窗主楼与屋顶拱形天窗列 + 东侧三层围合院落翼楼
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

  // Northwest 5-Story Corner Block (X=384..414, Y=-14..+4, H=18.8m)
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
  applySurvey();
}

export function buildManufacturingCenter({
  structures, worldGrp, bldGrp, M, addBox,
  addCyl, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(-68,147.5,-85,151,1.10,1.24);
  // 现代制造(3栋/2栋) & 机电工程学院实训群（对照高德高清卫星图逐栋精细还原）
  const endNorth = structures.begin();
  // 3栋（最北深蓝屋面实训厂房，Y=174..194）
  addBox(bldGrp, -68, 184, 0, 58, 19.2, 8.8, M.white, 0, true, true);
  addBox(bldGrp, -68, 184, 8.8, 59.4, 20.4, 1.15, M.blueRoof);
  addBox(bldGrp, -68, 184, 9.95, 56.0, 2.2, 0.35, M.silver, 0, false); // 屋脊采光带
  minimapBuildings.push({ cx: -68, cy: 184, sx: 58, sy: 20, rotZ: 0, kind: "modern" });

  endNorth();
  const endMiddle = structures.begin();
  // 2栋（中部深蓝多跨厂房 + 南侧及东缘砖红边带，Y=145..172）
  addBox(bldGrp, -68, 158.5, 0, 58, 26.5, 9.2, M.white, 0, true, true);
  addBox(bldGrp, -70.5, 162.5, 9.2, 54.0, 18.6, 1.15, M.blueRoof);      // 主体深蓝厂房屋面
  addBox(bldGrp, -41.5, 158.5, 9.2, 5.2, 26.8, 1.15, M.terracotta);    // 东侧窄砖红檐带
  addBox(bldGrp, -68, 148.5, 9.2, 59.4, 7.6, 1.15, M.terracotta);      // 南侧砖红条带
  minimapBuildings.push({ cx: -68, cy: 158.5, sx: 58, sy: 27, rotZ: 0, kind: "modern" });

  endMiddle();
  const endHall = structures.begin();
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
  endHall();
  const endWing = structures.begin();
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

  applySurvey();
  endWing();
  // Start on the actual north edge of Sakura Road, after the gate transform.
  addBox(worldGrp,-85,99.85,.013,6.38,56.3,.073,M.plazaGranite,0,false);
  for(const k of [-1,1]){
    addBox(worldGrp,-85+k*4,83.5,.016,1.28,15.5,.18,M.plazaGranite,0,false);
    addBox(worldGrp,-85+k*4,83.5,.18,1.06,15.28,.47,M.hedgeHolly);
  }
}
