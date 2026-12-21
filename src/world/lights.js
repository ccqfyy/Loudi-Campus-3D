import * as THREE from 'three';

export function createLightsAndPaths({ DATA, streets61, isMobileDevice, worldGrp, makeGlowTexture, hitsCollider }) {
  const warmGlowTex = makeGlowTexture("rgba(255,244,210,0.95)", "rgba(255,186,88,0.42)");
  const floodGlowTex = makeGlowTexture("rgba(235,246,255,0.95)", "rgba(155,205,255,0.40)");
  // GPU-Batched Streetlamp & Floodlight Halos (40 warm/cool volumetric halos in 1 single THREE.Points Draw Call!)
  {
    // The east lane and 727 loop share the same light sources, halos and road pools.
    const nightRoad=[];
    for(let x=365;x<=556;x+=26)nightRoad.push([x,4.5,-1]);
    for(let y=-147;y<10;y+=25)nightRoad.push([342.6,y,1]);
    for(let y=-140;y<0;y+=26)nightRoad.push([160.6,y,1]);
    for(let x=198;x<563;x+=27){
      const road=DATA.internal_roads[2].pts;
      for(let j=1;j<road.length;j++){const [x1,y1]=road[j-1],[x2,y2]=road[j];if(x>=x1&&x<x2){nightRoad.push([x,y1+(y2-y1)*(x-x1)/(x2-x1)-5,1]);break}}
    }
    for(let y=39;y<274;y+=29)nightRoad.push([567.1,y,-1]);
    [194,222,240,299,325].forEach(x=>nightRoad.push([x,x===194?-162:x===325?-163:-166,-1]));
    const lampCoords = [];
    for(let y=-163;y<=-72;y+=20)lampCoords.push([247.5,y,1],[272.5,y,-1]);
    for(let x=-145;x<=155;x+=28)lampCoords.push([x,-12,1],[x,-26,-1]);
    for(let y=30;y<=248;y+=26)lampCoords.push([161,y,1],[556.4,y,1],[389.8,y,-1]);
    [331,388].forEach(lx=>[17,32].forEach(ly=>lampCoords.push([lx,ly,lx<362?1:-1])));
    for(const [lx,ly,dir] of [...lampCoords,...nightRoad]){
      const {road:r,t,side,gap}=streets61.nearest(lx,ly);
      const candidates=gap>=1.13?[[lx,ly]]:[];
      for(const k of [side,-side])for(const off of [0,-4,4]){
        const u=Math.max(0,Math.min(r.len,t+off)),d=k*(r.h+1.45);
        candidates.push([r.x+r.tx*u+r.nx*d,r.y+r.ty*u+r.ny*d]);
      }
      for(const [x,y] of candidates){
        if(streets61.nearest(x,y).gap<1.13||hitsCollider(x,y,.15)||streets61.access(x,y))continue;
        if(x>175&&x<275&&y>73&&y<251||x>485&&x<558&&y>162&&y<274)continue;
        if(streets61.lamps.some(([u,v])=>(x-u)**2+(y-v)**2<36))continue;
        streets61.lamps.push([x,y,dir]);break;
      }
    }
    DATA.nightRoad=streets61.lamps;
  }
  const glowSprites = [];
  function addGlow(x, y, z, scale, isFlood = false) {
    glowSprites.push({ x, y, z, scale, isFlood, phase: glowSprites.length * 0.73 });
  }
  // South Gate lanterns, Pavilion lantern, Track floodlights, Main Avenue, Main Teaching Terrace, Library & Lakeside lamps
  [240, 280].forEach(gx => addGlow(gx, -187, 9.1, 7.2, false));
  addGlow(541, -56, 3.8, 6.5, false);
  [[179, 217], [179, 109], [273, 217], [273, 109]].forEach(([fx, fy]) => addGlow(fx, fy, 17.5, 15.0, true));
  for(const [x,y,d] of streets61.lamps)addGlow(x+.82*d,y,5.02,6.3);
  const glowPointsMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isMobileDevice ? 1.5 : 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        vColor = aColor;
        vPulse = 0.90 + 0.10 * sin(uTime * 1.9 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((aSize * 210.0 * uPixelRatio) / max(4.0, -mvPos.z), 4.0, 140.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        if (r > 1.0) discard;
        float core = exp(-r * r * 5.2);
        float halo = pow(max(0.0, 1.0 - r), 2.4) * 0.52;
        float alpha = (core * 0.85 + halo) * uOpacity * vPulse;
        vec3 col = mix(vColor, vec3(1.0, 0.98, 0.90), core * 0.55);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowPoints = (() => {
    const n = glowSprites.length;
    const pos = new Float32Array(n * 3), sz = new Float32Array(n), col = new Float32Array(n * 3), ph = new Float32Array(n);
    const warmC = new THREE.Color(0xffb454), floodC = new THREE.Color(0xdceeff);
    glowSprites.forEach((g, i) => {
      pos[i * 3] = g.x; pos[i * 3 + 1] = g.z; pos[i * 3 + 2] = -g.y;
      sz[i] = g.scale;
      const c = g.isFlood ? floodC : warmC;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      ph[i] = g.phase;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sz, 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    const pts = new THREE.Points(geo, glowPointsMat);
    pts.userData.noBatch = true;
    pts.frustumCulled = false;
    pts.visible = false;
    worldGrp.add(pts);
    return pts;
  })();

  // =========================================================================
  // 1. 轻量化丁达尔体积光束 (Dawn 07:30-08:30 & Dusk 17:30-18:45 — 1 Draw Call!)
  //    穿过主教学楼门廊、新图书馆中庭与学海湖树影，自动随真实太阳方位倾角旋转
  // =========================================================================
  const godRayDefs = [
    // 主教学楼门廊与中央台阶 (5束)
    { x: 248, y: -40, z: 2.2, w: 5.2, len: 41, phase: 0.2 },
    { x: 254, y: -41, z: 2.2, w: 5.8, len: 30, phase: 1.1 },
    { x: 260, y: -42, z: 2.2, w: 6.4, len: 31, phase: 2.0 },
    { x: 266, y: -41, z: 2.2, w: 5.8, len: 30, phase: 2.9 },
    { x: 272, y: -40, z: 2.2, w: 5.2, len: 41, phase: 3.7 },
    // 新图书馆中庭玻璃幕墙 (4束)
    { x: 349, y: 54,  z: 0.4, w: 6.0, len: 32, phase: 0.8 },
    { x: 358, y: 58,  z: 0.4, w: 6.8, len: 34, phase: 1.7 },
    { x: 367, y: 58,  z: 0.4, w: 6.8, len: 34, phase: 2.6 },
    { x: 376, y: 54,  z: 0.4, w: 6.0, len: 32, phase: 3.5 },
    // 学海湖树影与湖心亭 (5束)
    { x: 540, y: -52, z: 0.4, w: 5.6, len: 27, phase: 0.5 },
    { x: 550, y: -58, z: 0.4, w: 6.2, len: 29, phase: 1.4 },
    { x: 541, y: -56, z: 0.4, w: 6.6, len: 30, phase: 2.3 },
    { x: 568, y: -48, z: 0.4, w: 5.8, len: 28, phase: 3.2 },
    { x: 576, y: -62, z: 0.4, w: 5.4, len: 26, phase: 4.1 },
  ];
  const godRayGeo = (() => {
    // Two orthogonal crossed quads per shaft so it looks volumetric from every camera angle
    const p1 = new THREE.PlaneGeometry(1, 1, 1, 1).toNonIndexed();
    p1.translate(0, 0.5, 0);
    const p2 = new THREE.PlaneGeometry(1, 1, 1, 1).toNonIndexed();
    p2.rotateY(Math.PI * 0.5);
    p2.translate(0, 0.5, 0);
    const n1 = p1.attributes.position.count, n2 = p2.attributes.position.count;
    const pos = new Float32Array((n1 + n2) * 3), norm = new Float32Array((n1 + n2) * 3), uv = new Float32Array((n1 + n2) * 2);
    pos.set(p1.attributes.position.array, 0); pos.set(p2.attributes.position.array, n1 * 3);
    norm.set(p1.attributes.normal.array, 0); norm.set(p2.attributes.normal.array, n1 * 3);
    uv.set(p1.attributes.uv.array, 0); uv.set(p2.attributes.uv.array, n1 * 2);
    p1.dispose(); p2.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  })();
  const godRayMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uColor: { value: new THREE.Color(0xffb86c) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 mvNorm = normalize(mat3(modelViewMatrix * instanceMatrix) * normal);
        vec3 viewDir = normalize(-mvPos.xyz);
        // Soften when viewed edge-on so crossed quads never show hard seams
        vFresnel = pow(abs(dot(mvNorm, viewDir)), 0.75);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStrength;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        float horiz = pow(max(0.0, 1.0 - abs(vUv.x * 2.0 - 1.0)), 2.2);
        float vert = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
        float dust = 0.84 + 0.16 * sin(vUv.y * 11.0 - uTime * 0.55 + vUv.x * 4.5);
        float alpha = horiz * vert * vFresnel * dust * uStrength * 0.36;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  godRayMat.forceSinglePass=true;
  const godRayIM = new THREE.InstancedMesh(godRayGeo, godRayMat, godRayDefs.length);
  godRayIM.userData.noBatch = true;
  godRayIM.frustumCulled = false;
  godRayIM.visible = false;
  worldGrp.add(godRayIM);
  let lastGodRayStrength = 0;

  function updateGodRaysOrient(sunVec, strength, colorHex) {
    lastGodRayStrength = strength;
    godRayMat.uniforms.uStrength.value = strength;
    godRayMat.uniforms.uColor.value.setHex(colorHex);
    godRayIM.visible = strength > 0.015;
    if (!godRayIM.visible) return;
    const up = new THREE.Vector3(0, 1, 0);
    const dir = sunVec.clone().normalize();
    // Clamp beam tilt so shafts always angle cinematically down toward ground
    dir.y = Math.max(0.24, Math.min(0.68, dir.y));
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    const dummy = new THREE.Object3D();
    godRayDefs.forEach((gd, i) => {
      dummy.position.set(gd.x, gd.z, -gd.y);
      dummy.quaternion.copy(q);
      dummy.scale.set(gd.w, gd.len, gd.w);
      dummy.updateMatrix();
      godRayIM.setMatrixAt(i, dummy.matrix);
    });
    godRayIM.instanceMatrix.needsUpdate = true;
  }

  // Six koi are shaded inside the water surface and drive their own wakes.
  const koiList = [];

  for (let i = 0; i < 6; i++) {
    const rx = [550.8,556.8,562.3,549.6,553.8,560.1][i];
    const ry = [-53,-51,-54,-62,-59,-62][i];
    koiList.push({ cx: rx, cy: ry, rad: 2.2 + (i % 3)*.67, spd: 0.23+(i%4)*.036, phase: i * 1.1 });

  }

  // Each route is a closed walking circuit in metres, separately surveyed for clearance.
  const walkPlans5=[["gate", 4, 0.107, [[272.8, -216], [272.9, -202], [273.3, -196], [273.3, -193.8], [271.85, -194], [271.9, -216]]], ["gate", 3, 0.11, [[247, -214], [247, -203], [246.8, -195], [248.1, -195], [248.4, -214]]], ["plaza", 5, 0.107, [[251.9, -171], [251.85, -134], [251.48, -102], [252.8, -78.5], [254.7, -78.5], [253.42, -122.5], [253.9, -171]]], ["plaza", 5, 0.108, [[266.4, -171], [266.1, -147], [266.6, -122], [266.9, -112], [267.8, -79], [269.3, -79], [268.7, -110], [268.2, -142], [268.4, -171]]], ["plaza", 3, 0.106, [[214, -87], [231, -87], [245, -87], [245, -89], [231, -89], [214, -89]]], ["class", 5, 0.092, [[345.25, -119], [345.45, -89.5], [345.22, -53], [345.26, 4], [346.7, 4], [346.75, -119]]], ["class", 4, 0.1, [[334, 17.8], [343, 18], [355, 18], [381, 18], [389, 17.6], [389, 16.5], [357, 16.45], [334, 16.43]]], ["class", 3, 0.102, [[349.7, 19.4], [349.4, 26.2], [352, 30.5], [352.5, 35.7], [354.1, 35.7], [353.8, 30.55], [351.4, 25.6], [351.3, 19.4]]], ["lake", 3, 0.11, [[520.4, -70], [520.4, -47], [521, -41], [522.3, -42], [522.4, -64], [522, -70]]], ["meal", 5, 0.084, [[439, 105.4], [486, 105.5], [525, 105.5], [551, 105.55], [551, 104], [439, 104]]], ["meal", 4, 0.11, [[458, 109.1], [492, 109.1], [515, 109.2], [515, 110.9], [492, 110.75], [458, 110.67]]], ["sport", 5, 0.084, [[278, 110], [278.2, 150], [282, 185], [285.4, 239], [284, 239], [280.6, 185], [276.7, 150], [276.4, 110]]], ["sport", 4, 0.084, [[173.5, 117], [173.5, 240], [172, 240], [172, 117]]], ["class", 5, 0.084, [[-27, -17.5], [30, -16.5], [85, -15.5], [154, -15.45], [154, -16.82], [85, -16.84], [30, -17.8], [-27, -18.8]]], ["meal", 4, 0.085, [[562.7, 19], [562.7, 101], [564.1, 101], [564.2, 19]]], ["class", 4, 0.085, [[401.3, 18.7], [401.4, 91], [400, 91], [400, 18.7]]], ["class", 4, 0.085, [[-32.3, -10], [-32.5, 65], [-32.3, 117], [-33.7, 117], [-34, 65], [-33.7, -10]]], ["sport", 4, 0.084, [[488, 159], [535, 160.9], [535, 159.5], [488, 157.6]]], ["class", 5, 0.084, [[181, 11.2], [260, 11.4], [343, 11.4], [343, 12.7], [260, 12.8], [181, 12.65]]], ["class", 4, 0.084, [[351, -84.8], [399, -85], [465, -85], [465, -86.5], [399, -86.5], [351, -86.3]]], ["gate", 3, 0.083, [[280.7, -218.5], [281, -210.5], [281, -200], [281, -194], [279.5, -194], [279.3, -210.5], [279.5, -218.5]]]];
  walkPlans5.push(['gate',2,.098,[[273.05,-207.4],[280.35,-207.4],[280.35,-205.6],[273.05,-205.6]]],
    ['plaza',3,.095,[[253.3,-142.6],[267.1,-142.6],[267.1,-140.4],[253.3,-140.4]]]);
  const npcList=[],footways5=walkPlans5.map(([use,count,h,xy],lane)=>{
    let length=0;
    const segments=xy.map(([x,y],j)=>{
      const [u,v]=xy[(j+1)%xy.length],l=Math.hypot(u-x,v-y);
      length+=l;return {x,y,l,end:length,dx:(u-x)/l,dy:(v-y)/l}
    });
    const way={use,length,segments,h,lane};
    for(let k=0;k<count;k++){
      const id=npcList.length;
      npcList.push({id,way,d:length*((k+.18+(lane*.334% .49))/count),speed:1.1+(lane*31%15)*.024,
        yaw:null,phase:id*5.338,appear:0,rank:k,priority:(k+.08)/count,shift:0,hold:0,offset:0,show:false});
    }
    return way
  });
  return { glowSprites, glowPointsMat, glowPoints, godRayDefs, godRayMat, godRayIM, getGodRayStrength: () => lastGodRayStrength, updateGodRaysOrient, koiList, npcList, footways5 };
}
