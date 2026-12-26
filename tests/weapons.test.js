import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLoadout, traceShot } from '../src/gameplay/ballistics.js';
import { createDemolition } from '../src/gameplay/demolition.js';
import { prepareFracture } from '../src/gameplay/fracture.js';
import { createStructures, trackInstances } from '../src/world/structures.js';
import { batchCampus } from '../src/rendering/batching.js';
import { createCameraCollision } from '../src/systems/camera.js';
import { createVisibility } from '../src/rendering/visibility.js';

const vec = (x,y,z) => new THREE.Vector3(x,y,z);
const flat = () => 0;
function blockScene(indexed = true) {
  const scene = new THREE.Scene(), bldGrp = new THREE.Group(), worldGrp = new THREE.Group(), vegGrp = new THREE.Group();
  const colliders = [];
  const structures = createStructures(bldGrp, colliders, { lists: {} });
  const mat = new THREE.MeshStandardMaterial({color: 0xaa8866});
  function box(x,y,z,w,h,d) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);
    bldGrp.add(mesh);
    colliders.push({cx:x,cy:-z,hw:w/2,hd:d/2,cos:1,sin:0,maxZ:y+h/2});
  }
  const end = structures.begin('gateway');
  box(-5,4,-10,3,8,1);
  box(5,4,-10,3,8,1);
  box(0,9,-10,13,2,1);
  const gate = end();
  const back = structures.begin('tower');
  box(0,12,-40,16,24,8);
  const tower = back();
  const {batchedStaticGrp} = batchCampus({scene, bldGrp, worldGrp, vegGrp, lotusGrp:new THREE.Group(), M:{}, indexed});
  structures.bind(batchedStaticGrp);
  const cast = (x,y,range=50) => traceShot(structures.buildings,flat,vec(x,y,0),vec(0,0,-1),range);
  return { scene, structures, colliders, gate, tower, cast, geometry:batchedStaticGrp.children[0].geometry };
}

test('semi-auto clicks survive short frames, automatic fire, cooldown and reload stay independent', () => {
  const kit = createLoadout();
  kit.press();
  kit.lift();
  assert.equal(kit.advance(.016),true);
  assert.equal(kit.ammo,0);
  assert.ok(kit.reload > 0);
  kit.press();
  assert.equal(kit.advance(.5),false);
  assert.equal(kit.advance(2),false);
  assert.equal(kit.ammo,1);
  kit.select(1);
  kit.press();
  assert.equal(kit.advance(.02),true);
  assert.equal(kit.advance(.04),false);
  assert.equal(kit.advance(.09),true);
  kit.release();
  assert.equal(kit.advance(.4),false);
  assert.equal(kit.ammo,28);
  kit.refill();
  kit.select(0);
  kit.press();
  assert.ok(kit.advance(.05));
  assert.equal(kit.advance(1),false);
  kit.select(1);
  assert.equal(kit.ammo,28);
  kit.refill();
  kit.advance(2);
  assert.equal(kit.ammo,30);
});

for (const indexed of [true,false]) {
  test('swept shot respects openings, occlusion, terrain and range; batch reset is exact (indexed '+indexed+')', () => {
    const { structures, geometry, cast, gate, tower, colliders } = blockScene(indexed);
    const before = geometry.attributes.position.array.slice();
    assert.equal(cast(0,2).building,tower);
    assert.equal(cast(0,9).building,gate);
    assert.equal(cast(5,2).distance,9.5);
    assert.equal(cast(0,2,35).hit,false);
    const ground = traceShot(structures.buildings,flat,vec(5,1,0),vec(0,-1,-1).normalize(),100);
    assert.equal(ground.building,null);
    assert.ok(Math.abs(ground.point.y-.06)<.002);
    const fracture = prepareFracture(gate,flat)();
    fracture.breakAt(cast(5,2).point);
    structures.setFracture(gate,fracture);
    assert.equal(cast(5,2).building,tower);
    assert.equal(colliders[0].maxZ,8);
    assert.equal(cast(-5,2).building,gate);
    assert.equal(colliders[1].isOpen(5,9.5,.1,1.6,.4),true);
    assert.equal(colliders[0].isOpen(-5,9.5,.1,1.6,.4),false);
    assert.equal(colliders[3].maxZ,24);
    structures.setFracture(gate,null);
    fracture.dispose();
    assert.equal(colliders[0].isOpen,undefined);
    assert.equal(cast(5,2).building,gate);
    assert.equal(cast(0,2).building,tower);
    assert.equal(colliders[0].maxZ,8);
    assert.deepEqual(geometry.attributes.position.array,before);
  });
}

test('fracture preserves surface area and never drops or moves the remote roof', () => {
  const {tower} = blockScene();
  const prepare = prepareFracture(tower,flat,()=>.5);
  assert.equal(prepare(0),undefined);
  const {mesh,pieces,update,breakAt,dispose} = prepare();
  const attr = mesh.geometry.attributes.position;
  const a=vec(), b=vec(), c=vec();
  let area = 0;
  const facade = mesh.geometry.groups[0];
  assert.equal(prepare().rim.geometry.attributes.position,undefined);
  for (let i=0;i<facade.count;i+=3) {
    a.fromBufferAttribute(attr,i);
    b.fromBufferAttribute(attr,i+1);
    c.fromBufferAttribute(attr,i+2);
    area += b.sub(a).cross(c.sub(a)).length()/2;
  }
  assert.ok(Math.abs(area - 2*(16*24+24*8+16*8))<.02);
  assert.ok(pieces.length>25);
  const before = attr.array.slice();
  assert.equal(update(1,()=>assert.fail('unexpected motion')),false);
  assert.equal(breakAt(vec(1,1,-36)),true);
  assert.ok(prepare().rim.geometry.attributes.position.count > 0);
  const falling = pieces.filter(p => p.broken);
  assert.ok(falling.length > 0 && falling.length < pieces.length / 4);
  assert.ok(falling.every(p => p.bounds.max.y < 10));
  let impacts=0;
  for(let i=0;i<80;i++) update(.1,()=>impacts++);
  assert.equal(impacts,falling.length);
  for (const p of pieces) {
    for (const {lo,hi} of p.spans) assert.deepEqual(attr.array.slice(lo,hi),before.slice(lo,hi));
  }
  assert.ok(attr.array.some((n,i)=>n!==before[i]));
  dispose();
});

test('rubble bounces, settles, resets during and after collapse without disposing campus resources', () => {
  const {scene,structures,tower,gate,cast} = blockScene();
  const initial = scene.children.length;
  const demo = createDemolition(scene,structures,flat,{dust(){}});
  const front = cast(0,2);
  demo.impact(tower,front.point);
  for(let i=0;i<10&&!tower.fracture;i++) demo.update(.1);
  assert.equal(cast(0,2).distance,44, 'the rear wall can be hit through the hole');
  assert.equal(cast(0,19).distance,36);
  assert.equal(cast(-5,2).building,gate);
  for(let i=0;i<95;i++) demo.update(.1);
  const ruin=demo.ruins[0];
  assert.equal(ruin.fracture.falling,0);
  const first = ruin.fracture.intact, debris = ruin.rubble.count;
  demo.impact(tower,cast(0,19).point);
  assert.ok(first > ruin.fracture.intact && ruin.fracture.intact > 0);
  assert.equal(demo.ruins.length,1);
  assert.equal(cast(0,19).distance,44);
  assert.equal(cast(0,2).distance,44);
  assert.equal(cast(7,12).distance,36);
  demo.impact(tower,cast(0,2).point);
  assert.equal(cast(0,2).hit,false);
  for(let i=0;i<95;i++) demo.update(.1);
  assert.equal(ruin.fracture.hits.length,3);
  assert.ok(ruin.rubble.count > debris);
  assert.ok(ruin.rubble.count>0);
  assert.equal(ruin.moving.length,0);
  assert.ok(ruin.rubble.instanceMatrix.array.every(Number.isFinite));
  // Settlement is random, so check the full footprint instead of one shard.
  const pile = () => {
    let peak = 0;
    for (let x=-10; x<=10; x++) for (let y=34; y<=46; y++) peak = Math.max(peak, demo.height(x,y));
    return peak;
  };
  assert.ok(pile() > 0);
  assert.equal(demo.height(80,90),0);
  demo.impact(gate,cast(5,2).point);
  demo.update(.1);
  demo.reset();
  assert.equal(scene.children.length,initial);
  assert.equal(cast(5,2).building,gate);
  assert.equal(cast(0,2).building,tower);
  assert.equal(pile(),0);
});

test('streamed windows disappear and return on a stationary camera when a building changes', () => {
  const bldGrp = new THREE.Group(), scene = new THREE.Scene(), batchedStaticGrp = new THREE.Group();
  const structures = createStructures(bldGrp,[],{lists:{}});
  const owner = structures.begin('windows')();
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial(),12);
  const transforms = [];
  for(let i=0;i<12;i++) {
    const m = new THREE.Matrix4().makeTranslation(i,1,-5);
    if(i%2===0) m.structure=owner;
    transforms.push(m);
    im.setMatrixAt(i,m);
  }
  im.userData.buildingKit6=true;
  trackInstances(im,transforms);
  bldGrp.add(im);
  structures.bind(batchedStaticGrp);
  const camera=new THREE.PerspectiveCamera(54,1,.1,400);
  const stream = createVisibility({
    camera, scene, bldGrp, batchedStaticGrp, vegGrp:new THREE.Group(), worldGrp:new THREE.Group(),
    crash12:{revision:0}, M:{}, camTreeObstacles:[], syncParkedVehicleInstances(){}, filmTier:()=>false,
  },{structures,currentQuality:'low',renderer:{capabilities:{isWebGL2:true}}});
  stream();
  assert.equal(im.count,12);
  const falling = prepareFracture(owner,flat,()=>.5)();
  falling.breakAt(vec(0,1,-5));
  assert.equal(falling.pieces.reduce((n,p) => n+p.details.length,0),6);
  assert.ok(falling.pieces[0].details[0].copies.geometry === im.geometry);
  assert.equal(falling.update(.1,()=>{}),true);
  const detail = falling.pieces[0].details[0];
  assert.ok(detail.copies.instanceMatrix.array[13] !== 1);
  assert.equal(falling.update(4,()=>{}),false);
  assert.equal(detail.copies.instanceMatrix.array[0],0);
  structures.setFracture(owner,falling);
  assert.ok(falling.intact > 0);
  stream();
  assert.equal(im.count,6);
  assert.equal(im.instanceMatrix.array[12],1);
  structures.setFracture(owner,null);
  falling.dispose();
  stream();
  assert.equal(im.count,12);
  assert.equal(im.instanceMatrix.array[12],0);
});

test('changing weapons neither loses the next click nor bypasses a previous cooldown', () => {
  const kit = createLoadout();
  kit.select(0);
  kit.press();
  assert.ok(kit.advance(.01));
  kit.select(1);
  kit.press();
  assert.ok(kit.advance(.01));
  kit.select(0);
  kit.press();
  assert.equal(kit.advance(.01),false);
  kit.release();
  assert.equal(kit.advance(1),false);
  assert.equal(kit.ammo,11);
});

test('camera avoids the wall beside the shoulder as well as behind the player', () => {
  const player = {x:0,y:0,z:0};
  const box = {cx:.8,cy:-1,hw:.25,hd:2,cos:1,sin:0,maxZ:5};
  const {walkMaxArm} = createCameraCollision({
    player, getGroundHeight:flat, buildingsAt:()=>[box], treesAt:()=>[], camRailObstacles:[],
  });
  assert.equal(walkMaxArm(0,2.6),2.6);
  assert.ok(walkMaxArm(0,2.6,0,0,0,.65,.05) < .8);
  box.maxZ = -Infinity;
  assert.equal(walkMaxArm(0,2.6,0,0,0,.65,.05),2.6);
});

test('a two-second held burst has consistent cadence across frame rates', () => {
  for (const fps of [20,30,60,120]) {
    const kit = createLoadout();
    kit.select(1);
    kit.press();
    kit.advance(0);
    for (let n=0; n<fps*2; n++) kit.advance(1/fps);
    assert.equal(kit.ammo,10);
  }
});

test('a close hit can finish over several frames or be cancelled by restoring the scene', () => {
  const {scene,structures,tower,cast} = blockScene();
  const demo = createDemolition(scene,structures,flat,{dust(){}});
  const {point} = cast(0,2);
  const prepare = prepareFracture(tower,flat);
  let attempts = 0;
  function defer() { return ++attempts < 2 ? undefined : prepare(); }
  demo.impact(tower,point,defer);
  demo.impact(tower,point,defer);
  assert.ok(demo.damaged);
  demo.update(.016);
  assert.equal(attempts,1);
  assert.equal(tower.destroyed,false);
  demo.reset();
  demo.update(.016);
  assert.equal(attempts,1);
  assert.equal(demo.damaged,false);
  demo.impact(tower,point,defer);
  demo.update(.016);
  assert.equal(tower.destroyed,false);
  assert.ok(tower.fracture.intact > 0);
  assert.equal(demo.ruins.length,1);
  demo.reset();
  assert.equal(tower.destroyed,false);
});

test('two queued impacts share one cut, and a high opening leaves the ground floor solid', () => {
  const {scene,structures,tower,cast,colliders}=blockScene();
  const demo=createDemolition(scene,structures,flat,{dust(){}});
  const prepare=demo.prepare(tower);
  let builds=0;
  const finish=()=>{builds++; return prepare();};
  demo.impact(tower,cast(-5,18).point,finish);
  demo.impact(tower,cast(6,17).point,finish);
  demo.update(.016);
  assert.equal(builds,1);
  assert.equal(tower.fracture.hits.length,2);
  assert.equal(cast(-5,18).distance,44);
  assert.equal(cast(6,17).distance,44);
  assert.equal(cast(0,2).distance,36);
  assert.equal(colliders[3].isOpen(0,36,.1,1.7,.4),false);
  assert.equal(colliders[3].isOpen(-5,36,17,1.7,.4),true);
  const first=tower.fracture;
  assert.equal(demo.prepare(tower),null);
  demo.impact(tower,cast(0,2).point);
  assert.equal(tower.fracture,first);
  assert.equal(first.hits.length,3);
  assert.ok(first.falling);
  assert.equal(colliders[3].isOpen(0,36,.1,1.7,.4),true);
  assert.equal(colliders[3].isOpen(7,36,.1,1.7,.4),false);
  demo.reset();
  assert.equal(tower.fracture,null);
  assert.equal(colliders[3].isOpen,undefined);
  assert.equal(cast(6,17).distance,36);
});

test('a glazed opening releases separate slivers and restores the pane on reset', () => {
  const scene = new THREE.Scene(), group = new THREE.Group();
  const structures = createStructures(group,[],{lists:{}});
  const end = structures.begin('window');
  const material = new THREE.MeshStandardMaterial({transparent:true,roughness:.08});
  const pane = new THREE.Mesh(new THREE.BoxGeometry(16,8,.1),material);
  pane.position.set(0,4,-5);
  group.add(pane);
  const owner=end();
  structures.bind(new THREE.Group());
  const demo=createDemolition(scene,structures,flat,{dust(){}});
  const build=demo.prepare(owner);
  build();
  demo.impact(owner,vec(-4,4,-4.95),build);
  demo.update(.016);
  const glass=scene.children.find(m=>m.isInstancedMesh && m.geometry.type==='TetrahedronGeometry');
  assert.ok(glass?.count>0 && glass.count<=96);
  assert.equal(pane.visible,false);
  assert.ok(owner.fracture.intact>0);
  for(let i=0;i<90;i++)demo.update(.1);
  assert.equal(glass.parent,null);
  assert.equal(demo.ruins[0].rubble.count,0);
  demo.reset();
  assert.equal(pane.visible,true);
  assert.equal(scene.children.length,0);
});

test('standing floor sections support the player and remain separately destructible', () => {
  const group=new THREE.Group(), scene=new THREE.Scene();
  const structures=createStructures(group,[],{lists:{}});
  const end=structures.begin('podium');
  const deck=new THREE.Mesh(new THREE.BoxGeometry(32,.65,18),new THREE.MeshStandardMaterial());
  deck.position.set(0,.325,-14);
  group.add(deck);
  const owner=end();
  structures.bind(new THREE.Group());
  const demo=createDemolition(scene,structures,flat,{dust(){}});
  const shoot=x=>traceShot(structures.buildings,demo.terrainAndRubble,vec(x,3,-14),vec(0,-1,0),8);
  const prepare=demo.prepare(owner);
  prepare();
  demo.impact(owner,shoot(-8).point,prepare);
  demo.update(.016);
  assert.ok(demo.height(-8,14)<.01);
  assert.ok(Math.abs(demo.height(8,14)-.65)<1e-4);
  assert.ok(owner.fracture.isOpen(8,14,.10,1.62,.52));
  const hit=shoot(8);
  assert.equal(hit.building,owner);
  demo.impact(owner,hit.point);
  assert.equal(demo.height(8,14),0);
  assert.ok(demo.height(0,14)>.6);
  demo.reset();
  assert.equal(demo.height(0,14),0);
});
