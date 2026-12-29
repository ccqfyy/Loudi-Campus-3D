import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextWaypoint, readyToDeliver, setLeg, steerDelivery } from '../src/gameplay/deliveryRoute.js';

function delivery(kind, path, reach = 3) {
  const job = { r: { [kind]: true } };
  setLeg(job, path, reach);
  return { job, player: { x: 0, y: 0, speed: 0, yaw: 0 }, camMode: 4, assists: true, loop727: { onboard: false } };
}

test('a leg never skips its last stop, and a single-point pickup needs no approach', () => {
  const state = delivery('spring', [[0, 0], [0, 1], [0, 5]]);
  state.camMode = 2;
  assert.deepEqual(nextWaypoint(state), [0, 5]);
  state.player.y = 5;
  assert.deepEqual(nextWaypoint(state), [0, 5]);
  assert.ok(readyToDeliver(state));
  setLeg(state.job, [[0, 6]], 1);
  assert.deepEqual(nextWaypoint(state), [0, 6]);
  assert.ok(readyToDeliver(state));
});

test('spring and rain use distinct approach speeds and respect manual steering', () => {
  for (const kind of ['spring', 'rain']) {
    const state = delivery(kind, [[0, 0], [0, 20]]);
    state.player.speed = 10.2;
    assert.deepEqual(steerDelivery(state, 1, 0, false, .1), kind === 'rain' ? [0, 0, true] : [1, 0, false]);
    state.player.y = 18;
    assert.equal(readyToDeliver(state), false);
    assert.deepEqual(steerDelivery(state, 1, 0, false, .1), [0, 0, true]);
    assert.deepEqual(steerDelivery(state, 1, .6, false, .1), [1, .6, false]);
    assert.deepEqual(steerDelivery(state, -1, 0, false, .1), [-1, 0, false]);
    state.assists = false;
    assert.deepEqual(steerDelivery(state, 1, 0, false, .1), [1, 0, false]);
  }
});

test('rain passengers and stops awaiting a choice leave movement untouched', () => {
  const state = delivery('rain', [[0, 0]]);
  for (const stage of ['pickup', 'reboard', 'board']) {
    state.job.stage = stage;
    state.loop727.onboard = stage === 'board';
    assert.deepEqual(steerDelivery(state, 1, 0, false, .1), [1, 0, false]);
  }
});

test('mailbag replanning replaces distances and never steers towards an absent route', () => {
  const state = delivery('bag', [[0, 0], [3, 4], [3, 10]], 3.8);
  assert.deepEqual([...state.job.remaining], [11, 6, 0]);
  state.player.x = 3;
  state.player.y = 6.2;
  assert.equal(readyToDeliver(state), false);
  state.player.y = 7;
  state.player.speed = 1.75;
  assert.equal(readyToDeliver(state), true);
  setLeg(state.job, [], 3.8, [30, 30]);
  assert.equal(state.job.remaining.length, 0);
  assert.equal(nextWaypoint(state), undefined);
  assert.deepEqual(steerDelivery(state, 1, 0, false, .1), [1, 0, false]);
  setLeg(state.job, [], 3.8);
  assert.equal(readyToDeliver(state), false);
});
