import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installPointerControls } from '../src/core/pointer.js';
import { installKeyboard } from '../src/core/input.js';

// Exercise both listeners in DOM order. A consumed event never reaches window.
function keyboard(handlers = {}) {
  let capture, play, release;
  const keys = {};
  const runtime = { loop727: { onboard: false } };
  const controls = { inPause: () => false, pressStart: () => false, ...handlers };
  const elements = {
    cover: {classList: {contains: () => false}},
    'letter-modal': {classList: {contains: () => false}},
    cast10: {hidden: true},
    outdoor10: {hidden: true},
  };
  const doc = {
    activeElement: {tagName: 'BODY'},
    getElementById: id => elements[id],
    addEventListener(type, handler, capturing) {
      assert.equal(type, 'keydown');
      assert.equal(capturing, true);
      capture = handler;
    },
    defaultView: {
      addEventListener(type, handler) {
        if (type === 'keydown') play = handler;
        if (type === 'keyup') release = handler;
      },
    },
  };
  installKeyboard(doc, keys, runtime, controls);
  function down(code, repeat = false) {
    const event = {
      code, repeat, target: doc.activeElement,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() { this.stopped = true; },
    };
    capture(event);
    if (!event.stopped) play(event);
    return event;
  }
  return {doc, keys, runtime, controls, elements, down, up: code => release({code})};
}

test('E prioritizes fishing and deliveries over indoor actions, ignoring held repeats for exclusive actions', () => {
  const calls = [];
  const {down, keys, elements, runtime} = keyboard({
    cast: () => calls.push('cast'),
    bagDeliver: () => calls.push('bag'),
    rainDo: () => calls.push('rain'),
    springAction: () => calls.push('spring'),
    launchBasketballShot: () => calls.push('basketball'),
    openLetterModal: season => calls.push('letter-' + season),
  });
  runtime.currentIndoorVenue = 'gym';
  runtime.job = {r: {bag: true}};
  elements.cast10.hidden = elements.outdoor10.hidden = false;
  assert.ok(down('KeyE').defaultPrevented);
  down('KeyE', true);
  elements.outdoor10.hidden = true;
  for (const mission of ['bag', 'rain', 'spring']) {
    runtime.job = {r: {[mission]: true}};
    assert.ok(down('KeyE').stopped);
    down('KeyE', true);
  }
  assert.equal(keys.KeyE, undefined);
  runtime.job = null;
  down('KeyE');
  assert.equal(keys.KeyE, true);
  runtime.currentIndoorVenue = 'library';
  runtime.currentSeason = 'winter';
  down('KeyE');
  assert.deepEqual(calls, ['cast', 'bag', 'rain', 'spring', 'basketball', 'letter-winter']);
});

test('focused form controls accept input without triggering shortcuts or movement', () => {
  const {doc, down, keys, runtime} = keyboard();
  runtime.job = {r: {bag: true}};
  runtime.currentIndoorVenue = 'gym';
  for (const tagName of ['INPUT', 'SELECT', 'TEXTAREA']) {
    doc.activeElement = {tagName};
    for (const code of ['KeyE', 'ArrowDown', 'Digit1', 'KeyM']) {
      const event = down(code);
      assert.ok(!event.stopped && !event.defaultPrevented);
    }
  }
  assert.deepEqual(keys, {});
});

test('movement releases camera locks, keyup clears movement and jobs restrict mode changes', () => {
  const calls = [];
  const {down, up, runtime, keys, controls} = keyboard({
    clearPhotoSpotCamera: () => calls.push('clear'),
    manualWalkMode: () => calls.push('walk'),
    toggleMountOrSwap: () => calls.push('mount'),
  });
  runtime.flyToState = {};
  controls.photoActive = true;
  assert.ok(down('ArrowUp').defaultPrevented);
  assert.equal(keys.ArrowUp, true);
  assert.equal(runtime.flyToState, null);
  up('ArrowUp');
  assert.equal(keys.ArrowUp, false);
  controls.photoActive = false;
  runtime.job = {r: {}};
  assert.ok(down('Digit2').stopped);
  assert.ok(down('KeyF').stopped);
  runtime.job = null;
  down('Digit2');
  down('KeyF');
  down('KeyF', true);
  assert.deepEqual(calls, ['clear', 'walk', 'mount']);
});

test('Escape respects pause, bus and car door transitions before cancelling views', () => {
  const calls = [];
  const {down, runtime, controls, keys} = keyboard({
    inPause: () => true,
    resume: () => calls.push('resume'),
    endCarDoor: cancelled => calls.push(['door', cancelled]),
    pauseRide: () => calls.push('pause'),
    closePanels: () => calls.push('panel'),
    clearPhotoSpotCamera: () => calls.push('photo'),
  });
  runtime.loop727 = {onboard: true, key: code => calls.push(code)};
  runtime.doorTransit = {};
  runtime.panel = 'atlas-btn';
  controls.photoActive = true;
  down('Escape');
  controls.inPause = () => false;
  down('Escape');
  down('Escape', true);
  runtime.loop727.onboard = false;
  down('Escape', true);
  down('Escape');
  runtime.doorTransit = null;
  down('Escape');
  runtime.panel = null;
  down('Escape');
  assert.deepEqual(calls, ['resume', 'Escape', ['door', true], 'pause', 'panel', 'photo']);
  assert.deepEqual(keys, {});
});

test('weapon wheel claims directions and Escape, with reload overriding the gate shortcut only when armed', () => {
  const calls = [];
  const {down, up, runtime, keys, controls} = keyboard({
    pauseRide: () => calls.push('pause'),
    returnToGate: () => calls.push('gate'),
  });
  let armed = true;
  const wheel = {
    open: false,
    key(code) {
      calls.push(code);
      if (code === 'Escape') wheel.close(false);
    },
    close(confirm) {
      if (wheel.open) calls.push(confirm ? 'switch' : 'cancel');
      wheel.open = false;
    },
  };
  runtime.weapons = { wheel, key(code) {
    if (!armed) return false;
    if (code === 'Tab') wheel.open = true;
    if (code === 'KeyR') calls.push('reload');
    return true;
  }};
  down('KeyR');
  down('Tab');
  assert.ok(down('ArrowRight').stopped);
  assert.equal(keys.ArrowRight, undefined);
  up('Tab');
  down('Tab');
  down('Escape');
  up('Tab');
  down('Escape');
  controls.inPause = () => true;
  down('KeyR');
  controls.inPause = () => false;
  armed = false;
  down('KeyR');
  assert.deepEqual(calls, ['reload', 'ArrowRight', 'switch', 'Escape', 'cancel', 'pause', 'gate']);
});

test('touch aiming stays independent of the movement stick and does not select a building', t => {
  const elements = new Map();
  const $id = id => {
    if (!elements.has(id)) elements.set(id, Object.assign(new EventTarget(), {style:{}}));
    return elements.get(id);
  };
  globalThis.window = new EventTarget();
  globalThis.document = {getElementById:$id};
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const player = {yaw:0, pitch:0}, walking = {armed:true, zoom:true, walkCameraYaw:0};
  const pad = $id('touch-pad'), canvas = $id('canvas');
  pad.getBoundingClientRect = () => ({left:0,top:0,width:100,height:100});
  let selections = 0;
  const pointer = installPointerControls({
    renderer: {domElement:canvas}, player, walking, keys:{}, $id,
    handleCanvasBuildingClick() { selections++; },
  }, {camMode:2});

  const stick = {identifier:1, clientX:50, clientY:10};
  const start = {identifier:2, clientX:220, clientY:150};
  const end = {...start, clientX:250, clientY:135};
  function touch(target, type, finger, others = []) {
    const local = type === 'touchend' ? [] : [finger];
    target.dispatchEvent(Object.assign(new Event(type, {cancelable:true}), {
      touches:[...others,...local], targetTouches:local, changedTouches:[finger],
    }));
  }
  touch(pad, 'touchstart', stick);
  touch(canvas, 'touchstart', start, [stick]);
  touch(canvas, 'touchmove', end, [stick]);
  touch(canvas, 'touchend', end, [stick]);
  assert.equal(pointer.touchY,1);
  assert.ok(walking.walkCameraYaw < 0 && player.pitch > 0);
  assert.equal(player.yaw,0);
  touch(pad, 'touchend', stick);
  assert.equal(pointer.touchY,0);
  touch(canvas, 'touchstart', start);
  touch(canvas, 'touchend', start);
  assert.equal(selections,0);
  walking.armed = false;
  touch(canvas, 'touchstart', start);
  touch(canvas, 'touchend', start);
  assert.equal(selections,1);
});

test('free mouse aim wraps continuously, respects the wheel, and exits cleanly on lock loss', t => {
  const elements = new Map();
  const $id = id => {
    if (!elements.has(id)) elements.set(id,Object.assign(new EventTarget(),{style:{}}));
    return elements.get(id);
  };
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(),{getElementById:$id});
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const canvas = $id('canvas');
  const player = {yaw:0,pitch:0}, walking = {armed:true,walkCameraYaw:0};
  let paused = false, delta;
  const wheel = {open:false,move(dx,dy){delta=[dx,dy];},close(){wheel.open=false;}};
  const pointer = installPointerControls({
    renderer:{domElement:canvas},player,walking,keys:{},$id,
    inPause:()=>paused,pauseRide:()=>{paused=true;},
  },{camMode:2,weapons:{wheel}});
  const move = (dx,dy) => window.dispatchEvent(Object.assign(new Event('mousemove'),{
    movementX:dx,movementY:dy,buttons:0,
  }));
  const lock = value => {
    document.pointerLockElement=value;
    document.dispatchEvent(new Event('pointerlockchange'));
  };
  canvas.requestPointerLock=()=>lock(canvas);
  document.exitPointerLock=()=>lock(null);
  pointer.lockAim();
  move(1800,-1800);
  assert.ok(walking.walkCameraYaw < -2*Math.PI);
  assert.equal(player.yaw,0);
  assert.equal(player.pitch,1.32);
  const yaw=walking.walkCameraYaw;
  wheel.open=true;
  move(25,40);
  assert.deepEqual(delta,[25,40]);
  assert.equal(walking.walkCameraYaw,yaw);
  wheel.open=false;
  walking.zoom=true;
  move(-100,0);
  assert.ok(Math.abs(walking.walkCameraYaw-yaw-.208)<1e-8);
  pointer.unlockAim();
  assert.equal(paused,false);
  pointer.lockAim();
  lock(null);
  assert.equal(paused,true);
  const pitch=player.pitch;
  move(100,300);
  assert.equal(player.pitch,pitch);
});
