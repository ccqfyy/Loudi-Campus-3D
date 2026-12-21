import { pointInPoly2D } from './geometry.js';
import { createIndex } from '../systems/spatial.js';
import * as THREE from 'three';

export function buildGrass({
    streets61, scene, DORM_BLDG_RECORDS, lakePts, bank6, TREE_EXCLUSION_BOXES, distToPolyEdge,
    roadsAt, GRASS_MAX_COUNT, GRASS_RADIUS, grassUniforms,
  }) {
  const grassIM = (() => {
    // 1) Bake 768x384 campus lawn mask (R = lawn [0..255], G = knoll height / 3.0 [0..255])
    const mw = 768, mh = 384;
    const minX = -580, minY = -225, spanX = 1280, spanY = 515;
    const data = new Uint8Array(mw * mh * 4);
    const courtAndPlazaBoxes=[[177,341,-222,-39],[484,553,31,96],[559,646,17,245]];

    function nearRoad(wx, wy, pad) {
      for (const [x0, y0, x1, y1, hw] of roadsAt(wx, wy, pad)) {
        const minRx = Math.min(x0, x1) - hw - pad, maxRx = Math.max(x0, x1) + hw + pad;
        if (wx < minRx || wx > maxRx) continue;
        const minRy = Math.min(y0, y1) - hw - pad, maxRy = Math.max(y0, y1) + hw + pad;
        if (wy < minRy || wy > maxRy) continue;
        const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((wx - x0) * dx + (wy - y0) * dy) / l2)) : 0;
        if (Math.hypot(wx - (x0 + t * dx), wy - (y0 + t * dy)) <= hw + pad) return true;
      }
      return false;
    }

    const exclusionAt = createIndex(TREE_EXCLUSION_BOXES,
      ([x0, x1, y0, y1]) => [x0, y0, x1, y1], 1.5);
    const dormAt = createIndex(DORM_BLDG_RECORDS, ({cx, cy, sx, sy}) => {
      const radius = Math.hypot(sx / 2 + 1.8, sy / 2 + 1.8);
      return [cx - radius, cy - radius, cx + radius, cy + radius];
    }, 0);

    for (let iy = 0; iy < mh; iy++) {
      const wy = minY + (iy + 0.5) / mh * spanY;
      for (let ix = 0; ix < mw; ix++) {
        const wx = minX + (ix + 0.5) / mw * spanX;
        let isLawn = true;
        // Check sculpted grassy knoll elevation
        const knollZ=bank6.height(wx,wy);
        // Exclude Xuehai Lake + shoreline riprap margin
        if (wx > 528 && wx < 624 && wy > -79 && wy < -7 && pointInPoly2D(wx, wy, lakePts)) {
          isLawn = false;
        }
        // Exclude Comprehensive Building circular asphalt/granite roundabout ring (keep inner lawn island r < 14.2)
        if (isLawn) {
          const rRot = Math.hypot(wx - 140, wy + 135);
          if (rRot >= 14.2 && rRot <= 26) isLawn = false;
        }
        // Paved road shoulders and the gaps between planted sectors.
        if (isLawn && (nearRoad(wx, wy, 3.1)||streets61.fanWalk(wx,wy))) isLawn = false;
        // Exclude building boxes & courts & main plaza
        if (isLawn) {
          for (const [x0, x1, y0, y1] of exclusionAt(wx, wy)) {
            if (wx >= x0 - 1.5 && wx <= x1 + 1.5 && wy >= y0 - 1.5 && wy <= y1 + 1.5) { isLawn = false; break; }
          }
        }
        if (isLawn) {
          for (let i = 0; i < courtAndPlazaBoxes.length; i++) {
            const [x0, x1, y0, y1] = courtAndPlazaBoxes[i];
            if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) { isLawn = false; break; }
          }
        }
        if (isLawn) {
          for (const b of dormAt(wx, wy)) {
            const dx = wx - b.cx, dy = wy - b.cy;
            const ca = Math.cos(-(b.rotZ || 0)), sa = Math.sin(-(b.rotZ || 0));
            const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
            if (Math.abs(lx) <= b.sx * 0.5 + 1.8 && Math.abs(ly) <= b.sy * 0.5 + 1.8) { isLawn = false; break; }
          }
        }
        // Re-enable the two lush lawn beds flanking Main Teaching Building grand stairs!
        if (!isLawn && wy >= -58 && wy <= -39 && ((wx >= 198 && wx <= 236) || (wx >= 284 && wx <= 322))) {
          isLawn = true;
        }
        if(wx>=516 && wx<647 && wy<5 && wy>-90){
          if(distToPolyEdge(wx,wy,lakePts)<2.85||wx<533&&wy>-76&&wy<-36||wx<570&&wy>-81&&wy<-72)isLawn=false;
        }
        const idx = (iy * mw + ix) * 4;
        data[idx]     = isLawn ? 255 : 0;
        data[idx + 1] = Math.min(255, Math.max(0, Math.round((knollZ / 3.0) * 255)));
        data[idx + 2] = 0;
        data[idx + 3] = 255;
      }
    }
    const maskTex = new THREE.DataTexture(data, mw, mh, THREE.RGBAFormat);
    maskTex.magFilter = THREE.LinearFilter;
    maskTex.minFilter = THREE.LinearFilter;
    maskTex.wrapS = THREE.ClampToEdgeWrapping;
    maskTex.wrapT = THREE.ClampToEdgeWrapping;
    maskTex.needsUpdate = true;
    grassUniforms.uGrassMask.value = maskTex;

    // 2) Build slender 7-blade splayed feathery grass clump geometry (21 tris/tuft)
    const positions = [];
    const uvs = [];
    const indices = [];
    let vOff = 0;
    const bladeSpecs = [
      { ox:  0.00, oz:  0.00, ang: 0.15, h: 0.38, w: 0.034, lean: 0.09 },
      { ox:  0.09, oz:  0.04, ang: 1.05, h: 0.33, w: 0.030, lean: 0.13 },
      { ox: -0.08, oz:  0.06, ang: 2.10, h: 0.35, w: 0.032, lean: 0.12 },
      { ox:  0.05, oz: -0.09, ang: 3.15, h: 0.29, w: 0.028, lean: 0.14 },
      { ox: -0.10, oz: -0.05, ang: 4.20, h: 0.31, w: 0.030, lean: 0.11 },
      { ox:  0.14, oz: -0.03, ang: 5.10, h: 0.25, w: 0.026, lean: 0.15 },
      { ox: -0.03, oz:  0.13, ang: 5.85, h: 0.27, w: 0.028, lean: 0.13 },
    ];
    for (const bs of bladeSpecs) {
      const ca = Math.cos(bs.ang), sa = Math.sin(bs.ang);
      const w0 = bs.w, w1 = bs.w * 0.58;
      const h1 = bs.h * 0.52, h2 = bs.h;
      const pts = [
        [bs.ox - w0 * ca, 0.0, bs.oz - w0 * sa, 0.0, 0.0],
        [bs.ox + w0 * ca, 0.0, bs.oz + w0 * sa, 1.0, 0.0],
        [bs.ox - w1 * ca + bs.lean * 0.45 * sa, h1, bs.oz - w1 * sa - bs.lean * 0.45 * ca, 0.0, 0.52],
        [bs.ox + w1 * ca + bs.lean * 0.45 * sa, h1, bs.oz + w1 * sa - bs.lean * 0.45 * ca, 1.0, 0.52],
        [bs.ox + bs.lean * 1.15 * sa, h2, bs.oz - bs.lean * 1.15 * ca, 0.5, 1.0],
      ];
      for (const p of pts) {
        positions.push(p[0], p[1], p[2]);
        uvs.push(p[3], p[4]);
      }
      indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
      indices.push(vOff + 2, vOff + 3, vOff + 4);
      vOff += 5;
    }
    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    baseGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    baseGeo.setIndex(indices);

    // Deterministic shuffled 60x60 jittered grid offsets so 50% count (1800) stays evenly distributed!
    const gridN = 60;
    const step = (GRASS_RADIUS * 2.0) / gridN;
    const order = Array.from({ length: GRASS_MAX_COUNT }, (_, i) => i);
    let seed = 133791;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    const aGridOffset = new Float32Array(GRASS_MAX_COUNT * 2);
    const aRand = new Float32Array(GRASS_MAX_COUNT * 3);
    for (let i = 0; i < GRASS_MAX_COUNT; i++) {
      const cellIdx = order[i];
      const gx = cellIdx % gridN;
      const gz = Math.floor(cellIdx / gridN);
      aGridOffset[i * 2]     = (gx + 0.5 + (rand() - 0.5) * 0.88) * step - GRASS_RADIUS;
      aGridOffset[i * 2 + 1] = (gz + 0.5 + (rand() - 0.5) * 0.88) * step - GRASS_RADIUS;
      aRand[i * 3]     = rand();                       // hue/phase
      aRand[i * 3 + 1] = 0.68 + rand() * 0.72;         // height scale
      aRand[i * 3 + 2] = rand() * Math.PI * 2.0;       // yaw
    }
    baseGeo.setAttribute("aGridOffset", new THREE.InstancedBufferAttribute(aGridOffset, 2));
    baseGeo.setAttribute("aRand", new THREE.InstancedBufferAttribute(aRand, 3));

    const grassMat = new THREE.ShaderMaterial({
      uniforms: grassUniforms,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec2 aGridOffset;
        attribute vec3 aRand;
        uniform float uTime;
        uniform vec3 uPlayerPos;
        uniform sampler2D uGrassMask;
        uniform vec4 uMaskBounds;
        varying vec2 vUv;
        varying float vHue;
        varying float vFogDist;
        varying float vWave;
        void main() {
          vUv = uv;
          vHue = aRand.x;
          // Seamless world-locked toroidal wrapping within 42m radius around uPlayerPos
          vec2 cell = mod(aGridOffset - uPlayerPos.xz + 42.0, 84.0) - 42.0;
          vec2 worldXZ = uPlayerPos.xz + cell;
          float dist = length(cell);
          float radFade = 1.0 - smoothstep(33.0, 42.0, dist);
          vec2 maskUV = vec2((worldXZ.x - uMaskBounds.x) / uMaskBounds.z, ((-worldXZ.y) - uMaskBounds.y) / uMaskBounds.w);
          vec4 ms = (maskUV.x >= 0.0 && maskUV.x <= 1.0 && maskUV.y >= 0.0 && maskUV.y <= 1.0)
            ? texture2D(uGrassMask, maskUV) : vec4(0.0);
          float lawnW = smoothstep(0.45, 0.82, ms.r) * radFade;
          float groundY = ms.g * 3.0;
          // Rotate tuft by deterministic yaw & scale height
          float cy = cos(aRand.z), sy = sin(aRand.z);
          vec3 lp = vec3(
            position.x * cy - position.z * sy,
            position.y * aRand.y,
            position.x * sy + position.z * cy
          );
          // Wind-field rolling sine waves (anchored at roots uv.y=0, swaying at tips uv.y=1)
          float bend = uv.y * uv.y;
          float w1 = sin(uTime * 1.95 + worldXZ.x * 0.14 + worldXZ.y * 0.09 + aRand.x * 6.2831);
          float w2 = sin(uTime * 3.15 - worldXZ.x * 0.24 + worldXZ.y * 0.19) * 0.42;
          float gust = 0.55 + 0.45 * sin(uTime * 0.72 + worldXZ.x * 0.05 - worldXZ.y * 0.04);
          float sway = (w1 * 0.15 + w2 * 0.07) * gust;
          lp.x += sway * bend;
          lp.z += (w1 * 0.09 - w2 * 0.05) * gust * bend;
          lp.y -= abs(sway) * 0.18 * bend;
          vWave = 0.5 + 0.5 * w1;
          // Collapse non-lawn instances cleanly to zero scale
          lp *= step(0.02, lawnW) * (0.45 + 0.55 * lawnW);
          vec3 wp = vec3(worldXZ.x + lp.x, groundY + lp.y, worldXZ.y + lp.z);
          vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
          vFogDist = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uBaseColor;
        uniform vec3 uTipColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uSunBright;
        varying vec2 vUv;
        varying float vHue;
        varying float vFogDist;
        varying float vWave;
        void main() {
          vec3 col = mix(uBaseColor, uTipColor, smoothstep(0.0, 1.0, vUv.y));
          // Subtle per-tuft tonal variation + rolling wind sheen
          col=pow(col,vec3(1.85))*vec3(.70,.65,.58);
          col *= (0.88 + 0.24 * vHue) * (0.93 + 0.14 * vWave * vUv.y) * uSunBright;
          // Exponential squared fog matching scene.fog
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDist * vFogDist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const im = new THREE.InstancedMesh(baseGeo, grassMat, GRASS_MAX_COUNT);
    im.userData.noBatch = true;
    im.frustumCulled = false;
    const idM = new THREE.Matrix4();
    for (let i = 0; i < GRASS_MAX_COUNT; i++) im.setMatrixAt(i, idM);
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
    return im;
  })();
  return grassIM;
}
