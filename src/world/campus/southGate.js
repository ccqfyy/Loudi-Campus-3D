import * as THREE from 'three';

export function buildSouthGate({
  MOD, worldGrp, bldGrp, M, addBox, addCyl,
  addContactAO, makeSignPlane, crash12, minimapBuildings, surveyBlock,
}) {
  const applySurvey = surveyBlock(260,-181,260,-187,1,1,0,'hero_south_gate');
  // South Gate (260, -181)
  addBox(bldGrp, 260, -181, 0, 22.6, 1.5, 0.24, M.darkGranite, 0, true, true);
  addBox(bldGrp, 260, -181, 0.24, 22.0, 1.2, 2.06, M.plazaGranite, 0, true, true);
  addBox(bldGrp, 260, -181, 2.30, 22.4, 1.4, 0.16, M.darkGranite, 0, true);
  addContactAO(260, -181, 24.4, 1.6, 0, 0.9);
  minimapBuildings.push({ cx: 260, cy: -181, sx: 26, sy: 3, rotZ: 0, kind: "landmark" });

  // High-contrast 3D-look embossed gold lettering on South Gate stone wall (photo_02!)
  addBox(bldGrp, 260, -181.62, 0.62, 20.6, 0.10, 1.38, M.darkGranite, 0, false, false);
  (function() {
    const c = document.createElement("canvas");
    c.width = 2048; c.height = 196;
    const ctx = c.getContext("2d");
    ctx.font = "bold 151px STKaiti, KaiTi, 'Noto Serif CJK SC', serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    // Deep relief drop shadow + bronze edge bevel + bright gold face
    ctx.fillStyle = "rgba(18, 10, 2, 0.85)";
    ctx.fillText("娄 底 职 业 技 术 学 院", c.width / 2 + 5, c.height / 2 + 6);
    ctx.lineWidth = 8; ctx.strokeStyle = "#451a03";
    ctx.strokeText("娄 底 职 业 技 术 学 院", c.width / 2, c.height / 2);
    const grd = ctx.createLinearGradient(0, 56, 0, 200);
    grd.addColorStop(0.0, "#fef9c3");
    grd.addColorStop(0.45, "#facc15");
    grd.addColorStop(1.0, "#b45309");
    ctx.fillStyle = grd;
    ctx.fillText("娄 底 职 业 技 术 学 院", c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const gateSign = new THREE.Mesh(
      new THREE.PlaneGeometry(19.8, 1.9),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, metalness: 0.55, roughness: 0.24 })
    );
    gateSign.position.set(260, 1.32, 181.72);
    gateSign.userData.noBatch=true;
    gateSign.material.emissiveMap=tex;
    gateSign.material.emissive.setHex(0xffb748);
    gateSign.material.emissiveIntensity=.34;
    tex.anisotropy=4;
    bldGrp.add(gateSign);
  })();

  for(const z of [180.06,181.94]){
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(239,8.98,z),new THREE.Vector3(260,14.53,z),new THREE.Vector3(281,8.98,z));
    const fascia=new THREE.Mesh(new THREE.TubeGeometry(curve,68,.218,12,false),M.gold);
    fascia.castShadow=true;fascia.receiveShadow=true;bldGrp.add(fascia);
    for(let i=1;i<22&&z<181;i++){
      const p=curve.getPoint(i/22);
      addBox(bldGrp,p.x,-181,p.y-.05,.105,1.9,.11,M.gold,0,true);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=260+side*(24.7-i*.36),y=-191-8.9*i;
      const potStart=worldGrp.children.length;
      addCyl(worldGrp,x,y,.07,.35,1.83,1.73,18,M.plazaGranite,true);
      addCyl(worldGrp,x,y,.35,.47,1.68,1.68,18,M.hedgeHolly,true);
      addCyl(worldGrp,x,y,.47,.51,.97,1.02,18,M.hedgeLoropetalum,false);
      crash12.kit(crash12.make('pot',x,y),worldGrp.children.slice(potStart),'pot');
    }
  }
  // Cultural Plaza entrance granite spherical bollards (visible flanking gate openings + plaza threshold, photo_02!)
  for (let bx = 249.5; bx <= 270.5; bx += 3.0) {
    const firstChild=bldGrp.children.length;
    addCyl(bldGrp, bx, -173.6, 0.04, 0.36, 0.22, 0.24, 10, M.darkGranite);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), M.plazaGranite);
    ball.position.set(bx, 0.60, 173.6);
    ball.castShadow = true; ball.receiveShadow = true;
    bldGrp.add(ball);
    crash12.kit(crash12.make('stone',bx,-173.6),bldGrp.children.slice(firstChild),'stone1');
  }
  [244.0, 246.2, 273.8, 276.0].forEach(bx => {
    [-184.2, -177.2].forEach(by => {
      const firstChild=bldGrp.children.length;
      addCyl(bldGrp, bx, by, 0.04, 0.36, 0.20, 0.22, 10, M.darkGranite);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), M.plazaGranite);
      ball.position.set(bx, 0.58, -by);
      ball.castShadow = true;
      bldGrp.add(ball);
      crash12.kit(crash12.make('stone',bx,by),bldGrp.children.slice(firstChild),'stone2');
    });
  });

  [-1, 1].forEach(s => {
    addBox(bldGrp, 260 + s * 12.2, -181, 0, 2.4, 1.5, 2.56, M.redGranite, 0, true, true);
    const portSign = makeSignPlane(s < 0 ? "出口" : "进口", 1.8, 0.85, "transparent", "#fde047", "bold 115px Microsoft YaHei, sans-serif", 512, 256);
    portSign.position.set(260 + s * 12.2, 1.8, 181.78);
    bldGrp.add(portSign);
    [-1.2, 1.2].forEach(dy => {
      addBox(bldGrp, 260 + s * 21.0, -181 + dy, 0, 2.4, 1.4, 11.2, M.darkGranite, 0, true, true);
      addBox(bldGrp, 260 + s * 21.0, -181 + dy, 11.2, 2.6, 1.6, 0.25, M.silver);
    });
    [3.5, 7.0, 10.2].forEach(rz => addBox(bldGrp, 260 + s * 21.0, -181, rz, 1.8, 1.2, 0.45, M.darkGranite));
    addBox(bldGrp, 260 + s * 42.2, -181, 0, 2.4, 3.0, 0.44, M.darkGranite);

    // Smooth lofted continuous golden cantilevered wing arches (high shoulder start + bold fascia matching photo_02!)
    const segsA = 28;
    const archX = t => 260 + s * (19.6 + t * 22.6);
    const archZ = t => 8.95 + 0.90 * Math.sin(t * Math.PI * 0.58) - 9.35 * Math.pow(t, 1.58);
    [-1.05, 1.05].forEach(ay => {
      const rings = [];
      for (let i = 0; i <= segsA; i++) {
        const t = i / segsA;
        const ax = archX(t), az = archZ(t);
        const dt = 0.01;
        const dx = archX(Math.min(1, t + dt)) - archX(Math.max(0, t - dt));
        const dz = archZ(Math.min(1, t + dt)) - archZ(Math.max(0, t - dt));
        const dlen = Math.hypot(dx, dz) || 1;
        const nx = -dz / dlen, nz = dx / dlen;
        const bw = 0.28, bh = (t > 0.05 && t < 0.90) ? 0.44 : 0.28;
        rings.push([
          [ax - nx * bh * s, -181 + ay - bw, az - nz * bh * s],
          [ax - nx * bh * s, -181 + ay + bw, az - nz * bh * s],
          [ax + nx * bh * s, -181 + ay + bw, az + nz * bh * s],
          [ax + nx * bh * s, -181 + ay - bw, az + nz * bh * s],
        ]);
      }
      const wMesh = new THREE.Mesh(MOD.buildLoftedQuadStrip(rings, true), M.gold);
      wMesh.castShadow = true; wMesh.receiveShadow = true;
      bldGrp.add(wMesh);
    });
    // Slope-aligned transverse louver ribs (no stair-step protrusion above pylon top!)
    for (let i = 1; i < segsA; i++) {
      const t = i / segsA;
      const ax = archX(t), az = archZ(t);
      const dx = archX(t + 0.01) - archX(t - 0.01);
      const dz = archZ(t + 0.01) - archZ(t - 0.01);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 2.02), M.gold);
      rib.position.set(ax, az, 181);
      rib.rotation.z = Math.atan2(dz, dx);
      rib.castShadow = true;
      bldGrp.add(rib);
    }
    [0.12, 0.42, 0.68].forEach(tc => {
      const pTop = new THREE.Vector3(260 + s * 21.0, 10.6, 181);
      const pBot = new THREE.Vector3(archX(tc), archZ(tc), 181);
      const dv = pBot.clone().sub(pTop);
      const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, dv.length(), 6), M.silver);
      cab.position.copy(pTop).addScaledVector(dv, 0.5);
      cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
      bldGrp.add(cab);
    });
    // Guardhouse with recessed glass & boom barrier
    const gx = 260 + s * 26.5;
    addBox(bldGrp, gx, -181, 0, 6.2, 4.0, 3.3, M.terracotta, 0, true, true);
    addBox(bldGrp, gx, -181, 1.1, 4.4, 4.15, 1.6, M.glassWin);
    addBox(bldGrp, gx, -181, 3.3, 7.6, 5.0, 0.32, M.white);
    addBox(bldGrp, gx, -181, 3.62, 7.8, 5.2, 0.16, M.terracotta);
    // Operable barrier below.
  });
  [-9, -5.4, -1.8, 1.8, 5.4, 9].forEach(lx => {
    addCyl(bldGrp, 260 + lx, -181, 2.42, 2.75, 0.06, 0.06, 8, M.silver);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), M.lampBulb);
    bulb.position.set(260 + lx, 2.95, 181);
    bldGrp.add(bulb);
  });
  applySurvey();
}

export function buildFlags({ bldGrp, M, addBox, addCyl, crash12 }) {
  // Main Teaching Building Ceremonial Flagpoles + 2 Track Stadium Flagpoles (1 Draw Call Vertex-Shader Wind Flags!)
  addBox(bldGrp, 260, -125, 0, 8.0, 2.6, 0.7, M.redGranite,0,true,true);
  const flagDefs = [
    { x: 257.6, y: -125, h: 13.0, w: 1.95, fh: 1.24, col: 0x1d4ed8, phase: 0.0 },
    { x: 260.0, y: -125, h: 14.6, w: 2.35, fh: 1.52, col: 0xdc2626, phase: 1.1 },
    { x: 262.4, y: -125, h: 13.0, w: 1.95, fh: 1.24, col: 0xf8fafc, phase: 2.2 },
    { x: 222.0, y: 82,  h: 12.0, w: 1.85, fh: 1.18, col: 0xdc2626, phase: 3.1 },
    { x: 226.0, y: 82,  h: 11.2, w: 1.70, fh: 1.10, col: 0x0ea5e9, phase: 4.3 },
  ];
  flagDefs.forEach(fd => {
    const pole=addCyl(bldGrp, fd.x, fd.y, fd.y < 0 ? 0.7 : 0.0, fd.h, 0.08, 0.09, 10, M.silver);
    const a=fd.body12=crash12.make('flag',fd.x,fd.y);a.h=fd.h/2;
    crash12.kit(a,[pole],'flag'+fd.h);
  });
  const windFlagMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uSunCol: { value: new THREE.Color(0xfff4e0) },
      uAmbient: { value: 0.52 },
    },
    vertexShader: `
      uniform float uTime;
      attribute vec3 aColor;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vWaveSlope;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vColor = aColor;
        float pin = uv.x * uv.x;
        float gust = 0.82 + 0.28 * sin(uTime * 0.95 + aPhase);
        float w1 = sin(uv.x * 7.5 - uTime * 4.4 + aPhase) * 0.24 * pin * gust;
        float w2 = sin(uv.x * 13.0 - uTime * 7.1 + uv.y * 2.5 + aPhase) * 0.07 * pin;
        float droop = -0.14 * pin * (1.0 - 0.35 * gust);
        vec3 p = position;
        p.z += w1 + w2;
        p.y += droop;
        vWaveSlope = cos(uv.x * 7.5 - uTime * 4.4 + aPhase) * pin;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunCol;
      uniform float uAmbient;
      varying vec3 vColor;
      varying float vWaveSlope;
      varying vec2 vUv;
      void main() {
        float foldShade = clamp(0.86 + vWaveSlope * 0.28, 0.58, 1.18);
        vec3 lit = vColor * (uAmbient + (1.0 - uAmbient) * foldShade) * mix(vec3(1.0), uSunCol, 0.45);
        // Subtle golden emblem accent on red flag upper-hoist corner
        float isRed = step(0.7, vColor.r) * step(vColor.g, 0.35);
        float starMask = smoothstep(0.18, 0.14, length(vUv - vec2(0.18, 0.72))) * isRed;
        lit = mix(lit, vec3(1.0, 0.86, 0.24), starMask * 0.85);
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
  const windFlagsMesh = (() => {
    const parts = [];
    let totalV = 0;
    flagDefs.forEach(fd => {
      const g = new THREE.PlaneGeometry(fd.w, fd.fh, 18, 6).toNonIndexed();
      // Shift so hoist edge (uv.x = 0) sits right on the flagpole at x = fd.x
      g.translate(fd.x + fd.w * 0.5 + 0.08, fd.h - fd.fh * 0.5 - 0.18, -fd.y);
      const cnt = g.attributes.position.count;
      const c = new THREE.Color(fd.col);
      const colA = new Float32Array(cnt * 3);
      const phA = new Float32Array(cnt);
      for (let i = 0; i < cnt; i++) {
        colA[i * 3] = c.r; colA[i * 3 + 1] = c.g; colA[i * 3 + 2] = c.b;
        phA[i] = fd.phase;
      }
      g.setAttribute("aColor", new THREE.BufferAttribute(colA, 3));
      g.setAttribute("aPhase", new THREE.BufferAttribute(phA, 1));
      fd.body12.fabric={start:totalV,count:cnt,rest:g.attributes.position.array.slice()};
      totalV += cnt;
      parts.push(g);
    });
    const pos = new Float32Array(totalV * 3), uv = new Float32Array(totalV * 2);
    const col = new Float32Array(totalV * 3), ph = new Float32Array(totalV);
    let off = 0;
    parts.forEach(g => {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      uv.set(g.attributes.uv.array, off * 2);
      col.set(g.attributes.aColor.array, off * 3);
      ph.set(g.attributes.aPhase.array, off);
      off += c;
      g.dispose();
    });
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    mg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    mg.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    mg.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    mg.computeBoundingSphere();
    const m = new THREE.Mesh(mg, windFlagMat);
    m.userData.noBatch = true;
    m.frustumCulled = false;
    bldGrp.add(m);
    return m;
  })();
  return { flagDefs, windFlagMat, windFlagsMesh };
}
