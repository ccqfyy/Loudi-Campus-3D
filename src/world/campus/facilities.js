import * as THREE from 'three';
import { addSlopedRampPrism } from './ramp.js';

export function buildLibraryAndGymnasium(context) {
  context.structures.build('library', buildLibrary, context);
  context.structures.build('hero_gymnasium', buildGymnasium, context);
  // Both interiors use world coordinates after the exteriors have been surveyed.
  const { MOD, bldGrp, colliders, M, batcher, addBox, addCyl } = context;
  MOD.buildRichInteriors(bldGrp, colliders, M, batcher, addBox, addCyl, context.structures);
}

function buildLibrary({
  worldGrp, bldGrp, M, batcher, colliders,
  addBox, addContactAO, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(398,91,362,71,1.025,.91);
  // New 20,000m2 Library (398, 91) + Irregular "Barcode" Vertical Louvers + Propped Awning Windows + Craggy Boulder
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
  const addLibraryBay=(dx,d,h,w,thick,height,key)=>batcher.push(key,libX+dx,libY-36-d,h,w,thick,height);
  for(const side of [-1,1]){
    const mid=side*22.5;
    addBox(bldGrp,libX+mid,libY+.24,0,23,71.52,5.4,M.darkGranite,0,true,true);
    addLibraryBay(mid,-.18,2.78,22.9,.09,4.96,'winGlass');
    addLibraryBay(mid,.04,.59,23,.57,1.18,'creamBox');
    addLibraryBay(mid,.05,1.2,23,.86,.11,'mullion');
    addLibraryBay(mid,.04,4.98,23,.62,.84,'creamBox');
    addLibraryBay(mid,.02,3.56,22.9,.11,.088,'mullion');
    for(let i=0;i<=10;i++){
      const px=side*(11.34+i*2.226);
      addLibraryBay(px,.04,2.74,i%2===0?.61:.108,.55,4.35,i%2===0?'creamBox':'mullion');
    }
    // Shallow projecting entrance with clerestory, side reveals and canopy.
    addLibraryBay(side*11.28,.27,2.8,.76,1.33,5.6,'creamBox');
    addLibraryBay(side*11.28,.42,.41,.87,1.21,.82,'mullion');
    colliders.push({type:'obb',cx:libX+side*10.0,cy:libY-35.52,hw:1.43,hd:.48,cos:1,sin:0,maxZ:4.3});
    colliders.push({type:'obb',cx:libX+side*22.5,cy:libY-36,hw:11.5,hd:.48,cos:1,sin:0,maxZ:5.4});
    addLibraryBay(side*9.82,-.78,2.12,2.42,.08,4.17,'winGlass');
    for(const x of [8.63,9.8,10.94])addLibraryBay(side*x,-.64,2.25,.102,.22,4.48,'mullion');
    addLibraryBay(side*9.82,-.64,2.78,2.5,.18,.11,'mullion');
    addLibraryBay(side*9.82,-.65,.34,2.5,.24,.68,'creamBox');
    for(let i=0;i<3;i++){
      const h=.10+(3-i)*.082;
      addBox(bldGrp,libX+side*7.15,libY-36.32-i*.64,0,8.3,.64,h,M.darkGranite);
    }
  }
  addLibraryBay(0,-.76,4.9,22,.09,1.04,'winGlass');
  addLibraryBay(0,1.23,4.32,23.66,3.77,.24,'mullion');
  addLibraryBay(0,3.13,4.39,23.71,.095,.13,'balconyRail');
  for(let i=-8;i<=8;i++){
    addLibraryBay(i*1.31,.99,4.161,.074,3.86,.115,'balconyRail');
    addLibraryBay(i*1.31,-.67,4.94,.082,.11,1.02,'mullion');
    if(i%3===0)addBox(bldGrp,libX+i*1.31,libY-37.82,4.08,.135,1.6,.04,M.lampBulb,0,false);
  }
  addBox(bldGrp,libX,libY+24.5,0,22,23,5.4,M.darkGranite,0,true,true);
  addContactAO(libX, libY, 68, 72, 0, 1.8);
  // The public passage remains open. Smooth transitions to the existing lobby floor.
  addBox(bldGrp,libX,libY-34.55,0,21.84,2.92,.346,M.darkGranite);
  addSlopedRampPrism(worldGrp, [387.08,47.82,.057],[408.92,47.82,.057],[387.08,53.08,.101],[408.92,53.08,.101],M.plazaGranite,M.darkGranite);
  addSlopedRampPrism(worldGrp, [395,53.08,.101],[401,53.08,.101],[395,55,.346],[401,55,.346],M.plazaGranite,M.darkGranite);
  addSlopedRampPrism(worldGrp, [387.08,57.91,.346],[408.92,57.91,.346],[387.08,59.9,.101],[408.92,59.9,.101],M.plazaGranite,M.darkGranite);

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

  applySurvey();
}

function buildGymnasium({
  MOD, worldGrp, bldGrp, M,
  addBox, addContactAO, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(358,212,332,205,.845,.875,0,'hero_gymnasium');
  // Gymnasium (体育馆 — 1:1 对照无人机实拍 1797611350359.jpg: 深灰石材架空基座 + 北侧五段大台阶与四条绿篱坡道 + 错落米黄竖向石材立柱墙 + 奥运五环玻璃幕墙 + 银灰带脊天窗屋顶)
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

  applySurvey();
  // Paved approach on the south side of the arena. No roof in the imaged NW corner.
  addBox(worldGrp,331,161,.015,95,12,.04,M.plazaGranite,0,false);
}

export function buildCanteen({
  bldGrp, M, batcher, addBox, addCyl,
  addContactAO, makeSignPlane, crash12, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(524,151,493,132,1.10,1.12,-.024);
  // Curved Student Canteen (一、二食堂, 524, 128 — 对照卫星图东移至小圆坪正北、四连球场正南，西侧留出2栋与3栋间绿化小花园!)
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
  const firstChild=bldGrp.children.length;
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

  crash12.kit(crash12.make('lamp',lPoleX,lPoleY),bldGrp.children.slice(firstChild),'lampFestival');
  applySurvey();
}
