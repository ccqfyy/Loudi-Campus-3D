import * as THREE from 'three';

export function createPostFx(runtime) {
  const postFx = (() => {
    const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // Single fullscreen triangle (3 verts, 0 index buffer overhead)
    const triGeo = new THREE.BufferGeometry();
    triGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    triGeo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

    const passVert = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `;

    // Pass 1 (Half-Res): Threshold Bright-Extract + Horizontal 9-tap Separable Gaussian Blur
    const bloomHMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tScene: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) },
        uThreshold: { value: 0.86 },
        uKnee: { value: 0.16 },
      },
      vertexShader: passVert,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform vec2 uTexel;
        uniform float uThreshold;
        uniform float uKnee;
        varying vec2 vUv;
        vec3 extractBright(vec3 c) {
          float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float maxC = max(c.r, max(c.g, c.b));
          float sat = (maxC - min(c.r, min(c.g, c.b))) / (maxC + 1e-4);
          float effLuma = luma + sat * 0.14;
          float soft = clamp(effLuma - uThreshold + uKnee, 0.0, 2.0 * uKnee);
          soft = (soft * soft) / (4.0 * uKnee + 1e-5);
          float contrib = max(soft, effLuma - uThreshold) / max(effLuma, 1e-4);
          return c * max(0.0, contrib);
        }
        void main() {
          float w[5];
          w[0] = 0.227027; w[1] = 0.1945946; w[2] = 0.1216216; w[3] = 0.054054; w[4] = 0.016216;
          vec3 sum = extractBright(texture2D(tScene, vUv).rgb) * w[0];
          for (int i = 1; i < 5; i++) {
            vec2 off = vec2(uTexel.x * float(i) * 1.45, 0.0);
            sum += extractBright(texture2D(tScene, vUv + off).rgb) * w[i];
            sum += extractBright(texture2D(tScene, vUv - off).rgb) * w[i];
          }
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
    });

    // Pass 2 (Half-Res): Vertical 9-tap Separable Gaussian Blur
    const bloomVMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tBloomH: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) },
      },
      vertexShader: passVert,
      fragmentShader: `
        uniform sampler2D tBloomH;
        uniform vec2 uTexel;
        varying vec2 vUv;
        void main() {
          float w[5];
          w[0] = 0.227027; w[1] = 0.1945946; w[2] = 0.1216216; w[3] = 0.054054; w[4] = 0.016216;
          vec3 sum = texture2D(tBloomH, vUv).rgb * w[0];
          for (int i = 1; i < 5; i++) {
            vec2 off = vec2(0.0, uTexel.y * float(i) * 1.45);
            sum += texture2D(tBloomH, vUv + off).rgb * w[i];
            sum += texture2D(tBloomH, vUv - off).rgb * w[i];
          }
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
    });

    // Pass 3 (Half-Res): 8-Tap Per-Pixel Rotated Depth SSAO (Reconstructed ViewPos + dFdx/dFdy Normal)
    const ssaoMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      extensions: { derivatives: true },
      uniforms: {
        tDepth: { value: null },
        uDepthSize: { value: new THREE.Vector2() },
        uCamNear: { value: 0.22 },
        uCamFar: { value: 2400.0 },
        uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(54 * 0.5)) },
        uAspect: { value: 16 / 9 },
      },
      vertexShader: passVert,
      fragmentShader: `
        // Preserve depth resolution on mobile GPUs with lowp default samplers.
        uniform highp sampler2D tDepth;
        uniform vec2 uDepthSize;
        uniform float uCamNear;
        uniform float uCamFar;
        uniform float uTanHalfFov;
        uniform float uAspect;
        varying vec2 vUv;

        float linearizeDepth(float d) {
          return uCamNear / ((1.0 - d) + d * (uCamNear / uCamFar));
        }

        // Half-resolution fragment centers can land on boundaries between depth
        // texels. Reconstruct each point at the center of the sampled texel.
        vec2 depthUv(vec2 uv) {
          vec2 pixel = clamp(floor(uv * uDepthSize), vec2(0.0), uDepthSize - 1.0);
          return (pixel + 0.5) / uDepthSize;
        }

        vec3 viewPosFromUv(vec2 uv, float linZ) {
          vec2 ndc = uv * 2.0 - 1.0;
          return vec3(ndc.x * uAspect * uTanHalfFov * linZ, ndc.y * uTanHalfFov * linZ, -linZ);
        }

        float evalTap(vec2 offset, mat2 rot, vec2 uvRad, vec3 pos, vec3 nrm, float worldRad, float bias) {
          vec2 sUv = depthUv(vUv + (rot * offset) * uvRad);
          float sLinZ = linearizeDepth(texture2D(tDepth, sUv).r);
          vec3 sPos = viewPosFromUv(sUv, sLinZ);
          vec3 v = sPos - pos;
          float dist = length(v);
          float ndotv = dot(nrm, v / max(dist, 1e-4));
          float rangeCheck = 1.0 - smoothstep(worldRad * 0.32, worldRad * 1.85, dist);
          return max(0.0, ndotv - bias) * rangeCheck / (1.0 + dist * dist * 0.20);
        }

        void main() {
          vec2 centerUv = depthUv(vUv);
          float rawD = texture2D(tDepth, centerUv).r;
          float linZ = linearizeDepth(rawD);
          vec3 pos = viewPosFromUv(centerUv, linZ);
          // Take derivatives before any neighboring fragment can exit.
          vec3 dPdx = dFdx(pos);
          vec3 dPdy = dFdy(pos);
          vec3 nrm = cross(dPdx, dPdy);
          float nLen = length(nrm);
          if (rawD >= 0.9998 || linZ > 150.0 || nLen < 1e-6) {
            gl_FragColor = vec4(1.0, clamp(linZ / 200.0, 0.0, 1.0), 0.0, 1.0);
            return;
          }
          nrm /= nLen;

          // Per-pixel Interleaved Gradient Noise rotation to break banding
          float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float ang = ign * 6.2831853;
          float ca = cos(ang), sa = sin(ang);
          mat2 rot = mat2(ca, -sa, sa, ca);

          // Adaptive world radius (tight indoors/closeups, wider on building colonnades/stairs)
          float worldRad = clamp(0.68 + linZ * 0.016, 0.68, 2.35);
          vec2 uvRad = vec2(
            worldRad / max(0.2, linZ * uTanHalfFov * uAspect),
            worldRad / max(0.2, linZ * uTanHalfFov)
          ) * 0.5;
          uvRad = min(uvRad, vec2(0.048));
          float bias = 0.14 + linZ * 0.0012;

          // 8-tap Poisson-spiral rotated disk (GLSL ES 1.00 & WebGL2 safe)
          float occ = 0.0;
          occ += evalTap(vec2( 0.247,  0.142), rot, uvRad, pos, nrm, worldRad, bias);
          occ += evalTap(vec2(-0.341,  0.295), rot, uvRad, pos, nrm, worldRad, bias);
          occ += evalTap(vec2( 0.118, -0.548), rot, uvRad, pos, nrm, worldRad, bias);
          occ += evalTap(vec2(-0.628, -0.214), rot, uvRad, pos, nrm, worldRad, bias);
          occ += evalTap(vec2( 0.724,  0.312), rot, uvRad, pos, nrm, worldRad, bias);
          occ += evalTap(vec2(-0.215,  0.812), rot, uvRad, pos, nrm, worldRad, bias);
          occ += evalTap(vec2( 0.582, -0.714), rot, uvRad, pos, nrm, worldRad, bias);
          occ += evalTap(vec2(-0.842,  0.468), rot, uvRad, pos, nrm, worldRad, bias);

          float ao = clamp(1.0 - (occ / 8.0) * 2.25, 0.28, 1.0);
          // Smooth far-distance fade so distant lake, hills, and aerial fog stay clean
          float distFade = 1.0 - smoothstep(62.0, 142.0, linZ);
          ao = mix(1.0, ao, distFade);

          gl_FragColor = vec4(ao, clamp(linZ / 200.0, 0.0, 1.0), 0.0, 1.0);
        }
      `,
    });

    // Pass 4 (Half-Res): Edge-Preserving Depth-Aware Bilateral Blur (3x3 kernel)
    const ssaoBlurMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tAO: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) },
      },
      vertexShader: passVert,
      fragmentShader: `
        uniform sampler2D tAO;
        uniform vec2 uTexel;
        varying vec2 vUv;

        void main() {
          vec2 center = texture2D(tAO, vUv).rg;
          float cAO = center.r;
          float cD  = center.g;
          float sumAO = cAO * 0.22;
          float sumW  = 0.22;

          for (int ix = -1; ix <= 1; ix++) {
            for (int iy = -1; iy <= 1; iy++) {
              if (ix == 0 && iy == 0) continue;
              vec2 off = vec2(float(ix), float(iy)) * uTexel * 1.5;
              vec2 s = texture2D(tAO, clamp(vUv + off, vec2(0.001), vec2(0.999))).rg;
              float dDiff = abs(s.g - cD);
              float spatialW = (ix == 0 || iy == 0) ? 0.12 : 0.075;
              float depthW = exp(-dDiff * 90.0);
              float w = spatialW * depthW;
              sumAO += s.r * w;
              sumW  += w;
            }
          }
          gl_FragColor = vec4(sumAO / max(sumW, 1e-4), cD, 0.0, 1.0);
        }
      `,
    });

    // Pass 5 (Full-Res Composite): Half-Res SSAO + HDR Additive Bloom + Unified ACESFilmic Tone Mapping + Filmic Grading + Vignette + Dithering
    const compMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        tAO: { value: null },
        uAoStrength: { value: 0.78 },
        uBloomStrength: { value: 0.42 },
        uVignette: { value: 0.115 },
        uWarmth: { value: 1.0 },
        uHdrLinear: { value: 0.0 },
        uExposure: { value: 1.08 },
        uMotionBlur: { value: 0.0 },
      },
      vertexShader: passVert,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform sampler2D tBloom;
        uniform sampler2D tAO;
        uniform float uAoStrength;
        uniform float uBloomStrength;
        uniform float uVignette;
        uniform float uWarmth;
        uniform float uHdrLinear;
        uniform float uExposure;
        uniform float uMotionBlur;
        varying vec2 vUv;

        // Narkowicz / Three.js RRT+ODT ACESFilmic Tone Mapping curve for Linear HDR pipeline
        vec3 acesFilmicToneMap(vec3 x) {
          x *= 0.6;
          const float a = 2.51;
          const float b = 0.03;
          const float c = 2.43;
          const float d = 0.59;
          const float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        void main() {
          vec3 base = texture2D(tScene, vUv).rgb;
          // Speed-driven subtle edge Radial Motion Blur (high tier only; center stays tack-sharp)
          if (uMotionBlur > 0.002) {
            vec2 rDir = vUv - vec2(0.5, 0.48);
            float rDist = length(rDir);
            float edgeMask = smoothstep(0.28, 0.88, rDist);
            float bAmt = uMotionBlur * edgeMask * 0.013;
            if (bAmt > 0.0002) {
              vec2 stepUv = rDir * bAmt;
              vec3 s0 = clamp(base, vec3(0.0), vec3(16.0));
              vec3 s1 = clamp(texture2D(tScene, clamp(vUv - stepUv * 0.45, 0.004, 0.996)).rgb, vec3(0.0), vec3(16.0));
              vec3 s2 = clamp(texture2D(tScene, clamp(vUv - stepUv * 0.95, 0.004, 0.996)).rgb, vec3(0.0), vec3(16.0));
              vec3 s3 = clamp(texture2D(tScene, clamp(vUv - stepUv * 1.50, 0.004, 0.996)).rgb, vec3(0.0), vec3(16.0));
              vec3 s4 = clamp(texture2D(tScene, clamp(vUv - stepUv * 2.10, 0.004, 0.996)).rgb, vec3(0.0), vec3(16.0));
              base = s0 * 0.34 + s1 * 0.24 + s2 * 0.19 + s3 * 0.14 + s4 * 0.09;
            }
          }
          float ao = texture2D(tAO, vUv).r;
          // Apply subtle cool-neutral crevice AO before additive HDR bloom so lights/windows stay luminous
          vec3 aoTint = mix(vec3(0.92, 0.95, 1.02) * ao, vec3(1.0), 1.0 - uAoStrength);
          vec3 bloom = texture2D(tBloom, vUv).rgb;
          vec3 col = base * mix(vec3(1.0), aoTint, 1.0 - smoothstep(0.88, 1.0, ao)) + bloom * uBloomStrength;

          if (uHdrLinear > 0.5) {
            // Unified HDR Exposure -> ACESFilmic Tone Mapping -> Linear-to-sRGB
            col = acesFilmicToneMap(max(col, vec3(0.0)) * uExposure);
            col = pow(col, vec3(1.0 / 2.2));
          }

          // Filmic Color Grading: warm sunlit/golden highlights + subtle cool shadows
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          vec3 shadowTint = mix(vec3(0.955, 0.985, 1.045), vec3(0.935, 0.975, 1.06), 0.35);
          vec3 hiTint = mix(vec3(1.032, 1.002, 0.948), vec3(1.065, 1.005, 0.915), clamp(uWarmth - 1.0, 0.0, 1.0));
          col *= mix(shadowTint, hiTint, smoothstep(0.16, 0.84, luma));

          // Subtle Filmic S-curve contrast + soft highlight shoulder rolloff (LDR fallback safety)
          vec3 sc = col * col * (3.0 - 2.0 * col);
          col = mix(col, sc, uHdrLinear > 0.5 ? 0.08 : 0.14);
          if (uHdrLinear < 0.5) {
            col = col / (1.0 + max(vec3(0.0), col - 0.90) * 0.48);
          }

          // Cinema Vignette (soft radial edge framing)
          vec2 p = vUv * 2.0 - 1.0;
          float vig = 1.0 - smoothstep(0.56, 1.52, dot(p, p)) * uVignette;
          col *= vig;

          // Interleaved Gradient Noise Anti-Banding Dithering (±0.5 / 255)
          float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          col += (ign - 0.5) / 255.0;

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });

    const postScene = new THREE.Scene();
    // Directional edge filter on display-referred colour. The centre tap remains
    // intact on smooth areas. Limit sharpening to low-contrast texture detail.
    let edgeRT=null;
    const edgeMat=new THREE.ShaderMaterial({
      depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{src:{value:null},px:{value:new THREE.Vector2()}},vertexShader:passVert,
      fragmentShader:`
        varying vec2 vUv;
        uniform sampler2D src;
        uniform vec2 px;
        float y8(vec3 c){return dot(c,vec3(.299,.587,.114));}
        vec3 pick8(vec2 d){return texture2D(src,vUv+d*px).rgb;}
        void main(){
          vec3 c=pick8(vec2(0.));
          vec3 nw=pick8(vec2(-1.,1.)),ne=pick8(vec2(1.)),sw=pick8(vec2(-1.)),se=pick8(vec2(1.,-1.));
          float y=y8(c),a=y8(nw),b=y8(ne),d=y8(sw),e=y8(se);
          float l=min(y,min(min(a,b),min(d,e))),h=max(y,max(max(a,b),max(d,e)));
          float contrast=h-l;
          vec3 result=c;
          if(contrast>max(.045,h*.105)){
            vec2 dir=vec2((d+e)-(a+b),(a+d)-(b+e));
            float reduce=max((a+b+d+e)*.025,.014);
            dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),-5.,5.);
            vec3 inner=(pick8(-dir/6.)+pick8(dir/6.))*.5;
            vec3 wide=inner*.5+(pick8(-dir*.5)+pick8(dir*.5))*.25;
            vec3 edge=(y8(wide)<l||y8(wide)>h)?inner:wide;
            float isolated=smoothstep(.08,.45,abs(y-(a+b+d+e)*.25));
            vec3 small=(pick8(vec2(.52,0.))+pick8(vec2(-.52,0.))+pick8(vec2(0.,.52))+pick8(vec2(0.,-.52)))*.25;
            result=mix(c,mix(edge,small,.54*isolated),.89);
          }else{
            result+=clamp(c-(nw+ne+sw+se)*.25,vec3(-.04),vec3(.04))*.14;
          }
          gl_FragColor=vec4(result,1.);
        }`
    });
    const quad = new THREE.Mesh(triGeo, compMat);
    quad.frustumCulled = false;
    postScene.add(quad);

    let sceneRT = null, bloomRTA = null, bloomRTB = null, aoRTA = null, aoRTB = null;
    let curW = 0, curH = 0;
    const isHdrFloat = Boolean(
      runtime.renderer.capabilities.isWebGL2 &&
      (runtime.renderer.extensions.get("EXT_color_buffer_float") || runtime.renderer.extensions.get("EXT_color_buffer_half_float"))
    );
    // The blur reads occlusion and depth. The final pass only reads occlusion.
    const compactAO = runtime.renderer.capabilities.isWebGL2 &&
      (!isHdrFloat || runtime.renderer.extensions.has("EXT_color_buffer_float"));
    const rtType = isHdrFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const supportsDepthTex = runtime.renderer.capabilities.isWebGL2 || Boolean(runtime.renderer.extensions && runtime.renderer.extensions.get("WEBGL_depth_texture"));

    function disposeRTs() {
      if (sceneRT)  {
        if (sceneRT.depthTexture) { sceneRT.depthTexture.dispose(); sceneRT.depthTexture = null; }
        sceneRT.dispose(); sceneRT = null;
      }
      if (bloomRTA) { bloomRTA.dispose(); bloomRTA = null; }
      if (bloomRTB) { bloomRTB.dispose(); bloomRTB = null; }
      if (aoRTA)    { aoRTA.dispose();    aoRTA = null; }
      if (aoRTB)    { aoRTB.dispose();    aoRTB = null; }
      edgeRT?.dispose();edgeRT=null;
      curW = 0; curH = 0;
    }

    function ensureRTs(w, h) {
      w = Math.max(2, Math.floor(w));
      h = Math.max(2, Math.floor(h));
      if (sceneRT && curW === w && curH === h) return;
      disposeRTs();
      const bw = Math.max(2, Math.floor(w * 0.5));
      const bh = Math.max(2, Math.floor(h * 0.5));
      const depthTex = supportsDepthTex ? new THREE.DepthTexture(w, h) : null;
      if (depthTex) {
        depthTex.format = THREE.DepthFormat;
        depthTex.type = runtime.renderer.capabilities.isWebGL2 ? THREE.UnsignedIntType : THREE.UnsignedShortType;
        depthTex.minFilter = THREE.NearestFilter;
        depthTex.magFilter = THREE.NearestFilter;
      }
      sceneRT = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, type: rtType,
        encoding: isHdrFloat ? THREE.LinearEncoding : THREE.sRGBEncoding,
        depthBuffer: true, stencilBuffer: false,
        depthTexture: depthTex,
      });
      const halfOpts = {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, type: rtType,
        encoding: THREE.LinearEncoding, depthBuffer: false, stencilBuffer: false,
      };
      bloomRTA = new THREE.WebGLRenderTarget(bw, bh, halfOpts);
      bloomRTB = new THREE.WebGLRenderTarget(bw, bh, halfOpts);
      aoRTA = new THREE.WebGLRenderTarget(bw, bh, compactAO ? {...halfOpts, format: THREE.RGFormat} : halfOpts);
      aoRTB = new THREE.WebGLRenderTarget(bw, bh, compactAO ? {...halfOpts, format: THREE.RedFormat} : halfOpts);
      edgeRT=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,stencilBuffer:false});
      edgeMat.uniforms.px.value.set(1/w,1/h);
      curW = w; curH = h;
      bloomHMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
      bloomVMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
      ssaoMat.uniforms.uDepthSize.value.set(w, h);
      ssaoBlurMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
    }

    function render(sc, cam, forceW, forceH) {
      runtime.clearWater5.render(cam);
      const enabled = (runtime.filmTier(runtime.currentQuality));
      runtime.skyDome.uniforms.uLinearTarget.value=enabled&&isHdrFloat?1:0;
      if (!enabled) {
        if (sceneRT) disposeRTs();
        runtime.renderer.setRenderTarget(null);
        runtime.renderer.render(sc, cam);
        runtime.lastMainSceneDrawCalls = runtime.renderer.info.render.calls;
        runtime.lastMainSceneTriangles = runtime.renderer.info.render.triangles;
        return;
      }
      const dpr = runtime.renderer.getPixelRatio();
      const targetW = forceW ? forceW : Math.floor(runtime.renderer.domElement.width || (window.innerWidth * dpr));
      const targetH = forceH ? forceH : Math.floor(runtime.renderer.domElement.height || (window.innerHeight * dpr));
      ensureRTs(targetW, targetH);

      // Smoothly tune HDR Bloom, Exposure & SSAO across continuous physical time-of-day
      const isNight = (runtime.currentHour >= 19.2 || runtime.currentHour < 6.8);
      const isBlueHour = (runtime.currentHour >= 18.55 && runtime.currentHour < 19.6);
      const isGolden = ((runtime.currentHour >= 16.8 && runtime.currentHour < 18.85) || (runtime.currentHour >= 7.0 && runtime.currentHour <= 8.6));
      if (isHdrFloat) {
        bloomHMat.uniforms.uThreshold.value = isNight ? 0.82 : (isBlueHour ? 0.86 : (isGolden ? 0.94 : 1.08));
        compMat.uniforms.uBloomStrength.value = isNight ? 0.56 : (isBlueHour ? 0.50 : (isGolden ? 0.295 : 0.165));
        compMat.uniforms.uHdrLinear.value = 1.0;
        compMat.uniforms.uExposure.value = runtime.renderer.toneMappingExposure || 1.08;
      } else {
        bloomHMat.uniforms.uThreshold.value = isNight ? 0.68 : (isGolden ? 0.78 : 0.88);
        compMat.uniforms.uBloomStrength.value = isNight ? 0.64 : (isGolden ? 0.48 : 0.30);
        compMat.uniforms.uHdrLinear.value = 0.0;
      }
      compMat.uniforms.uWarmth.value = isGolden ? 1.62 : (isBlueHour ? 0.96 : (isNight ? 1.12 : 1.0));
      compMat.uniforms.uAoStrength.value = supportsDepthTex ? (isNight ? 0.58 : (isGolden ? 0.74 : 0.84)) : 0.0;
      compMat.uniforms.uMotionBlur.value = forceW ? 0.0 : (typeof runtime.rideMotionBlur !== "undefined" ? runtime.rideMotionBlur : 0.0);

      // 1) Render main 3D scene to sceneRT (true unclamped Linear HDR when HalfFloatType is active)
      const prevTM = runtime.renderer.toneMapping;
      const prevEnc = runtime.renderer.outputEncoding;
      if (isHdrFloat) {
        runtime.renderer.toneMapping = THREE.NoToneMapping;
        runtime.renderer.outputEncoding = THREE.LinearEncoding;
      }
      runtime.renderer.setRenderTarget(sceneRT);
      runtime.renderer.clear();
      runtime.renderer.render(sc, cam);
      if (isHdrFloat) {
        runtime.renderer.toneMapping = prevTM;
        runtime.renderer.outputEncoding = prevEnc;
      }
      runtime.lastMainSceneDrawCalls = runtime.renderer.info.render.calls;
      runtime.lastMainSceneTriangles = runtime.renderer.info.render.triangles;

      // 2) Half-Res Bloom Pass 1 (Bright-Extract + Horizontal Blur)
      bloomHMat.uniforms.tScene.value = sceneRT.texture;
      quad.material = bloomHMat;
      runtime.renderer.setRenderTarget(bloomRTA);
      runtime.renderer.render(postScene, orthoCam);

      // 3) Half-Res Bloom Pass 2 (Vertical Blur)
      bloomVMat.uniforms.tBloomH.value = bloomRTA.texture;
      quad.material = bloomVMat;
      runtime.renderer.setRenderTarget(bloomRTB);
      runtime.renderer.render(postScene, orthoCam);

      // 4) Half-Res Depth SSAO Pass + Depth-Aware Bilateral Blur Pass
      if (supportsDepthTex && sceneRT.depthTexture) {
        ssaoMat.uniforms.tDepth.value = sceneRT.depthTexture;
        ssaoMat.uniforms.uCamNear.value = cam.near;
        ssaoMat.uniforms.uCamFar.value = cam.far;
        ssaoMat.uniforms.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
        ssaoMat.uniforms.uAspect.value = cam.aspect;
        quad.material = ssaoMat;
        runtime.renderer.setRenderTarget(aoRTA);
        runtime.renderer.render(postScene, orthoCam);

        ssaoBlurMat.uniforms.tAO.value = aoRTA.texture;
        quad.material = ssaoBlurMat;
        runtime.renderer.setRenderTarget(aoRTB);
        runtime.renderer.render(postScene, orthoCam);
      }

      // 5) Full-Res Cinematic Composite to screen
      compMat.uniforms.tScene.value = sceneRT.texture;
      compMat.uniforms.tBloom.value = bloomRTB.texture;
      compMat.uniforms.tAO.value = aoRTB.texture;
      quad.material = compMat;
      runtime.renderer.setRenderTarget(edgeRT);
      runtime.renderer.render(postScene,orthoCam);
      edgeMat.uniforms.src.value=edgeRT.texture;
      quad.material=edgeMat;
      runtime.renderer.setRenderTarget(null);
      runtime.renderer.render(postScene, orthoCam);
    }

    return {
      render,
      disposeRTs,
      stats: () => ({
        enabled: runtime.filmTier(runtime.currentQuality),
        tier: runtime.currentQuality,
        rtAllocated: Boolean(sceneRT && bloomRTA && bloomRTB && aoRTA && aoRTB),
        hasDepthTexture: Boolean(sceneRT && sceneRT.depthTexture),
        ssaoEnabled: Boolean(runtime.filmTier(runtime.currentQuality) && supportsDepthTex),
        ssaoWidth: aoRTB ? aoRTB.width : 0,
        ssaoHeight: aoRTB ? aoRTB.height : 0,
        ssaoStrength: compMat.uniforms.uAoStrength.value,
        rtWidth: curW,
        rtHeight: curH,
        bloomWidth: bloomRTA ? bloomRTA.width : 0,
        bloomHeight: bloomRTA ? bloomRTA.height : 0,
        bloomStrength: compMat.uniforms.uBloomStrength.value,
        hdrFloatActive: Boolean(isHdrFloat && runtime.filmTier(runtime.currentQuality)),
        rtTypeName: isHdrFloat ? "HalfFloatType" : "UnsignedByteType",
        unifiedAcesInComposite: Boolean(isHdrFloat && runtime.filmTier(runtime.currentQuality)),
        mainSceneDrawCalls: runtime.lastMainSceneDrawCalls,
        postPasses: runtime.filmTier(runtime.currentQuality) ? (supportsDepthTex ? 6 : 4) : 0,
        aerialFogActive: true,
        motionBlur: compMat.uniforms.uMotionBlur.value,
      }),
    };
  })();
  return postFx;
}
