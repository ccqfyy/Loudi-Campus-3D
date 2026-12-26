const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const modes = new Map([['Digit1', 1], ['Digit2', 2], ['Digit3', 3], ['Digit4', 4]]);
const blockedOnJob = new Set(['KeyR', 'KeyG', 'KeyP', 'KeyF', 'KeyH', ...modes.keys()]);
const singlePress = new Set(['KeyX', 'KeyF', 'KeyP', 'KeyV', 'KeyH', 'Backspace', 'KeyB', 'KeyR']);
const isControl = el => ['INPUT', 'SELECT', 'TEXTAREA'].includes(el?.tagName);

function consume(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

// Capture handles modal UI and exclusive actions. Let the target handle normal
// input before recording held keys and applying shortcuts on window bubble.
export function installKeyboard(doc, keys, runtime, controls) {
  const element = id => doc.getElementById(id);

  function observe(event) {
    const {code} = event;
    const buttons = Array.from(element('ground-observe').querySelectorAll('button'));
    const index = buttons.indexOf(doc.activeElement);
    if ((code === 'Space' || code === 'Enter') && index !== -1) return;
    consume(event);
    if (code === 'Escape') controls.closeGroundLook();
    else if (code === 'Tab') {
      buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus({preventScroll: true});
    } else if (!event.repeat && (code === 'ArrowLeft' || code === 'ArrowRight')) {
      controls.showGroundAngle(controls.observation.index + (code === 'ArrowRight' ? 1 : -1));
    }
  }

  function escape() {
    if (controls.hudHidden) controls.toggleHud();
    else if (runtime.panel) controls.closePanels();
    else if (controls.photoActive) controls.clearPhotoSpotCamera();
    else if (controls.selectedBuilding) controls.clearBuildingHighlight();
    else controls.pauseRide();
  }

  // Fishing and deliveries claim E in capture, even on repeat. Indoor actions
  // are ordinary shortcuts, so a focused control can handle E before the game.
  function interact(event, capture) {
    if (capture) {
      const route = runtime.job?.r;
      const fishing = !element('cast10').hidden && !element('outdoor10').hidden;
      const action = fishing ? controls.cast : route?.bag ? controls.bagDeliver :
        route?.rain ? controls.rainDo : route?.spring ? controls.springAction : null;
      if (action) {
        consume(event);
        if (!event.repeat) action();
      }
    } else if (runtime.currentIndoorVenue === 'gym') controls.launchBasketballShot();
    else if (runtime.currentIndoorVenue === 'library') controls.openLetterModal(runtime.currentSeason || 'spring');
  }

  function capture(event) {
    const {code, repeat} = event;
    if (controls.observation) return observe(event);
    if (element('cover').classList.contains('entering')) return consume(event);
    if (runtime.loop727.onboard && !controls.inPause()) {
      if (!repeat) runtime.loop727.key(code);
      return consume(event);
    }
    if (controls.pressStart()) {
      if (event.target.closest?.('#bag-home')) return;
      if (code !== 'Enter' || doc.activeElement.tagName === 'BUTTON') return event.stopImmediatePropagation();
      consume(event);
      return controls.startJourney();
    }
    if (controls.inPause()) {
      if (code !== 'Escape') return event.stopImmediatePropagation();
      consume(event);
      return controls.resume();
    }
    if (element('letter-modal').classList.contains('show')) {
      if (code === 'Escape') controls.closeLetterModal();
      return consume(event);
    }
    if (runtime.cinemaActive) {
      if (code === 'KeyP' || code === 'Escape') controls.toggleCinemaTour(false);
      return consume(event);
    }
    if (runtime.doorTransit) {
      consume(event);
      runtime.weapons?.key(code, repeat);
      if (code === 'Escape' && !repeat) {
        controls.endCarDoor(true);
        controls.pauseRide();
      }
      return;
    }
    if (runtime.weapons?.wheel.open) {
      runtime.weapons.wheel.key(code);
      return consume(event);
    }
    if (code === 'Escape') {
      consume(event);
      return escape();
    }
    if (isControl(event.target)) return;
    if (runtime.weapons?.key(code, repeat)) return consume(event);
    if (code === 'KeyE') return interact(event, true);
    if (runtime.job && blockedOnJob.has(code)) return consume(event);
    if (code === 'KeyM') {
      consume(event);
      return controls.openPanel('atlas-btn');
    }
    if (code === 'KeyO' && !repeat && controls.canObserve && !runtime.job) {
      consume(event);
      return controls.openGroundLook(element('bic-observe'));
    }
    if (code === 'KeyH') controls.closePanels();
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (repeat && singlePress.has(code)) consume(event);
  }

  function play(event) {
    const {code, repeat} = event;
    if (isControl(doc.activeElement)) {
      if (code === 'Escape') doc.activeElement.blur();
      return;
    }
    const moving = movement.has(code);
    const mode = modes.get(code);
    if (moving && runtime.flyToState) runtime.flyToState = null;
    if ((moving || mode) && controls.photoActive) controls.clearPhotoSpotCamera();
    keys[code] = true;
    if (mode) return mode === 2 ? controls.manualWalkMode() : controls.setMode(mode);
    switch (code) {
      case 'KeyL':
      case 'KeyZ':
        if (!repeat && runtime.camMode === 4 && runtime.activeVehicle.userData.type === 'sport') {
          element(code === 'KeyL' ? 'lights10' : 'hazard10').click();
        }
        break;
      case 'KeyB': controls.playBell(runtime.activeVehicle.userData.type); break;
      case 'KeyV': controls.changeCurrentPov(); break;
      case 'KeyH': controls.toggleHud(); break;
      case 'KeyR': controls.returnToGate(); break;
      case 'Backspace': event.preventDefault(); controls.resetToMainRoad(); break;
      case 'KeyG': controls.summonVehicle(); break;
      case 'KeyX': if (!repeat) controls.toggleParking(); break;
      case 'KeyF': controls.toggleMountOrSwap(); break;
      case 'KeyE': interact(event, false); break;
      case 'KeyP': controls.toggleCinemaTour(); break;
      case 'Escape':
        controls.closeLetterModal();
        if (runtime.cinemaActive) controls.toggleCinemaTour(false);
    }
  }

  doc.addEventListener('keydown', capture, true);
  doc.defaultView.addEventListener('keydown', play);
  doc.defaultView.addEventListener('keyup', event => {
    keys[event.code] = false;
    if (event.code === 'Tab') runtime.weapons?.wheel.close(true);
  });
}
