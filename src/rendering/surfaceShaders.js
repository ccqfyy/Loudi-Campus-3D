import * as THREE from 'three';

// Keep uniforms local to a campus so all its tiled surfaces share the same weather.
export function createTileShaders() {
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

  return { roadPuddleUniforms, withTile };
}

export function createVegetationShaders() {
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

  return { vegUniforms, applySeedThreeFoliage, applySeedThreeBark };
}
