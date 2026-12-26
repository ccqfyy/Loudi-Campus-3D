import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCrowdCombat } from '../src/gameplay/crowdCombat.js';
import { createContacts } from '../src/systems/contacts.js';
import { traceShot, weapons } from '../src/gameplay/ballistics.js';
import { prepareFracture } from '../src/gameplay/fracture.js';

const v = (x,y,z) => new THREE.Vector3(x,y,z);
const flat = () => 0;
const origin = v(0,1.16,0), north = v(0,0,-1);
function game(t) {
  globalThis.window = {};
  t.after(() => { delete globalThis.window; });
  const people = [5,8,15,48].map((y,id) => ({
    x:0,y,base:.078,show:true,yaw:0,phase:0,walk:1,id,d:y,
    way:{segments:[{end:100,dx:0,dy:1}]},
  }));
  const runtime = { player:{x:0,y:0,z:0}, activeVehicle:{visible:false}, camMode:2 };
  const contacts = createContacts({
    npcList:people,getGroundHeight:flat,parkNeighbourhood:()=>({}),parkObstacleDepth:flat,
  },runtime);
  const buildings = new Map();
  const world = (o,d,r) => traceShot(buildings,flat,o,d,r);
  const combat = createCrowdCombat(contacts,world);
  function tick(n) {
    for (let i=0;i<n;i++) {
      contacts.start(.05);
      for (const a of people) if (!a.hidden12) contacts.tick(a,.05);
    }
  }
  function shoot(gun) {
    const surface = world(origin,north,80);
    const hit = combat.trace(origin,north,surface.distance) ?? surface;
    combat.shot(origin,hit,north,gun);
    return hit;
  }
  function wall(z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(18,8,.3),new THREE.MeshStandardMaterial());
    mesh.position.set(0,4,z);
    mesh.updateMatrixWorld();
    const owner = {bounds:new THREE.Box3().setFromObject(mesh),parts:[{mesh,direct:true}]};
    buildings.set(1,owner);
    return owner;
  }
  return { people, contacts, combat, tick, shoot, wall, world };
}

test('live walkers are traced at their current position and never beyond a swept segment', t => {
  const {combat,people:[a,b]} = game(t);
  assert.equal(combat.trace(origin,north,4.5),null);
  assert.equal(combat.trace(origin,north,80).person,a);
  assert.equal(combat.trace(v(0,6,-5),v(0,-1,0),10).person,a);
  assert.equal(combat.trace(v(0,2,0),north,80),null);
  a.x=1;
  assert.equal(combat.trace(origin,north,80).person,b);
  a.x=0;
  a.show=false;
  b.hidden12=true;
  assert.equal(combat.trace(origin,north,10),null);
  a.show=true;
  const hit=combat.trace(v(0,1.1,-4),north,2);
  assert.equal(hit.person,a);
  assert.ok(hit.distance > .7 && hit.distance < .9);
});

for (const [slot,rounds] of [[0,2],[1,3]]) {
  test(weapons[slot].id+' hit, stumble, nearby panic, lethal fall, cleanup and reset', t => {
    const {contacts,combat,people:[a,b,c,d],shoot,tick} = game(t);
    b.x = 2;
    for (let i=1;i<=rounds;i++) {
      const hit=shoot(weapons[slot]);
      assert.equal(hit.person,a);
      assert.equal(a.health,Math.max(0,100-weapons[slot].damage*i));
      if (i<rounds) {
        assert.ok(!a.dead && !a.rig.level);
        tick(3);
        assert.ok(a.rig.stumble>0);
      }
    }
    assert.ok(a.dead && a.rig.level);
    assert.ok(b.fear>0 && c.fear>0 && !d.fear);
    assert.equal(b.escape,1);
    assert.equal(combat.trace(origin,north,10),null);
    assert.equal(combat.stats().deaths,1);
    assert.equal(window.__contactStats().hits,0);
    tick(36);
    assert.ok(a.rig.points[0].y<.55);
    assert.ok(a.rig.points.every(joint=>joint.y>=a.base && joint.toArray().every(Number.isFinite)));
    contacts.register(a);
    assert.equal(contacts.depths(a.x,a.y,a.base),0);
    tick(135);
    assert.equal(a.hidden12,true);
    assert.equal(a.rig,null);
    assert.equal(combat.stats().fleeing,0);
    assert.equal(combat.stats().deaths,1);
    combat.reset();
    assert.ok(!a.hidden12 && !a.dead && !a.rig);
    assert.equal(a.health,100);
    assert.equal(combat.damaged,false);
    assert.deepEqual(combat.stats(),{hits:0,deaths:0,fleeing:0,down:0});
  });
}

test('a wall shields pedestrians from a bullet and the incoming blast until a breach actually exists', t => {
  const {combat,people:[a,b,c],wall,shoot,world} = game(t);
  const owner=wall(-4);
  b.x=2;b.y=2.5;
  const hit=shoot(weapons[0]);
  assert.equal(hit.building,owner);
  assert.equal(a.health,undefined);
  assert.equal(combat.blast(hit),true);
  assert.equal(a.health,undefined);
  assert.ok(b.dead);
  assert.equal(c.health,undefined);
  owner.fracture = prepareFracture(owner,flat)();
  owner.fracture.breakAt(hit.point);
  assert.ok(!world(origin,north,9).hit);
  assert.equal(shoot(weapons[0]).person,a);
  assert.equal(a.health,50);
  assert.equal(combat.blast(hit),true);
  assert.ok(a.dead);
  assert.equal(combat.stats().deaths,2);
  owner.fracture.dispose();
  combat.reset();
});

test('RPG contact, splash falloff, flight noise, and resetting an active body', t => {
  const {combat,people:[a,b,c],shoot,tick}=game(t);
  b.x=5;
  shoot(weapons[2]);
  assert.ok(a.fear>0);
  assert.equal(combat.stats().hits,0);
  const contact=combat.trace(origin,north,12);
  combat.blast(contact);
  assert.ok(a.dead);
  assert.ok(b.health>0 && b.health<100);
  assert.equal(c.health,undefined);
  tick(2);
  combat.reset();
  assert.equal(window.__contactStats().active,0);
  assert.equal(a.health,100);
  assert.ok(!a.dead && !a.rig && !b.rig && !c.fear);
});
