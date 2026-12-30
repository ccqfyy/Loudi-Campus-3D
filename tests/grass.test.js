import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InstancedBufferGeometry } from 'three';
import { createGrassStream } from '../src/world/grass.js';

test('grass filters paved roots, interpolates height and reuses buffers between cell updates', () => {
  const g = new InstancedBufferGeometry();
  const stream = createGrassStream(g, [-10,0, 10,0, 0,0], new Float32Array(9), {
    mw:2, mh:1, minX:-20, minY:-5, spanX:40, spanY:10, data: [0,0,255,255],
  });
  stream(0, 0, 3);
  const { aTuft, aRand } = g.attributes;
  assert.equal(g.instanceCount, 2);
  assert.equal(aTuft.getX(0), 10);
  assert.equal(aTuft.getW(0), 3);
  assert.equal(aTuft.getW(1), 1.5);
  const version = aRand.version;
  stream(.75, -.5, 3);
  assert.equal(aRand.version, version);
  stream(.75, -.5, 2);
  assert.equal(g.instanceCount, 1);
  stream(200, 200, 3);
  assert.equal(g.instanceCount, 0);
});

test('grass movement across an 84 m tile seam keeps both fading edges populated', () => {
  const g = new InstancedBufferGeometry();
  const stream = createGrassStream(g, [41.5, 0], [.5, 1, 0], {
    mw:1, mh:1, minX:-200, minY:-200, spanX:400, spanY:400, data: [255,0],
  });
  stream(0, 0, 1);
  const { aTuft } = g.attributes;
  assert.equal(g.instanceCount, 2);
  assert.equal(aTuft.getX(0), -42.5);
  assert.equal(aTuft.getX(1), 41.5);
  stream(84, 0, 1);
  assert.equal(aTuft.getX(0), 41.5);
  assert.equal(aTuft.getX(1), 125.5);
});
