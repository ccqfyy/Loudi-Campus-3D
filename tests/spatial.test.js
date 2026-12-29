import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStreets } from '../src/world/streets.js';
import { indexBuildings, indexRoads, indexTrees } from '../src/systems/spatial.js';

test('padded cells cover rotated corners, cell boundaries and negative coordinates', () => {
  const boxes = Array.from({ length: 32 }, (_, i) => ({
    cx: i * 16 - 245, cy: 48 - i * 11,
    cos: Math.cos(i), sin: Math.sin(i), hw: 25, hd: 1.1, maxZ: 4,
  }));
  const nearby = indexBuildings(boxes);
  for (const box of boxes) {
    for (const dx of [-25.52, 0, 25.52]) {
      for (const dy of [-1.62, 1.62]) {
        const x = box.cx + dx * box.cos - dy * box.sin;
        const y = box.cy + dx * box.sin + dy * box.cos;
        assert.ok(nearby(x, y, 1).includes(box));
      }
    }
  }
  assert.ok(nearby(0, 0, 1).length < boxes.length);
  assert.equal(nearby(0, 0, 20), boxes);
});

test('tree removal propagates to cached cells without rebuilding the index', () => {
  const tree = { x: -16, y: 0, maxZ: 5 };
  const nearby = indexTrees([tree]);
  assert.deepEqual(nearby(-23.4, -7.4, 7.4), [tree]);
  tree.maxZ = -100;
  assert.equal(nearby(-16, 0)[0].maxZ, -100);
  assert.equal(nearby(320, -60).length, 0);
});

test('road index includes shoulders and zero length segments', () => {
  const roads = [[-50, -23, -7, 5, 6], [32, 32, 32, 32, 2], [200, 300, 201, 305, 2]];
  const near = indexRoads(roads);
  assert.deepEqual(near(-59.1, -23, 3.1), [roads[0]]);
  assert.deepEqual(near(27, 32, 3.1), [roads[1]]);
  assert.deepEqual(near(0, -78), []);
});

test('vehicle and grass queries share the road footprint with different shoulders', () => {
  const { isOnPavedRoad } = createStreets({ DATA: {
    internal_roads: [{ pts: [[-20, 0], [5, 0]], w: 10 }],
    osm_roads: [{ pts: [[32, 32], [32, 32]], w: 4 }],
  } });
  assert.ok(isOnPavedRoad(-10, 5.2));
  assert.ok(!isOnPavedRoad(-10, 6));
  assert.ok(isOnPavedRoad(-10, 6, 3.1));
  assert.ok(!isOnPavedRoad(10, 5));
  assert.ok(isOnPavedRoad(10, 5, 3.1));
  assert.ok(!isOnPavedRoad(29, 32));
  assert.ok(isOnPavedRoad(29, 32, 3.1));
});
