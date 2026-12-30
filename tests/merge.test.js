import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeSolidVertexColored, mergeStaticGeometries } from '../src/rendering/merge.js';
import { batchCampus, packStaticAttributes } from '../src/rendering/batching.js';

test('merging expands shared geometry directly, preserving smooth normals and mirrored triangles', () => {
  const geometry = new THREE.SphereGeometry(1, 5, 4);
  geometry.setAttribute('color', geometry.attributes.position.clone());
  const matrix = new THREE.Matrix4().makeRotationZ(0.774).scale(new THREE.Vector3(2, 1, 0.3));
  const mirror = matrix.clone().scale(new THREE.Vector3(-1, 1, 1));
  const material = { color: new THREE.Color(0x5685ae) };
  const meshes = [matrix, mirror].map(matrixWorld => ({ geometry, material, matrixWorld }));

  const regular = geometry.toNonIndexed().applyMatrix4(matrix);
  const reversed = geometry.clone();
  const indices = reversed.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  }
  const mirrored = reversed.toNonIndexed().applyMatrix4(mirror);
  mirrored.computeVertexNormals();

  const original = geometry.clone();
  geometry.toNonIndexed = geometry.clone = () => assert.fail('unexpected geometry copy');
  const textured = mergeStaticGeometries(meshes);
  const solid = mergeSolidVertexColored(meshes);
  assert.equal(textured.index, null);
  assert.equal(solid.index, null);
  for (const key of ['position', 'normal', 'uv', 'color']) {
    const expected = new Float32Array([...regular.attributes[key].array, ...mirrored.attributes[key].array]);
    assert.deepEqual(textured.attributes[key].array, expected);
    if (key === 'position' || key === 'normal') assert.deepEqual(solid.attributes[key].array, expected);
    assert.deepEqual(geometry.attributes[key].array, original.attributes[key].array);
  }
  assert.deepEqual(geometry.index.array, original.index.array);
  assert.equal(solid.attributes.uv, undefined);
  const tint = new Float32Array(material.color.toArray());
  for (let i = 0; i < solid.attributes.color.array.length; i += 3) {
    assert.deepEqual(solid.attributes.color.array.subarray(i, i + 3), tint);
  }
  assert.deepEqual(textured.boundingSphere, solid.boundingSphere);
});

test('non-indexed triangles get face normals, zero UVs and white fallback colors', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const mesh = { geometry, matrixWorld: new THREE.Matrix4(), material: {} };
  const colored = geometry.clone();
  colored.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  geometry.clone = () => assert.fail('unexpected geometry copy');
  const result = mergeStaticGeometries([{ geometry: colored, matrixWorld: mesh.matrixWorld }, mesh]);
  assert.deepEqual(result.attributes.normal.array, new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]));
  assert.deepEqual(result.attributes.uv.array, new Float32Array(12));
  assert.deepEqual(result.attributes.color.array, new Float32Array(18).fill(1, 9));
  assert.deepEqual(mergeSolidVertexColored([mesh]).attributes.color.array, new Float32Array(9).fill(1));
  assert.equal(mergeStaticGeometries([mesh]).attributes.color, undefined);
  assert.equal(mergeStaticGeometries([{ geometry: new THREE.BufferGeometry() }]), null);
  assert.equal(mergeSolidVertexColored([]), null);
});

test('static batching combines instances and ordinary meshes with their world transforms and shadows', () => {
  const scene = new THREE.Scene();
  const worldGrp = new THREE.Group();
  const bldGrp = new THREE.Group();
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  const instances = new THREE.InstancedMesh(geometry, material, 2);
  instances.castShadow = true;
  instances.position.x = 3;
  instances.setMatrixAt(0, new THREE.Matrix4().makeTranslation(4, 0, 0));
  instances.setMatrixAt(1, new THREE.Matrix4().makeTranslation(5, 0, 0));
  worldGrp.add(instances);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  bldGrp.add(mesh);
  scene.add(worldGrp, bldGrp);
  const { batchedStaticGrp } = batchCampus({
    scene, worldGrp, bldGrp, vegGrp: new THREE.Group(), lotusGrp: new THREE.Group(), M: {},
  });
  assert.equal(batchedStaticGrp.children.length, 1);
  const [merged] = batchedStaticGrp.children;
  assert.equal(merged.material, material);
  assert.ok(merged.castShadow && merged.receiveShadow);
  const positions = merged.geometry.attributes.position;
  const size = geometry.index.count;
  assert.equal(positions.count, 3 * size);
  assert.equal(positions.getX(0) - positions.getX(2 * size), 7);
  assert.equal(positions.getX(size) - positions.getX(2 * size), 8);
});

test('indexed campus batches preserve UVs, tints, hard edges and mirrored faces', () => {
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshStandardMaterial({color: 0x99ee55});
  const meshes = [1, -1].map(scale => ({
    geometry, material, matrixWorld: new THREE.Matrix4().makeScale(scale, 2, 3),
  }));
  const flat = geometry.clone();
  flat.deleteAttribute('normal');
  meshes.push({ geometry: flat, material, matrixWorld: new THREE.Matrix4() });
  for (const merge of [mergeStaticGeometries, mergeSolidVertexColored]) {
    const expanded = merge(meshes);
    const indexed = merge(meshes, true);
    assert.ok(indexed.index.array instanceof Uint16Array);
    assert.ok(indexed.attributes.position.count < expanded.attributes.position.count);
    const actual = indexed.toNonIndexed();
    for (const [name, attr] of Object.entries(expanded.attributes)) {
      assert.deepEqual(actual.attributes[name].array, attr.array);
    }
  }
});

test('packed static attributes preserve normals, linear colors, HDR and world positions', () => {
  const g = new THREE.SphereGeometry(1, 7, 5);
  const { position, normal, uv } = g.attributes;
  const colors = new Float32Array(normal.array.length).fill(.265);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  packStaticAttributes(g);
  assert.equal(g.attributes.position, position);
  assert.equal(g.attributes.uv, uv);
  assert.equal(g.attributes.normal.array.byteLength, normal.array.byteLength / 2);
  assert.equal(g.attributes.color.array.byteLength, colors.byteLength / 2);
  for (let i = 0; i < normal.count; i++) {
    assert.ok(Math.abs(g.attributes.normal.getZ(i) - normal.getZ(i)) < 2e-5);
    assert.ok(Math.abs(g.attributes.color.getX(i) - colors[i*3]) < 1e-5);
  }
  colors[0] = 1.4;
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  packStaticAttributes(g);
  assert.equal(g.attributes.color.array, colors);
});
