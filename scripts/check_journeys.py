"""Single-page regression, using the game's own pose hook to skip long rides."""
import os
import shutil
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    page.set_default_timeout(180000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    def log(msg):
        if msg.type == 'error':
            errors.append(msg.text)
        if msg.text.startswith('FLOW '):
            print(msg.text, flush=True)
    page.on('console', log)
    try:
        page.goto(sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/', wait_until='domcontentloaded')
        page.wait_for_function("!document.querySelector('#btn-start').disabled")
        page.evaluate("""async () => {
          const el = id => document.getElementById(id);
          const state = () => window.__campusState();
          const expect = (ok, task) => {
            if (!ok) throw Error(task + ' ' + JSON.stringify(state()));
          };
          const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
          const key = (code, type='keydown') => document.dispatchEvent(
            new KeyboardEvent(type, {code, bubbles:true, cancelable:true})
          );
          const press = code => { key(code); key(code,'keyup'); };
          const select = tour => {
            expect(!el('cover').classList.contains('hidden'), 'expected cover');
            const button = document.querySelector('[data-tour="' + tour + '"]');
            button.click();
            expect(button.classList.contains('active'), tour + ' selected');
          };
          const start = () => {
            el('btn-start').click();
            expect(el('cover').classList.contains('hidden'), 'cover dismissed');
            expect(el('pause-screen').hidden, 'unpaused');
          };
          const home = () => {
            if (el('pause-screen').hidden) press('Escape');
            expect(!el('pause-screen').hidden, 'expected pause or receipt');
            const button = [...el('paper-buttons').children].find(b => b.textContent.includes('返回首页'));
            expect(!!button, 'expected home action');
            button.click();
            const s = state();
            expect(!el('cover').classList.contains('hidden') && el('pause-screen').hidden, 'back to cover');
            expect(!document.body.classList.contains('on-job') && el('delivery').hidden &&
                   s.springStage === null && s.rainStage === null && s.bagOrder === null,
                   'route state cleared');
          };
          const deliverAt = (x, y) => { window.__setCampusPose(x,y,0); press('KeyE'); };
          if (!el('economy').checked) el('economy').click();
          document.querySelector('[data-veh=yellow]').click();
          document.querySelector('#cover [data-season=winter]').click();
          expect(state().observationEnvironment.season==='winter', 'season selection');
          select('springpost');
          expect(state().observationEnvironment.season==='spring' &&
                 document.querySelector('#cover [data-season=winter]').disabled, 'spring season locked');
          start();
          for (let i=0;i<4 && el('cover').classList.contains('entering');i++) await frame();
          expect(!el('cover').classList.contains('entering') && __renderStats().triangles>0, 'rendered campus');
          expect(state().springStage==='letter' && !el('spring-act').hidden && state().mode===4, 'spring letter');
          press('Digit7');
          press('KeyQ');
          expect(!__weaponState().weapon && state().mode===4 && !el('weapon-toggle').offsetWidth,
                 'weapon controls stay inactive during a delivery');
          press('KeyE');
          expect(state().springStage==='park', 'spring park');
          window.__setCampusPose(524,-56,0,3);
          press('KeyE');
          expect(state().springStage==='park', 'must stop before dismounting');
          deliverAt(524,-56);
          expect(state().springStage==='stamp' && state().mode===2 && state().gait, 'spring walk');
          window.__setCampusPose(531,-56,0);
          press('Backspace');
          expect(state().springStage==='stamp' && state().mode===2 && state().x===524 &&
                 state().springTarget[0]===531, 'rewind to the shore and keep next walking target');
          deliverAt(541,-56);
          expect(state().springStage==='bike', 'spring stamp');
          deliverAt(524,-56);
          expect(state().springStage==='lobby' && state().mode===4, 'spring back on bike');
          deliverAt(352,26);
          expect(state().springStage==='deliver' && state().mode===2, 'spring library');
          press('KeyE');
          expect(!el('pause-screen').hidden && localStorage.getItem('yuetang.ride.2.spring.postmark')==='1', 'spring receipt');
          home();
          console.log('FLOW spring six stages, E interactions, postmark, home OK');

          const before = state().observationEnvironment;
          for (const branch of ['ride','bus']) {
            select('rainpost');
            start();
            const s=state();
            expect(s.rainStage==='pickup' && s.mode===2 && s.observationEnvironment.weather==='rain'
                    && s.observationEnvironment.hour===12 && !el('rain-actions').hidden, 'rain pickup');
            el(branch==='ride'?'rain-bike':'rain-bus').click();
            expect(state().rainBranch===branch, 'rain branch');
            if (branch==='ride') {
              expect(state().rainStage==='square' && state().mode===4, 'rain square');
              deliverAt(304,-172);
              expect(state().rainStage==='deliver', 'rain deliver');
              deliverAt(276.8,-207);
              expect(!el('pause-screen').hidden && localStorage.getItem('yuetang.ride.2.rain.mark.ride')==='1', 'rain receipt');
            } else {
              expect(state().rainStage==='board' && state().mode===2, 'rain walk to bus stop');
              deliverAt(364,10);
              expect(!el('ride727').hidden && el('delivery').hidden, 'board at the library');
              el('rail727').children[3].click();
              el('exit727').click();
              expect(state().rainStage==='reboard' && !el('delivery').hidden, 'alight early');
              press('KeyE');
              expect(!el('ride727').hidden, 'reboard at the same stop');
              el('rail727').children[0].click();
              el('exit727').click();
              expect(state().rainStage==='deliver' && state().mode===2, 'walk from south gate');
              deliverAt(276.8,-207);
              expect(!el('pause-screen').hidden && localStorage.getItem('yuetang.ride.2.rain.mark.bus')==='1', 'bus receipt');
            }
            home();
            const now=state().observationEnvironment;
            expect(now.weather===before.weather && now.hour===before.hour, 'restore rain scene');
            console.log('FLOW rain ' + branch + ', home and restored weather OK');
          }
          expect(el('best-time').textContent.includes('2/2'), 'both rain postmarks on cover');
          select('bag');
          start();
          expect(state().bagOrder.length===0 && state().bagCurrent===null && !el('bag-controls').hidden, 'empty bag');
          document.querySelector('[data-bag=L]').click();
          expect(state().bagCurrent==='L' && state().bagWaypoint, 'library selected');
          window.__setCampusPose(352,26,0,2);
          press('KeyE');
          expect(state().bagOrder.length===0, 'must stop before delivering');
          deliverAt(352,26);
          expect(state().bagOrder.join('')==='L' && !el('pause-screen').hidden, 'library delivered');
          home();
          expect(el('bag-home-code').value==='YT65-L-0', 'saved library');
          el('bag-home').open=true;
          const input=el('bag-import-code');
          input.value='YT65-LL-H';
          el('bag-import').click();
          expect(el('bag-home-code').value==='YT65-L-0' && el('bag-import-status').textContent.includes('无效'), 'reject duplicate');
          input.value='yt65-gl-h';
          input.focus();
          input.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter',bubbles:true,cancelable:true}));
          input.blur();
          expect(el('bag-home-code').value==='YT65-GL-H', 'restore by pressing Enter in import field');
          start();
          expect(state().bagOrder.join('')==='GL' && state().bagCurrent==='H' && state().bagWaypoint, 'resume bag');
          deliverAt(518,-56);
          expect(!el('pause-screen').hidden && el('bag-pause-code').value==='YT65-GLH-0', 'complete bag');
          home();
          console.log('FLOW bag start, route, deliver, saved code, reject duplicate, import, resume, complete, home OK');

          select('free');
          start();
          press('KeyM');
          const map = el('minimap'), rect = map.getBoundingClientRect();
          expect(!el('atlas').hidden && rect.width && rect.height, 'open atlas');
          const click = new MouseEvent('click', {
            clientX:rect.left + rect.width * (276.8 + 580) / 1320,
            clientY:rect.top + rect.height * (340 + 210) / 590,
          });
          map.dispatchEvent(click);
          // MouseEvent rounds its client coordinates to CSS pixels in Chromium.
          expect(el('atlas').hidden &&
                 Math.abs((state().x+580) / 1320 * rect.width - (click.clientX-rect.left)) < .01 &&
                 Math.abs((340-state().y) / 590 * rect.height - (click.clientY-rect.top)) < .01,
                 'teleport using scaled map coordinates');
          el('lm-toggle').click();
          const library = [...el('atlas-places').children].find(b => b.textContent==='新图书馆');
          library.click();
          await frame();
          expect(el('atlas').hidden && !el('visit').hidden, 'library landmark');
          el('visit').click();
          await frame();
          expect(__indoorState().venue==='library' && __indoorState().cardVisible, 'library card');
          press('Digit4');
          expect(state().mode===2 && !state().sportDrive, 'walking only inside the library');
          el('ic-views').children[1].click();
          expect(state().x===369 && state().y===66, 'library window view');
          el('ic-actions').children[3].click();
          expect(__indoorState().letterOpen && el('letter-title').textContent.includes('冬'), 'winter letter');
          press('Escape');
          expect(!__indoorState().letterOpen && el('pause-screen').hidden, 'close letter');
          __triggerIndoorAction('view_stands');
          expect(__indoorState().venue==='gym' && state().y===221.5, 'gym stands view');
          el('ic-actions').querySelector('.primary').click();
          expect(__indoorState().attempts===1 && state().x===338, 'move to foul line and shoot');
          el('exit-hall').click();
          expect(state().mode===4 && !__indoorState().cardVisible, 'leave gym');
          home();
          console.log('FLOW map, landmarks, indoor views, letters, basketball OK');

          start();
          press('Digit1');
          expect(state().mode===1, 'orbit camera');
          press('Digit3');
          expect(state().mode===3 && state().z>=10, 'flight clears the ground');
          press('Digit4');
          press('KeyV');
          expect(state().mode===4 && state().pov==='fpv' && state().cameraFov===66, 'vehicle camera');
          press('KeyV');
          expect(state().pov==='chase' && state().cameraFov===54, 'follow view restored');
          press('Digit2');
          const pos=state();
          expect(pos.mode===2 && pos.gait, 'walk mode');
          key('KeyW');
          for(let i=0;i<4 && Math.hypot(state().x-pos.x,state().y-pos.y)<0.00001;i++) await frame();
          key('KeyW','keyup');
          const step=state();
          expect(step.walkingVelocity>0 && Math.hypot(step.x-pos.x,step.y-pos.y)>0, 'moving on foot');
          press('KeyV');
          expect(state().walkView!==step.walkView, 'walk point of view');
          home();
          console.log('FLOW orbit, flight, vehicle and walk POV, Escape and home OK');

          // Render each model before switching away. Changing only the cover
          // selection doesn't allocate its geometry or textures on the GPU.
          select('free');
          start();
          press('KeyM');
          el('btn-route-drawer').click();
          el('route-start').value='main_bldg';
          el('route-end').value='new_library';
          el('btn-route-go').click();
          expect(el('atlas').hidden && !el('guide-route-drawer').classList.contains('show') &&
                 el('nav-banner').classList.contains('show') && __smartGuide.getState().selected,
                 'route closes the drawer and map, highlights destination');
          await frame();
          el('nb-close').click();
          expect(!el('nav-banner').classList.contains('show') && !__smartGuide.getState().selected,
                 'clearing the route removes its destination highlight');
          __smartGuide.planRoute('main_bldg','new_library');
          const selected = __smartGuide.focusBuilding('new_library');
          __smartGuide.clearRoute();
          expect(selected && __smartGuide.getState().selected === selected && el('bld-info-card').classList.contains('show'),
                 'clearing the route preserves an independently opened card');
          el('bic-close').click();
          console.log('FLOW route and independent building highlight cleanup OK');
          const cycle = async () => {
            for (const type of ['yellow', 'scooter', 'sport']) {
              __vehiclePhysics.setType(type);
              __testRideCamera({mode:4, speed:0});
              await frame();
              await frame();
              expect(state().veh === type, 'switched to ' + type);
            }
            return __perfAudit();
          };
          const first = await cycle();
          const last = await cycle();
          // A few additional scenery meshes can enter the frame as the camera settles.
          expect(last.geometries <= first.geometries + 15 && last.textures <= first.textures + 1,
                 'previous vehicle resources released');
          home();
          console.log('FLOW rendered vehicle swaps and cleanup OK');
        }""")
        assert not errors, errors
    finally:
        if errors: print('PAGE ERRORS', errors[:5], flush=True)
        browser.close()
