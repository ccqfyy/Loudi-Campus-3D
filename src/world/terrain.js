import * as THREE from 'three';

export function createTerrain({ DATA, streets61, scene, M, colliders }) {
  function applyWorldBoxUVs(geo, sx, sy, sz, tileSize) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    const inv = 1.0 / tileSize;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const nx = Math.abs(norm.getX(i)), ny = Math.abs(norm.getY(i));
      if (nx > 0.5) {
        uv.setXY(i, (vz + sy * 0.5) * inv, (vy + sz * 0.5) * inv);
      } else if (ny > 0.5) {
        uv.setXY(i, (vx + sx * 0.5) * inv, (vz + sy * 0.5) * inv);
      } else {
        uv.setXY(i, (vx + sx * 0.5) * inv, (vy + sz * 0.5) * inv);
      }
    }
    uv.needsUpdate = true;
  }

  function addBox(parent, cx, cy, z0, sx, sy, sz, mat, rotZ = 0, shadow = true, collide = false) {
    const geo = new THREE.BoxGeometry(sx, sz, sy);
    if (mat?.userData?.tileSize && mat!==M.skyline && mat!==M.skylineWarm && mat!==M.skylineCool) {
      applyWorldBoxUVs(geo, sx, sy, sz, mat.userData.tileSize);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, z0 + sz * 0.5, -cy);
    mesh.rotation.y = rotZ;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (collide) {
      colliders.push({
        type: "obb",
        cx, cy,
        hw: sx * 0.5, hd: sy * 0.5,
        cos: Math.cos(rotZ), sin: Math.sin(rotZ),
        maxZ: z0 + sz,
      });
    }
    return mesh;
  }

  function addContactAO(cx, cy, sx, sy, rotZ = 0, pad = 1.9, zLevel = 0.088) {
    const ca = Math.cos(rotZ), sa = Math.sin(rotZ);
    const toW = (lx, ly) => [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca];
    const sides = [
      [0, -sy * 0.5 - pad * 0.5, sx + pad * 1.4, pad, 0],
      [0, sy * 0.5 + pad * 0.5, sx + pad * 1.4, pad, Math.PI],
      [-sx * 0.5 - pad * 0.5, 0, sy + pad * 1.4, pad, -Math.PI * 0.5],
      [sx * 0.5 + pad * 0.5, 0, sy + pad * 1.4, pad, Math.PI * 0.5],
    ];
    sides.forEach(([lx, ly, w, d, aOff]) => {
      const [wx, wy] = toW(lx, ly);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.contactAO);
      m.position.set(wx, zLevel, -wy);
      m.rotation.order = "YXZ";
      m.rotation.y = rotZ + aOff;
      m.rotation.x = -Math.PI * 0.5;
      worldGrp.add(m);
    });
  }

  function addCyl(parent, cx, cy, z0, z1, rTop, rBot, segs, mat, shadow = true) {
    const h = z1 - z0;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
    mesh.position.set(cx, z0 + h * 0.5, -cy);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function makeSignPlane(text, w, h, bgCol, fgCol, fontStr, cw = 1024, ch = 256) {
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d");
    if (bgCol !== "transparent") {
      ctx.fillStyle = bgCol;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.fillStyle = fgCol;
    ctx.font = fontStr;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.42)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 4;
    ctx.fillText(text, c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, transparent: bgCol === "transparent", roughness: 0.42 })
    );
  }

  // 1. Ground, Campus Boundary & Distant Loudi Hills
  const worldGrp = new THREE.Group();
  scene.add(worldGrp);

  const outerGeo = new THREE.PlaneGeometry(2600, 1600);
  const ogPos = outerGeo.attributes.position;
  const ogUv = outerGeo.attributes.uv;
  for (let i = 0; i < ogPos.count; i++) {
    ogUv.setXY(i, ogPos.getX(i) / 64.0, ogPos.getY(i) / 64.0);
  }
  const outerGround = new THREE.Mesh(outerGeo, M.outerGround);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(100, -0.22, -40);
  outerGround.receiveShadow = true;
  outerGround.userData.noBatch = true;
  worldGrp.add(outerGround);
  // Outer tree line masks the tiled ground where it meets the hills.
  {
    const geo=new THREE.IcosahedronGeometry(1,0),m=new THREE.MeshStandardMaterial({roughness:1});
    const forest=new THREE.InstancedMesh(geo,m,2400),tree=new THREE.Object3D(),tint=new THREE.Color();
    const noise=t=>{const x=Math.sin(t*34.78+.841)*19847.361;return x-Math.floor(x)};
    for(let i=0;i<2400;i++){
      const k=i%4,j=i*9;
      const u=noise(j)*1930-900,v=368+noise(j+2)*290+40*Math.cos(u*.027);
      const w=5+noise(j+3)*13,h=(3+noise(j+4)*6.7)*(1+(v-310)*.00076);
      tree.position.set(k<=1?u:k===2?-600-noise(j+6)*320:728+noise(j+6)*305,h*.41,k===0?-v:k===1?v:u*.56);
      tree.scale.set(w,h,w*.92);tree.rotation.y=i;tree.updateMatrix();forest.setMatrixAt(i,tree.matrix);
      forest.setColorAt(i,tint.setRGB(.066,.139,.092).multiplyScalar(.5+noise(j+5)*.68));
    }
    forest.userData.noBatch=true;forest.frustumCulled=false;worldGrp.add(forest);
    forest.castShadow=false;
    for(const side of [-1,1]){
      const band=new THREE.PlaneGeometry(2150,460,125,14);band.rotateX(-Math.PI/2);
      const a=band.attributes.position;
      for(let j=0;j<a.count;j++){
        const x=a.getX(j),q=a.getZ(j),u=q*side;
        const blend=THREE.MathUtils.smoothstep(u,-224,10)*(1-THREE.MathUtils.smoothstep(u,80,228));
        a.setY(j,-2+blend*(14+7*Math.sin(x*.019+q*.009)+4*Math.sin(x*.044+side)+2*noise(j)));
      }
      band.computeVertexNormals();
      const ridge=new THREE.Mesh(band,distant8());
      function distant8(){return new THREE.MeshStandardMaterial({color:0x183222,roughness:.98})}
      ridge.position.set(95,0,side*566);worldGrp.add(ridge);
    }
    forest.name="远景林带";
    forest.userData.horizon = true;
  }

  function ridge8(x,z){
    const g=new THREE.SphereGeometry(1,72,18,0,Math.PI*2,0,Math.PI*.5),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)+x*.017,b=p.getZ(i)+z*.003,d=p.getY(i);
      p.setY(i,d*(.94+.17*Math.sin(6*a+4*b)+.10*Math.cos(13*b-9*a)+.061*Math.sin(a*27+17*b)+.023*Math.cos(61*a-54*b)));
    }
    g.computeVertexNormals();return g;
  }
  // Subtle distant Loudi horizon hills
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x5c7268, roughness: 0.96 });
  [[-900, 1200, 750, 42], [250, 1300, 900, 56], [1300, 1050, 700, 48], [-1350, 200, 580, 38], [1450, 120, 620, 44]].forEach(([hx, hy, hr, hz]) => {
    const hill = new THREE.Mesh(ridge8(hx,hy), hillMat);
    hill.scale.set(hr, hz, hr * 0.55);
    hill.position.set(hx, -2, -hy);
    worldGrp.add(hill);
  });

  const bShape = new THREE.Shape();
  DATA.boundary.forEach((p, idx) => idx === 0 ? bShape.moveTo(p[0], p[1]) : bShape.lineTo(p[0], p[1]));
  bShape.closePath();
  const bGeo = new THREE.ShapeGeometry(bShape);
  // Scale UVs to world meters (1 tile = 10m) for crisp lawn grass blades
  const posAttrB = bGeo.attributes.position;
  const uvArrB = new Float32Array(posAttrB.count * 2);
  for (let i = 0; i < posAttrB.count; i++) {
    uvArrB[i * 2] = posAttrB.getX(i) * 0.10;
    uvArrB[i * 2 + 1] = posAttrB.getY(i) * 0.10;
  }
  bGeo.setAttribute("uv", new THREE.BufferAttribute(uvArrB, 2));
  const campusMesh = new THREE.Mesh(bGeo, M.grass);
  campusMesh.rotation.x = -Math.PI / 2;
  campusMesh.position.y = 0.0;
  campusMesh.receiveShadow = true;
  worldGrp.add(campusMesh);

  // 2. Roads with Granite Curbs & Center Dashes
  function buildRoadList(roads, yLevel, addDashes = false) {
    roads.forEach(r => {
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x0, y0] = r.pts[i], [x1, y1] = r.pts[i + 1];
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy);
        if (len < 0.5) continue;
        const ang = Math.atan2(dy, dx);
        addBox(worldGrp, (x0 + x1) * 0.5, (y0 + y1) * 0.5, yLevel, len + r.w * 0.42, r.w, 0.05, M.asphalt, ang, false);
        if (addDashes && len > 8) {
          for (let s = 3; s < len - 3; s += 7.5) {
            const mx = x0 + (dx / len) * s, my = y0 + (dy / len) * s;
            addBox(worldGrp, mx, my, yLevel + 0.052, 2.6, 0.14, 0.01, M.roadWhite, ang, false);
          }
        }
      }
    });
  }
  buildRoadList(DATA.osm_roads, 0.01, true);
  buildRoadList(DATA.internal_roads, 0.025, true);
  // Shared miter at each bend. The paving sits just below asphalt at crossings.
  {
    const pos=[],uv=[];
    function emit(a,b,c){
      for(const [x,y,h] of [a,b,c]){pos.push(x,h,-y);uv.push(x/6,y/6)}
    }
    for(const r of streets61.segments){
      if(r.id>=DATA.internal_roads.length)continue;
      const joint=q=>{
        if(!q)return [r.nx,r.ny];
        const den=Math.max(.66,1+r.tx*q.tx+r.ty*q.ty);
        return [(r.nx+q.nx)/den,(r.ny+q.ny)/den];
      };
      const [ax,ay]=joint(r.prev),[bx,by]=joint(r.next);
      for(const side of [-1,1]){
        function point(end,d,h){
          const m=(r.h+d)*side;
          return end?[r.u+bx*m,r.v+by*m,h]:[r.x+ax*m,r.y+ay*m,h];
        }
        for(const [d,e,h] of [[-.22,.18,.058],[.18,2.14,.051]]){
          const a=point(false,d,h),b=point(true,d,h),c=point(true,e,h),f=point(false,e,h);
          if(side>0){emit(a,b,c);emit(a,c,f)}else{emit(a,c,b);emit(a,f,c)}
          if(d>0)streets61.joins.push({r,side,start:f,end:c});
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    const walks=new THREE.Mesh(geo,M.plazaGranite);walks.receiveShadow=true;worldGrp.add(walks);
  }

  // 月塘街 real multi-lane markings (dual-carriageway median + lane dashes + South Gate zebra crosswalks)
  addBox(worldGrp, 260, -230.6, 0.058, 920, 0.16, 0.012, M.roadYellow, 0.022, false);
  addBox(worldGrp, 260, -231.1, 0.058, 920, 0.16, 0.012, M.roadYellow, 0.022, false);
  [-224.5, -237.0].forEach(ly => {
    for (let lx = -160; lx <= 660; lx += 10) {
      addBox(worldGrp, lx, ly + (lx - 260) * 0.022, 0.058, 3.8, 0.16, 0.012, M.roadWhite, 0.022, false);
    }
  });
  [216, 304].forEach(cxw => {
    for (let zy = -242; zy <= -219; zy += 1.35) {
      addBox(worldGrp, cxw, zy, 0.058, 3.8, 0.55, 0.012, M.roadWhite, 0, false);
    }
  });
  // Gate entry stop lines & directional turn lane guides
  addBox(worldGrp, 245, -214.5, 0.058, 0.16, 7.0, 0.012, M.roadWhite, 0, false);
  addBox(worldGrp, 275, -214.5, 0.058, 0.16, 7.0, 0.012, M.roadWhite, 0, false);
  addBox(worldGrp, 260, -206, 0.018, 102, 34, 0.04, M.asphalt, 0, false);
  addBox(worldGrp, 260, -185, 0.026, 92, 20, 0.04, M.plazaGranite, 0, false);

  for(const s of [-1,1]){
    const x=260+s*9.2;
    addBox(worldGrp,x,-200.4,.05,2.84,25.8,.22,M.plazaGranite,0,true,true);
    addBox(worldGrp,x,-200.4,.27,2.45,25.4,.48,M.hedgeHolly);
    for(let i=0;i<24;i++)addBox(worldGrp,x+s*.83,-212.3+i*1.03,.68,.75,.98,.18+Math.sin(i)*.05,M.hedgeLoropetalum);
    for(const y of [-189.2,-213.1]){
      addBox(worldGrp,260+s*47,y,.05,36,2.7,.23,M.plazaGranite);
      addBox(worldGrp,260+s*47,y,.28,35.7,2.3,.54,M.hedgeHolly);
    }
    const xx=260+s*16.8;
    for(const yy of [-202,-193]){
      addBox(worldGrp,xx,yy,.066,.17,3.1,.012,M.roadWhite,0,false);
      for(const j of [-1,1])addBox(worldGrp,xx+j*.39,yy+1.01,.066,.155,1.25,.013,M.roadWhite,j*.68,false);
    }
  }
  // Sub-plazas & building sidewalk aprons (aligned with calibrated layout)
  [[362,60,75,88],[284,205,10,38],[30,2,65,14],[171,259,18,14],[-522,-104,22,26],
    [388,-91,38,27],[388,-116,8,26],[493,132,96,39],[359,141,67,18],[332,207,94,103],
    [420,-39,116,77],[440,54,76,68],[440,207,77,103],[-492,-120,52,86],[145,-193,114,22]
  ].forEach(([x,y,w,d])=>addBox(worldGrp,x,y,.016,w,d,.04,M.plazaGranite,0,false));
  addCyl(worldGrp,520,58,.01,.07,10,10,32,M.plazaGranite,false);
  addBox(worldGrp,520,58,.014,73,3.2,.04,M.plazaGranite,0,false);
  addBox(worldGrp,520,58,.014,3.2,86,.04,M.plazaGranite,0,false);

  return { addBox, addContactAO, addCyl, makeSignPlane, worldGrp, ridge8 };
}
