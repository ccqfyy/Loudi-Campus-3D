import * as THREE from 'three';

export function seededNoise(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function makeCanvas(w, h) {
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

// Only for newly generated, opaque scalar maps. Three samples height from R
// and roughness from G. Never pack a bump map that doubles as a color texture.
export function packSurfaceMaps(maps, isWebGL2) {
  if (!isWebGL2) return maps;

  const { bumpMap, roughnessMap } = maps;
  const { width, height } = bumpMap.image;
  const channels = roughnessMap ? 2 : 1;
  const data = new Uint8Array(width * height * channels);
  function copyChannel(texture, channel) {
    const ctx = texture.image.getContext('2d');
    const pixels = ctx.getImageData(0, 0, width, height).data;
    // Canvas rows start at the top. Do the flip during packing so WebGL can
    // upload the typed array directly, with DataTexture's default flipY=false.
    for (let y = 0; y < height; y++) {
      const row = texture.flipY ? height - 1 - y : y;
      let i = row * width * 4 + channel;
      let j = y * width * channels + channel;
      for (let x = 0; x < width; x++, i += 4, j += channels) data[j] = pixels[i];
    }
  }
  try {
    copyChannel(bumpMap, 0);
    if (roughnessMap) copyChannel(roughnessMap, 1);
  } catch (error) {
    // A browser may deny canvas pixel access. Keep both original maps intact.
    if (error.name === 'SecurityError') return maps;
    throw error;
  }

  const texture = new THREE.DataTexture(data, width, height, roughnessMap ? THREE.RGFormat : THREE.RedFormat);
  texture.generateMipmaps = bumpMap.generateMipmaps;
  texture.minFilter = bumpMap.minFilter;
  texture.magFilter = bumpMap.magFilter;
  texture.wrapS = bumpMap.wrapS;
  texture.wrapT = bumpMap.wrapT;
  texture.repeat.copy(bumpMap.repeat);
  texture.anisotropy = bumpMap.anisotropy;
  texture.needsUpdate = true;

  // Release scratch surfaces before the next material is drawn. The packed
  // bytes stay available for re-upload when the WebGL context is restored.
  bumpMap.image.width = 0;
  maps.bumpMap = texture;
  if (roughnessMap) {
    roughnessMap.image.width = 0;
    maps.roughnessMap = texture;
  }
  return maps;
}

export function buildBrickSet(baseRGB, varAmp, mortarRGB, cols, rows, size = 512, seed = 11) {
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

export function buildStoneSet(baseRGB, amp, gridCols, gridRows, size = 512, seed = 31) {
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
export function streetAggregate(){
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

export function buildNoiseSurface(baseRGB, amp, count = 9000, size = 512, seed = 55) {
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

export function buildGrassLawnSet(size = 512) {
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

export function buildWoodPlanks(size = 512) {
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

export function buildSoccerPitchTexture() {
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

export function buildIndoorCourtTexture() {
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

export function buildOutdoorCourtTexture(accentHex, isVolleyball = false) {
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

export function buildBarkTexture(){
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
export function buildLeafClusterTexture(kind='camphor'){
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

export function buildPetalSpriteTexture() {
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

export function buildBoulderTexture() {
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

export function buildOuterCityGroundTexture() {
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

export function buildWindowRoomTexture() {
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

export function buildWindowEmissiveTexture() {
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

export function buildContactAOTexture() {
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

export function buildCanteenInteriorTexture() {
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

export function buildSpeedDialTexture() {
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

export function buildIronRailingTexture() {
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

export function buildChainlinkTexture() {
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

export function buildSpeedBumpTexture() {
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

export function buildHedgeNoiseTexture(baseRgb, varAmt, seed) {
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

export function buildBulletinTexture() {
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
