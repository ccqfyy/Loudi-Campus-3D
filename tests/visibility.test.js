import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVisibility } from '../src/rendering/visibility.js';
import { createTerrain } from '../src/world/terrain.js';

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

test('the outer forest keeps every intersecting tree and its tint across camera changes', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 16/9, .2, 2400);
  const { worldGrp } = createTerrain({
    DATA: { boundary: [[0,0], [1,0], [0,1]], osm_roads: [], internal_roads: [] },
    streets61: { segments: [] }, M: {}, scene, colliders: [],
  });
  const forest = worldGrp.getObjectByName('远景林带');
  const total = forest.count;
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  const snapshot = () => Array.from({ length: total }, (_, i) => {
    forest.getMatrixAt(i, matrix);
    forest.getColorAt(i, color);
    return [...matrix.elements, ...color.toArray()].join(',');
  }).sort();
  const initial = snapshot();
  const stream = createVisibility({
    scene, camera, worldGrp, M: {}, camTreeObstacles: [], crash12: { revision: 0 },
    bldGrp: new THREE.Group(), vegGrp: new THREE.Group(), batchedStaticGrp: new THREE.Group(),
    syncParkedVehicleInstances() {}, filmTier: () => false,
  }, { currentQuality: 'low', renderer: { capabilities: { isWebGL2: true } } });

  const sphere = new THREE.Sphere(), frustum = new THREE.Frustum();
  function check(view) {
    view.updateProjectionMatrix();
    stream(view);
    assert.ok(forest.count < total);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
    for (let i = forest.count; i < total; i++) {
      forest.getMatrixAt(i, matrix);
      sphere.copy(forest.geometry.boundingSphere).applyMatrix4(matrix);
      assert.equal(frustum.intersectsSphere(sphere), false, 'hidden tree intersects this view');
      assert.ok(view.position.distanceTo(sphere.center) > 110, 'rear camera needs nearby trees');
    }
  }
  camera.position.set(260, 3, 200);
  for (let i = 0; i < 12; i++) {
    camera.rotation.y = i * Math.PI / 6;
    check(camera);
  }
  const observation = camera.clone();
  observation.aspect = 9/16;
  observation.fov = 44;
  check(observation);
  observation.rotateZ(Math.PI / 2);
  check(observation);
  const version = forest.instanceMatrix.version;
  observation.position.x += 2.9;
  observation.rotateY(.039);
  check(observation);
  assert.equal(forest.instanceMatrix.version, version);
  camera.position.set(100, 360, 0);
  camera.rotation.set(-Math.PI / 2, 0, .4);
  check(camera);
  forest.getMatrixAt(0, matrix);
  camera.position.setFromMatrixPosition(matrix);
  camera.position.z -= 40;
  camera.rotation.set(0, 0, 0);
  check(camera);
  check(observation);
  assert.deepEqual(snapshot(), initial);
});

test('culling distant props preserves collision targets, moving parts and shadow casters', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1.6, .2, 1900);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 48);
  mesh.userData.loose12 = true;
  scene.add(mesh);
  const matrix = new THREE.Matrix4();
  const catalog = Array.from({ length: mesh.count }, (_, i) => {
    const z = i === 0 ? 60 : i % 2 ? -300 : 300;
    mesh.setMatrixAt(i, matrix.makeTranslation(i, 0, z));
    return {parts: [{obj: mesh, i, base: matrix.clone()}]};
  });
  const crash12 = { revision: 0, catalog };
  const runtime = {currentQuality: 'low', renderer: {capabilities: {isWebGL2: true}}};
  const stream = createVisibility({
    camera, scene, crash12, M: {}, camTreeObstacles: [], vegGrp: new THREE.Group(),
    bldGrp: new THREE.Group(), worldGrp: new THREE.Group(), batchedStaticGrp: new THREE.Group(),
    syncParkedVehicleInstances() {}, filmTier: () => false,
  }, runtime);
  const check = count => {
    stream();
    assert.equal(mesh.count, count);
    for (const {parts: [part]} of catalog) {
      mesh.getMatrixAt(part.i, matrix);
      assert.deepEqual(matrix.elements, part.base.elements);
    }
  };
  check(25); // Includes a nearby object behind the camera for the rear view.
  const part = catalog[12].parts[0];
  assert.ok(part.i >= mesh.count);
  part.base.makeTranslation(0, 1, -3);
  mesh.setMatrixAt(part.i, part.base);
  crash12.revision++;
  check(26);
  assert.ok(part.i < mesh.count);
  camera.rotation.y = Math.PI;
  check(24);
  runtime.currentQuality = 'high';
  check(48);
  runtime.currentQuality = 'low';
  check(24);
});

test('distant facades use four triangles per panel, retain solid boxes and follow repairs', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54, 1, .2, 2000);
  const bldGrp = new THREE.Group();
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 12);
  const owner = {};
  walls.structureOwners = Array(12).fill(owner);
  walls.facadePanels = new Uint8Array(12).fill(1, 1);
  for (let i = 0; i < 12; i++) {
    walls.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i, 0, -118));
    walls.setColorAt(i, new THREE.Color(i/12, .2, .7));
  }
  bldGrp.add(walls);
  const state = { currentQuality: 'low', structures: {revision: 0}, renderer:{capabilities:{isWebGL2:true}} };
  const stream = createVisibility({
    camera, scene, bldGrp, M:{}, crash12:{revision:0}, camTreeObstacles: [],
    vegGrp: new THREE.Group(), worldGrp: new THREE.Group(), batchedStaticGrp:new THREE.Group(),
    syncParkedVehicleInstances() {}, filmTier: () => false,
  }, state);
  const far = walls.children[0];
  stream();
  assert.equal(walls.count, 1);
  assert.equal(far.count, 11);
  assert.equal(far.geometry.drawRange.count, 12);
  assert.equal(far.instanceColor.getX(0), walls.structureSource.cols[3]);
  owner.fracture = {};
  state.structures.revision++;
  stream();
  assert.equal(far.count + walls.count, 0);
  owner.fracture = null;
  state.structures.revision++;
  stream();
  assert.equal(far.count, 11);
  state.currentQuality = 'medium';
  stream();
  assert.equal(walls.count, 12);
  state.currentQuality = 'low';
  camera.position.z = -72;
  stream();
  assert.equal(far.count, 0);
  assert.equal(walls.count, 12);
});
