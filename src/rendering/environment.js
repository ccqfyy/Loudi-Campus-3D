import * as THREE from 'three';
import { makeCanvas, seededNoise } from './textures.js';

export function createEnvPanoramaTexture(zenithHex, horizonHex, sunGlowHex, groundHex, sunDir, nightMix) {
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

export function createSkyDome() {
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

export function createLakeWaterMaterial() {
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
