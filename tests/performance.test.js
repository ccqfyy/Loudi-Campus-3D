import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { chooseInitialQuality, createFrameBudget } from '../src/rendering/quality.js';
import { createEconomyMaterials } from '../src/rendering/economy.js';
import { createStaticCells } from '../src/rendering/staticCells.js';

test('initial quality respects hardware limits even on a large desktop viewport', () => {
  assert.equal(chooseInitialQuality({software:true}), 'low');
  assert.equal(chooseInitialQuality({mobile:true, memory:4, cores:8}), 'low');
  assert.equal(chooseInitialQuality({mobile:true}), 'medium');
  assert.equal(chooseInitialQuality({cores:4}), 'low');
  assert.equal(chooseInitialQuality({cores:16, memory:8}), 'high');
});

test('sustained stalls lower resolution first, then quality, down to a bounded floor', () => {
  const controller = createFrameBudget();
  let tier = 'high', scale = 1;
  const changes = [];
  for (let i = 0; i < 250; i++) {
    const change = controller.sample(65, tier, scale);
    if (change) {
      tier = change.tier ?? tier;
      scale = change.scale;
      changes.push([tier, scale]);
    }
  }
  assert.deepEqual(changes, [['high', .8], ['medium', .8], ['low', .8], ['low', .65]]);
  for (let i = 0; i < 200; i++) assert.equal(controller.sample(16, tier, scale), undefined);
  for (let i = 0; i < 200; i++) scale = controller.sample(16, tier, scale)?.scale ?? scale;
  assert.equal(scale, .7);
});

test('one compilation stall or a paused frame does not switch tiers', () => {
  const budget = createFrameBudget();
  budget.reset(0);
  for (const ms of [0, 2600, 16, 16, 16, 16, 16, 33, 33, 33, 33]) {
    assert.equal(budget.sample(ms, 'medium', 1), undefined);
  }
});

test('economy material switches are reversible and keep weather and season bindings', () => {
  const wall = new THREE.MeshStandardMaterial({vertexColors:true});
  const asphalt = new THREE.MeshStandardMaterial();
  const group = new THREE.Group();
  const a = new THREE.Mesh(undefined, wall), b = new THREE.Mesh(undefined, asphalt);
  group.add(a,b);
  const toggle = createEconomyMaterials(group, {asphalt});
  toggle(true);
  const simple = a.material;
  assert.ok(simple.isMeshLambertMaterial);
  assert.equal(simple.color, wall.color);
  assert.equal(b.material, asphalt);
  toggle(false);
  assert.equal(a.material, wall);
  toggle(true);
  assert.equal(a.material, simple);
});

test('distant tiny faces are dropped only on low, structural faces and aerial views remain', () => {
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  for (let i=0; i<3000; ++i) {
    const size = i===0 ? 24 : .15;
    positions.push(0,0,-300, size,0,-300, 0,size,-300);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const stream = createStaticCells([new THREE.Mesh(geometry)], {capabilities:{isWebGL2:true}});
  const eye = new THREE.Vector3(), forward = new THREE.Vector3(0,0,-1);
  stream(eye,forward,.5,12,true);
  assert.equal(geometry.drawRange.count, 3);
  const version = geometry.index.version;
  stream(eye,forward,.5,12,true);
  assert.equal(geometry.index.version, version);
  stream(eye,forward,.5,12,false);
  assert.equal(geometry.drawRange.count,9000);
  eye.y=100;
  stream(eye,forward,.5,12,true);
  assert.equal(geometry.drawRange.count,9000);
});
