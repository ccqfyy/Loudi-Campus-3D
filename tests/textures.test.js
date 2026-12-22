import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { packSurfaceMaps } from '../src/rendering/textures.js';

function canvasMap(red, green) {
  const data = new Uint8ClampedArray(red.flatMap((r, i) => [r, green[i], 99, 255]));
  const map = new THREE.CanvasTexture({
    width: 3, height: 2,
    getContext: () => ({ getImageData: () => ({ data }) }),
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = 8;
  return map;
}

const heights = [0, 10, 25, 125, 160, 255];
const roughness = [255, 128, 76, 94, 201, 0];
const unused = [1, 2, 3, 4, 5, 6];

test('WebGL2 packs height in R8 with the original sampling and bottom row first', () => {
  const source = canvasMap(heights, unused);
  const color = canvasMap(unused, unused);
  const { map, bumpMap } = packSurfaceMaps({ map: color, bumpMap: source }, true);
  assert.equal(map, color);
  assert.equal(color.image.width, 3);
  assert.equal(source.image.width, 0);
  assert.equal(bumpMap.isDataTexture, true);
  assert.equal(bumpMap.format, THREE.RedFormat);
  assert.equal(bumpMap.type, THREE.UnsignedByteType);
  assert.equal(bumpMap.flipY, false);
  assert.deepEqual(bumpMap.image, {
    width: 3, height: 2, data: new Uint8Array([125, 160, 255, 0, 10, 25]),
  });
  for (const key of ['generateMipmaps', 'minFilter', 'magFilter', 'wrapS', 'wrapT', 'repeat', 'anisotropy', 'encoding']) {
    assert.deepEqual(bumpMap[key], source[key], key);
  }
});

test('WebGL2 brick maps share one RG8 texture with height in R and roughness in G', () => {
  const height = canvasMap(heights, unused);
  const rough = canvasMap(unused, roughness);
  const maps = packSurfaceMaps({ bumpMap: height, roughnessMap: rough }, true);
  assert.equal(maps.bumpMap, maps.roughnessMap);
  assert.equal(maps.bumpMap.format, THREE.RGFormat);
  assert.deepEqual(maps.bumpMap.image.data, new Uint8Array([
    125, 94, 160, 201, 255, 0,
    0, 255, 10, 128, 25, 76,
  ]));
  assert.equal(height.image.width, 0);
  assert.equal(rough.image.width, 0);
});

test('WebGL1 keeps both canvas textures without reading pixels', () => {
  const height = canvasMap(heights, unused);
  const rough = canvasMap(unused, roughness);
  height.image.getContext = rough.image.getContext = () => assert.fail('unexpected canvas read');
  const maps = packSurfaceMaps({ bumpMap: height, roughnessMap: rough }, false);
  assert.equal(maps.bumpMap, height);
  assert.equal(maps.roughnessMap, rough);
});

test('denied access to roughness pixels leaves both original canvases usable', () => {
  const height = canvasMap(heights, unused);
  const rough = canvasMap(unused, roughness);
  rough.image.getContext = () => ({
    getImageData() { throw new DOMException('Canvas access denied', 'SecurityError'); },
  });
  const maps = packSurfaceMaps({ bumpMap: height, roughnessMap: rough }, true);
  assert.equal(maps.bumpMap, height);
  assert.equal(maps.roughnessMap, rough);
  assert.equal(height.image.width, 3);
  assert.equal(rough.image.width, 3);
});
