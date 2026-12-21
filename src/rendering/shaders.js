import * as THREE from 'three';

export function installShaders() {
  // === Distance + Height Aerial Perspective Fog (Global ShaderChunk Upgrade, +0 Draw Calls) ===
  THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
    varying float vFogDepth;
    varying vec3 vAerialWPos;
  #endif`;
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
    vFogDepth = - mvPosition.z;
    vec4 _afWp = vec4( position, 1.0 );
    #ifdef USE_INSTANCING
      _afWp = instanceMatrix * _afWp;
    #endif
    vAerialWPos = ( modelMatrix * _afWp ).xyz;
  #endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor;
    varying float vFogDepth;
    varying vec3 vAerialWPos;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear;
      uniform float fogFar;
    #endif
  #endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      // Valley mist thicker near ground/lake (y=0..18m), thinner at high ridges
      float _hFactor = mix( 0.44, 1.18, exp( -max( 0.0, vAerialWPos.y - 1.0 ) * 0.028 ) );
      float _effDens = fogDensity * _hFactor;
      float fogFactor = 1.0 - exp( - _effDens * _effDens * vFogDepth * vFogDepth );
      // Smooth aerial perspective veil so distant Hunan hills & far buildings dissolve naturally into sky/mist
      float _aerialDist = smoothstep( 210.0, 810.0, vFogDepth );
      float _farRidge = smoothstep( 380.0, 880.0, vFogDepth );
      float _ridgeLift = smoothstep( 4.0, 56.0, vAerialWPos.y );
      fogFactor = clamp( max( fogFactor, _aerialDist * ( 0.48 + 0.13 * _ridgeLift ) + _farRidge * 0.24 ), 0.0, 0.97 );
      vec3 _aerialTint = mix( fogColor, mix( fogColor, vec3( 0.65, 0.77, 0.89 ), 0.12 ), _ridgeLift * 0.52 );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, _aerialTint, fogFactor );
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
    #endif
  #endif`;

  // === Rotated 12-Tap Poisson-Disk Soft Shadow Sampling (drei-vanilla inspired, +0 Draw Calls) ===
  window.__poissonSoftShadowPatched = false;
  (function patchPoissonSoftShadows() {
    const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
    if (!chunk) return;
    const startMarker = "#elif defined( SHADOWMAP_TYPE_PCF_SOFT )";
    const endMarker = "#elif defined( SHADOWMAP_TYPE_VSM )";
    const sIdx = chunk.indexOf(startMarker);
    const eIdx = chunk.indexOf(endMarker, sIdx);
    if (sIdx === -1 || eIdx === -1) return;
    const poissonBlock = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      // Interleaved Gradient Noise per-pixel rotation to eliminate PCF banding & parapet aliasing
      float _ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      float _ang = _ign * 6.2831853;
      float _ca = cos( _ang );
      float _sa = sin( _ang );
      mat2 _pRot = mat2( _ca, -_sa, _sa, _ca );
      vec2 _pRad = texelSize * ( 1.85 + shadowRadius * 0.55 );
      vec2 _uv = shadowCoord.xy;
      float _z = shadowCoord.z;
      shadow = (
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2( -0.94201624, -0.39906216 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2(  0.94558609, -0.76890725 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2( -0.09418410, -0.92938870 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2(  0.34495938,  0.29387760 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2( -0.91588581,  0.45771432 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2( -0.81544232, -0.87912464 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2( -0.38277543,  0.27676845 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2(  0.97484398,  0.75648379 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2(  0.44323325, -0.97511554 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2(  0.53742981, -0.47373420 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2( -0.26496911, -0.41893023 ) ) * _pRad, _z ) +
        texture2DCompare( shadowMap, _uv + ( _pRot * vec2(  0.79197514,  0.19090188 ) ) * _pRad, _z )
      ) * ( 1.0 / 12.0 );
    `;
    THREE.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, sIdx) + poissonBlock + chunk.slice(eIdx);
    window.__poissonSoftShadowPatched = true;
  })();
}
