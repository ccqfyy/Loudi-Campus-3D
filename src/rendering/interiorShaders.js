import * as THREE from 'three';

// =========================================================================
// Single-Pass World-Space Interior Mapping Shader (Glass Curtain Wall & Windows)
// - Unit-box ray intersection in facade tangent space (floors, ceilings, lamps, curtains)
// - Daytime Schlick Fresnel sky & treeline environment reflection
// - Dusk/Night (18:30+) deterministic 35%-55% room lighting with varied color temperatures
// - Instant fallback to standard MeshStandardMaterial when uImEnabled == 0 (low quality)
// =========================================================================
export function createInteriorMappingUniforms() {
  return {
    uImEnabled: { value: 1.0 },
    uImNight:   { value: 0.0 },
    uImSunDir:  { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
    uImSkyTop:  { value: new THREE.Color(0x3b82c4) },
    uImSkyHor:  { value: new THREE.Color(0xc4dff2) },
    uImTreeCol: { value: new THREE.Color(0x2d5e2e) },
    uCampusTime5: { value: 9.5 },
  };
}

export function applyInteriorMapping(mat, sharedUniforms, opts) {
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

export function createIndoorReflections() {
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

  return { indoorReflUniforms, applyIndoorBoxReflection };
}
