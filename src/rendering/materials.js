import * as THREE from 'three';
/**
 * textures_env.js — Procedural PBR Textures (Diffuse, Bump, Roughness, Alpha-Cutout Foliage,
 * Petal Sprites, Skyline Facades), Atmospheric Sky Dome Shader, and Reflective Emerald Lake Water.
 * Zero external asset dependencies (100% compatible with file:// offline bundling).
 */

function seededNoise(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function toTex(canvas, repX = 1, repY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  if (isColor) tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function buildBrickSet(baseRGB, varAmp, mortarRGB, cols, rows, size = 512, seed = 11) {
  const [cDiff, ctxD] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);

  ctxD.fillStyle = `rgb(${mortarRGB[0]},${mortarRGB[1]},${mortarRGB[2]})`;
  ctxD.fillRect(0, 0, size, size);
  ctxB.fillStyle = "rgb(50,50,50)";
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = "rgb(225,225,225)";
  ctxR.fillRect(0, 0, size, size);

  const bw = size / cols;
  const bh = size / rows;
  const gap = Math.max(1.5, (size / 256) * 1.4);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const n = seededNoise(c + r * 0.37, r, seed);
      const n2 = seededNoise(c * 1.7, r * 2.3, seed + 5);
      const dr = Math.round((n - 0.5) * varAmp);
      const dg = Math.round((n - 0.5) * varAmp * 0.6);
      const db = Math.round((n2 - 0.5) * varAmp * 0.4);
      const cr = Math.max(0, Math.min(255, baseRGB[0] + dr));
      const cg = Math.max(0, Math.min(255, baseRGB[1] + dg));
      const cb = Math.max(0, Math.min(255, baseRGB[2] + db));

      const x = c * bw + offset + gap * 0.5;
      const y = r * bh + gap * 0.5;
      const w = bw - gap;
      const h = bh - gap;

      ctxD.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctxD.fillRect(x, y, w, h);

      const lip9=gap*.43;
      ctxD.fillStyle='rgba(255,226,181,.14)';ctxD.fillRect(x,y,w,lip9);
      ctxD.fillStyle='rgba(64,30,24,.25)';ctxD.fillRect(x,y+h-lip9,w,lip9);
      for(let chip=0;chip<42;chip++){
        const a=seededNoise(c+chip*3,r,seed+61),b=seededNoise(chip*9+c,r,seed+64);
        ctxD.fillStyle=chip%3?'rgba(37,15,10,.082)':'rgba(239,190,156,.12)';
        ctxD.fillRect(x+w*a,y+h*b,1+4*b,.8+a);
      }
      const bVal = Math.round(165 + (n - 0.5) * 45);
      ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxB.fillRect(x, y, w, h);

      const rVal = Math.round(170 + (n2 - 0.5) * 40);
      ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctxR.fillRect(x, y, w, h);
    }
  }

  // Realistic vertical rainwater streaks & subtle lower-course damp weathering
  for (let i = 0; i < 820; i++) {
    const sx = seededNoise(i, 1, seed + 17) * size;
    const sy = seededNoise(i, 2, seed + 23) * size;
    const sw = 1 + seededNoise(i, 3, seed) * 3.2;
    const sh = 10 + seededNoise(i, 4, seed) * 42;
    ctxD.fillStyle = i % 5 === 0 ? "rgba(38, 46, 30, 0.04)" : "rgba(18, 12, 10, 0.055)";
    ctxD.fillRect(sx, sy, sw, sh);
  }
  const dampGrad = ctxD.createLinearGradient(0, size * 0.78, 0, size);
  dampGrad.addColorStop(0, "rgba(15, 12, 10, 0)");
  dampGrad.addColorStop(1, "rgba(15, 12, 10, 0.14)");
  ctxD.fillStyle = dampGrad;
  ctxD.fillRect(0, size * 0.78, size, size * 0.22);

  return {
    map: toTex(cDiff, 1, 1, true),
    bumpMap: toTex(cBump, 1, 1, false),
    roughnessMap: toTex(cRough, 1, 1, false),
  };
}

function buildStoneSet(baseRGB, amp, gridCols, gridRows, size = 512, seed = 31) {
  const [cDiff, ctxD] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  ctxD.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctxD.fillRect(0, 0, size, size);
  ctxB.fillStyle = "rgb(145,145,145)";
  ctxB.fillRect(0, 0, size, size);

  const pw = size / gridCols;
  const ph = size / gridRows;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const n = seededNoise(c, r, seed) - 0.5;
      const cr = Math.max(0, Math.min(255, Math.round(baseRGB[0] + n * amp)));
      const cg = Math.max(0, Math.min(255, Math.round(baseRGB[1] + n * amp)));
      const cb = Math.max(0, Math.min(255, Math.round(baseRGB[2] + n * amp)));
      ctxD.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctxD.fillRect(c * pw + 1, r * ph + 1, pw - 2, ph - 2);
    }
  }
  for (let i = 0; i < 4200; i++) {
    const x = seededNoise(i, 11, seed) * size;
    const y = seededNoise(i, 29, seed) * size;
    const dark = seededNoise(i, 41, seed) > 0.5;
    ctxD.fillStyle = dark ? "rgba(0,0,0,0.075)" : "rgba(255,255,255,0.055)";
    ctxD.fillRect(x, y, 2, 2);
    ctxB.fillStyle = dark ? "rgba(80,80,80,0.18)" : "rgba(205,205,205,0.18)";
    ctxB.fillRect(x, y, 2, 2);
  }
  ctxD.strokeStyle = "rgba(20, 20, 22, 0.26)";
  ctxD.lineWidth = 2;
  ctxB.strokeStyle = "rgb(45,45,45)";
  ctxB.lineWidth = 2;
  for (let c = 0; c <= gridCols; c++) {
    ctxD.beginPath(); ctxD.moveTo(c * pw, 0); ctxD.lineTo(c * pw, size); ctxD.stroke();
    ctxB.beginPath(); ctxB.moveTo(c * pw, 0); ctxB.lineTo(c * pw, size); ctxB.stroke();
  }
  for (let r = 0; r <= gridRows; r++) {
    ctxD.beginPath(); ctxD.moveTo(0, r * ph); ctxD.lineTo(size, r * ph); ctxD.stroke();
    ctxB.beginPath(); ctxB.moveTo(0, r * ph); ctxB.lineTo(size, r * ph); ctxB.stroke();
  }
  if (baseRGB[0] < 105 && baseRGB[1] < 105) {
    // Asphalt subtle wheel-track wear bands & hairline weathered tar cracks
    ctxD.fillStyle = "rgba(14, 16, 20, 0.14)";
    ctxD.fillRect(size * 0.20, 0, size * 0.18, size);
    ctxD.fillRect(size * 0.62, 0, size * 0.18, size);
    ctxD.strokeStyle = "rgba(12, 13, 16, 0.22)";
    ctxD.lineWidth = 1.2;
    for (let k = 0; k < 10; k++) {
      let cx = seededNoise(k, 71, seed) * size;
      let cy = seededNoise(k, 83, seed) * size;
      ctxD.beginPath(); ctxD.moveTo(cx, cy);
      for (let st = 0; st < 7; st++) {
        cx += (seededNoise(k * 9 + st, 3, seed) - 0.5) * 34;
        cy += (seededNoise(k * 9 + st, 9, seed) - 0.5) * 34;
        ctxD.lineTo(cx, cy);
      }
      ctxD.stroke();
    }
  } else if (baseRGB[0] > 170) {
    // Light plaster / stone facade subtle vertical rainwater streaks & subtle panel toning
    for (let i = 0; i < 420; i++) {
      const sx = seededNoise(i, 51, seed) * size;
      const sy = seededNoise(i, 61, seed) * size;
      ctxD.fillStyle = "rgba(40, 36, 30, 0.032)";
      ctxD.fillRect(sx, sy, 1.5 + seededNoise(i, 71, seed) * 2.5, 16 + seededNoise(i, 81, seed) * 44);
    }
  }
  return {
    map: toTex(cDiff, 1, 1, true),
    bumpMap: toTex(cBump, 1, 1, false),
  };
}

// Stone aggregate at walking scale. Low-frequency repairs remain fixed in world space.
function streetAggregate(){
  const n=512,[c,g]=makeCanvas(n,n),[b,h]=makeCanvas(n,n);
  const a=g.createImageData(n,n),t=h.createImageData(n,n);
  let seed=3181;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let j=0;j<a.data.length;j+=4){
    const r=rng()+rng()+rng()-1.5, stone=rng()>.951;
    const k=59+21*r+(stone?17:0),v=123+r*78+(stone?35:0);
    a.data[j]=k;a.data[j+1]=k+1;a.data[j+2]=k+1+rng()*6;
    t.data[j]=t.data[j+1]=t.data[j+2]=v;a.data[j+3]=t.data[j+3]=255;
  }
  g.putImageData(a,0,0);h.putImageData(t,0,0);
  return {map:toTex(c),bumpMap:toTex(b,1,1,false)};
}

function buildNoiseSurface(baseRGB, amp, count = 9000, size = 512, seed = 55) {
  const [cDiff, ctxD] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  ctxD.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctxD.fillRect(0, 0, size, size);
  ctxB.fillStyle = "rgb(128,128,128)";
  ctxB.fillRect(0, 0, size, size);

  for (let i = 0; i < count; i++) {
    const x = seededNoise(i, 3, seed) * size;
    const y = seededNoise(i, 7, seed) * size;
    const r = 1 + seededNoise(i, 13, seed) * 2.4;
    const v = seededNoise(i, 19, seed) - 0.5;
    const cr = Math.max(0, Math.min(255, Math.round(baseRGB[0] + v * amp)));
    const cg = Math.max(0, Math.min(255, Math.round(baseRGB[1] + v * amp)));
    const cb = Math.max(0, Math.min(255, Math.round(baseRGB[2] + v * amp)));
    ctxD.fillStyle = `rgba(${cr},${cg},${cb},0.52)`;
    ctxD.fillRect(x, y, r, r);
    const bv = Math.max(0, Math.min(255, Math.round(128 + v * 110)));
    ctxB.fillStyle = `rgba(${bv},${bv},${bv},0.5)`;
    ctxB.fillRect(x, y, r, r);
  }
  return {
    map: toTex(cDiff, 1, 1, true),
    bumpMap: toTex(cBump, 1, 1, false),
  };
}

function buildGrassLawnSet(size = 512) {
  const [cDiff, ctxD] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  // Neutral-tinted vibrant base so season color multiplier works cleanly without muddy blocks
  ctxD.fillStyle = "rgb(162, 186, 146)";
  ctxD.fillRect(0, 0, size, size);
  ctxB.fillStyle = "rgb(124, 124, 124)";
  ctxB.fillRect(0, 0, size, size);

  // Subtle campus turf mowing stripes for natural non-plastic scale cue
  for (let st = 0; st < 8; st++) {
    ctxD.fillStyle = st % 2 === 0 ? "rgba(255, 255, 240, 0.038)" : "rgba(22, 44, 18, 0.042)";
    ctxD.fillRect(st * (size / 8), 0, size / 8, size);
  }
  // Subtle organic lawn patch mottling
  for (let i = 0; i < 180; i++) {
    const px = seededNoise(i, 1, 701) * size;
    const py = seededNoise(i, 2, 701) * size;
    const rad = 16 + seededNoise(i, 3, 701) * 32;
    const dark = seededNoise(i, 4, 701) > 0.5;
    ctxD.fillStyle = dark ? "rgba(70, 96, 54, 0.08)" : "rgba(210, 232, 180, 0.07)";
    ctxD.beginPath(); ctxD.arc(px, py, rad, 0, Math.PI * 2); ctxD.fill();
  }
  // Thousands of fine directional grass blade strokes (seamless wrap)
  for (let i = 0; i < 16000; i++) {
    const x = seededNoise(i, 5, 709) * size;
    const y = seededNoise(i, 6, 709) * size;
    const h = 3 + seededNoise(i, 7, 709) * 5;
    const lean = (seededNoise(i, 8, 709) - 0.5) * 2.5;
    const shade = 0.78 + seededNoise(i, 9, 709) * 0.42;
    const r = Math.min(255, Math.round(150 * shade));
    const g = Math.min(255, Math.round(186 * shade));
    const b = Math.min(255, Math.round(135 * shade));
    ctxD.strokeStyle = `rgba(${r},${g},${b},0.65)`;
    ctxD.lineWidth = 1.1;
    ctxD.beginPath();
    ctxD.moveTo(x, y);
    ctxD.lineTo(x + lean, y - h);
    ctxD.stroke();

    const bv = Math.round(115 + (shade - 0.78) * 180);
    ctxB.strokeStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.lineWidth = 1.1;
    ctxB.beginPath();
    ctxB.moveTo(x, y);
    ctxB.lineTo(x + lean, y - h);
    ctxB.stroke();
  }
  return {
    map: toTex(cDiff, 1, 1, true),
    bumpMap: toTex(cBump, 1, 1, false),
  };
}

function buildWoodPlanks(size = 512) {
  const [cDiff, ctxD] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  const planks = 12;
  const ph = size / planks;
  for (let r = 0; r < planks; r++) {
    for (let seg = 0; seg < 4; seg++) {
      const n = seededNoise(seg, r, 91);
      const cr = Math.round(176 + (n - 0.5) * 28);
      const cg = Math.round(130 + (n - 0.5) * 24);
      const cb = Math.round(78 + (n - 0.5) * 18);
      const x = (seg + (r % 2) * 0.5) * (size / 4) - (r % 2 ? size / 8 : 0);
      const y = r * ph;
      ctxD.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctxD.fillRect(x, y, size / 4 + 2, ph - 1);
      const bv = Math.round(140 + (n - 0.5) * 30);
      ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctxB.fillRect(x, y, size / 4 + 2, ph - 1);
    }
    ctxD.fillStyle = "rgba(70,45,20,0.35)";
    ctxD.fillRect(0, r * ph, size, 1.2);
  }
  for (let i = 0; i < 420; i++) {
    const y = seededNoise(i, 5, 99) * size;
    ctxD.fillStyle = "rgba(110,72,32,0.08)";
    ctxD.fillRect(0, y, size, 1);
  }
  return {
    map: toTex(cDiff, 6, 6, true),
    bumpMap: toTex(cBump, 6, 6, false),
  };
}

function buildSkylineFacadeTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#d9d1c5";
  ctx.fillRect(0, 0, 512, 512);
  const cols = 8, rows = 16;
  const cw = 512 / cols, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = "rgba(180, 172, 160, 0.55)";
    ctx.fillRect(0, r * rh, 512, 3);
    for (let col = 0; col < cols; col++) {
      const lit = seededNoise(col, r, 412) > 0.72;
      ctx.fillStyle = lit ? "#384b5e" : "#1f2e3d";
      ctx.fillRect(col * cw + 8, r * rh + 6, cw - 16, rh - 10);
      ctx.strokeStyle = "#f1ede6";
      ctx.lineWidth = 2;
      ctx.strokeRect(col * cw + 8, r * rh + 6, cw - 16, rh - 10);
    }
  }
  return toTex(c, 2, 4, true);
}

function buildSoccerPitchTexture() {
  const [c, ctx] = makeCanvas(1024, 1536);
  const stripes = 16;
  const sh = c.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#56ad3e" : "#6bc44f";
    ctx.fillRect(0, i * sh, c.width, sh + 1);
  }
  for (let i = 0; i < 6000; i++) {
    const x = seededNoise(i, 1, 102) * c.width;
    const y = seededNoise(i, 2, 102) * c.height;
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)";
    ctx.fillRect(x, y, 2, 3);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.96)";
  ctx.lineWidth = 5;
  const padX = 48, padY = 56;
  const pw = c.width - padX * 2, ph = c.height - padY * 2;
  ctx.strokeRect(padX, padY, pw, ph);
  ctx.beginPath();
  ctx.moveTo(padX, c.height / 2);
  ctx.lineTo(padX + pw, c.height / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath(); ctx.arc(c.width / 2, c.height / 2, 8, 0, Math.PI * 2); ctx.fill();
  const boxW = pw * 0.60, boxH = 210, sixW = pw * 0.28, sixH = 74;
  [padY, padY + ph - boxH].forEach((by, idx) => {
    ctx.strokeRect((c.width - boxW) / 2, by, boxW, boxH);
    const sy = idx === 0 ? padY : padY + ph - sixH;
    ctx.strokeRect((c.width - sixW) / 2, sy, sixW, sixH);
    ctx.beginPath();
    const arcY = idx === 0 ? padY + 145 : padY + ph - 145;
    const a0 = idx === 0 ? 0.21 * Math.PI : 1.21 * Math.PI;
    const a1 = idx === 0 ? 0.79 * Math.PI : 1.79 * Math.PI;
    ctx.arc(c.width / 2, arcY, 105, a0, a1);
    ctx.stroke();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}

function buildIndoorCourtTexture() {
  const [c, ctx] = makeCanvas(1024, 640);
  const rows = 26;
  const rh = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let s = 0; s < 8; s++) {
      const n = seededNoise(s, r, 211);
      const cr = Math.round(198 + (n - 0.5) * 24);
      const cg = Math.round(150 + (n - 0.5) * 20);
      const cb = Math.round(92 + (n - 0.5) * 16);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(s * (c.width / 8), r * rh, c.width / 8 + 1, rh - 0.8);
    }
  }
  const m = 42, cw = c.width - m * 2, ch = c.height - m * 2;
  ctx.fillStyle = "rgba(18, 62, 118, 0.85)";
  ctx.fillRect(0, 0, c.width, m);
  ctx.fillRect(0, c.height - m, c.width, m);
  ctx.fillRect(0, 0, m, c.height);
  ctx.fillRect(c.width - m, 0, m, c.height);

  const keyW = 190, keyH = 164;
  ctx.fillStyle = "rgba(176, 44, 34, 0.90)";
  ctx.fillRect(m, (c.height - keyH) / 2, keyW, keyH);
  ctx.fillRect(c.width - m - keyW, (c.height - keyH) / 2, keyW, keyH);

  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 4;
  ctx.strokeRect(m, m, cw, ch);
  ctx.beginPath();
  ctx.moveTo(c.width / 2, m);
  ctx.lineTo(c.width / 2, c.height - m);
  ctx.stroke();

  ctx.fillStyle = "rgba(176, 44, 34, 0.88)";
  ctx.beginPath(); ctx.arc(c.width / 2, c.height / 2, 68, 0, Math.PI * 2); ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 24px Microsoft YaHei, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("娄职院", c.width / 2, c.height / 2);

  ctx.strokeRect(m, (c.height - keyH) / 2, keyW, keyH);
  ctx.strokeRect(c.width - m - keyW, (c.height - keyH) / 2, keyW, keyH);
  ctx.beginPath(); ctx.arc(m + keyW, c.height / 2, keyH / 2, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(c.width - m - keyW, c.height / 2, keyH / 2, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(m + 48, c.height / 2, 224, -Math.PI * 0.44, Math.PI * 0.44); ctx.stroke();
  ctx.beginPath(); ctx.arc(c.width - m - 48, c.height / 2, 224, Math.PI * 0.56, Math.PI * 1.44); ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}

function buildOutdoorCourtTexture(accentHex, isVolleyball = false) {
  const [c, ctx] = makeCanvas(512, 768);
  ctx.fillStyle = "#166534";
  ctx.fillRect(0, 0, c.width, c.height);
  const pad = 44;
  ctx.fillStyle = accentHex;
  ctx.fillRect(pad, pad, c.width - pad * 2, c.height - pad * 2);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 4;
  ctx.strokeRect(pad, pad, c.width - pad * 2, c.height - pad * 2);
  ctx.beginPath();
  ctx.moveTo(pad, c.height / 2);
  ctx.lineTo(c.width - pad, c.height / 2);
  ctx.stroke();
  if (!isVolleyball) {
    ctx.beginPath(); ctx.arc(c.width / 2, c.height / 2, 54, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(c.width / 2 - 64, pad, 128, 128);
    ctx.strokeRect(c.width / 2 - 64, c.height - pad - 128, 128, 128);
    ctx.beginPath(); ctx.arc(c.width / 2, pad + 38, 165, 0.08 * Math.PI, 0.92 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(c.width / 2, c.height - pad - 38, 165, 1.08 * Math.PI, 1.92 * Math.PI); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(pad, c.height * 0.34); ctx.lineTo(c.width - pad, c.height * 0.34);
    ctx.moveTo(pad, c.height * 0.66); ctx.lineTo(c.width - pad, c.height * 0.66);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildBarkTexture(){
  const [c,g]=makeCanvas(256,512);
  g.fillStyle='#988879';g.fillRect(0,0,256,512);
  for(let j=0;j<1750;j++){
    const n=k=>seededNoise(j,k,69),x=256*n(1),y=512*n(2),l=8+n(3)*49,turn=n(4)*7-3.5;
    g.strokeStyle=j%3?'rgba(54,45,43,.36)':'rgba(224,217,190,.28)';
    g.lineWidth=.75+n(5)*4;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+turn,y+l*.24);
    g.lineTo(x+turn*.56,y+l*.8);g.lineTo(x+turn*1.2,y+l);g.stroke();
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.encoding=THREE.sRGBEncoding;return t;
}
function buildLeafClusterTexture(kind='camphor'){
  const flower=kind==='cherry',fan=kind==='ginkgo',needle=kind==='metasequoia';
  const res9=flower||fan?1024:512;
  const [c,g]=makeCanvas(res9,res9);g.scale(res9/512,res9/512);
  let a=flower?1425:fan?3417:needle?9112:3119;
  const rnd=()=>((a=(Math.imul(1664525,a)+1013904223)>>>0)/4294967296);
  g.translate(256,256);g.lineCap='round';
  function leaf(x,y,ang,sz){
    g.save();g.translate(x,y);g.rotate(ang);g.scale(sz,sz);
    const t=Math.floor(158+96*rnd());
    if(flower && rnd()>.22){
      const u=Math.floor(t*(.80+rnd()*.19));
      g.fillStyle='rgb('+t+','+u+','+Math.min(255,u+15)+')';
      for(let i=0;i<5;i++){
        g.rotate(1.2566);
        g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-7,-4,-6,-14,0,-10);
        g.bezierCurveTo(5,-14,7,-4,0,0);g.fill()
      }
      g.fillStyle='#bd6455';g.beginPath();g.arc(0,0,2.5,0,6.284);g.fill();
      g.fillStyle='#fff1c0';g.fillRect(-1,-1,2,2);
    }else{
      g.fillStyle=flower?'#745953':'rgb('+t+','+Math.min(255,t+6)+','+Math.floor(t*.88)+')';
      g.beginPath();g.moveTo(0,0);
      if(fan){g.lineTo(12,-16);g.quadraticCurveTo(9,-21,1,-21);g.lineTo(0,-18);g.lineTo(-2,-21);g.quadraticCurveTo(-9,-20,-12,-16)}
      else{g.quadraticCurveTo(-11,-10,1,-27);g.quadraticCurveTo(9,-10,0,0)}
      g.closePath();g.fill();g.strokeStyle='rgba(255,255,240,.37)';g.lineWidth=.9;
      g.beginPath();g.moveTo(0,0);g.lineTo(.5,fan?-20:-23);g.stroke();
    }
    g.restore()
  }
  for(let j=0;j<15;j++){
    g.save();g.rotate(2.39996*j);
    const l=(j<9?175:102)+rnd()*51,drift=rnd()*32-16;
    g.strokeStyle=flower?'#846961':'#716459';g.lineWidth=3.2;
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(drift*1.2,-l*.58,drift,-l);g.stroke();
    for(let i=0;i<12;i++){
      const v=.12+i*.072,h=l*v,s=i%2?1:-1;
      const x=drift*v*(2-v),w=s*(11+26*rnd())*(1.35-v),u=15+24*rnd();
      g.lineWidth=1.28;g.beginPath();g.moveTo(x,-h);g.lineTo(x+w,-h-u);g.stroke();
      if(needle){
        g.lineWidth=2;g.strokeStyle='rgb(176,196,163)';
        for(let k=1;k<12;k++){
          const dx=x+w*k/12,dy=-h-u*k/12;
          g.beginPath();g.moveTo(dx,dy);g.lineTo(dx+s*(5+k%2*8),dy-(k%2?0:12));g.stroke()
        }
      }else for(let k=1;k<=3;k++){
        const b=k/3;leaf(x+w*b,-h-u*b,s*((k%2?.6:-.48)+rnd()*.72),.64+rnd()*.68);
      }
    }
    g.restore()
  }
  const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=2;return tex;
}

function buildPetalSpriteTexture() {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  ctx.save();
  ctx.translate(32, 32);
  ctx.rotate(0.4);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
  grad.addColorStop(0.65, "rgba(255, 240, 245, 0.92)");
  grad.addColorStop(1, "rgba(255, 240, 245, 0.0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildBoulderTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#989186";
  ctx.fillRect(0, 0, 512, 512);
  // Subtle natural granite/limestone clouds & fine mineral grain (no harsh zebra stripes obscuring calligraphy)
  for (let i = 0; i < 48; i++) {
    const x = seededNoise(i, 1, 303) * 512;
    const y = seededNoise(i, 2, 303) * 512;
    const rad = 24 + seededNoise(i, 3, 303) * 65;
    ctx.fillStyle = i % 2 === 0 ? "rgba(222,216,206,0.09)" : "rgba(68,62,56,0.08)";
    ctx.beginPath(); ctx.ellipse(x, y, rad * 1.4, rad * 0.7, (seededNoise(i, 4, 303) - 0.5) * 0.5, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 18; i++) {
    const y0 = seededNoise(i, 5, 303) * 512;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(235,230,222,0.14)" : "rgba(58,53,48,0.12)";
    ctx.lineWidth = 1.5 + seededNoise(i, 6, 303) * 2.0;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(170, y0 + (seededNoise(i, 7, 303) - 0.5) * 45, 340, y0 + (seededNoise(i, 8, 303) - 0.5) * 45, 512, y0 + (seededNoise(i, 9, 303) - 0.5) * 30);
    ctx.stroke();
  }
  for (let i = 0; i < 9500; i++) {
    const x = seededNoise(i, 10, 309) * 512;
    const y = seededNoise(i, 11, 309) * 512;
    ctx.fillStyle = i % 3 === 0 ? "rgba(38,34,30,0.14)" : "rgba(232,228,220,0.12)";
    ctx.fillRect(x, y, 2, 2);
  }
  return toTex(c, 1, 1, true);
}

function buildOuterCityGroundTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#3f4a40";
  ctx.fillRect(0, 0, 512, 512);
  // Subtle city block paving / street grid & urban foliage patches
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const n = seededNoise(gx, gy, 881);
      ctx.fillStyle = n > 0.5 ? "rgba(72, 82, 74, 0.45)" : "rgba(56, 66, 58, 0.45)";
      ctx.fillRect(gx * 128 + 8, gy * 128 + 8, 112, 112);
      ctx.strokeStyle = "rgba(42, 47, 54, 0.55)";
      ctx.lineWidth = 8;
      ctx.strokeRect(gx * 128 + 2, gy * 128 + 2, 124, 124);
    }
  }
  for (let i = 0; i < 4500; i++) {
    const x = seededNoise(i, 1, 887) * 512;
    const y = seededNoise(i, 2, 887) * 512;
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.05)";
    ctx.fillRect(x, y, 3, 3);
  }
  return toTex(c, 1, 1, true);
}

function buildWindowRoomTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, "#1c3144");
  g.addColorStop(0.28, "#243f56");
  g.addColorStop(0.75, "#152736");
  g.addColorStop(1.0, "#0e1a24");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle ceiling luminaire + curtain/blind slats + desk silhouette for room depth
  ctx.fillStyle = "rgba(255, 244, 214, 0.24)";
  ctx.fillRect(36, 18, 184, 16);
  ctx.fillStyle = "rgba(215, 228, 240, 0.14)";
  ctx.fillRect(0, 0, 34, 256);
  ctx.fillRect(222, 0, 34, 256);
  for (let y = 12; y < 92; y += 12) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(8, y, 240, 3);
  }
  ctx.fillStyle = "rgba(8, 14, 20, 0.42)";
  ctx.fillRect(22, 188, 212, 68);
  // Subtle exterior sky reflection diagonal sheen
  const sheen = ctx.createLinearGradient(0, 0, 256, 256);
  sheen.addColorStop(0.0, "rgba(186, 230, 253, 0.18)");
  sheen.addColorStop(0.45, "rgba(186, 230, 253, 0.04)");
  sheen.addColorStop(1.0, "rgba(0, 0, 0, 0.08)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);
  return toTex(c, 1, 1, true);
}

function buildWindowEmissiveTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#06090f";
  ctx.fillRect(0, 0, 512, 512);
  // 4x4 multi-room atlas: mix of warm study lamps, cool classroom fluorescents, blinds & dark rooms
  let _s = 202612; const rng = () => { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; };
  const palettes = [
    ["#fff5d6", "#f4b964", "#2a1b0e"], // warm dorm desk lamp
    ["#eef7ff", "#9cc5eb", "#142030"], // cool white classroom fluorescent
    ["#ffebd1", "#e59d52", "#26170b"], // cozy amber evening light
    ["#d8ecff", "#6f9fc9", "#101b29"], // monitor/study dim cool glow
  ];
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const x0 = gx * 128, y0 = gy * 128;
      const lit = rng() > 0.28; // ~72% organic lit ratio
      if (!lit) {
        ctx.fillStyle = "#0a0e16";
        ctx.fillRect(x0 + 6, y0 + 6, 116, 116);
        continue;
      }
      const pal = palettes[Math.floor(rng() * palettes.length)];
      const g = ctx.createRadialGradient(x0 + 64, y0 + 38, 6, x0 + 64, y0 + 54, 66);
      g.addColorStop(0.0, pal[0]);
      g.addColorStop(0.5, pal[1]);
      g.addColorStop(1.0, pal[2]);
      ctx.fillStyle = g;
      ctx.fillRect(x0 + 8, y0 + 8, 112, 92);
      // Ceiling luminaire bar
      ctx.fillStyle = pal[0];
      ctx.fillRect(x0 + 26, y0 + 12, 76, 7);
      // Optional venetian blinds or curtain edges
      if (rng() > 0.45) {
        ctx.fillStyle = "rgba(8, 10, 16, 0.52)";
        ctx.fillRect(x0 + 6, y0 + 6, 18, 116);
        ctx.fillRect(x0 + 104, y0 + 6, 18, 116);
      }
      if (rng() > 0.65) {
        ctx.fillStyle = "rgba(10, 12, 18, 0.32)";
        for (let by = 14; by < 56; by += 8) ctx.fillRect(x0 + 8, y0 + by, 112, 3);
      }
      // Lower desk/sill shadow band
      ctx.fillStyle = "rgba(6, 8, 12, 0.82)";
      ctx.fillRect(x0 + 6, y0 + 96, 116, 26);
    }
  }
  return toTex(c, 1, 1, true);
}

function buildContactAOTexture() {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, "rgba(8, 12, 16, 0.56)");
  g.addColorStop(0.35, "rgba(8, 12, 16, 0.24)");
  g.addColorStop(1.0, "rgba(8, 12, 16, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildCanteenInteriorTexture() {
  const [c, ctx] = makeCanvas(512, 256);
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, "#2b211a");
  bg.addColorStop(0.35, "#3b2c22");
  bg.addColorStop(1.0, "#1d1816");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  // Recessed ceiling coffers & warm linear pendant lights
  ctx.fillStyle = "rgba(255, 240, 200, 0.88)";
  for (let x = 24; x < 490; x += 82) {
    ctx.fillRect(x, 16, 52, 8);
    ctx.beginPath(); ctx.arc(x + 26, 46, 8, 0, Math.PI * 2); ctx.fill();
  }
  // Subtle backlit menu boards (muted warm amber/sage/terracotta, not saturated neon blocks)
  const stallCols = ["#8b3a2e", "#9a6428", "#2d6a54", "#3b5978"];
  for (let i = 0; i < 4; i++) {
    const sx = 14 + i * 124;
    ctx.fillStyle = stallCols[i];
    ctx.fillRect(sx, 70, 108, 28);
    ctx.fillStyle = "rgba(255, 246, 224, 0.82)";
    ctx.fillRect(sx + 8, 77, 92, 12);
    // Stainless counter + sneeze guard + dining tables
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(sx, 152, 108, 92);
    ctx.fillStyle = "#d97706";
    ctx.fillRect(sx, 152, 108, 8);
    ctx.fillStyle = "rgba(248, 250, 252, 0.16)";
    ctx.fillRect(sx, 128, 108, 24);
  }
  // Foreground dining table silhouettes
  ctx.fillStyle = "#52463d";
  for (let tx = 36; tx < 480; tx += 112) {
    ctx.fillRect(tx, 198, 64, 10);
    ctx.fillRect(tx + 8, 208, 8, 42);
    ctx.fillRect(tx + 48, 208, 8, 42);
  }
  return toTex(c, 1, 1, true);
}

function buildSpeedDialTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = "#0f172a";
  ctx.beginPath(); ctx.arc(128, 128, 122, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.stroke();

  // Speed arc
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(128, 128, 94, Math.PI * 0.75, Math.PI * 1.9); ctx.stroke();
  ctx.strokeStyle = "#f59e0b";
  ctx.beginPath(); ctx.arc(128, 128, 94, Math.PI * 1.9, Math.PI * 2.25); ctx.stroke();

  for (let i = 0; i <= 7; i++) {
    const a = Math.PI * 0.75 + (i / 7) * Math.PI * 1.5;
    const x0 = 128 + Math.cos(a) * 84, y0 = 128 + Math.sin(a) * 84;
    const x1 = 128 + Math.cos(a) * 102, y1 = 128 + Math.sin(a) * 102;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(i * 5), 128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66);
  }
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 15px Microsoft YaHei, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("km/h", 128, 178);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildSkylineFacadeVariant(baseHex, winHex, litHex, seed = 412) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  const cols = 8, rows = 16;
  const cw = 512 / cols, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.10)";
    ctx.fillRect(0, r * rh, 512, 3);
    for (let col = 0; col < cols; col++) {
      const lit = seededNoise(col, r, seed) > 0.70;
      ctx.fillStyle = lit ? litHex : winHex;
      ctx.fillRect(col * cw + 8, r * rh + 6, cw - 16, rh - 10);
      ctx.strokeStyle = "rgba(248, 250, 252, 0.65)";
      ctx.lineWidth = 2;
      ctx.strokeRect(col * cw + 8, r * rh + 6, cw - 16, rh - 10);
    }
  }
  return toTex(c, 1, 1, true);
}

function createEnvPanoramaTexture(zenithHex, horizonHex, sunGlowHex, groundHex, sunDir, nightMix) {
  const w = 512, h = 256;
  const [c, ctx] = makeCanvas(w, h);
  const zenCol = new THREE.Color(zenithHex);
  const horCol = new THREE.Color(horizonHex);
  const gndCol = new THREE.Color(groundHex);
  const sunCol = new THREE.Color(sunGlowHex);

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.52);
  skyGrad.addColorStop(0.0, "#" + zenCol.getHexString());
  skyGrad.addColorStop(1.0, "#" + horCol.getHexString());
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.52);

  const gndGrad = ctx.createLinearGradient(0, h * 0.50, 0, h);
  gndGrad.addColorStop(0.0, "#" + horCol.clone().lerp(gndCol, 0.45).getHexString());
  gndGrad.addColorStop(0.35, "#" + gndCol.getHexString());
  gndGrad.addColorStop(1.0, "#" + gndCol.clone().multiplyScalar(0.65).getHexString());
  ctx.fillStyle = gndGrad;
  ctx.fillRect(0, h * 0.50, w, h * 0.50);

  // Distant Loudi horizon mountain ridge band
  ctx.fillStyle = nightMix > 0.5 ? "rgba(18, 28, 48, 0.85)" : "rgba(72, 92, 82, 0.55)";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.52);
  for (let x = 0; x <= w; x += 8) {
    const mh = 4 + Math.sin(x * 0.045) * 4 + Math.cos(x * 0.11) * 3;
    ctx.lineTo(x, h * 0.50 - mh);
  }
  ctx.lineTo(w, h * 0.52);
  ctx.closePath();
  ctx.fill();

  // Soft multi-layered procedural clouds catching sunlight
  const cloudAlpha = Math.max(0.06, 0.36 * (1.0 - nightMix * 0.8));
  for (let i = 0; i < 34; i++) {
    const cx = seededNoise(i, 1, 911) * w;
    const cy = (0.14 + seededNoise(i, 2, 911) * 0.28) * h;
    const rx = 24 + seededNoise(i, 3, 911) * 42;
    const ry = 6 + seededNoise(i, 4, 911) * 10;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cg.addColorStop(0, `rgba(255, 252, 246, ${cloudAlpha})`);
    cg.addColorStop(1, "rgba(255, 252, 246, 0.0)");
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Sun glow & disc in equirectangular projection
  if (nightMix < 0.85) {
    const az = Math.atan2(sunDir.z, sunDir.x); // -pi..pi
    const el = Math.asin(Math.max(-1, Math.min(1, sunDir.y))); // -pi/2..pi/2
    const sx = ((az / (Math.PI * 2)) + 0.5) * w;
    const sy = (0.5 - el / Math.PI) * h;
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 62);
    sg.addColorStop(0.0, "rgba(255, 252, 235, 0.95)");
    sg.addColorStop(0.18, `rgba(${Math.round(sunCol.r * 255)}, ${Math.round(sunCol.g * 255)}, ${Math.round(sunCol.b * 255)}, 0.55)`);
    sg.addColorStop(1.0, "rgba(255, 235, 190, 0.0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.encoding = THREE.sRGBEncoding;
  tex.needsUpdate = true;
  return tex;
}

function createSkyDome() {
  const geo = new THREE.SphereGeometry(1850, 32, 20);
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
    uZenithColor: { value: new THREE.Color(0x2e78c7) },
    uHorizonColor: { value: new THREE.Color(0xbce0f7) },
    uSunGlowColor: { value: new THREE.Color(0xffe9be) },
    uNightMix: { value: 0.0 },
    uTime: { value: 0.0 },
    uEconomy: { value: false },
    uCloudCover: { value: 0.46 }, uVeil:{ value:0 }, uLinearTarget:{value:0},
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunGlowColor;
      uniform float uNightMix;
      uniform float uTime;
      uniform bool uEconomy;
      uniform float uCloudCover; uniform float uVeil; uniform float uLinearTarget;
      varying vec3 vWorldPos;

      const mat2 _rot2 = mat2(0.80, -0.60, 0.60, 0.80);

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm5(vec2 p) {
        float v = 0.0, a = 0.50;
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p = _rot2 * p * 2.06 + vec2(13.1, 7.7);
          a *= 0.50;
        }
        return v;
      }
      float fbm3(vec2 p) {
        float v = 0.0, a = 0.52;
        for (int i = 0; i < 3; i++) {
          v += a * vnoise(p);
          p = _rot2 * p * 2.12 + vec2(5.3, 11.9);
          a *= 0.48;
        }
        return v;
      }
      // Eroded volumetric-feel cumulus density field (synced to ground cloud shadows)
      float sampleCloudField(vec2 cuv, float t) {
        float baseShape = fbm5(cuv);
        float billow = fbm3(cuv * 2.55 - vec2(t * 0.0032, -t * 0.0014));
        float wisp = vnoise(cuv * 6.2 + vec2(billow * 1.35, -baseShape * 0.9));
        float eroded = baseShape - (1.0 - billow) * 0.16 - (1.0 - wisp) * 0.06;
        return clamp(eroded + 0.12, 0.0, 1.0);
      }

      void main() {
        vec3 dir = normalize(vWorldPos-cameraPosition);
        vec3 sunDir = normalize(uSunDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.52));
        float sunDot = max(dot(dir, sunDir), 0.0);

        // Warm Mie atmospheric scatter + crisp solar disc
        float mie = pow(sunDot, 5.0) * 0.24 + pow(sunDot, 24.0) * 0.38 + pow(sunDot, 96.0) * 0.55;
        float disc = smoothstep(0.9993, 0.99985, sunDot);
        sky += uSunGlowColor * mie * (1.0 - uNightMix * 0.85);
        sky += vec3(1.0, 0.97, 0.90) * disc * 2.2 * (1.0 - uNightMix);

        // Multi-layer eroded cumulus clouds + directional self-shadowing + Silver Lining
        if (dir.y > 0.025) {
          float cover = clamp(uCloudCover, 0.0, 1.0);
          vec2 drift = vec2(0.0082, 0.0036) * uTime;
          vec2 cuv = (dir.xz / (dir.y + 0.16)) * 1.76 + drift;

          float field = uEconomy ? fbm3(cuv) : sampleCloudField(cuv, uTime);
          float thresh = mix(0.61, 0.31, cover);
          float horizonFade = smoothstep(0.025, 0.21, dir.y);
          float density = smoothstep(thresh, thresh + 0.23, field) * horizonFade;
          float thickness = smoothstep(thresh + 0.05, thresh + 0.36, field);

          // 2-step directional self-shadow march toward sun for 3D cloud volume
          vec2 sunStep = normalize(sunDir.xz + vec2(1e-4, 1e-4)) * 0.135;
          float sunLight = 1.0 - thickness * .42;
          if (!uEconomy) {
            float occ1 = smoothstep(thresh - 0.03, thresh + 0.27, sampleCloudField(cuv + sunStep, uTime));
            float occ2 = smoothstep(thresh - 0.03, thresh + 0.27, sampleCloudField(cuv + sunStep * 2.35, uTime));
            sunLight = clamp(1.0 - (occ1 * 0.52 + occ2 * 0.38) * (0.45 + 0.55 * thickness), 0.18, 1.0);
          }

          // Cloud palette: bright sunlit crests, cool blue-lavender / warm-dusk shaded bellies
          float duskGlow = clamp(1.0 - smoothstep(0.08, 0.42, sunDir.y), 0.0, 1.0) * (1.0 - uNightMix);
          vec3 crestDay = mix(vec3(0.98, 0.99, 1.0), uSunGlowColor * 1.12, 0.32 + 0.55 * duskGlow);
          vec3 bellyDay = mix(mix(uHorizonColor * 0.74, uZenithColor * 0.72 + vec3(0.18), 0.42), uSunGlowColor * 0.62 + vec3(0.16, 0.10, 0.18), duskGlow * 0.65);
          vec3 crestNight = vec3(0.18, 0.23, 0.34);
          vec3 bellyNight = vec3(0.09, 0.12, 0.20);

          vec3 cLit = mix(crestDay, crestNight, uNightMix * 0.90);
          vec3 cShade = mix(bellyDay, bellyNight, uNightMix * 0.90);
          vec3 cloudCol = mix(cShade, cLit, smoothstep(0.16, 0.92, sunLight));

          // Henyey-Greenstein Silver Lining forward scattering on sun-facing translucent edges
          float rimMask = density * (1.0 - thickness * 0.76) * (0.35 + 0.65 * sunLight);
          float forwardScatter = pow(sunDot, 4.0) * 0.38 + pow(sunDot, 16.0) * 0.85 + pow(sunDot, 64.0) * 0.90;
          vec3 silverTint = mix(vec3(1.0, 0.98, 0.94), uSunGlowColor * 1.38, 0.42 + 0.48 * duskGlow);
          cloudCol += silverTint * rimMask * forwardScatter * (1.0 - uNightMix * 0.92) * 1.15;

          float alpha = clamp(density * (0.86 - uNightMix * 0.34), 0.0, 0.94);
          sky = mix(sky, cloudCol, alpha);
        }

        if (uNightMix > 0.25 && dir.y > 0.05) {
          float st = hash(floor(dir * 320.0));
          if (st > 0.9965) {
            float tw = 0.7 + 0.3 * sin(uTime * 2.5 + st * 400.0);
            sky += vec3(0.85, 0.90, 1.0) * uNightMix * tw * ((st - 0.9965) / 0.0035);
          }
        }
        float moonDist=length(dir-normalize(vec3(.265,.32,-1.0)));
        float lit=1.0-smoothstep(.0195,.0208,moonDist);
        float dark=1.0-smoothstep(.017,.0195,length(dir-normalize(vec3(.275,.328,-1.0))));
        sky+=uNightMix*(1.-uVeil)*(vec3(.86,.91,1.)*lit*(1.-dark*.93)+vec3(.22,.28,.38)*exp(-moonDist*22.0));
        sky=mix(sky,mix(uHorizonColor,uZenithColor,pow(h,.57)),uVeil*.78);
        if(uLinearTarget>.5) sky=pow(max(sky,vec3(.001)),vec3(2.15))*1.32;
        gl_FragColor=vec4(sky,1.0);
      }
    `,
  });
  mat.userData.isUpgradedSkyDome = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

function createLakeWaterMaterial() {
  const uniforms = {
    uTime:         { value: 0 },
    uSunDir:       { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
    uSkyColor:     { value: new THREE.Color(0x8ec8ea) },
    uDeepColor:    { value: new THREE.Color(0x0a3d3b) },
    uShallowColor: { value: new THREE.Color(0x3a9b7e) },
    uNightMix:     { value: 0.0 },
    uDuskMix:      { value: 0.0 },
    uRainWet:      { value: 0.0 },
    uFogColor:     { value: new THREE.Color(0xc8dcf0) },
    uFogDensity:   { value: 0.0014 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform float uNightMix;
      uniform float uDuskMix;
      uniform float uRainWet;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vFogDepth;

      float _wHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float _wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(_wHash(i + vec2(0.0, 0.0)), _wHash(i + vec2(1.0, 0.0)), u.x),
          mix(_wHash(i + vec2(0.0, 1.0)), _wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float _wFbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * _wNoise(p);
          p = p * 2.04 + vec2(13.7, 29.1);
          a *= 0.5;
        }
        return v;
      }
      uniform sampler2D uShore5;
      uniform sampler2D uMir5;
      uniform vec2 uInv5;
      uniform float uMirMix5;
      uniform vec4 uFish5[6];
      float _lakeShoreDist(vec2 xz){
        return texture2D(uShore5,(xz-vec2(528.,6.))/vec2(96.,72.)).r*22.;
      }
      // Dual-layer animated shallow-water refraction caustics
      float _caustics(vec2 wp, float t) {
        vec2 uv1 = wp * 0.58 + vec2(t * 0.24, -t * 0.17);
        vec2 uv2 = wp * 0.82 + vec2(-t * 0.19, t * 0.28);
        float n1 = _wNoise(uv1 + vec2(sin(uv1.y * 2.4 + t), cos(uv1.x * 2.2 - t)) * 0.35);
        float n2 = _wNoise(uv2 + vec2(cos(uv2.y * 2.6 - t * 1.1), sin(uv2.x * 2.5 + t * 0.9)) * 0.35);
        float c = 1.0 - abs(n1 - n2) * 2.6;
        return pow(clamp(c, 0.0, 1.0), 3.4);
      }
      // Raindrop concentric ripples on lake surface during Rain weather
      vec2 _rainRipples(vec2 wp, float t) {
        vec2 grad = vec2(0.0);
        for (int k = 0; k < 2; k++) {
          float sc = (k == 0) ? 0.55 : 0.92;
          vec2 g = wp * sc + vec2(float(k) * 14.3, float(k) * 9.1);
          vec2 cell = floor(g);
          vec2 f = fract(g);
          float rnd = _wHash(cell);
          vec2 ctr = vec2(0.2 + 0.6 * fract(rnd * 17.3), 0.2 + 0.6 * fract(rnd * 31.7));
          float phase = fract(t * (0.78 + 0.32 * rnd) + rnd);
          vec2 d = f - ctr;
          float r = length(d) + 1e-4;
          float rad = phase * 0.48;
          float ring = sin((r - rad) * 44.0) * exp(-abs(r - rad) * 16.0) * (1.0 - phase) * smoothstep(0.0, 0.08, phase);
          grad += (d / r) * ring * 0.14;
        }
        return grad;
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float shoreDist = _lakeShoreDist(xz);

        // 1) Dual-layer directional capillary wave normals + raindrop ripples
        vec2 p1 = xz * 0.65 + vec2(uTime * 0.34, uTime * 0.21);
        vec2 p2 = xz * 1.38 + vec2(-uTime * 0.42, uTime * 0.31);
        float h1x = cos(p1.x * 2.1 + sin(p1.y * 1.7) * 0.6) * 0.032;
        float h1z = sin(p1.y * 1.9 + cos(p1.x * 1.5) * 0.6) * 0.032;
        float h2x = cos((p2.x - p2.y) * 2.8) * 0.018;
        float h2z = sin((p2.x + p2.y) * 2.6) * 0.018;
        vec2 rip = (uRainWet > 0.05) ? _rainRipples(xz, uTime) * uRainWet : vec2(0.0);
        vec3 N = normalize(vec3(h1x + h2x + rip.x, 1.0, h1z + h2z + rip.y));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // 2) Physical Beer-Lambert depth absorption: shallow clear warm-jade -> deep emerald-teal
        float depthT = 1.0 - exp(-shoreDist * 0.175);
        vec3 shallowTint = mix(vec3(0.30, 0.62, 0.46), uShallowColor, 0.55);
        vec3 deepTint    = mix(vec3(0.03, 0.22, 0.24), uDeepColor, 0.65);
        // Warm sandy-pebble lakebed visible right along shallow edge (0..3.5m)
        float bedVis = exp(-shoreDist * 0.52) * (1.0 - uNightMix * 0.72);
        vec3 bedCol = vec3(0.46, 0.54, 0.38) * (0.85 + 0.15 * _wFbm(xz * 0.6));
        vec3 waterBody = mix(shallowTint, deepTint, depthT);
        waterBody = mix(waterBody, bedCol, bedVis * 0.42);
        waterBody *= mix(1.0, 0.30, uNightMix);

        // 3) Animated shallow-water solar refraction caustics
        float caustMask = exp(-shoreDist * 0.24) * (1.0 - uNightMix * 0.88) * (1.0 - uRainWet * 0.65);
        float caust = _caustics(xz + N.xz * 2.4, uTime);
        vec3 caustCol = mix(vec3(0.68, 0.96, 0.84), vec3(1.0, 0.82, 0.54), uDuskMix);
        waterBody += caustCol * caust * caustMask * 0.22;

        // 4) Octagonal Pavilion & shore-tree soft wavy reflection in water
        vec2 reflXZ = xz + N.xz * 12.0;
        float distPav = length(reflXZ - vec2(541.0, 56.0));
        float pavMask = (1.-smoothstep(6.1,11.5,distPav))*(1.-uMirMix5);
        vec3 pavReflCol = mix(vec3(0.56, 0.16, 0.11), vec3(0.92, 0.44, 0.18), uDuskMix * 0.7 + uNightMix * 0.55);
        waterBody = mix(waterBody, pavReflCol, pavMask * (0.105 + 0.06 * uDuskMix));

        // 5) Upgraded Fresnel sky + wispy cloud + crimson dusk reflection
        float ndv = max(dot(N, V), 0.0);
        float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);
        vec3 R = reflect(-V, N);
        float cloudRefl = smoothstep(0.48, 0.76, _wFbm(R.xz / (abs(R.y) + 0.18) * 0.95 + vec2(uTime * 0.02, 0.0)));
        vec3 daySkyRefl = mix(uSkyColor * uSkyColor * 0.78, vec3(0.92, 0.96, 1.0), cloudRefl * 0.45 * (1.0 - uRainWet * 0.6));
        vec3 duskSkyRefl = mix(vec3(0.94, 0.44, 0.28), vec3(1.0, 0.76, 0.48), clamp(dot(normalize(R), L) * 0.5 + 0.5, 0.0, 1.0));
        vec3 nightSkyRefl = vec3(0.009, 0.018, 0.044);
        vec3 envRefl = mix(daySkyRefl, duskSkyRefl, uDuskMix * 0.88);
        envRefl = mix(envRefl, nightSkyRefl, uNightMix);
        if (uRainWet > 0.05) envRefl = mix(envRefl, vec3(0.22, 0.31, 0.38)*(1.-.93*uNightMix), uRainWet * 0.45);

                  // View-dependent reflections of actual scene silhouettes, with capillary distortion.
        vec2 v5=gl_FragCoord.xy*uInv5;
        float shift5=.35+.65*smoothstep(0.,24.,vFogDepth);
        vec2 wet5=vec2(N.x*.18,N.z*.31)*shift5;
        vec4 image5=texture2D(uMir5,clamp(v5+wet5,.002,.998));
        float occl5=image5.a*uMirMix5;
        envRefl=mix(envRefl,image5.rgb,occl5*.97);
        waterBody*=vec3(.58,.74,.81)*(1.-occl5*.38);
        vec3 col=mix(waterBody,envRefl,clamp(.16+fresnel*.74+.13*occl5,0.,.91));
        if(vFogDepth<42.&&xz.x<570.&&xz.y>44.){
          for(int i=0;i<6;i++){
            vec4 fish=uFish5[i];
            vec2 q=xz-fish.xy+N.xz*.32;
            vec2 dir=vec2(cos(fish.z),sin(fish.z));
            vec2 loc=vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x)));
            float r=length(loc);
            if(r<1.35){
              float flick=sin(7.*uTime+fish.w)*.046;
              float tail=1.-smoothstep(.05,.075,abs(loc.y-flick)*.83+abs(loc.x+.28)*.48);
              float koi=1.-smoothstep(.68,1.,length(loc*vec2(4.2,11.8)));
              vec3 scales=mix(vec3(.82,.22,.046),vec3(.95,.79,.51),smoothstep(.27,.5,sin(32.*loc.x+fish.w*1.3)));
              col=mix(col,scales,max(koi,tail*.67)*(.8-.52*fresnel)*(1.-uNightMix*.88));
              float wake=sin(r*24.-uTime*5.2+fish.z);
              col+=vec3(.066,.084,.079)*smoothstep(.72,1.,wake)*(1.-smoothstep(.13,1.30,r))*(1.-smoothstep(-.12,.32,loc.x))*(1.-uNightMix*.8);
            }
          }
        }

        // 6) Crisp broken sunlight glitter & golden dusk shimmer path
        vec3 H = normalize(L + V);
        float specSharp = pow(max(dot(N, H), 0.0), 185.0) * (1.0 - uNightMix * 0.85) * (1.0 - uRainWet * 0.65);
        float specBroad = pow(max(dot(N, H), 0.0), 22.0) * uDuskMix * 0.36;
        vec3 sunTint = mix(vec3(1.0, 0.96, 0.84), vec3(1.0, 0.64, 0.34), uDuskMix);
        col += sunTint * (specSharp * 1.55 + specBroad);
        // Subtle raindrop ring glint on lake surface
        if (uRainWet > 0.05) {
          col += vec3(0.62, 0.72, 0.82) * clamp(length(rip) * 3.8, 0.0, 0.45) * uRainWet;
        }

        // 7) Organic lapping Shoreline Foam along embankment, pavilion island & pier
        float foamNoise = _wFbm(xz * 1.15 + vec2(uTime * 0.22, -uTime * 0.16));
        float lapWave = 0.5 + 0.5 * sin(shoreDist * 5.8 - uTime * 2.4 + foamNoise * 5.2);
        float edgeFoam = (1.0 - smoothstep(0.0, 1.35, shoreDist)) * smoothstep(0.28, 0.68, foamNoise * 0.72 + lapWave * 0.42);
        float innerRibbon = smoothstep(0.0, 0.42, shoreDist) * (1.0 - smoothstep(0.55, 1.55, shoreDist)) * smoothstep(0.62, 0.86, lapWave * foamNoise * 1.45);
        float foamAmt = clamp(edgeFoam * 0.72 + innerRibbon * 0.45, 0.0, 0.82);
        vec3 foamCol = mix(vec3(0.92, 0.97, 0.96), vec3(1.0, 0.84, 0.72), uDuskMix * 0.65);
        foamCol *= mix(1.0, 0.32, uNightMix);
        col = mix(col, foamCol, foamAmt*.32);

        // 8) Distance aerial perspective fog blend
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }
    `,
  });
  mat.userData.isUpgradedLakeWater = true;
  return mat;
}

function buildIronRailingTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = "#181d26";
  // Top & bottom horizontal iron bars + mid rail
  ctx.fillRect(0, 14, 256, 12);
  ctx.fillRect(0, 38, 256, 8);
  ctx.fillRect(0, 232, 256, 14);
  // Crisp vertical iron pickets with spearhead finials
  for (let x = 12; x < 256; x += 24) {
    ctx.fillRect(x, 14, 7, 232);
    ctx.beginPath();
    ctx.moveTo(x + 3.5, 2);
    ctx.lineTo(x + 9, 16);
    ctx.lineTo(x - 2, 16);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildChainlinkTexture() {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  // Subtle dark-green translucent tint + crisp diamond plastic-coated wire mesh
  ctx.fillStyle = "rgba(18, 68, 42, 0.14)";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#165432";
  ctx.lineWidth = 5;
  const step = 32;
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(52, 130, 82, 0.55)";
  ctx.lineWidth = 1.5;
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath(); ctx.moveTo(i - 1, 0); ctx.lineTo(i + 127, 128); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildSpeedBumpTexture() {
  const [c, ctx] = makeCanvas(256, 64);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#eab308" : "#18181b";
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(0, 26, 256, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildHedgeNoiseTexture(baseRgb, varAmt, seed) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = seededNoise(i, 1, seed) * 256;
    const y = seededNoise(i, 2, seed) * 256;
    const d = (seededNoise(i, 3, seed) - 0.5) * varAmt;
    const r = Math.max(0, Math.min(255, Math.round(baseRgb[0] + d)));
    const g = Math.max(0, Math.min(255, Math.round(baseRgb[1] + d * 1.15)));
    const b = Math.max(0, Math.min(255, Math.round(baseRgb[2] + d * 0.8)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 2.6 + (i % 3), 1.8 + (i % 2), seededNoise(i, 4, seed) * 3.14, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, 1, 1, true);
}

function buildBulletinTexture() {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(0, 0, 512, 42);
  ctx.fillStyle = "#fef3c7";
  ctx.font = "bold 22px Microsoft YaHei, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("娄底职业技术学院 · 校园文化宣传栏", 256, 29);
  const cols = ["#dbeafe", "#fef3c7", "#dcfce7", "#fce7f3"];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = cols[i];
    ctx.fillRect(16 + i * 122, 58, 110, 180);
    ctx.fillStyle = "#334155";
    ctx.fillRect(24 + i * 122, 70, 94, 14);
    ctx.fillStyle = "#64748b";
    for (let r = 0; r < 6; r++) ctx.fillRect(24 + i * 122, 96 + r * 20, 84 - (r % 2) * 18, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

// =========================================================================
// Single-Pass World-Space Interior Mapping Shader (Glass Curtain Wall & Windows)
// - Unit-box ray intersection in facade tangent space (floors, ceilings, lamps, curtains)
// - Daytime Schlick Fresnel sky & treeline environment reflection
// - Dusk/Night (18:30+) deterministic 35%-55% room lighting with varied color temperatures
// - Instant fallback to standard MeshStandardMaterial when uImEnabled == 0 (low quality)
// =========================================================================
function createInteriorMappingUniforms() {
  return {
    uImEnabled: { value: 1.0 },
    uImNight:   { value: 0.0 },
    uImSunDir:  { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
    uImSkyTop:  { value: new THREE.Color(0x3b82c4) },
    uImSkyHor:  { value: new THREE.Color(0xc4dff2) },
    uImTreeCol: { value: new THREE.Color(0x2d5e2e) },
  };
}

function applyInteriorMapping(mat, sharedUniforms, opts) {
  const isCurtain = opts && opts.curtain ? 1.0 : 0.0;
  const litRatio = (opts && typeof opts.litRatio === "number") ? opts.litRatio : 0.45;
  const glassTint = new THREE.Color((opts && opts.tintHex) || 0x1e4b6e);

  mat.customProgramCacheKey = () => "campus_interior_mapping_v1";
  mat.userData.imShared = sharedUniforms;
  mat.userData.imLocal = {
    uImCurtain: { value: isCurtain },
    uImLitRatio: { value: litRatio },
    uImGlassTint: { value: glassTint },
  };

  mat.onBeforeCompile = (shader) => {
    mat.userData.imCompiled = true;
    shader.uniforms.uImEnabled   = sharedUniforms.uImEnabled;
    shader.uniforms.uImNight     = sharedUniforms.uImNight;
    shader.uniforms.uImSunDir    = sharedUniforms.uImSunDir;
    shader.uniforms.uImSkyTop    = sharedUniforms.uImSkyTop;
    shader.uniforms.uImSkyHor    = sharedUniforms.uImSkyHor;
    shader.uniforms.uImTreeCol   = sharedUniforms.uImTreeCol;
    shader.uniforms.uImCurtain   = mat.userData.imLocal.uImCurtain;
    shader.uniforms.uCampusTime5 = sharedUniforms.uCampusTime5;
    shader.uniforms.uImLitRatio  = mat.userData.imLocal.uImLitRatio;
    shader.uniforms.uImGlassTint = mat.userData.imLocal.uImGlassTint;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vImWorldPos;
varying vec3 vImWorldNorm;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
vec4 imWp = vec4( transformed, 1.0 );
vec3 imWn = objectNormal;
#ifdef USE_INSTANCING
imWp = instanceMatrix * imWp;
imWn = mat3( instanceMatrix ) * imWn;
#endif
imWp = modelMatrix * imWp;
vImWorldPos = imWp.xyz;
vImWorldNorm = normalize( mat3( modelMatrix ) * imWn );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float uCampusTime5;
uniform float uImEnabled;
uniform float uImNight;
uniform vec3 uImSunDir;
uniform vec3 uImSkyTop;
uniform vec3 uImSkyHor;
uniform vec3 uImTreeCol;
uniform float uImCurtain;
uniform float uImLitRatio;
uniform vec3 uImGlassTint;
varying vec3 vImWorldPos;
varying vec3 vImWorldNorm;`
      )
      .replace(
        "#include <output_fragment>",
        `if ( uImEnabled > 0.5 ) {
vec3 imN = normalize( vImWorldNorm );
vec3 imV = normalize( cameraPosition - vImWorldPos );
vec3 imRay = -imV;
float imNdotV = max( dot( imN, imV ), 0.0 );
float imFresnel = mix( 0.28, 0.93, pow( 1.0 - imNdotV, 3.4 ) );

// Synthesize daytime Fresnel sky + campus treeline + sun specular reflection
vec3 imRefl = reflect( imRay, imN );
float skyT = smoothstep( -0.02, 0.58, imRefl.y );
vec3 envRefl = mix( uImSkyHor, uImSkyTop, skyT );
float treeWave = 0.05 + 0.045 * sin( imRefl.x * 14.0 + imRefl.z * 9.0 ) + 0.025 * cos( imRefl.x * 29.0 );
float treeBand = (1.0-smoothstep( treeWave - 0.03, treeWave + 0.05, imRefl.y )) * smoothstep( -0.26, -0.04, imRefl.y );
envRefl = mix( envRefl, uImTreeCol * mix( 1.05, 0.30, uImNight ), treeBand * 0.72 );
float groundBand = (1.-smoothstep( -0.35, -0.06, imRefl.y ));
envRefl = mix( envRefl, vec3( 0.42, 0.40, 0.37 ) * mix( 1.0, 0.22, uImNight ), groundBand * 0.65 );
float sunSpec = pow( max( dot( imRefl, normalize( uImSunDir ) ), 0.0 ), 42.0 ) * ( 1.0 - uImNight * 0.85 );
envRefl += vec3( 1.0, 0.94, 0.80 ) * sunSpec * 0.95;

envRefl=mix(envRefl*vec3(.48,.59,.7),envRefl*.30,uImNight);vec3 imFinal = envRefl;

if ( abs( imN.y ) < 0.88 ) {
  // Orthonormal facade tangent basis (T horizontal, B vertical up)
  vec3 imB = vec3( 0.0, 1.0, 0.0 );
  vec3 imT = normalize( cross( imB, imN ) );
  imB = normalize( cross( imN, imT ) );

  float bayW = mix( 2.65, 3.45, uImCurtain );
  float bayH = 3.60;
  float bayD = 4.60;

  bool lib6=abs(vImWorldPos.x-362.)<35.5 && abs(vImWorldPos.z+71.)<33.4;
  bool main6=abs(vImWorldPos.x-255.)<53. && abs(vImWorldPos.z-24.)<15.;
  float base6=main6?2.1:.25;
  if(lib6){bayH=vImWorldPos.y>5.4?4.25:5.4;base6=vImWorldPos.y>5.4?5.4:0.;}
  if(main6)bayH=3.85;
  float uRaw = dot( vImWorldPos, imT ) / bayW;
  float vRaw = ( vImWorldPos.y - base6 ) / bayH;
  vec2 cellId = floor( vec2( uRaw, vRaw ) );
  float depthId = floor( dot( vImWorldPos, imN ) / 4.5 );
  vec2 cellUv = fract( vec2( uRaw, vRaw ) );

  // Deterministic per-room hash seeds
  vec3 rSeed = vec3( cellId, depthId );
  float h1 = fract( sin( dot( rSeed, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 );
  float h2 = fract( sin( dot( rSeed, vec3( 269.5, 183.3, 246.1 ) ) ) * 43758.5453 );
  float h3 = fract( sin( dot( rSeed, vec3( 419.2, 371.9, 128.5 ) ) ) * 43758.5453 );

  // Unit-box ray intersection in tangent space (ro on z=-1, room spans [-1,1]^3)
  vec3 ro = vec3( cellUv * 2.0 - 1.0, -1.0 );
  vec3 rd = vec3( dot( imRay, imT ), dot( imRay, imB ), max( dot( imRay, -imN ), 0.07 ) );
  rd.y *= bayW/bayH;rd.z *= ( bayW / bayD );
  vec3 invRd = 1.0 / ( abs( rd ) + vec3( 1e-4 ) );
  float tx = ( ( rd.x >= 0.0 ? 1.0 : -1.0 ) - ro.x ) * ( rd.x >= 0.0 ? invRd.x : -invRd.x );
  float ty = ( ( rd.y >= 0.0 ? 1.0 : -1.0 ) - ro.y ) * ( rd.y >= 0.0 ? invRd.y : -invRd.y );
  float tz = ( 1.0 - ro.z ) * invRd.z;
  float tHit = min( min( tx, ty ), tz );
  vec3 hit = clamp( ro + rd * tHit, -1.0, 1.0 );

  // Shade interior surfaces: ceiling + fluorescent lamps, floor + desk bands, back/side walls
  vec3 roomCol = vec3( 0.62, 0.60, 0.56 );
  float lampEmit = 0.0;
  if ( ty <= tx && ty <= tz ) {
    if ( rd.y > 0.0 ) {
      // Ceiling with recessed fluorescent light tubes
      roomCol = vec3( 0.78, 0.77, 0.74 );
      float stripX = step( abs( hit.x ), 0.56 );
      float stripZ = step( abs( fract( hit.z * 1.35 + 0.5 ) - 0.5 ), 0.14 );
      lampEmit = stripX * stripZ;
    } else {
      // Classroom/dorm floor with subtle desk/furniture perspective bands
      float deskBand = 0.84 + 0.16 * step( 0.45, fract( hit.z * 2.2 + h3 ) );
      roomCol = vec3( 0.34, 0.31, 0.28 ) * deskBand;
    }
  } else if ( tz <= tx && tz <= ty ) {
    // Back wall with subtle dado / blackboard / bookshelf horizontal band
    float boardMask = step( -0.18, hit.y ) * step( hit.y, 0.48 ) * step( abs( hit.x ), 0.64 );
    vec3 backTint = mix( vec3( 0.68, 0.65, 0.60 ), vec3( 0.24, 0.34, 0.28 ), boardMask * step( 0.42, h3 ) );
    roomCol = backTint * ( 0.86 + 0.14 * smoothstep( -1.0, 0.4, hit.y ) );
  } else {
    // Side partition walls (slightly darker for 3D depth separation)
    roomCol = vec3( 0.52, 0.50, 0.47 ) * ( 0.85 + 0.15 * smoothstep( -1.0, 0.5, hit.y ) );
  }

  // Two parallax planes for desks and a second row of books in the library.
  float near6=1.-smoothstep(41.,80.,distance(cameraPosition,vImWorldPos));
  if(near6>.001){
    for(int j=0;j<2;j++){
      float t6=(1.45-float(j)*.97)/rd.z;
      vec2 p6=ro.xy+rd.xy*t6;
      if(t6<tHit && abs(p6.x)<.94){
        float shelf6=fract((p6.y+.98)*4.8);
        float sx6=fract((p6.x+h2)*16.);
        if(lib6 && j==0 && p6.y<.32 && abs(p6.x)<.83){
          vec3 c6=mix(vec3(.40,.155,.10),vec3(.09,.24,.27),fract(sin(floor((p6.x+h2)*16.)+h1)*348.));
          roomCol=mix(roomCol,shelf6<.12?vec3(.3,.19,.12):shelf6>.81||sx6>.82?vec3(.096,.088,.061):c6,near6);
        }
        float x6=abs(p6.x-.08*(h2-.5));
        bool desk6=x6<.79 && ((p6.y>-.61 && p6.y<-.553) || (x6>.68&&x6<.73&&p6.y<-.61));
        bool chair6=abs(x6-.41)<.18&&p6.y>-.55&&p6.y<-.37;
        if(desk6||chair6)roomCol=mix(roomCol,desk6?vec3(.29,.18,.114):vec3(.083,.145,.132),near6);
      }
    }
  }
  // Subtle interior corner ambient occlusion
  float roomAO = 1.0 - 0.34 * ( hit.x * hit.x * 0.42 + hit.y * hit.y * 0.42 + max( 0.0, hit.z ) * 0.36 );
  roomCol *= roomAO;

  // Front-plane roller blinds / side curtains (varied per room)
  float blindDrop = 0.08 + 0.24 * h2;
  float inBlind = step( 1.0 - blindDrop, cellUv.y );
  float slat = 0.88 + 0.12 * sin( cellUv.y * 120.0 );
  float sideCurtain = ( step( cellUv.x, 0.11 + 0.07 * h3 ) + step( 0.89 - 0.07 * h3, cellUv.x ) ) * step( 0.48, h2 );
  float fabricMask = clamp( inBlind * 0.72 + sideCurtain * 0.58, 0.0, 0.82 );
  vec3 fabricCol = mix( vec3( 0.76, 0.74, 0.68 ) * slat, vec3( 0.58, 0.54, 0.48 ), sideCurtain );

  // Deterministic Dusk/Night (18:30+) room lighting: 35%-55% lit with varied color temps
  float dorm5 = step(402.,vImWorldPos.x)*step(vImWorldPos.z,-20.);
  float return5 = smoothstep(18.15+h3*.65,19.4+h3*.65,uCampusTime5);
  float late5 = smoothstep(20.9+h2*.6,22.7+h2*.5,uCampusTime5);
  float isLit = 1.-smoothstep(uImLitRatio-.04,uImLitRatio+.04,h1 + (1.-return5)*.30 +late5*mix(.45,.31,dorm5)-.16*dorm5*return5);
  vec3 tempCool = vec3( 1.00, 0.95, 0.86 ); // classroom warm-white fluorescent
  vec3 tempMid  = vec3( 1.00, 0.87, 0.65 ); // neutral study lamp
  vec3 tempWarm = vec3( 1.00, 0.76, 0.44 ); // cozy dorm warm-amber
  vec3 lampCol  = ( h2 < 0.34 ) ? tempCool : ( ( h2 < 0.70 ) ? tempMid : tempWarm );

  float dayLit = mix(.14+.10*h3, .026, uImNight);
  float nightLit = isLit * uImNight * ( 1.08 + 0.42 * h3 );
  vec3 interiorRad = roomCol * ( dayLit + lampCol * nightLit * 1.25 );
  interiorRad += lampCol * lampEmit * ( 0.25 * ( 1.0 - uImNight ) + nightLit * 1.45 );
  interiorRad = mix( interiorRad, fabricCol * ( dayLit * 0.85 + lampCol * nightLit * 0.68 ), fabricMask );

  // Glass tint & Fresnel blend (daytime bright sky/tree reflection; night lets lit rooms shine)
  vec3 tintedInterior = interiorRad * mix( vec3( 0.80, 0.90, 0.98 ), vec3( 1.0, 0.98, 0.94 ), isLit * uImNight );
  float glassEdge6=min(min(cellUv.x,1.-cellUv.x),min(cellUv.y,1.-cellUv.y));
  float reflWeight = imFresnel * mix( 0.86, 0.34, isLit * uImNight );
  imFinal = mix( tintedInterior, envRefl * mix( vec3( 1.0 ), uImGlassTint * 1.45, 0.32 ), reflWeight );

  imFinal*=mix(.69,1.,smoothstep(.004,.044,glassEdge6));
  if(lib6)imFinal*=mix(vec3(.68,.83,.92),vec3(.97,.96,1.),uImNight);
  float blind8 = smoothstep(.97-.49*h3,.977-.49*h3,cellUv.y)*step(.59,h1);
  float haze8 = smoothstep(.01,.45,imRefl.y);
  vec3 glassSky8=mix(uImSkyHor,uImSkyTop,haze8);
  float pane8=.8+.2*h2;
  float ridge8=.045*sin(imRefl.x*32.+imRefl.z*17.)+.054*sin(imRefl.z*21.+imRefl.x*13.);
  float canopy8=1.-smoothstep(-.05+ridge8,.083+ridge8,imRefl.y);
  vec3 bounced8=mix(glassSky8*glassSky8*.64,uImTreeCol*uImTreeCol*.47,canopy8);
  imFinal=mix(imFinal*mix(.92,1.06,h3),bounced8*pane8,(.145+.27*imFresnel)*(1.-uImNight));
  imFinal=mix(imFinal,vec3(.29,.276,.24)*(.48+.27*h2),blind8*(1.-uImNight)*.46);
  vec2 span9=fwidth(vec2(uRaw,vRaw));
  float close9=1.-smoothstep(.028,.092,max(span9.x,span9.y));
  float slats9=smoothstep(.32,.63,fract(cellUv.y*27.+h2));
  imFinal*=1.-.14*close9*blind8*slats9;
  float lip9=(1.-smoothstep(.004,.033,1.-cellUv.y))*(1.-uImNight);
  imFinal+=vec3(.14,.12,.094)*lip9*close9;
  float distant9=smoothstep(.125,.51,max(span9.x,span9.y));
  imFinal=mix(imFinal,envRefl*.71+vec3(.123,.088,.064)*uImNight,.52*distant9);
  // Curtain wall floor-slab spandrel & hairline aluminum mullions (for glassBlue)
  if ( uImCurtain > 0.5 ) {
    vec2 aa9=clamp(.65*fwidth(vec2(uRaw,vRaw)),vec2(.002),vec2(.135));
    float spandrel=1.-smoothstep(.13-aa9.y,.13+aa9.y,cellUv.y)+smoothstep(.955-aa9.y,.955+aa9.y,cellUv.y);
    float mullion=1.-smoothstep(.026-aa9.x,.026+aa9.x,min(cellUv.x,1.-cellUv.x));
    mullion*=min(1.,.052/(aa9.x+.001));
    float frameMask = clamp( spandrel + mullion, 0.0, 1.0 );
    vec3 frameCol = mix( uImGlassTint * 0.42 + envRefl * 0.28, vec3( 0.07, 0.11, 0.16 ), mullion );
    imFinal = mix( imFinal, frameCol, frameMask );
  }
}

outgoingLight = mix( outgoingLight, imFinal, uImEnabled );
}
#include <output_fragment>`
      );
  };
  return mat;
}

async function createCampusMaterials(stage) {
  const texTerracotta = buildBrickSet([154, 47, 36], 24, [120, 92, 82], 8, 16, 1024, 11);
  const texWhite = buildStoneSet([228, 224, 216], 14, 4, 4, 1024, 21);
  const texCream = buildStoneSet([202, 190, 170], 16, 6, 8, 1024, 31);
  const texGym = buildStoneSet([226, 206, 146], 14, 4, 6, 512, 37);
  const texDarkGranite = buildStoneSet([48, 45, 43], 12, 6, 8, 512, 43);
  const texPlazaGranite = buildStoneSet([166, 161, 154], 16, 8, 8, 512, 49);
  const texRedGranite = buildStoneSet([142, 46, 38], 14, 6, 6, 512, 53);
  const texAsphalt = streetAggregate();
  await stage('surfaces', '正在绘制路面与草坪…');
  const texGrass = buildGrassLawnSet(512);
  const texTrack = buildNoiseSurface([214, 78, 54], 22, 9000, 512, 83);
  const texWood = buildWoodPlanks(512);
  const texBoulder = buildBoulderTexture();
  const texOuterGround = buildOuterCityGroundTexture();
  const texWinRoom = buildWindowRoomTexture();
  const texWinEmissive = buildWindowEmissiveTexture();
  const texContactAO = buildContactAOTexture();
  const texCanteenInt = buildCanteenInteriorTexture();
  const texSpeedDial = buildSpeedDialTexture();
  const texSkyline = buildSkylineFacadeTexture();
  const texSkylineWarm = buildSkylineFacadeVariant("#dbc7aa", "#243447", "#485d73", 521);
  const texSkylineCool = buildSkylineFacadeVariant("#96a6b8", "#182b3d", "#335473", 613);

  // Keep base repeats at 1x1 so world-metric BoxGeometry UVs control exact physical brick/stone scale!
  texWood.map.repeat.set(1, 1); texWood.bumpMap.repeat.set(1, 1);
  texSkyline.repeat.set(1, 1);

  await stage('leaves', '正在绘制树叶与花瓣…');
  const barkTex = buildBarkTexture();
  const leafTex = buildLeafClusterTexture("camphor");
  const blossomTex = buildLeafClusterTexture("cherry");
  const ginkgoLeafTex = buildLeafClusterTexture("ginkgo");
  const metaLeafTex = buildLeafClusterTexture("metasequoia");
  const petalTex = buildPetalSpriteTexture();

  const roadPuddleUniforms = {
    uRoadTime:       { value: 0.0 },
    uAxle10:{value:new THREE.Vector4()},uBeam10:{value:new THREE.Vector4()},
    uRainWet:        { value: 0.0 },
    uCloudShadowAmp: { value: 1.0 },
    uCloudCover:     { value: 0.46 },
    uSunDir:         { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
    uSunGlint:       { value: 1.0 },
  };

  function withTile(mat, tileSize, wallWeather = false, roadPuddle = false, cloudShadow = false) {
    mat.customProgramCacheKey = () => (roadPuddle ? "worlduv_puddle_" : (wallWeather ? "worlduv_ao_" : "worlduv_")) + (cloudShadow ? "cs_" : "") + tileSize.toFixed(2);
    mat.userData.tileSize=tileSize;
    mat.userData.hasWallAO = !!wallWeather;
    mat.userData.hasRoadPuddle = !!roadPuddle;
    mat.userData.hasCloudShadow = !!cloudShadow;
    mat.onBeforeCompile = (shader) => {
      if (wallWeather){mat.userData.wallAOCompiled=true;shader.uniforms.uWallRain9=roadPuddleUniforms.uRainWet;}
      if (roadPuddle) {
        mat.userData.roadPuddleCompiled = true;
        mat.userData.microGlintCompiled = true;
        shader.uniforms.uRoadTime = roadPuddleUniforms.uRoadTime;
        shader.uniforms.uAxle10=roadPuddleUniforms.uAxle10;
        shader.uniforms.uBeam10=roadPuddleUniforms.uBeam10;
        shader.uniforms.uRainWet  = roadPuddleUniforms.uRainWet;
        shader.uniforms.uSunDir   = roadPuddleUniforms.uSunDir;
        shader.uniforms.uSunGlint = roadPuddleUniforms.uSunGlint;
      }
      if (cloudShadow) {
        mat.userData.cloudShadowCompiled = true;
        shader.uniforms.uRoadTime       = roadPuddleUniforms.uRoadTime;
        shader.uniforms.uCloudShadowAmp = roadPuddleUniforms.uCloudShadowAmp;
        shader.uniforms.uCloudCover     = roadPuddleUniforms.uCloudCover;
      }
      shader.vertexShader = shader.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        #if defined(USE_UV) && defined(USE_INSTANCING)
          vec3 iScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vec3 localScaled = (position + 0.5) * iScale;
          vec3 absN = abs(normal);
          vec2 wUv = absN.x > 0.5 ? localScaled.zy : (absN.y > 0.5 ? localScaled.xz : localScaled.xy);
          vUv = wUv / ${tileSize.toFixed(2)};
        #endif`
      );
      if (wallWeather) {
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>
varying vec3 vWallWPos;
varying vec3 vWallWNorm;`
          )
          .replace(
            "#include <worldpos_vertex>",
            `#include <worldpos_vertex>
vec4 wwP = vec4( transformed, 1.0 );
vec3 wwN = objectNormal;
#ifdef USE_INSTANCING
wwP = instanceMatrix * wwP;
wwN = mat3( instanceMatrix ) * wwN;
#endif
wwP = modelMatrix * wwP;
vWallWPos = wwP.xyz;
vWallWNorm = normalize( mat3( modelMatrix ) * wwN );`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
varying vec3 vWallWPos;
uniform float uWallRain9;
varying vec3 vWallWNorm;`
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
{
vec3 wn = normalize( vWallWNorm );
// 1) World-space Ground Contact AO (0.0m -> 1.85m smooth darkening so walls sit grounded)
float baseZ = 0.0;
if ( abs( vWallWPos.x - 255.0 ) < 73.0 && abs( vWallWPos.z - 24.0 ) < 24.0 && vWallWPos.y >= 2.02 ) {
  baseZ = 2.10;
}
float hAbove = max( 0.0, vWallWPos.y - baseZ );
float groundAO = mix( 0.66, 1.0, smoothstep( 0.0, 1.85, hAbove ) );

// 2) Vertical wall parapet rain-runoff streaks & low-frequency weathering patina
float isVert = 1.0 - smoothstep( 0.45, 0.75, abs( wn.y ) );
float sCoord = vWallWPos.x * 0.37 + vWallWPos.z * 0.41;
float patina = 0.94 + 0.06 * sin( sCoord * 0.42 ) * cos( vWallWPos.y * 0.28 + sCoord * 0.19 );
float streakHash = 0.5 + 0.5 * sin( sCoord * 4.8 + sin( sCoord * 11.3 ) * 1.4 );
float ledgeBand = smoothstep( 18.0, 24.5, vWallWPos.y ) * 0.65 + ( 1.0 - smoothstep( 0.0, 0.9, mod( hAbove, 3.8 ) ) ) * 0.35;
float rainStain = 1.0 - isVert * streakHash * ledgeBand * 0.095;

float wallFactor = mix( 1.0, groundAO * patina * rainStain, isVert * 0.92 + (1.0 - isVert) * 0.25 );
float cap6=1.-smoothstep(.02,.37,mod(hAbove+.02,3.83));
float soil6=(1.-smoothstep(.14,1.25,hAbove))*isVert;
float speck6=sin(11.*sCoord+.74*sin(24.*sCoord+vWallWPos.y*.32));
float wetBand8=1.-smoothstep(.018,.23,mod(hAbove+.025,3.83));
float run8=.5+.24*cos(sCoord*3.63)+.26*cos(sCoord*10.3+speck6);
diffuseColor.rgb*=1.-isVert*(.055*wetBand8+.068*run8*run8*(1.-smoothstep(.14,1.7,mod(hAbove+.08,3.83))));
diffuseColor.rgb*=wallFactor*(1.-.085*isVert*cap6-.12*soil6);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.56,.62,.49),soil6*(.54+.34*speck6));
float splash9=(.44+.56*run8)*(1.-smoothstep(.05,2.08,hAbove));
float wet9=uWallRain9*mix(.87,.18+.39*splash9+.23*wetBand8,isVert);
diffuseColor.rgb*=mix(vec3(1.),vec3(.65,.72,.78),wet9);
// Warm reflected ground light decreases towards the upper storeys.
diffuseColor.rgb*=mix(vec3(1.064,1.012,.969),vec3(.982,1.,1.034),smoothstep(.4,13.5,hAbove));
if(abs(vWallWPos.x-362.)<35.6 && abs(vWallWPos.z+71.)<33.45){
  float row6=mod(vWallWPos.y-5.4,4.25);
  float drip6=1.-smoothstep(.02,.26,row6);
  diffuseColor.rgb*=vec3(.82,.846,.86)*(1.-.14*drip6*isVert);
}
}`
          );
      }
      if (roadPuddle) {
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>
varying vec3 vRoadWPos;`
          )
          .replace(
            "#include <worldpos_vertex>",
            `#include <worldpos_vertex>
vec4 rpP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
rpP = instanceMatrix * rpP;
#endif
rpP = modelMatrix * rpP;
vRoadWPos = rpP.xyz;`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
uniform float uRoadTime;
uniform float uRainWet;
uniform vec4 uAxle10,uBeam10;
uniform vec3 uSunDir;
uniform float uSunGlint;
varying vec3 vRoadWPos;

float _rpHash(vec2 p) {
return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float _rpNoise(vec2 p) {
vec2 i = floor(p);
vec2 f = fract(p);
vec2 u = f * f * (3.0 - 2.0 * f);
return mix(
  mix(_rpHash(i + vec2(0.0, 0.0)), _rpHash(i + vec2(1.0, 0.0)), u.x),
  mix(_rpHash(i + vec2(0.0, 1.0)), _rpHash(i + vec2(1.0, 1.0)), u.x),
  u.y
);
}
float _rpFbm(vec2 p) {
float v = 0.0, a = 0.5;
for (int i = 0; i < 3; i++) {
  v += a * _rpNoise(p);
  p = p * 2.03 + vec2(17.1, 31.7);
  a *= 0.5;
}
return v;
}
vec2 _rpRippleGrad(vec2 wp, float t) {
vec2 grad = vec2(0.0);
for (int k = 0; k < 2; k++) {
  float sc = (k == 0) ? 0.85 : 1.38;
  vec2 g = wp * sc + vec2(float(k) * 19.3, float(k) * 7.7);
  vec2 cell = floor(g);
  vec2 f = fract(g);
  float rnd = _rpHash(cell);
  vec2 center = vec2(0.22 + 0.56 * fract(rnd * 13.7), 0.22 + 0.56 * fract(rnd * 29.3));
  float phase = fract(t * (0.72 + 0.35 * rnd) + rnd);
  vec2 d = f - center;
  float r = length(d) + 1e-4;
  float radius = phase * 0.48;
  float ring = sin((r - radius) * 46.0) * exp(-abs(r - radius) * 18.0) * (1.0 - phase) * smoothstep(0.0, 0.08, phase);
  grad += (d / r) * ring * 0.24;
}
return grad;
}`
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
float _rpFbmLow = _rpFbm(vRoadWPos.xz * 0.095);
float _rpFbmMid = _rpFbm(vRoadWPos.xz * 0.28 + vec2(4.2, -7.1));
float _rpMaskRaw = _rpFbmLow * 0.70 + _rpFbmMid * 0.30;
float _out5=1.-max(step(abs(vRoadWPos.x-362.),12.)*step(abs(vRoadWPos.z+61.),23.),step(abs(vRoadWPos.x-332.),39.)*step(abs(vRoadWPos.z+205.),30.));
float _rpPuddle = smoothstep(0.45, 0.61, _rpMaskRaw) * uRainWet * _out5;
float _rpPuddleEdge = smoothstep(0.39, 0.48, _rpMaskRaw) * (1.0 - _rpPuddle) * uRainWet;
float _rpDamp = uRainWet * _out5 * (0.28 + 0.72 * _rpPuddle);
// Darken damp pavement, darkened capillary puddle rim, and deeper water mirror pools
diffuseColor.rgb *= mix(1.0, 0.56, _rpDamp * 0.85) * (1.0 - _rpPuddleEdge * 0.18);
// Subtle dry-weather micro-grain albedo variation
float _rpGrain = _rpHash(floor(vRoadWPos.xz * 26.0));
diffuseColor.rgb *= mix(0.965 + 0.07 * _rpGrain, 1.0, _rpPuddle);`
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
{
// World-space FBM roughness variation + sunny stone micro-grain specular + rainy mirror puddles
float _dryRoughVar = (_rpFbmMid - 0.5) * 0.26;
float _microSpark = smoothstep(0.84, 0.99, _rpHash(floor(vRoadWPos.xz * 30.0))) * (1.0 - uRainWet);
float _dryRough = clamp(roughnessFactor + _dryRoughVar - _microSpark * 0.28, 0.22, 0.98);
float _dampRough = clamp(mix(roughnessFactor, 0.44, uRainWet) + _dryRoughVar * 0.45, 0.24, 0.76);
roughnessFactor = mix(mix(_dryRough, _dampRough, uRainWet), 0.25, _rpPuddle);
}`
          )
          .replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
vec2 _rpRip = vec2(0.0);
if (_rpPuddle > 0.02) {
// Flatten underlying stone bump inside standing water and add animated raindrop ripple normals
_rpRip = _rpRippleGrad(vRoadWPos.xz, uRoadTime) * _rpPuddle;
vec3 _ripViewN = normalize((viewMatrix * vec4(_rpRip.x, 1.0, _rpRip.y, 0.0)).xyz);
normal = normalize(mix(normal, _ripViewN, _rpPuddle * 0.92));
}`
          )
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
if(uBeam10.w>.01){
vec2 v10=vRoadWPos.xz-uAxle10.xy;
float f10=dot(v10,uAxle10.zw);
float side10=abs(dot(v10,vec2(-uAxle10.w,uAxle10.z)));
float delta10=abs(side10-.56);
float far10=mix(15.,30.,uBeam10.y);
float cone10=1.-smoothstep(.22,1.42,delta10/(.29+max(0.,f10)*.196));
float lobe10=cone10*smoothstep(1.64,3.26,f10)*(1.-smoothstep(3.,far10,f10));
float stop10=(1.-smoothstep(.18,1.35,delta10))*smoothstep(1.58,2.05,-f10)*(1.-smoothstep(2.,4.5,-f10));
totalEmissiveRadiance+=uBeam10.w*(vec3(.89,.94,1.)*lobe10*uBeam10.x*(.19+diffuseColor.rgb*1.22)
      +vec3(.74,.023,.009)*stop10*uBeam10.z)*(.81+.41*uRainWet);
}
vec3 _vDir = normalize(vViewPosition);
if (_rpPuddle > 0.02) {
float _ndv = clamp(dot(normalize(normal), _vDir), 0.0, 1.0);
float _fres = pow(1.0 - _ndv, 2.4);
float _ripGlint = clamp(length(_rpRip) * 2.8, 0.0, 1.0);
vec3 _skyRefl = vec3(0.46, 0.56, 0.68);
totalEmissiveRadiance += _skyRefl * _rpPuddle * (.012 + .035 * _fres + .055 * _ripGlint)*(1.-.9*uDark5);
}
// Sunlit quartz/mineral Micro-Glint specular sparkle on dry asphalt & granite plaza
float _dryGlintMask = (1.0 - _rpPuddle) * uSunGlint;
if (_dryGlintMask > 0.03) {
float _camDist = length(vViewPosition);
float _distFade = 1.0 - smoothstep(12.0, 56.0, _camDist);
if (_distFade > 0.01) {
  vec2 _gCell = floor(vRoadWPos.xz * 22.0);
  float _gSeed = _rpHash(_gCell + vec2(3.7, 9.1));
  float _gSparse = smoothstep(0.88, 1., _gSeed)*.24;
  if (_gSparse > 0.01) {
    float _gx = (_rpHash(_gCell + vec2(17.3, 5.1)) - 0.5) * 0.62;
    float _gz = (_rpHash(_gCell + vec2(41.9, 13.7)) - 0.5) * 0.62;
    vec3 _facetW = normalize(vec3(_gx, 1.0, _gz));
    vec3 _facetV = normalize((viewMatrix * vec4(_facetW, 0.0)).xyz);
    vec3 _sunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
    vec3 _halfV = normalize(_vDir + _sunV);
    float _spark = pow(max(dot(_facetV, _halfV), 0.0), 36.0) * _gSparse * _distFade * _dryGlintMask;
    totalEmissiveRadiance += vec3(1.18, 1.12, 1.02) * _spark * 0.42;
  }
}
}`
          );
      }
      if (cloudShadow) {
        if (!roadPuddle) {
          shader.vertexShader = shader.vertexShader
            .replace(
              "#include <common>",
              `#include <common>
varying vec3 vRoadWPos;`
            )
            .replace(
              "#include <worldpos_vertex>",
              `#include <worldpos_vertex>
vec4 csP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
csP = instanceMatrix * csP;
#endif
csP = modelMatrix * csP;
vRoadWPos = csP.xyz;`
            );
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <common>",
            `#include <common>
uniform float uRoadTime;
varying vec3 vRoadWPos;`
          );
        }
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
uniform float uCloudShadowAmp;
uniform float uCloudCover;
float _csHash(vec2 p) {
return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float _csNoise(vec2 p) {
vec2 i = floor(p);
vec2 f = fract(p);
vec2 u = f * f * (3.0 - 2.0 * f);
return mix(
  mix(_csHash(i), _csHash(i + vec2(1.0, 0.0)), u.x),
  mix(_csHash(i + vec2(0.0, 1.0)), _csHash(i + vec2(1.0, 1.0)), u.x),
  u.y
);
}
float _csFbm(vec2 p) {
mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
float v = 0.0, a = 0.50;
for (int i = 0; i < 3; i++) {
  v += a * _csNoise(p);
  p = rot * p * 2.06 + vec2(13.1, 7.7);
  a *= 0.50;
}
return v;
}`
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
if (uCloudShadowAmp > 0.005) {
// Synchronized with skyDome cloud drift vector & coverage
vec2 _csUv = vRoadWPos.xz * 0.0042 + vec2(0.0082, 0.0036) * uRoadTime;
float _csBase = _csFbm(_csUv);
float _csBillow = _csNoise(_csUv * 2.55 - vec2(uRoadTime * 0.0032, -uRoadTime * 0.0014));
float _csField = clamp(_csBase - (1.0 - _csBillow) * 0.14 + 0.10, 0.0, 1.0);
float _csThresh = mix(0.61, 0.31, clamp(uCloudCover, 0.0, 1.0));
float _csMask = smoothstep(_csThresh, _csThresh + 0.26, _csField);
// Soft cool-tinted cloud shadow gliding across campus lawns, asphalt & plaza stone
vec3 _csTint = mix(vec3(1.0), vec3(0.71, 0.74, 0.80), _csMask * uCloudShadowAmp);
diffuseColor.rgb *= _csTint;
}`
          );
      }
    };
    return mat;
  }

  const imUniforms = createInteriorMappingUniforms();imUniforms.uCampusTime5={value:9.5};

  // === Box-Projected Local Environment Reflection for Indoor Polished Floors (+0 Draw Calls) ===
  const indoorReflUniforms = {
    uIndoorReflQuality: { value: 1.0 },
    uIndoorDayMix:      { value: 1.0 },
    uSkyTint:           { value: new THREE.Color(0x9bd0f2) },
  };

  function applyIndoorBoxReflection(mat, cfg) {
    const modeTag = cfg.mode === 0 ? "lib" : (cfg.mode === 1 ? "gym" : "hybrid");
    const prevKeyFn = Object.prototype.hasOwnProperty.call(mat, "customProgramCacheKey") ? mat.customProgramCacheKey : null;
    mat.customProgramCacheKey = () => (prevKeyFn ? prevKeyFn.call(mat) + "_" : "") + "indoor_boxrefl_" + modeTag;
    if (cfg.mode < 2) mat.envMapIntensity = 0.08; // Suppress outdoor sky PMREM inside indoor halls
    mat.userData.hasIndoorBoxRefl = true;
    mat.userData.indoorBoxMode = modeTag;
    const prevCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      if (prevCompile) prevCompile(shader, renderer);
      mat.userData.indoorBoxReflCompiled = true;
      shader.uniforms.uIndoorReflQuality = indoorReflUniforms.uIndoorReflQuality;
      shader.uniforms.uIndoorDayMix      = indoorReflUniforms.uIndoorDayMix;
      shader.uniforms.uSkyTint           = indoorReflUniforms.uSkyTint;
      shader.uniforms.uBoxMin            = { value: new THREE.Vector3(cfg.boxMin[0], cfg.boxMin[1], cfg.boxMin[2]) };
      shader.uniforms.uBoxMax            = { value: new THREE.Vector3(cfg.boxMax[0], cfg.boxMax[1], cfg.boxMax[2]) };
      shader.uniforms.uReflStrength      = { value: cfg.strength };
      shader.uniforms.uReflF0            = { value: cfg.f0 };
      shader.uniforms.uReflRough         = { value: cfg.roughSpread };
      shader.uniforms.uIndoorMode        = { value: cfg.mode };

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec3 vInWPos;
varying vec3 vInWNorm;`
        )
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
vec4 _inWp = vec4( transformed, 1.0 );
vec3 _inWn = objectNormal;
#ifdef USE_INSTANCING
_inWp = instanceMatrix * _inWp;
_inWn = mat3( instanceMatrix ) * _inWn;
#endif
_inWp = modelMatrix * _inWp;
vInWPos = _inWp.xyz;
vInWNorm = normalize( mat3( modelMatrix ) * _inWn );`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform float uIndoorReflQuality;
uniform float uIndoorDayMix;
uniform vec3 uSkyTint;
uniform vec3 uBoxMin;
uniform vec3 uBoxMax;
uniform float uReflStrength;
uniform float uReflF0;
uniform float uReflRough;
uniform float uIndoorMode;
varying vec3 vInWPos;
varying vec3 vInWNorm;

vec3 _evalIndoorBoxHit(vec3 origin, vec3 dir, float activeMode, vec3 bMin, vec3 bMax) {
vec3 r = normalize(vec3(dir.x, max(dir.y, 0.018), dir.z));
vec3 invR = 1.0 / (r + vec3(1e-5));
vec3 t0 = (bMin - origin) * invR;
vec3 t1 = (bMax - origin) * invR;
vec3 tMax = max(t0, t1);
float tHit = max(0.05, min(min(tMax.x, tMax.y), tMax.z));
vec3 hitP = origin + r * tHit;
vec3 envCol = vec3(0.0);

if (activeMode < 0.5) {
  // Mode 0: New Library 1F Marble Lobby & Reading Hall
  float isCeil = step(bMax.y - 0.14, hitP.y);
  if (isCeil > 0.5) {
    // Warm-white linear ceiling light strips at z = -61, -67, -73, -79 (x in [389, 407])
    float inLightX = smoothstep(388.5, 389.5, hitP.x) * (1.0 - smoothstep(406.5, 407.5, hitP.x));
    float inLightZRange = smoothstep(-81.0, -79.5, hitP.z) * (1.0 - smoothstep(-59.5, -58.0, hitP.z));
    float zMod = abs(mod(hitP.z + 61.0 + 3.0, 6.0) - 3.0);
    float strip = smoothstep(0.68, 0.18, zMod) * inLightX * inLightZRange;
    // Atrium dome skylight (z < -81.5): cool daylight sky / twilight hue with subtle grid
    float inAtrium = smoothstep(-80.5, -83.0, hitP.z) * smoothstep(389.0, 391.5, hitP.x) * (1.0 - smoothstep(404.5, 407.0, hitP.x));
    float mullionX = smoothstep(0.90, 0.98, abs(sin((hitP.x - 398.0) * 1.15)));
    float mullionZ = smoothstep(0.90, 0.98, abs(sin((hitP.z + 91.0) * 0.95)));
    float gridMask = 1.0 - max(mullionX, mullionZ) * 0.55;
    vec3 skyLightCol = mix(vec3(0.11, 0.17, 0.30), uSkyTint * 1.25 + vec3(0.12, 0.22, 0.34), uIndoorDayMix) * gridMask;
    vec3 ceilBase = mix(vec3(0.32, 0.29, 0.26), vec3(0.70, 0.66, 0.60), 0.45 + 0.55 * uIndoorDayMix);
    envCol = mix(ceilBase, skyLightCol, inAtrium);
    envCol += vec3(1.55, 1.38, 1.10) * strip;
  } else {
    // Wall reflection: warm wood bookshelves + tall lobby curtain windows
    float hNorm = clamp((hitP.y - bMin.y) / max(0.1, bMax.y - bMin.y), 0.0, 1.0);
    float isWin = smoothstep(0.32, 0.42, hNorm) * (1.0 - smoothstep(0.86, 0.94, hNorm));
    float winBand = smoothstep(0.35, 0.65, sin((hitP.x + hitP.z) * 0.65));
    vec3 wallBase = mix(vec3(0.42, 0.34, 0.26), vec3(0.66, 0.61, 0.53), smoothstep(0.18, 0.65, hNorm));
    vec3 winGlow = mix(vec3(0.10, 0.16, 0.28), uSkyTint * 1.15 + vec3(0.10, 0.14, 0.20), uIndoorDayMix);
    envCol = mix(wallBase, winGlow, isWin * winBand * 0.72);
  }
  // Analytic column silhouettes (x = 398 +/- 7.6, z = -63, -73, -83)
  if (uIndoorReflQuality > 0.35) {
    float colOcc = 0.0;
    for (int s = 0; s < 2; s++) {
      float cx = (s == 0) ? 390.4 : 405.6;
      float tCol = (cx - origin.x) / (r.x + (abs(r.x) < 1e-4 ? 1e-4 : 0.0));
      if (tCol > 0.2 && tCol < tHit) {
        float zAt = origin.z + r.z * tCol;
        float yAt = origin.y + r.y * tCol;
        if (yAt < 5.15) {
          float d1 = abs(zAt + 63.0);
          float d2 = abs(zAt + 73.0);
          float d3 = abs(zAt + 83.0);
          float dMin = min(d1, min(d2, d3));
          colOcc = max(colOcc, smoothstep(0.68, 0.32, dMin));
        }
      }
    }
    envCol = mix(envCol, vec3(0.36, 0.33, 0.29) * (0.65 + 0.35 * uIndoorDayMix), colOcc * 0.78);
  }
} else {
  // Mode 1: Gymnasium Indoor Hardwood Basketball Arena
  float isCeil = step(bMax.y - 0.25, hitP.y);
  if (isCeil > 0.5) {
    // Long-span arched steel roof trusses spaced every 6.5m along X
    float trussWave = abs(mod(hitP.x - 330.0 + 3.25, 6.5) - 3.25);
    float trussRib = smoothstep(0.62, 0.14, trussWave);
    // Secondary longitudinal purlins along Z
    float purlin = smoothstep(0.38, 0.08, abs(mod(hitP.z + 212.0 + 2.5, 5.0) - 2.5));
    float archShade = 1.0 - 0.35 * clamp(abs(hitP.z + 212.0) / 28.0, 0.0, 1.0);
    vec3 roofBase = vec3(0.12, 0.16, 0.24) * (0.65 + 0.35 * uIndoorDayMix) * archShade;
    vec3 steelHighlight = vec3(0.72, 0.80, 0.92) * (0.58 + 0.42 * uIndoorDayMix);
    envCol = mix(roofBase, steelHighlight, max(trussRib * 0.92, purlin * 0.48));

    // High-bay LED stadium light banks mounted along arched trusses
    float lxMod = abs(mod(hitP.x - 334.0 + 4.0, 8.0) - 4.0);
    float lzDist = min(abs(hitP.z + 201.0), min(abs(hitP.z + 212.0), abs(hitP.z + 223.0)));
    float lampPool = smoothstep(1.55, 0.24, lxMod) * smoothstep(1.65, 0.28, lzDist);
    envCol += vec3(2.05, 1.94, 1.72) * lampPool;
  } else {
    // High clerestory window ribbon (y in [7.2, 13.4]) + warm lower bleacher bounce
    float hNorm = clamp((hitP.y - bMin.y) / max(0.1, bMax.y - bMin.y), 0.0, 1.0);
    float clerestory = smoothstep(0.46, 0.54, hNorm) * (1.0 - smoothstep(0.84, 0.92, hNorm));
    float mullions = 1.0 - smoothstep(0.82, 0.95, abs(sin((hitP.x + hitP.z) * 0.85))) * 0.65;
    vec3 bleacherCol = mix(vec3(0.36, 0.24, 0.18), vec3(0.28, 0.34, 0.42), smoothstep(0.22, 0.45, hNorm));
    vec3 windowCol = mix(vec3(0.12, 0.18, 0.32), uSkyTint * 1.42 + vec3(0.14, 0.16, 0.18), uIndoorDayMix) * mullions;
    envCol = mix(bleacherCol, windowCol, clerestory);
  }
}
return envCol;
}`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
{
vec3 _inV = normalize(cameraPosition - vInWPos);
vec3 _inN = normalize(vInWNorm);
// Subtle micro-tile / hardwood plank normal variation
float _tileVar = sin(vInWPos.x * 3.14159) * cos(vInWPos.z * 3.14159);
_inN = normalize(_inN + vec3(_tileVar * 0.012, 0.0, -_tileVar * 0.012));
vec3 _inR = reflect(-_inV, _inN);

// Schlick Fresnel + dynamic view-distance attenuation
float _ndv = clamp(dot(_inN, _inV), 0.0, 1.0);
float _fres = uReflF0 + (1.0 - uReflF0) * pow(1.0 - _ndv, 3.8);
float _camDist = length(cameraPosition - vInWPos);
float _distAtten = 1.0 - smoothstep(14.0, 48.0, _camDist);

float _indoorMask = 1.0;
float _activeMode = uIndoorMode;
vec3 registeredHall = vInWPos + (vInWPos.z < -140. ? vec3(26.,0.,-7.) : vec3(36.,0.,-20.));
vec3 _bMin = uBoxMin;
vec3 _bMax = uBoxMax;
if (uIndoorMode > 1.5) {
  // Hybrid plazaGranite: activate polished marble / arena reflection ONLY inside New Library 1F or Gymnasium Arena
  float inLib = step(385.5, registeredHall.x) * step(registeredHall.x, 410.5) * step(-106.5, registeredHall.z) * step(registeredHall.z, -54.5);
  float inGym = step(329.5, registeredHall.x) * step(registeredHall.x, 386.5) * step(-243.5, registeredHall.z) * step(registeredHall.z, -180.5);
  _indoorMask = max(inLib, inGym);
  if (inGym > 0.5) {
    _activeMode = 1.0;
    _bMin = vec3(330.0, 0.0, -243.0);
    _bMax = vec3(386.0, 14.5, -181.0);
  } else {
    _activeMode = 0.0;
  }
}
if (_indoorMask > 0.01) {
  vec3 _reflCol = vec3(0.0);
  if (uIndoorReflQuality >= 0.85) {
    // High (Cinema) tier: 3-tap glossy roughness-spread Box-Projected reflection
    float sp = uReflRough;
    vec3 c0 = _evalIndoorBoxHit(registeredHall, _inR, _activeMode, _bMin, _bMax);
    vec3 c1 = _evalIndoorBoxHit(registeredHall, _inR + vec3(sp, sp * 0.35, -sp * 0.6), _activeMode, _bMin, _bMax);
    vec3 c2 = _evalIndoorBoxHit(registeredHall, _inR + vec3(-sp * 0.7, sp * 0.35, sp * 0.8), _activeMode, _bMin, _bMax);
    _reflCol = c0 * 0.50 + c1 * 0.25 + c2 * 0.25;
  } else if (uIndoorReflQuality >= 0.40) {
    // Medium (Balanced) tier: single-tap Box-Projected reflection
    _reflCol = _evalIndoorBoxHit(registeredHall, _inR, _activeMode, _bMin, _bMax);
  } else {
    // Low (Power-save) tier: lightweight analytic Fresnel sheen
    _reflCol = mix(vec3(0.32, 0.36, 0.44), vec3(0.85, 0.82, 0.76), 0.4 + 0.6 * uIndoorDayMix) * 0.65;
  }
  // Dual-channel blend: preserve floor texture albedo + additive Box-Projected reflection layer
  totalEmissiveRadiance += _reflCol * _fres * uReflStrength * (0.30 + 0.70 * _distAtten) * _indoorMask;
}
}`
        );
    };
    return mat;
  }

  // === SeedThree-Inspired Vegetation Shaders (Dome-Normal + Barré-Brisebois SSS + Wind + Layered Bark, +0 DC) ===
  const vegUniforms = {
    uVegTime:    { value: 0.0 },
    uSunDir:     { value: new THREE.Vector3(0.45, 0.72, 0.45).normalize() },
    uSunColor:   { value: new THREE.Color(0xfff6e5) },
    uVegWindAmp: { value: 1.0 },
    uVegSSS:     { value: 1.0 },
  };

  function applySeedThreeFoliage(mat, opts) {
    const crownY = (opts && typeof opts.crownY === "number") ? opts.crownY : 4.8;
    const sssTint = new THREE.Color((opts && opts.sssTint) || 0x86d44c);
    const tag = (opts && opts.tag) || "leaf";
    mat.customProgramCacheKey = () => "seedthree_foliage_v1_" + tag;
    mat.userData.vegLocal = {
      uCrownY: { value: crownY },
      uSssTint: { value: sssTint },
    };
    mat.onBeforeCompile = (shader) => {
      mat.userData.vegShaderCompiled = true;
      shader.uniforms.uVegTime    = vegUniforms.uVegTime;
      shader.uniforms.uSunDir     = vegUniforms.uSunDir;
      shader.uniforms.uSunColor   = vegUniforms.uSunColor;
      shader.uniforms.uVegWindAmp = vegUniforms.uVegWindAmp;
      shader.uniforms.uVegSSS     = vegUniforms.uVegSSS;
      shader.uniforms.uCrownY     = mat.userData.vegLocal.uCrownY;
      shader.uniforms.uSssTint    = mat.userData.vegLocal.uSssTint;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
uniform float uVegTime;
uniform float uVegWindAmp;
uniform float uCrownY;
varying vec3 vVegWPos;
varying vec3 vVegDomeN;`
        )
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
{
// Spherical dome-normal remapping from local canopy center eliminates harsh leaf-card creases
vec3 _domeDir = position - vec3(0.0, uCrownY * 0.82, 0.0) + vec3(0.0, 0.95, 0.0);
vec3 _domeN = normalize(_domeDir + vec3(0.0, 1e-4, 0.0));
objectNormal = normalize(mix(objectNormal, _domeN, 0.86));
}`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
{
vec3 _instPos = vec3(0.0);
#ifdef USE_INSTANCING
  _instPos = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
#endif
float seed6=fract(sin(dot(_instPos.xz,vec2(45.512,7.32)))*1337.);
float top6=smoothstep(2.24,7.15,position.y);
transformed.y+=top6*(seed6-.5)*1.1;
transformed.xz*=1.+vec2(1.,-.67)*top6*(seed6-.5)*.32;
float _outer = smoothstep(0.55, 3.6, length(position.xz) + max(0.0, position.y - uCrownY * 0.48));
float _wPhase = uVegTime * (1.31+seed6*.53) + _instPos.x * 0.085 + _instPos.z * 0.065;
float _flutter = sin(uVegTime * (3.1+seed6*1.3) + position.x * 2.5 + position.y * 1.9 + _instPos.x * 0.25) * 0.042;
transformed.x += (sin(_wPhase) * 0.14 + _flutter) * _outer * uVegWindAmp;
transformed.z += (cos(_wPhase * 0.84 + 1.1) * 0.10 - _flutter * 0.65) * _outer * uVegWindAmp;
transformed.y += sin(_wPhase * 1.32 + position.x) * 0.032 * _outer * uVegWindAmp;
}`
        )
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
{
vec4 _vwP = vec4(transformed, 1.0);
vec3 _vwN = objectNormal;
#ifdef USE_INSTANCING
  _vwP = instanceMatrix * _vwP;
  _vwN = mat3(instanceMatrix) * _vwN;
#endif
_vwP = modelMatrix * _vwP;
vVegWPos = _vwP.xyz;
vVegDomeN = normalize(mat3(modelMatrix) * _vwN);
}`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uVegSSS;
uniform vec3 uSssTint;
varying vec3 vVegWPos;
varying vec3 vVegDomeN;`
        )
        .replace(
          "#include <normal_fragment_begin>",
          `#include <normal_fragment_begin>
{
// Blend DoubleSide normal toward smooth world dome normal in view space (eliminates black card backs!)
vec3 _domeViewN = normalize((viewMatrix * vec4(normalize(vVegDomeN), 0.0)).xyz);
normal = normalize(mix(normal, _domeViewN, 0.82));
}`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
{
// Barré-Brisebois backlit leaf subsurface translucency (SSS)
vec3 _V = normalize(cameraPosition - vVegWPos);
vec3 _L = normalize(uSunDir);
vec3 _N = normalize(vVegDomeN);
vec3 _H = normalize(_L + _N * 0.42);
float _backDot = pow(clamp(dot(_V, -_H), 0.0, 1.0), 2.6);
float _sunUp = smoothstep(-0.03, 0.16, _L.y);
float _goldenBoost = 1.0 + (1.-smoothstep(0.08,0.46,_L.y)) * 0.92;
float _wrapLift = 0.14 + 0.67 * smoothstep(-0.25, 0.85, dot(_N, _L));
float variation6=sin(vVegWPos.x*1.75+vVegWPos.y*.81)*cos(vVegWPos.z*2.1-vVegWPos.y);
diffuseColor.rgb*=mix(vec3(.72,.82,.93),vec3(1.27,1.13,.94),.5+.5*variation6);
float crown9=smoothstep(1.85,7.9,vVegWPos.y+.72*variation6);
float edge9=pow(1.-abs(clamp(dot(_V,_N),-1.,1.)),2.);
diffuseColor.rgb*=mix(vec3(.78,.85,.94),vec3(1.12,1.073,.986),crown9);
diffuseColor.rgb+=diffuseColor.rgb*edge9*.18*_sunUp*max(0.,dot(_L,_N));
vec3 _sssCol=mix(uSssTint,diffuseColor.rgb*1.65,.69)*uSunColor;
totalEmissiveRadiance += _sssCol * (_backDot * 0.52 * _goldenBoost + _wrapLift * 0.065) * _sunUp * uVegSSS;
}`
        );
    };
    return mat;
  }

  function applySeedThreeBark(mat) {
    mat.customProgramCacheKey = () => "seedthree_bark_v1";
    mat.onBeforeCompile = (shader) => {
      mat.userData.vegShaderCompiled = true;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec3 vBarkWPos;
varying vec3 vBarkWNorm;`
        )
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
{
vec4 _bkP = vec4(transformed, 1.0);
vec3 _bkN = objectNormal;
#ifdef USE_INSTANCING
  _bkP = instanceMatrix * _bkP;
  _bkN = mat3(instanceMatrix) * _bkN;
#endif
_bkP = modelMatrix * _bkP;
vBarkWPos = _bkP.xyz;
vBarkWNorm = normalize(mat3(modelMatrix) * _bkN);
}`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec3 vBarkWPos;
varying vec3 vBarkWNorm;`
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
{
vec3 _bn = normalize(vBarkWNorm);
float _h = max(0.0, vBarkWPos.y);
// 1) Root 0..1.4m damp soil grime darkening
float _rootGrime = mix(0.56, 1.0, smoothstep(0.0, 1.4, _h));
// 2) Low-frequency bark warmth & value drift across trunks
float _drift = sin(vBarkWPos.x * 0.23 + vBarkWPos.z * 0.19) * cos(_h * 0.65 + vBarkWPos.x * 0.11);
vec3 _warmShift = mix(vec3(0.92, 0.90, 0.88), vec3(1.09, 1.03, 0.95), 0.5 + 0.5 * _drift);
diffuseColor.rgb *= _rootGrime * _warmShift;
// 3) Subtle moss on shaded north-facing / up-facing lower trunk (0..2.4m)
float _shadeFace = smoothstep(-0.15, 0.65, -_bn.z * 0.72 + _bn.y * 0.65);
float _mossNoise = 0.5 + 0.5 * sin(vBarkWPos.x * 3.1 + _h * 4.7) * cos(vBarkWPos.z * 2.9 - _h * 2.3);
float _mossMask = (1.0 - smoothstep(0.35, 2.45, _h)) * _shadeFace * smoothstep(0.38, 0.78, _mossNoise) * 0.52;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.33, 0.14), _mossMask);
}`
        );
    };
    return mat;
  }

  return {
    terracotta: withTile(new THREE.MeshStandardMaterial({
      map: texTerracotta.map, color:0xaeaa9e, bumpMap: texTerracotta.bumpMap, bumpScale: 0.016,
      roughnessMap: texTerracotta.roughnessMap, roughness: 0.82,
    }), 2.8, true, false, true),
    white: withTile(new THREE.MeshStandardMaterial({
      map: texWhite.map, bumpMap: texWhite.bumpMap, bumpScale: 0.02, roughness: 0.72,
    }), 4.2, true, false, true),
    cream: withTile(new THREE.MeshStandardMaterial({
      map: texCream.map, bumpMap: texCream.bumpMap, bumpScale: 0.025, roughness: 0.68,
    }), 4.0, true, false, true),
    skyline: withTile(new THREE.MeshStandardMaterial({
      map: texSkyline, roughness: 0.75,
    }), 24.0),
    skylineWarm: withTile(new THREE.MeshStandardMaterial({
      map: texSkylineWarm, roughness: 0.72,
    }), 24.0),
    skylineCool: withTile(new THREE.MeshStandardMaterial({
      map: texSkylineCool, roughness: 0.45, metalness: 0.18,
    }), 24.0),
    gymYellow: withTile(new THREE.MeshStandardMaterial({
      map: texGym.map, bumpMap: texGym.bumpMap, bumpScale: 0.02, roughness: 0.74,
    }), 4.6, true),
    darkGranite: withTile(new THREE.MeshStandardMaterial({
      map: texDarkGranite.map, bumpMap: texDarkGranite.bumpMap, bumpScale: 0.03, roughness: 0.62,
    }), 3.4, true, false, true),
    plazaGranite: applyIndoorBoxReflection(
      withTile(new THREE.MeshStandardMaterial({
        map: texPlazaGranite.map, bumpMap: texPlazaGranite.bumpMap, bumpScale: 0.010, roughness: 0.66,
      }), 6.0, false, true, true),
      { mode: 2, boxMin: [386, 0.0, -106], boxMax: [410, 5.25, -55], strength: 1.15, f0: 0.11, roughSpread: 0.028 }
    ),
    redGranite: withTile(new THREE.MeshStandardMaterial({
      map: texRedGranite.map, bumpMap: texRedGranite.bumpMap, bumpScale: 0.025, roughness: 0.64,
    }), 3.6),
    asphalt: withTile(new THREE.MeshStandardMaterial({
      map: texAsphalt.map, bumpMap: texAsphalt.bumpMap, bumpScale: 0.009, roughness: 0.88,
    }), 4.2, false, true, true),
    outerGround: withTile(new THREE.MeshStandardMaterial({
      map: texOuterGround, roughness: 0.94,
    }), 64.0),
    roadWhite: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }),
    roadYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe0a124, metalness: 0.84, roughness: 0.24, envMapIntensity: 1.4 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.80, roughness: 0.30, envMapIntensity: 1.2 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.42, envMapIntensity: 1.0 }),
    imUniforms,
    roadPuddleUniforms,
    indoorReflUniforms,
    vegUniforms,
    bloomMap6:blossomTex,
    glassBlue: applyInteriorMapping(new THREE.MeshStandardMaterial({ color: 0x0c2d48, metalness: 0.38, roughness: 0.09, envMapIntensity: 1.25 }), imUniforms, { curtain: true, litRatio: 0.44, tintHex: 0x164266 }),
    glassStorefront: new THREE.MeshStandardMaterial({
      color: 0x16324a, metalness: 0.22, roughness: 0.08, envMapIntensity: 1.35,
      transparent: true, opacity: 0.36,
    }),
    canteenInterior: new THREE.MeshStandardMaterial({
      map: texCanteenInt, emissive: 0xffd28a, emissiveMap: texCanteenInt, emissiveIntensity: 0.55, roughness: 0.75,
    }),
    glassWin: applyInteriorMapping(new THREE.MeshStandardMaterial({
      map: texWinRoom, color: 0x7da4c4, metalness: 0.36, roughness: 0.14, envMapIntensity: 1.2,
      emissive: 0xffc670, emissiveMap: texWinEmissive, emissiveIntensity: 0.0,
    }), imUniforms, { curtain: false, litRatio: 0.42, tintHex: 0x26547c }),
    glassLit: applyInteriorMapping(new THREE.MeshStandardMaterial({
      map: texWinRoom, color: 0x90b4d4, metalness: 0.32, roughness: 0.14, envMapIntensity: 1.2,
      emissive: 0xffcc7a, emissiveMap: texWinEmissive, emissiveIntensity: 0.0,
    }), imUniforms, { curtain: false, litRatio: 0.54, tintHex: 0x2b5d86 }),
    contactAO: new THREE.MeshBasicMaterial({
      map: texContactAO, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    }),
    speedDial: new THREE.MeshStandardMaterial({
      map: texSpeedDial, roughness: 0.25, metalness: 0.1, emissive: 0x1e293b, emissiveIntensity: 0.25,
    }),
    interiorBack: new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.92 }),
    grass: withTile(new THREE.MeshStandardMaterial({
      map: texGrass.map, bumpMap: texGrass.bumpMap, bumpScale: 0.04, roughness: 0.92,
    }), 10.0, false, false, true),
    soccerPitch: new THREE.MeshStandardMaterial({
      map: buildSoccerPitchTexture(), roughness: 0.82,
    }),
    track: withTile(new THREE.MeshStandardMaterial({
      map: texTrack.map, bumpMap: texTrack.bumpMap, bumpScale: 0.04, roughness: 0.78,
    }), 12.0),
    courtGreen: new THREE.MeshStandardMaterial({ color: 0x2fa058, roughness: 0.78 }),
    courtBball: new THREE.MeshStandardMaterial({ map: buildOutdoorCourtTexture("#b93b2a", false), roughness: 0.78 }),
    courtBballBlue: new THREE.MeshStandardMaterial({ map: buildOutdoorCourtTexture("#1d4ed8", false), roughness: 0.78 }),
    courtVball: new THREE.MeshStandardMaterial({ map: buildOutdoorCourtTexture("#1d4ed8", true), roughness: 0.78 }),
    indoorCourt: withTile(new THREE.MeshStandardMaterial({ map: texWood.map, bumpMap: texWood.bumpMap, bumpScale: 0.015, roughness: 0.36 }), 3.2),
    indoorCourtMarked: applyIndoorBoxReflection(
      new THREE.MeshStandardMaterial({ map: buildIndoorCourtTexture(), roughness: 0.24, envMapIntensity: 0.08 }),
      { mode: 1, boxMin: [330, 0.0, -243], boxMax: [386, 14.5, -181], strength: 1.28, f0: 0.095, roughSpread: 0.042 }
    ),
    boulder: new THREE.MeshStandardMaterial({ map:texBoulder,color:0xbaaa94,bumpMap: texBoulder, bumpScale: 0.09, roughness: 0.86 }),
    waterMat: createLakeWaterMaterial(),
    redRoof: new THREE.MeshStandardMaterial({ color: 0xb01b1b, roughness: 0.42, metalness: 0.25 }),
    blueRoof: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.28 }),
    membrane: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, side: THREE.DoubleSide }),
    bark: applySeedThreeBark(new THREE.MeshStandardMaterial({ map:barkTex,color:0x816c59,bumpMap:barkTex,bumpScale:.009,roughness:.92 })),
    camphorLeaf: applySeedThreeFoliage(new THREE.MeshStandardMaterial({
      map: leafTex, color: 0x3b7826, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.68, vertexColors: true,
    }), { crownY: 4.8, sssTint: 0x76d642, tag: "camphor" }),
    ginkgoLeaf: applySeedThreeFoliage(new THREE.MeshStandardMaterial({
      map: ginkgoLeafTex, color: 0x4d8a2c, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.68, vertexColors: true,
    }), { crownY: 5.5, sssTint: 0xdfd842, tag: "ginkgo" }),
    cherryLeaf: applySeedThreeFoliage(new THREE.MeshStandardMaterial({
      map: blossomTex, color: 0xf7b2c4, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.64, vertexColors: true,
    }), { crownY: 3.7, sssTint: 0xffb8a6, tag: "cherry" }),
    metasequoiaLeaf: applySeedThreeFoliage(new THREE.MeshStandardMaterial({
      map: metaLeafTex, color: 0x3f7d32, alphaTest: 0.30, side: THREE.DoubleSide, roughness: 0.70, vertexColors: true,
    }), { crownY: 5.8, sssTint: 0x98cf4a, tag: "meta" }),
    shrubGreen: new THREE.MeshStandardMaterial({
      map: leafTex, color: 0x2f6b24, alphaTest: 0.40, side: THREE.DoubleSide, roughness: 0.85,
    }),
    shrubRed: new THREE.MeshStandardMaterial({
      map: leafTex, color: 0x6b2232, alphaTest: 0.40, side: THREE.DoubleSide, roughness: 0.84,
    }),
    lampBulb: new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffc46b, emissiveIntensity: 0.0 }),
    woodFloor: applyIndoorBoxReflection(
      withTile(new THREE.MeshStandardMaterial({ map: texWood.map, bumpMap: texWood.bumpMap, bumpScale: 0.012, roughness: 0.34 }), 3.2),
      { mode: 0, boxMin: [386, 0.0, -106], boxMax: [410, 5.25, -55], strength: 0.78, f0: 0.06, roughSpread: 0.052 }
    ),
    interiorWall: withTile(new THREE.MeshStandardMaterial({ map: texWhite.map, roughness: 0.78 }), 4.0),
    chairFabric: new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.82 }),
    deskWood: new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.52 }),
    petalSprite: petalTex,
    osmanthusLeaf: new THREE.MeshStandardMaterial({
      map: leafTex, color: 0x3b7a2c, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.66, vertexColors: true,
    }),
    bgForestLeaf: new THREE.MeshStandardMaterial({
      map: leafTex, color: 0x2c592b, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.82,
    }),
    hedgeHolly: withTile(new THREE.MeshStandardMaterial({
      map: buildHedgeNoiseTexture([34, 86, 38], 38, 931), roughness: 0.88,
    }), 1.8),
    hedgeLoropetalum: withTile(new THREE.MeshStandardMaterial({
      map: buildHedgeNoiseTexture([106, 34, 58], 36, 947), roughness: 0.86,
    }), 1.8),
    mulchSoil: new THREE.MeshStandardMaterial({ color: 0x3d2e22, roughness: 0.96 }),
    ironFencePanel: new THREE.MeshStandardMaterial({ map: buildIronRailingTexture(), forceSinglePass:true, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.65 }),
    fenceGreenMetal: new THREE.MeshStandardMaterial({ color: 0x144a2c, roughness: 0.45, metalness: 0.35 }),
    chainlinkFence: withTile(new THREE.MeshStandardMaterial({
      map: buildChainlinkTexture(), forceSinglePass:true, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, roughness: 0.55,
    }), 1.15),
    speedBump: new THREE.MeshStandardMaterial({ map: buildSpeedBumpTexture(), roughness: 0.72 }),
    signBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.34, metalness: 0.12 }),
    bulletinBoard: new THREE.MeshStandardMaterial({ map: buildBulletinTexture(), roughness: 0.42 }),
    trashGreen: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 }),
    trashRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 }),
    trashGray: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.60 }),
    floodlightLed: new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfff5d6, emissiveIntensity: 0.35, roughness: 0.25 }),
  };
}

export {
  createCampusMaterials,
  createSkyDome,
  createEnvPanoramaTexture,
};
