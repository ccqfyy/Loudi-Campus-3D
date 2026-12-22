import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { createParking, PARK_MAX, DOOR_MAX } from '../src/systems/parking.js';
import { createCarDoorAnimation } from '../src/systems/carDoor.js';

const post = (cx, cy) => ({ cx, cy, hw: .08, hd: .08, cos: 1, sin: 0, maxZ: 1 });

function lot(boxes = [], options = {}, runtime = { parkedVehicles: [] }) {
  return createParking({
    buildingsAt: () => boxes, treesAt: () => [], rails: [],
    trafficDepth: () => 0, hitsCollider: () => false, getGroundHeight: () => 0,
    ...options,
  }, runtime);
}

test('parking readings rotate with the car and respect the height of obstacles', () => {
  const parking = lot([post(0, 2.6)]);
  const near = parking.parkNeighbourhood(0, 0, 0);
  const readings = (yaw, z) => [0, 1, 2, 3].map(axis => parking.parkRange(0, 0, yaw, z, near, axis));
  assert.deepEqual(readings(0, 0), [.5, PARK_MAX, PARK_MAX, PARK_MAX]);
  assert.deepEqual(readings(Math.PI / 2, 0), [PARK_MAX, PARK_MAX, PARK_MAX, 1.5]);
  assert.deepEqual(readings(0, 1), Array(4).fill(PARK_MAX));
});

test('car body probes include rails but leave movable objects to the crash system', () => {
  const box = { ...post(0, 0), loose12: true };
  const rail = { x0: -2, y0: 2, x1: 2, y1: 2, maxZ: 1 };
  const p = lot([box], { rails: [rail] });
  const near = p.parkNeighbourhood(0, 0, 0);
  assert.ok(p.parkObstacleDepth(0, 0, 0, .2, near) > 0);
  assert.equal(p.parkCarDepth(0, 0, 0, 0, near), 0);
  assert.ok(p.parkCarDepth(0, .2, 0, 0, near) > 0);
  box.loose12 = false;
  assert.ok(p.parkCarDepth(0, 0, 0, 0, near) > 0);
});

test('exit requires space through the door swing and a continuous walking path', () => {
  function exit(boxes, options) {
    const p = lot(boxes, options);
    return p.parkExit(0, 0, 0, 0, p.parkNeighbourhood(0, 0, 0));
  }
  assert.equal(exit([]).side, -1);
  // These bollards intersect the swinging doors but leave both landing points clear.
  const left = post(-1.2, .38), right = post(1.2, .38);
  assert.equal(exit([left]).side, 1);
  assert.equal(exit([left, right]), null);
  assert.equal(exit([left], { getGroundHeight: x => x > 1 && x < 1.5 ? .5 : 0 }), null);
});

test('reentry excludes the selected parked car and requires approaching from its side', () => {
  const player = { x: 1.85, y: 0, z: 0 };
  const car = { mesh: new Group(), type: 'sport' };
  const p = lot([], {}, { player, parkedVehicles: [car] });
  assert.equal(p.parkReentry(car.mesh, null), null);
  assert.equal(p.parkReentry(car.mesh, car).side, 1);
  player.x = 0;
  player.y = 1.85;
  assert.equal(p.parkReentry(car.mesh, car), null);
});

test('driver enters from either side, opens only that door, and ends at the same seat', () => {
  const rig = new Group();
  const joint = (parent = rig) => {
    const child = new Group();
    parent.add(child);
    return child;
  };
  const walker = {
    rig, thigh: .357, shin: .41, resetPace() {},
    joints: { Hips: joint(), Chest: joint(), Neck: joint(), Pack: joint() },
    legs: [], arms: [],
  };
  for (let i = 0; i < 2; i++) {
    const leg = joint(), knee = joint(leg), arm = joint(), elbow = joint(arm);
    walker.legs.push({ leg, knee, shoe: joint(knee) });
    walker.arms.push({ arm, elbow, clav: joint(), wrist: joint(elbow) });
  }
  const animation = createCarDoorAnimation({
    walker, parking: lot(), getGroundHeight: () => 0, onPhase() {},
  });
  for (const side of [-1, 1]) {
    const carDoors = [new Group(), new Group()];
    const car = { userData: { carDoors, carWheel: new Group() } };
    const s = { in: true, x: 0, y: 0, z: 0, yaw: 0, side };
    animation.setDoorPose(s, .5, car);
    assert.equal(s.phase, '落座');
    assert.deepEqual(carDoors.map(d => d.rotation.y), side < 0 ? [-DOOR_MAX, 0] : [0, DOOR_MAX]);
    animation.setDoorPose(s, 1, car);
    assert.equal(s.phase, '完成');
    assert.ok(carDoors.every(d => d.rotation.y === 0));
    assert.ok(Math.abs(rig.position.x + .229 * 1.36) < 1e-10);
  }
});
