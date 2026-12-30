import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enterMode } from '../src/core/travel.js';
import { createSession, relocatePlayer, stopHorizontal } from '../src/core/state.js';
import { createRoadAnchors } from '../src/systems/roadAnchors.js';
import { encodeBag, decodeBag, validBag } from '../src/gameplay/mailbag.js';
import { gearForSpeed, engineRpm } from '../src/systems/vehiclePhysics.js';

test('new sessions do not share a route, camera or delivery', () => {
  const first = createSession();
  first.activeNavPath.push([30, 10]);
  first.spotCamLock = { pos: [10, 5, 10] };
  first.job = { cursor: 1 };
  const next = createSession();
  assert.deepEqual(next.activeNavPath, []);
  assert.equal(next.spotCamLock, null);
  assert.equal(next.job, null);
});

test('stopping for a photo preserves height and vertical velocity, teleporting clears momentum', () => {
  const player = { x: 5, y: 1, z: 4, yaw: 1, vx: -6, vy: 8, vz: -3, speed: 10 };
  stopHorizontal(player);
  assert.deepEqual(player, { x: 5, y: 1, z: 4, yaw: 1, vx: 0, vy: 0, vz: -3, speed: 0 });
  player.speed = player.vx = 2;
  relocatePlayer(player, 7, 9, .55);
  assert.deepEqual(player, { x: 7, y: 9, z: .55, yaw: 1, vx: 0, vy: 0, vz: 0, speed: 0 });
  relocatePlayer(player, 4, 5, 0, 0);
  assert.equal(player.yaw, 0);
});

test('road recovery ignores occupied stops and faces an adjacent road node', () => {
  const data = { internal_roads: [{ pts: [[0, 0], [20, 0], [40, 0]] }] };
  const anchors = createRoadAnchors(data, x => x === 20);
  assert.deepEqual(anchors.nearest(21, 0), { x: 40, y: 0, distance: 19, yaw: Math.PI / 2 });
  assert.equal(createRoadAnchors(data, () => true).nearest(0, 0), null);
});

test('mailbag codes retain order and the pending stop across versions of the game', () => {
  for (const code of ['YT65-0-0', 'YT65-0-G', 'YT65-GL-H', 'YT65-GLH-0']) {
    const decoded = decodeBag(' ' + code.toLowerCase() + ' ');
    assert.equal(encodeBag(decoded), code);
  }
  const saved = {v: 1, done: ['L'], target: 'G'};
  const restored = validBag(saved);
  restored.done.push('G');
  assert.deepEqual(saved.done, ['L']);
});

test('mailbag rejects duplicate stops, completed targets and unknown or malformed data', () => {
  for (const code of ['YT65-LL-H', 'YT65-HL-L', 'YT65-GLH-G', 'YT65-A-G', 'YT65-00-0', '']) {
    assert.equal(decodeBag(code), null, code);
  }
  assert.equal(validBag({v: 2, done: [], target: null}), null);
  assert.equal(validBag({v: 1, done: ['toString'], target: null}), null);
});

test('gear and engine speed change together at each shift point', () => {
  assert.equal(engineRpm(0), 920);
  for (const [kmh, gear, ratio] of [[24, 2, 119], [44, 3, 78], [68, 4, 59], [89, 5, 47]]) {
    assert.equal(gearForSpeed(kmh - .01), gear - 1);
    assert.equal(gearForSpeed(kmh), gear);
    assert.equal(engineRpm(kmh), 920 + kmh * ratio);
  }
});

test('switching travel modes keeps parking, motion and camera state consistent', () => {
  const s = createSession();
  s.player = {z:1, vx:6, vy:4, speed:7};
  s.ridingPov = 'fpv';
  s.parkAssist = true;
  assert.ok(enterMode(s, 3, 1));
  assert.equal(s.player.z, 10);
  assert.equal(s.isMounted, true);
  assert.equal(s.parkAssist, false);
  assert.equal(s.player.speed, 0);
  enterMode(s, 2, .2);
  assert.equal(s.player.z, .2);
  assert.equal(s.isMounted, false);
  enterMode(s, 1, 4);
  assert.equal(s.isMounted, false);
  assert.equal(s.ridingPov, 'fpv');
  enterMode(s, 4, .5, true);
  assert.equal(s.isMounted, true);
  assert.equal(s.ridingPov, 'chase');
  assert.equal(s.player.z, .5);
  assert.equal(enterMode(s, 99, 0), false);
  assert.equal(s.camMode, 4);
});
