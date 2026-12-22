import * as THREE from 'three';

export function buildCourts({ worldGrp, bldGrp, M, addBox, addCyl, crash12 }) {
  function addOutdoorBballHoop(cx, cy, dirY) {
    const firstChild=bldGrp.children.length;
    addCyl(bldGrp, cx, cy, 0.05, 3.05, 0.09, 0.11, 8, M.silver);
    addBox(bldGrp, cx, cy + dirY * 0.75, 2.95, 0.12, 1.5, 0.12, M.silver);
    addBox(bldGrp, cx, cy + dirY * 1.45, 2.55, 1.65, 0.06, 1.05, M.white);
    addBox(bldGrp, cx, cy + dirY * 1.72, 2.82, 0.42, 0.42, 0.04, M.terracotta);
    crash12.kit(crash12.make('hoop',cx,cy),bldGrp.children.slice(firstChild),'hoop'+dirY);
  }
  function addVolleyballNet(cx, cy, spanX) {
    const firstChild=bldGrp.children.length;
    [-spanX * 0.5, spanX * 0.5].forEach(dx => addCyl(bldGrp, cx + dx, cy, 0.05, 2.45, 0.05, 0.05, 8, M.silver));
    addBox(bldGrp, cx, cy, 1.55, spanX, 0.04, 0.90, M.roadWhite, 0, false);
    crash12.kit(crash12.make('net',cx,cy),bldGrp.children.slice(firstChild),'net');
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
}

export function buildStadium({ worldGrp, bldGrp, M, addBox, addCyl }) {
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
}

export function buildDrivingPad({ worldGrp, bldGrp, M, addBox, addCyl, surveyBlock }) {
  const applySurvey = surveyBlock(-131,147,-141,145,.8,1.1);
  // Auto Driving Training Pad (对照高德高清卫星图：浅灰水泥场地 + 西侧S弯 + 倒车入库/侧方停车库位 + 坡道直线)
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

  applySurvey();
}

export function buildWestTrack({ worldGrp, M }) {
  // West Campus Secondary Track & 7-a-Side Soccer Pitch (西区小足球场: shifted SW to -385, 41 to clear road hedge, crisp white lanes + striped FIFA turf + 3D goals!)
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

  // Realistic striped green turf soccer pitch with crisp white markings (rotated so goals sit at ±X ends)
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
}
