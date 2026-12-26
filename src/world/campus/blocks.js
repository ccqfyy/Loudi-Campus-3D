import * as THREE from 'three';
import { buildManufacturingCenter } from './training.js';

export function buildCampusBlocks(context) {
  const {
    structures, worldGrp, bldGrp, M, batcher, colliders,
    addBox, addContactAO, minimapBuildings, DORM_BLDG_RECORDS, surveyBlock,
  } = context;

  function addBlock(cx, cy, sx, sy, floors = 6, style = "dorm", rotZ = 0, finishRoof) {
    const end = structures.begin();
    const isDorm = style === "dorm";
    const fh = isDorm ? 3.25 : 3.65;
    const h = floors * fh;
    const record = { cx, cy, sx, sy, floors, h, style, rotZ, isRedRoof: false };
    DORM_BLDG_RECORDS.push(record);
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

    if (isDorm) {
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

    // Reverse the endpoints on opposite sides to keep the windows facing out.
    const facade = { wallKey, frameKey: "mullion", addAC: isDorm, addBalcony: isDorm };
    if (sx >= sy || !isDorm) {
      const x = sx * 0.5 - (isDorm ? 2.6 : 0.6);
      const y = sy * 0.5;
      const options = { ...facade, pierRatio: 0.24, spandrelH: 1.0 };
      batcher.addRecessedFacade(toW(-x, -y), toW(x, -y), 0.65, floors, fh, baysX, options);
      batcher.addRecessedFacade(toW(x, y), toW(-x, y), 0.65, floors, fh, baysX, options);
    }
    if (sy > sx || !isDorm) {
      const x = sx * 0.5;
      const y = sy * 0.5 - (isDorm ? 2.6 : 0.6);
      const options = { ...facade, pierRatio: 0.28, spandrelH: 1.05 };
      batcher.addRecessedFacade(toW(-x, y), toW(-x, -y), 0.65, floors, fh, baysY, options);
      batcher.addRecessedFacade(toW(x, -y), toW(x, y), 0.65, floors, fh, baysY, options);
    }

    // Register exact OBB collider for ALL buildings regardless of angle!
    colliders.push({ type: "obb", cx, cy, hw: sx * 0.5, hd: sy * 0.5, cos: ca, sin: sa, maxZ: h });
    minimapBuildings.push({ cx, cy, sx, sy, rotZ, kind: style });
    finishRoof?.(record);
    record.structure = end();
  }

  addBlock(359,141,60,13,4,"modern", 0, () => {
    addBox(bldGrp,359,141,15.15,60.6,13.6,.42,M.darkGranite);
  });
  addBlock(211,54,76,21,2,"modern", 0, () => {
    addBox(bldGrp,211,54,7.6,77,22,1.2,M.redRoof);
    addBox(bldGrp,254,53,0,10,18,6.9,M.cream,0,true,true);
    minimapBuildings.push({cx:254,cy:53,sx:10,sy:18,rotZ:0,kind:'modern'});
  });

  // 北门 & 西北门
  [-1, 1].forEach(s => {
    const endNorth = structures.begin('north_gate');
    addBox(bldGrp, 171 + s * 5.8, 260, 0, 2.0, 1.6, 4.8, M.darkGranite, 0, true, true);
    addBox(bldGrp, 171 + s * 5.8, 260, 4.8, 2.4, 2.0, 0.3, M.gold);
    endNorth();
    const endWest = structures.begin('nw_gate');
    addBox(bldGrp, -524, -104 + s * 4.8, 0, 1.6, 1.8, 4.2, M.darkGranite, 0, true, true);
    addBox(bldGrp, -524, -104 + s * 4.8, 4.2, 2.0, 2.1, 0.3, M.gold);
    endWest();
  });
  const endNorth = structures.begin('north_gate');
  addBox(bldGrp, 161, 258, 0, 3.6, 3.2, 3.0, M.terracotta, 0, true, true);
  addBox(bldGrp, 161, 258, 1.1, 2.2, 3.32, 1.2, M.glassWin, 0, false);
  addBox(bldGrp, 161, 258, 3.0, 4.4, 4.0, 0.28, M.white);
  endNorth();
  const endWest = structures.begin('nw_gate');
  addBox(bldGrp, -522, -96.5, 0, 3.2, 3.2, 3.0, M.terracotta, 0, true, true);
  addBox(bldGrp, -522, -96.5, 1.1, 3.32, 2.2, 1.2, M.glassWin, 0, false);
  addBox(bldGrp, -522, -96.5, 3.0, 3.8, 3.8, 0.26, M.white);

  endWest();
  buildManufacturingCenter(context);

  // 智控大楼 / 农林实训 / 园林花卉 / 商学院实训 / 汽车学院 / 建筑艺术中心 / 第三食堂 / 后勤中心 / 教职工食堂 / 篮球场北教学楼
  addBlock(26,99,89,26,4,'modern');
  // Low service roofs and greenhouse rows, no inferred department or room numbers.
  function roofMass(cx,cy,sx,sy,H,mat,rotZ=0){
    const end = structures.begin();
    addBox(bldGrp,cx,cy,0,sx,sy,H,M.cream,rotZ,true,true);
    addBox(bldGrp,cx,cy,H,sx+.4,sy+.4,.38,mat,rotZ,true);
    minimapBuildings.push({cx,cy,sx,sy,rotZ,kind:'modern'});
    end();
  }
  roofMass(9,137,31,10,5,M.blueRoof);roofMass(9,155,32,12,5,M.blueRoof);
  roofMass(48,155,27,13,5,M.blueRoof);
  roofMass(16,209,19,34,3.6,M.glassBlue);roofMass(49,218,18,26,3.6,M.glassBlue);
  roofMass(50,190,32,19,3.5,M.glassBlue);roofMass(-19,208,17,33,4,M.plazaGranite);
  addBlock(-79,50,75,19,3,"modern", 0, () => {
    addBox(bldGrp,-79,50,11.50,75.6,19.6,.4,M.plazaGranite);
  });
  addBlock(-79,21,75,22,3,"modern", 0, () => {
    addBox(bldGrp,-96,21,11.50,41,22.5,.55,M.blueRoof);
    addBox(bldGrp,-58.5,21,11.50,34,22.5,.4,M.plazaGranite);
  });

  const endArt = structures.begin();
  const applySurvey = surveyBlock(-136,65,-156,55,1.29,1.17);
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

  endArt();
  addBlock(-136, 36, 44, 14, 3, "modern", 0, () => {
    addBox(bldGrp, -136, 36, 11.50, 36, 6.2, 0.65, M.glassBlue, 0, true, false); // 南栋屋顶条形采光天窗
  });

  addBox(worldGrp, -146, 14, 0.02, 15.5, 13.5, 0.35, M.plazaGranite, 0, true, false);
  addBox(worldGrp, -146, 14, 0.22, 13.2, 11.2, 0.18, M.glassBlue, 0, false, false);
  applySurvey();

  addBlock(-275,15,53,14,2,"dorm",-.31);
  addBlock(-145,-42,43,15,3,"teaching");

  function addRedRoofBldg(cx, cy, sx, sy, fl, style = "dorm") {
    addBlock(cx, cy, sx, sy, fl, style, 0, record => {
      record.isRedRoof = true;
      const hTop=fl*(style==="dorm"?3.25:3.65)+.55+sy*.26*Math.sin(.34)-1.05;
      const slopeGeo = new THREE.BoxGeometry(sx + 1.4, 0.32, sy * 0.56);
      [-1, 1].forEach(side => {
        const m = new THREE.Mesh(slopeGeo, M.redRoof);
        m.position.set(cx, hTop + 1.05, -(cy + side * sy * 0.25));
        m.rotation.x=side*.34;
        m.castShadow = true; m.receiveShadow = true;
        bldGrp.add(m);
      });
    });
  }
  addRedRoofBldg(298,115,36,13,4);
  addRedRoofBldg(298,84,30,10,4);
  addRedRoofBldg(293,48,23,13,4);
  addRedRoofBldg(124,78,53,10,3,"teaching");
  // Eastern residence halls. Preserve aliases as a group, no numbering inferred from roofs.
  [[605,33],[604,76],[605,116],[606,156],[607,192],[610,230]].forEach(([x,y])=>addBlock(x,y,67,20,6,'dorm',-.019));
  addBlock(649,66,12,54,5,'dorm',-.079);
  addBlock(653,134,12,57,5,'dorm',-.079);
  [[439,32],[439,69],[439,180],[439,212]].forEach(([x,y])=>addBlock(x,y,71,15,6,'dorm'));
  addBlock(439,247,74,23,5,'modern');
  [[130,245],[130,214]].forEach(([x,y])=>addBlock(x,y,59,15,6,'dorm'));
  addBlock(130,180,58,16,5,'modern');
  addRedRoofBldg(-354,-15,127,15,6,'dorm');
  addRedRoofBldg(-354,-43,127,14,6,'dorm');
  addBlock(-493,-84,59,13,6,'dorm');
  addBlock(-493,-114,59,13,4,'teaching');
  addBlock(-493,-146,60,15,5,'teaching');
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
}
