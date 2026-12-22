import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeVehicleGeometry } from '../src/rendering/merge.js';

test('parked and moving vehicles retain triangle order and shading in their own frames', () => {
  const parent = new THREE.Group();
  parent.position.set(21, 0.5, -13);
  parent.rotation.y = 0.53;
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 4, 8), new THREE.MeshStandardMaterial({ color: 0x131722 }));
  wheel.scale.set(-2, 3, 0.7);
  wheel.rotation.x = 0.43;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry().deleteAttribute('normal'), new THREE.ShaderMaterial());
  panel.geometry.attributes.position.setZ(0, 0.32);
  panel.scale.x = -1;
  const rim = new THREE.Mesh(new THREE.BoxGeometry().toNonIndexed(), new THREE.MeshBasicMaterial({ color: 0xb8b8b8 }));
  rim.position.y = 0.075;
  parent.add(wheel, panel, rim);
  parent.updateMatrixWorld(true);

  for (const inverse of [undefined, parent.matrixWorld.clone().invert()]) {
    const result = mergeVehicleGeometry(parent.children, inverse);
    assert.ok(result.index.array instanceof Uint16Array);
    assert.equal(result.attributes.position.count, wheel.geometry.attributes.position.count + 6 + 36);
    const expanded = result.toNonIndexed().attributes;
    let offset = 0;
    for (const { geometry, matrixWorld, material } of parent.children) {
      const expected = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      expected.applyMatrix4(inverse ? inverse.clone().multiply(matrixWorld) : matrixWorld);
      if (!expected.attributes.normal) expected.computeVertexNormals();
      const end = offset + expected.attributes.position.array.length;
      const color = material.color ?? new THREE.Color(0x94a3b8);
      const tint = new Float32Array(end - offset);
      for (let i = 0; i < tint.length; i += 3) color.toArray(tint, i);
      assert.deepEqual(expanded.color.array.subarray(offset, end), tint);
      for (const key of ['position', 'normal']) {
        assert.deepEqual(expanded[key].array.subarray(offset, end), expected.attributes[key].array);
      }
      offset = end;
    }
    assert.equal(expanded.position.array.length, offset);
  }
  assert.equal(panel.geometry.attributes.normal, undefined);
});

test('vehicle indices cover large models and plain triangle lists need no index', () => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 255, 255));
  const result = mergeVehicleGeometry([mesh]);
  assert.ok(result.index.array instanceof Uint32Array);
  assert.deepEqual(result.index.array, mesh.geometry.index.array);
  const triangles = new THREE.Mesh(new THREE.BoxGeometry().toNonIndexed());
  assert.equal(mergeVehicleGeometry([triangles]).index, null);
});
