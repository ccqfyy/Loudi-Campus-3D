import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVisibility } from '../src/rendering/visibility.js';

test('distant trees use one batched crown, switch back up close and respect crashes', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 4/3, .2, 2400);
  const vegGrp = new THREE.Group();
  const material = new THREE.MeshBasicMaterial();
  const trees = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 6, 5), material, 12);
  for (let i = 0; i < trees.count; i++) {
    trees.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i, 0, -190));
    trees.setColorAt(i, new THREE.Color(0x43a25e));
  }
  vegGrp.add(trees);
  const crash12 = { revision: 0 };
  const stream = createVisibility({
    camera, scene, vegGrp, crash12, M: { camphorLeaf: material }, camTreeObstacles: [],
    bldGrp: new THREE.Group(), worldGrp: new THREE.Group(), batchedStaticGrp: new THREE.Group(),
    syncParkedVehicleInstances() {}, filmTier: () => false,
  }, { currentQuality: 'low', renderer: { capabilities: { isWebGL2: true } } });
  stream();
  const far = trees.children[0];
  assert.equal(far.count, 12);
  assert.equal(trees.count, 0);
  assert.equal(far.geometry.attributes.position.count, 18);
  trees.userData.felled12 = new Set([1, 2]);
  crash12.revision++;
  stream();
  assert.equal(far.count, 10);
  camera.position.z = -140;
  stream();
  assert.equal(far.count, 0);
  assert.equal(trees.count, 10);
  camera.rotation.y = Math.PI;
  stream();
  assert.equal(trees.count, 0);
});
