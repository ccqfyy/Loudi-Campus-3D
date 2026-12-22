import * as THREE from 'three';

export function buildDistantHills({ worldGrp, ridge8 }) {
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
}

export function buildStreetFurniture({ bldGrp, M, addBox, crash12 }) {
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.72 });
  const boardFrameMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.48, metalness: 0.25 });
  const boardGlassMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  let microPropCount = 0;
  // Shaded stone benches + campus bulletin boards along Cultural Plaza, Library Plaza & Xuehai Lake
  [[246, -158, 0], [274, -158, 0], [340, 27, 0], [383, 27, 0], [525, -48, Math.PI / 2], [525, -64, Math.PI / 2]].forEach(([bx, by, rot]) => {
    const firstChild=bldGrp.children.length;
    addBox(bldGrp, bx, by, 0, 2.2, 0.62, 0.46, benchMat, rot, true, false);
    addBox(bldGrp, bx, by, 0.46, 2.35, 0.72, 0.10, M.plazaGranite, rot, true, false);
    crash12.kit(crash12.make('bench',bx,by,rot),bldGrp.children.slice(firstChild),'stoneBench');
    microPropCount += 1;
  });
  [[244, -142, 0], [343, 34, 0], [358, 162, 0]].forEach(([px, py, rot]) => {
    const firstChild=bldGrp.children.length;
    addBox(bldGrp, px - 1.35, py, 0, 0.14, 0.14, 2.45, boardFrameMat, rot, true, false);
    addBox(bldGrp, px + 1.35, py, 0, 0.14, 0.14, 2.45, boardFrameMat, rot, true, false);
    addBox(bldGrp, px, py, 0.85, 2.75, 0.18, 1.48, boardFrameMat, rot, true, false);
    addBox(bldGrp, px, py - 0.08, 0.96, 2.45, 0.05, 1.24, boardGlassMat, rot, false, false);
    addBox(bldGrp, px, py, 2.42, 3.1, 0.65, 0.14, boardFrameMat, rot, true, false);
    crash12.kit(crash12.make('board',px,py,rot),bldGrp.children.slice(firstChild),'poster');
    microPropCount += 1;
  });
  // Parked shared-bike rack strips near Library & Gymnasium front plaza
  [[332, 30], [310, 162]].forEach(([rx, ry]) => {
    addBox(bldGrp, rx, ry, 0.02, 7.6, 1.8, 0.03, M.roadWhite, 0, false, false);
    for (let i = 0; i < 6; i++) {
      const bx = rx - 3.0 + i * 1.2;
      const bCol = i % 2 === 0 ? 0x0ea5e9 : 0xfacc15;
      const bm = new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.4, metalness: 0.45 });
      const firstChild=bldGrp.children.length;
      addBox(bldGrp, bx, ry, 0.48, 0.12, 1.35, 0.45, bm, 0.08, true, false);
      crash12.kit(crash12.make('bicycle',bx,ry,.08),bldGrp.children.slice(firstChild),'bikeRack'+i%2);
      microPropCount += 1;
    }
  });
  return microPropCount;
}

export function buildGatePlanters({
  scene, worldGrp, bldGrp, M,
  colliders, addBox, crash12, mergeSolidVertexColored,
}) {
  // Preserve the calibrated footprints. Trim and plant the existing six stone pots.
  const trim=new THREE.MeshStandardMaterial({color:0x203038,roughness:.62});
  const lime=new THREE.MeshStandardMaterial({color:0xaab4b3,roughness:.42});
  const crowns=[];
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
      const pot=crash12.catalog.find(a=>a.kind==='pot'&&Math.hypot(a.x-x,a.y-y)<.03),batchStart=list.length;
      pot.obstacle={type:'obb',cx:x,cy:y,hw:1.68,hd:1.68,cos:1,sin:0,maxZ:1.92,loose12:true};
      colliders.push(pot.obstacle);
      for(let j=0;j<69;j++){
        const dx=r()*6.283,off=.14+r()*1.31,xx=x+Math.cos(dx)*off,yy=y+Math.sin(dx)*off,d=.202+r()*.19;
        const h=.53+.37*(1-off/1.65);
        crown(xx,yy,h,d,Math.floor(r()*5),.69);
        if(j%2===0)for(let k=0;k<3;k++)crown(xx+r()*.24-.12,yy+r()*.24-.12,h+d*.61,.068+r()*.065,7+((j+k+i)%3),.84);
      }
      const batch=list.splice(batchStart);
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
    crowns.push(...list);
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
    const flower=new THREE.Mesh(mergeSolidVertexColored(crowns),clumps);
    flower.userData.noBatch=true;flower.receiveShadow=flower.castShadow=true;
    worldGrp.add(flower);stone.dispose();
  }
}

export function buildRoadDecals({ DATA, worldGrp }) {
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
}
