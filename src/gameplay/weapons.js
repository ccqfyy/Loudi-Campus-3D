import * as THREE from 'three';
import { createWeaponWheel } from '../ui/weaponWheel.js';
import { createLoadout, traceShot, weapons } from './ballistics.js';
import { createCrowdCombat } from './crowdCombat.js';
import { createDemolition } from './demolition.js';
import { createWeaponEffects } from './weaponEffects.js';
import { createWeaponModels, poseWeapon } from '../rendering/weaponModels.js';

export function createWeapons({
  scene, camera, walking, walkerArms, terrain, motionPreference, toggleMountOrSwap, setWalkCamera,
  closePanels, clearBuildingHighlight, showActionToast, sound, pressStart, inPause, pointer, $id,
}, runtime) {
  const { player, structures } = runtime;
  const button = $id('weapon-toggle'), reticle = $id('reticle'), ammo = $id('weapon-ammo');
  const status = $id('weapon-status'), selector = $id('weapon-select');
  const slots = [...selector.querySelectorAll('[data-weapon]')];
  const wheel = createWeaponWheel($id('weapon-wheel'), slots, weapons.map(gun => gun.name), slot => {
    if (slot === weapons.length) holster();
    else if (slot !== kit.slot) equip(slot);
  });
  const fx = createWeaponEffects(scene, camera, sound, motionPreference);
  const demolition = createDemolition(scene, structures, terrain, fx, camera);
  const flights = [];
  let kit = createLoadout(), props, pending = null, previousPov, previousPitch, recoil = 0;
  const eye = new THREE.Vector3(), sight = eye.clone(), direction = eye.clone(), near = eye.clone();
  let aim = null, scenery = null, aimRevision = -1, shots = 0, impact = 0, feedback = '';
  const allowed = () => !pressStart() && !inPause() && !runtime.job && !runtime.loop727.onboard &&
    !runtime.cinemaActive && !runtime.groundObservation && !runtime.spotCamLock && !runtime.spotCamTransition &&
    !runtime.doorTransit && !$id('letter-modal').classList.contains('show');
  const trace = (origin, direction, limit) => traceShot(structures.buildings, demolition.terrainAndRubble, origin, direction, limit);
  const crowd = createCrowdCombat(runtime.pedestrianContacts, trace);
  function release() {
    pointer.unlockAim();
    wheel.close();
    kit.release();
    walking.zoom = false;
  }
  function holster() {
    pending = null;
    release();
    if (!walking.armed) return;
    player.yaw = walking.walkCameraYaw;
    walking.armed = false;
    walking.strafe = 0;
    walking.walkPov = previousPov;
    player.pitch = previousPitch;
    document.body.classList.remove('armed');
    button.setAttribute('aria-pressed', 'false');
    props.held[kit.slot].visible = false;
    recoil = 0;
    aim = scenery = null;
    impact = 0;
  }
  function equip(slot) {
    if (!allowed()) return;
    if (runtime.camMode !== 2 && runtime.camMode !== 4) {
      showActionToast('切换到步行模式后即可使用武器');
      return;
    }
    closePanels();
    if (runtime.camMode === 4 && runtime.isMounted) {
      toggleMountOrSwap();
      if (runtime.doorTransit) pending = slot;
    }
    if (runtime.camMode !== 2) return;
    clearBuildingHighlight();
    props ??= createWeaponModels(scene);
    if (!walking.armed) {
      previousPov = walking.walkPov;
      previousPitch = player.pitch;
      walking.walkPov = 'third';
      walking.walkCameraYaw = player.yaw;
      walking.armed = true;
      pointer.lockAim();
      player.pitch = Math.max(.035, player.pitch);
      setWalkCamera(0, true);
      document.body.classList.add('armed');
      button.setAttribute('aria-pressed', 'true');
    }
    props.held[kit.slot].visible = false;
    if (slot !== kit.slot) kit.select(slot);
    props.held[slot].visible = true;
    slots.forEach((el,i) => el.setAttribute('aria-pressed', String(slot === i)));
    recoil = 0;
    updateHud();
  }
  function toggle() {
    if (walking.armed) holster();
    else equip(kit.slot);
  }
  function cycle(delta) {
    equip((kit.slot + delta + weapons.length) % weapons.length);
  }
  function key(code, repeat) {
    const shortcut = /^Digit[567]$/.test(code);
    if (runtime.doorTransit && !runtime.doorTransit.in && !runtime.job) {
      if (shortcut) pending = Number(code.at(-1)) - 5;
      if (code === 'KeyQ' && !repeat) pending = pending === null ? kit.slot : null;
      return true;
    }
    if (runtime.panel || !allowed()) return false;
    if (code === 'KeyQ') { if (!repeat) toggle(); }
    else if (shortcut) { if (!repeat) equip(Number(code.at(-1))-5); }
    else if (!walking.armed) return false;
    else if (code === 'Tab') {
      if (!repeat) { kit.release(); walking.zoom = false; wheel.show(kit.slot); }
    }
    else if (code === 'KeyE') return true;
    else if (code === 'KeyR') kit.refill();
    else if (code === 'KeyC') { if (!repeat) cycle(1); }
    else return false;
    return true;
  }
  function press() {
    if (walking.armed && allowed() && !runtime.panel && !wheel.open) kit.press();
  }
  button.onclick = toggle;
  slots.forEach((el,i) => el.onclick = () => equip(i));
  ammo.onclick = () => kit.refill();
  const fire = $id('t-fire');
  fire.onpointerdown = event => {
    event.preventDefault();
    fire.setPointerCapture(event.pointerId);
    press();
  };
  fire.onpointerup = () => kit.lift();
  fire.onpointercancel = fire.onlostpointercapture = () => kit.lift();
  $id('t-aim').onclick = () => { walking.zoom = !walking.zoom; };

  function updateHud() {
    const {gun, ammo: rounds, reload} = kit;
    const count = String(rounds).padStart(2,'0') + ' / ' + String(gun.capacity).padStart(2,'0');
    const label = reload ? '装填 ' + reload.toFixed(1) + 's' : count;
    if (ammo.textContent !== label) ammo.textContent = label;
    const target = aim?.person ? '行人' : aim?.building ? '建筑' : '';
    const text = impact > 0 && feedback ? feedback : flights.length && gun.rocket ? '飞行中' :
      target ? Math.round(aim.distance) + ' m · ' + target : gun.name;
    if (status.textContent !== text) status.textContent = text;
    selector.style.setProperty('--loaded', reload ? 1-reload/gun.reload : 1);
    reticle.classList.toggle('locked', !!target);
    reticle.classList.toggle('person', !!aim?.person);
    reticle.classList.toggle('hit', impact > 0);
    reticle.style.setProperty('--spread', (walking.zoom ? 3 : 6) + 150*recoil + 'px');
    $id('t-aim').setAttribute('aria-pressed', String(!!walking.zoom));
  }

  function findTarget() {
    camera.getWorldDirection(direction);
    // The geometry is static between impacts. Reuse the sight test if the
    // player is standing still and no settling rubble has changed the floor.
    const revision = structures.revision + demolition.revision;
    if (!scenery || aimRevision !== revision || !eye.equals(camera.position) || !sight.equals(direction)) {
      aimRevision = revision;
      scenery = trace(eye.copy(camera.position), sight.copy(direction), 320);
    }
    // In third person an actor between the camera and the player's
    // shoulder must not draw the muzzle backwards.
    const offset = walking.walkEffective === 'third' ? walking.walkArm : 0;
    near.copy(eye).addScaledVector(sight,offset);
    const person = crowd.trace(near,sight,scenery.distance-offset);
    if (person) person.distance += offset;
    aim = person ?? scenery;
  }
  // Fire against the last visible pose. After the pedestrians advance,
  // refresh the reticle against the poses that will be drawn this frame.
  function drawSight() {
    if (!walking.armed) return;
    findTarget();
    updateHud();
  }
  function fireWeapon() {
    findTarget();
    const {gun, slot} = kit;
    // The eye sets the target, then a second ray checks for obstruction
    // between the character and the sight line (e.g. a nearby wall).
    const from = props.held[slot].localToWorld(new THREE.Vector3(0,0,slot === 0 ? .055 : 0));
    const dir = aim.point.clone().sub(from).normalize();
    if (!gun.rocket) {
      const spread = (recoil * .72 + Math.hypot(walking.walkDrive, walking.strafe) * .0025) * (walking.zoom ? .32 : 1);
      if (spread) {
        const angle = Math.random() * 2 * Math.PI;
        const deviation = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(camera.quaternion);
        dir.addScaledVector(deviation, spread * Math.sqrt(Math.random())).normalize();
      }
    }
    // Check the short section from the shoulder to the grip too. A gun
    // posed through a thin wall cannot start its shot on the far side.
    const shoulder = new THREE.Vector3(player.x,player.z+1.47,-player.y);
    const reach = from.clone().sub(shoulder);
    const length = reach.length();
    const cover = trace(shoulder,reach.normalize(),length);
    if (cover.hit) {
      from.copy(shoulder);
      dir.copy(reach);
    }
    const obstacle = cover.hit ? cover : trace(from, dir, 330);
    const hit = gun.rocket ? obstacle : crowd.trace(from,dir,obstacle.distance) ?? obstacle;
    const muzzle = from.clone().addScaledVector(dir, Math.min(hit.distance, [.19,.71,.56][slot]));
    fx.shot(muzzle, hit, gun);
    crowd.shot(from,hit,dir,gun);
    shots++;
    recoil = Math.min(.105, recoil + gun.recoil);
    if (gun.rocket) {
      const model = props.rocket.clone();
      model.visible = true;
      model.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1), dir);
      model.position.copy(muzzle);
      scene.add(model);
      const prepare = demolition.prepare(hit.building);
      flights.push({ hit, from, dir, model, prepare, revision:structures.revision, distance:0 });
    } else if (hit.person) {
      impact = hit.person.dead ? .52 : .23;
      feedback = hit.person.dead ? '已击倒' : '命中';
    } else if (hit.building) {
      impact = .15;
      feedback = '';
    }
  }
  function fly(rocket, dt) {
    const { from, dir, distance, model } = rocket;
    // A previous, slower-to-arrive rocket may have removed this obstruction.
    if (rocket.revision !== structures.revision) {
      rocket.revision = structures.revision;
      const next = trace(model.position.copy(from).addScaledVector(dir,distance), dir, 330 - distance);
      next.distance += distance;
      if (next.building !== rocket.hit.building || next.building?.fracture) rocket.prepare = demolition.prepare(next.building);
      rocket.hit = next;
    }
    const pos = model.position;
    let { hit } = rocket;
    const step = Math.min(hit.distance - distance, dt * 82);
    // Sweep each flight segment against the live crowd. A person can move
    // into or out of the path after the rocket has left the launcher.
    const contact = crowd.trace(pos.copy(from).addScaledVector(dir,distance),dir,step);
    if (contact) {
      contact.distance += distance;
      hit = contact;
    } else if (rocket.prepare) rocket.prepare(3);
    const end = Math.min(hit.distance, distance + step);
    for (let t = Math.floor(distance / .72) + 1; t * .72 < end; t++) {
      fx.trail(pos.copy(from).addScaledVector(dir, t * .72));
    }
    pos.copy(from).addScaledVector(dir, end);
    rocket.distance = end;
    if (end < hit.distance) return false;
    model.removeFromParent();
    if (!hit.hit) return true;
    fx.blast(hit);
    const struck = crowd.blast(hit);
    if (hit.building) demolition.impact(hit.building, hit.point, rocket.prepare);
    if (struck || hit.building) {
      impact = .4;
      feedback = struck ? '命中' : '';
    }
    return true;
  }
  function update(dt) {
    if (pending !== null && !runtime.doorTransit) {
      const slot = pending;
      pending = null;
      if (runtime.camMode === 2) equip(slot);
    }
    if (walking.armed && (!allowed() || runtime.camMode !== 2 || runtime.panel)) holster();
    impact = Math.max(0, impact - dt);
    for (let i = flights.length - 1; i >= 0; i--) {
      if (fly(flights[i], dt)) flights.splice(i, 1);
    }
    if (walking.armed) {
      recoil *= Math.exp(-10 * dt);
      const loading = kit.reload > 0;
      const fired = kit.advance(dt);
      if (loading && !kit.reload) sound('loaded', 1);
      poseWeapon(props.held[kit.slot], kit.slot, walking, walkerArms, camera, player.pitch, recoil,
        Math.sin(Math.PI * kit.reload / kit.gun.reload));
      if (fired) fireWeapon();
      props.head.visible = kit.ammo > 0;
      if (!motionPreference.matches) camera.rotateX(recoil * .48);
    }
    demolition.update(dt);
    fx.update(dt);
  }
  function reset() {
    holster();
    for (const {model} of flights) model.removeFromParent();
    flights.length = 0;
    impact = shots = 0;
    kit = createLoadout();
    crowd.reset();
    fx.clear();
    demolition.reset();
  }
  function stats() {
    return {
      yaw: walking.armed ? walking.walkCameraYaw : null, pitch: walking.armed ? player.pitch : null,
      weapon: walking.armed ? kit.gun.id : null, ammo: kit.ammo, reload: kit.reload, cooldown:kit.cooldown, shots,
      target: aim?.building?.id ?? null, distance: aim?.distance ?? null,
      person: aim?.person ? {id:aim.person.id, health:aim.person.health??100} : null, crowd:crowd.stats(),
      flight: flights.at(-1)?.distance ?? null,
      buildings: structures.buildings.size,
      ruins: demolition.ruins.map(({owner,fracture,rubble,moving}) => ({
        id:owner.id, hits:fracture.hits.length, intact:fracture.intact, broken:fracture.pieces.length-fracture.intact,
        falling:!!fracture.falling, rubble:rubble.count, moving:moving.length,
      })),
    };
  }
  return { wheel, update, drawSight, press, lift: () => kit.lift(), cycle, key, release, holster, reset, stats,
    height: demolition.height, get damaged() { return demolition.damaged || crowd.damaged; } };
}
