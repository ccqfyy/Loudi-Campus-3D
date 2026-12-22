import * as THREE from 'three';
import {
  packSurfaceMaps, buildBrickSet, buildStoneSet, streetAggregate, buildGrassLawnSet, buildNoiseSurface,
  buildWoodPlanks, buildBoulderTexture, buildOuterCityGroundTexture, buildWindowRoomTexture,
  buildWindowEmissiveTexture, buildContactAOTexture, buildCanteenInteriorTexture,
  buildSpeedDialTexture,
  buildBarkTexture, buildLeafClusterTexture, buildPetalSpriteTexture, buildSoccerPitchTexture,
  buildOutdoorCourtTexture, buildIndoorCourtTexture, buildHedgeNoiseTexture, buildIronRailingTexture,
  buildChainlinkTexture, buildSpeedBumpTexture, buildBulletinTexture,
} from './textures.js';
import { createLakeWaterMaterial } from './environment.js';
import { createTileShaders, createVegetationShaders } from './surfaceShaders.js';
import { createInteriorMappingUniforms, applyInteriorMapping, createIndoorReflections } from './interiorShaders.js';

export { createSkyDome, createEnvPanoramaTexture } from './environment.js';

export async function createCampusMaterials(stage, { isWebGL2 = false } = {}) {
  const surface = maps => packSurfaceMaps(maps, isWebGL2);
  const texTerracotta = surface(buildBrickSet([154, 47, 36], 24, [120, 92, 82], 8, 16, 1024, 11));
  const texWhite = surface(buildStoneSet([228, 224, 216], 14, 4, 4, 1024, 21));
  const texCream = surface(buildStoneSet([202, 190, 170], 16, 6, 8, 1024, 31));
  const texDarkGranite = surface(buildStoneSet([48, 45, 43], 12, 6, 8, 512, 43));
  const texPlazaGranite = surface(buildStoneSet([166, 161, 154], 16, 8, 8, 512, 49));
  const texRedGranite = surface(buildStoneSet([142, 46, 38], 14, 6, 6, 512, 53));
  const texAsphalt = surface(streetAggregate());
  await stage('surfaces', '正在绘制路面与草坪…');
  const texGrass = surface(buildGrassLawnSet(512));
  const texTrack = surface(buildNoiseSurface([214, 78, 54], 22, 9000, 512, 83));
  const texWood = surface(buildWoodPlanks(512));
  const texBoulder = buildBoulderTexture();
  const texOuterGround = buildOuterCityGroundTexture();
  const texWinRoom = buildWindowRoomTexture();
  const texWinEmissive = buildWindowEmissiveTexture();
  const texContactAO = buildContactAOTexture();
  const texCanteenInt = buildCanteenInteriorTexture();
  const texSpeedDial = buildSpeedDialTexture();
  // Keep base repeats at 1x1 so world-metric BoxGeometry UVs control exact physical brick/stone scale!
  texWood.map.repeat.set(1, 1); texWood.bumpMap.repeat.set(1, 1);

  await stage('leaves', '正在绘制树叶与花瓣…');
  const barkTex = buildBarkTexture();
  const leafTex = buildLeafClusterTexture("camphor");
  const blossomTex = buildLeafClusterTexture("cherry");
  const ginkgoLeafTex = buildLeafClusterTexture("ginkgo");
  const metaLeafTex = buildLeafClusterTexture("metasequoia");
  const petalTex = buildPetalSpriteTexture();

  const { roadPuddleUniforms, withTile } = createTileShaders();
  const imUniforms = createInteriorMappingUniforms();
  const { indoorReflUniforms, applyIndoorBoxReflection } = createIndoorReflections();
  const { vegUniforms, applySeedThreeFoliage, applySeedThreeBark } = createVegetationShaders();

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
    indoorCourtMarked: applyIndoorBoxReflection(
      new THREE.MeshStandardMaterial({ map: buildIndoorCourtTexture(), roughness: 0.24, envMapIntensity: 0.08 }),
      { mode: 1, boxMin: [330, 0.0, -243], boxMax: [386, 14.5, -181], strength: 1.28, f0: 0.095, roughSpread: 0.042 }
    ),
    boulder: new THREE.MeshStandardMaterial({ map:texBoulder,color:0xbaaa94,bumpMap: texBoulder, bumpScale: 0.09, roughness: 0.86 }),
    waterMat: createLakeWaterMaterial(),
    redRoof: new THREE.MeshStandardMaterial({ color: 0xb01b1b, roughness: 0.42, metalness: 0.25 }),
    blueRoof: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.28 }),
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
