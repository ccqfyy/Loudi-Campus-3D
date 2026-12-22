import { test } from 'node:test';
import assert from 'node:assert/strict';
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
