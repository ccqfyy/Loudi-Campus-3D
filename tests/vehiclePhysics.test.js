import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVehiclePhysics, FIXED_DT, SPORT_BOOST_MAX } from '../src/systems/vehiclePhysics.js';

function vehicle(type) {
  const wheel = () => ({ rotation: { x: 0 } });
  const wheels = type === 'sport'
    ? { carWheelSpins: Array.from({ length: 4 }, wheel) }
    : { wRear: wheel(), wFront: wheel() };
  return { rotation: {}, userData: { type, ...wheels } };
}

function drive(overrides = {}) {
  const player = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, speed: 0, steer: 0, lean: 0 };
  const runtime = { activeVehicle: vehicle('sport'), currentWeather: 'clear' };
  const physics = createVehiclePhysics({
    player, isOnPavedRoad: () => true, getGroundHeight: () => 0, findSpeedBumpHit: () => -1,
    hitsCollider: () => false, parkNeighbourhood: () => [], parkCarDepth: () => 0,
    sweepContacts() {}, spawnSkidMark() {}, ...overrides,
  }, runtime);
  function accelerate(seconds, throttle = 1) {
    for (let i = 0; i < seconds / FIXED_DT; i++) physics.step(throttle, 0, false);
  }
  return { player, runtime, physics, accelerate };
}

test('boost reaches 100 km/h, releases smoothly, and stays disabled on missions', () => {
  const { player, runtime, physics, accelerate } = drive();
  runtime.boostHeld = true;
  accelerate(3);
  assert.equal(player.speed, SPORT_BOOST_MAX);
  runtime.boostHeld = false;
  physics.step(1, 0, false);
  assert.ok(player.speed < SPORT_BOOST_MAX && player.speed > 12.5);
  runtime.boostHeld = true;
  runtime.job = {};
  accelerate(3);
  assert.equal(player.speed, 12.5);
  assert.equal(physics.sportBoosting, false);
});

test('switching vehicles uses the new speed limits and spins only its own wheels', () => {
  const { player, runtime, accelerate } = drive();
  const car = runtime.activeVehicle;
  for (const [type, max, reverse] of [['yellow', 8.4, 2.6], ['scooter', 14.2, 3.5]]) {
    runtime.activeVehicle = vehicle(type);
    accelerate(3);
    assert.equal(player.speed, max);
    const { wRear, wFront } = runtime.activeVehicle.userData;
    assert.ok(wRear.rotation.x < 0);
    assert.equal(wFront.rotation.x, wRear.rotation.x);
    accelerate(4, -1);
    assert.equal(player.speed, -reverse);
  }
  assert.ok(car.userData.carWheelSpins.every(w => w.rotation.x === 0));
});

test('a fast car stops at a thin obstacle between consecutive positions', () => {
  const { player, physics, runtime } = drive({
    parkCarDepth: (x, y) => y > .12 && y < .17 ? .1 : 0,
    sweepContacts: () => assert.fail('blocked motion must not trigger contact effects'),
  });
  runtime.boostHeld = true;
  player.vy = 25;
  physics.step(1, 0, false);
  assert.equal(player.y, 0);
  assert.equal(player.speed, 0);
  assert.equal(physics.sportImpactCount, 1);
});

test('parking assist allows backing out of an overlap but never driving deeper in', () => {
  const { player, physics, runtime } = drive({ parkCarDepth: (x, y) => .1 + y });
  runtime.parkAssist = true;
  physics.step(1, 0, false);
  assert.equal(player.y, 0);
  physics.step(-1, 0, false);
  assert.ok(player.y < 0);
  assert.equal(physics.sportImpactCount, 0);
});

test('crossing a speed bump kicks the front suspension once and leaves it free to settle', () => {
  const { player, physics } = drive({ findSpeedBumpHit: (x, y) => y > 0 ? 1 : -1 });
  player.vy = 3;
  physics.step(1, 0, false);
  assert.ok(physics.bumpZ > 0 && physics.bumpPitch > 0 && physics.pitchSpring > 0);
  physics.resetSuspension();
  assert.ok(physics.pitchSpring > 0);
  physics.step(1, 0, false);
  assert.equal(physics.bumpZ, 0);
  assert.equal(physics.bumpPitch, 0);
  physics.resetSuspension(true);
  assert.equal(physics.totalPitch, 0);
});
