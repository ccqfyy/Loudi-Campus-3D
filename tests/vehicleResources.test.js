import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVehicleRenderer } from '../src/rendering/vehicles.js';
import { buildDetailedVehicle } from '../src/world/vehicles.js';

function countDisposals(...resources) {
  const counts = resources.map(() => 0);
  resources.forEach((item, i) => item.addEventListener('dispose', () => counts[i]++));
  return expected => assert.deepEqual(counts, counts.map(() => expected));
}

test('swapping vehicles releases each private resource once and preserves shared assets', () => {
  const dial = new THREE.MeshBasicMaterial({ map: new THREE.Texture() });
  const parkedVehMat = new THREE.MeshStandardMaterial({ vertexColors: true });
  const { prepareVehicle, disposeVehicle } = createVehicleRenderer({ M: { dial }, parkedVehMat }, {});
  const shared = countDisposals(dial, dial.map, parkedVehMat);
  const frame = new THREE.BoxGeometry();
  const decal = new THREE.MeshBasicMaterial({ map: dial.map });
  const retained = countDisposals(frame, decal);
  const previous = new THREE.Group();
  const oldGeometry = new THREE.PlaneGeometry();
  const oldMaterial = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  const released = countDisposals(oldGeometry, oldMaterial, oldMaterial.map);
  previous.add(new THREE.Mesh(oldGeometry, oldMaterial), new THREE.Mesh(oldGeometry, oldMaterial),
    new THREE.Mesh(frame, decal), new THREE.Mesh(new THREE.BoxGeometry(), dial),
    new THREE.Mesh(new THREE.BoxGeometry(), parkedVehMat));
  const next = new THREE.Group();
  next.add(new THREE.Mesh(frame, decal));
  prepareVehicle(previous);
  prepareVehicle(next);
  disposeVehicle(previous, next);
  disposeVehicle(previous, next);
  released(1);
  retained(0);
  disposeVehicle(next);
  retained(1);
  shared(0);
});

test('a car removed in reverse releases its dashboard, tires and paint but keeps both camera materials', t => {
  const ctx = { fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  const renderer = { shadowMap: {}, getRenderTarget() {}, setRenderTarget() {}, clear() {}, render() {} };
  const runtime = {
    renderer, player: { speed: 1 }, currentQuality: 'low', lastAtmoSnapshot: { nightMix: 0 },
    ridingPov: 'fpv', isMounted: true, camMode: 4, options10: { mirror: true }, loop727: {},
  };
  const { prepareVehicle, disposeVehicle } = createVehicleRenderer({
    M: {}, motionPreference: { matches: true },
    skyDome: { uniforms: { uLinearTarget: { value: 0 } }, mesh: new THREE.Group() },
  }, runtime);
  const car = prepareVehicle(buildDetailedVehicle('sport', {}));
  let dashboard, tire;
  car.traverse(({ material }) => {
    if (material?.map) dashboard = material;
    if (material?.bumpMap) tire = material;
  });
  const shader = { vertexShader: '', fragmentShader: '', uniforms: {} };
  car.userData.paint.onBeforeCompile(shader);
  const privateAssets = countDisposals(dashboard, dashboard.map, tire, tire.bumpMap, shader.uniforms.uStrip8.value);
  car.userData.sampleLight8(1);
  runtime.player.speed = -1;
  car.userData.sampleLight8(2);
  const cameras = [];
  car.traverse(({ material }) => {
    if (material?.uniforms?.rear9 || material?.uniforms?.rear10) cameras.push(material);
  });
  assert.equal(cameras.length, 2);
  const shared = countDisposals(...cameras);
  disposeVehicle(car);
  privateAssets(1);
  shared(0);
});
