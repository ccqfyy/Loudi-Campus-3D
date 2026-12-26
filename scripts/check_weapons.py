"""Exercise the live game loop, including vehicle exit and level restoration."""
import os
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


def check(browser, target):
    url = target if '://' in target else Path(target).resolve().as_uri()
    width, height = 640, 360
    page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion='reduce')
    page.set_default_timeout(180000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    if url.startswith('file:'):
        # Match the smoke test on browsers that prohibit file navigation.
        # Supply only the standalone document, without a local asset server.
        source = Path(target).resolve()
        url = 'http://offline.invalid/'

        def serve(route):
            if route.request.url == url:
                route.fulfill(path=source, content_type='text/html')
            else:
                errors.append('External dependency: ' + route.request.url)
                route.abort()

        page.route('**/*', serve)
    wait, evaluate = page.wait_for_function, page.evaluate
    press = page.keyboard.press

    def look(dx, dy):
        # Test relative deltas even on Chromium hosts that decline pointer lock.
        evaluate("""([dx,dy]) => document.querySelector('#canvas-wrap canvas').dispatchEvent(
          new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}))""", [dx, dy])

    def fire():
        page.mouse.down()
        page.mouse.up()

    try:
        page.goto(url, wait_until='domcontentloaded')
        wait('window.__weaponState && !document.querySelector("#btn-start").disabled')
        page.check('#economy')
        page.locator('[data-veh=sport]').evaluate('el => el.click()')
        page.locator('#btn-start').click()
        wait('!document.querySelector("#cover").classList.contains("entering") && __renderStats().triangles > 0')
        page.mouse.move(width//2, height//2)
        press('KeyQ')
        wait('__weaponState().weapon === "rpg" && __campusState().mode === 2')
        evaluate('__setCampusPose(260, -82, 0)')
        wait('__weaponState().target === "main"')
        print(target, 'armed after exiting car, target acquired', flush=True)
        look(1700, -28)
        assert evaluate('__weaponState().yaw < -6.28 && __weaponState().pitch > .12')
        press('KeyV')
        assert evaluate('__weaponState().yaw < -6.28 && __campusState().walkEffective === "first"')
        press('KeyV')
        look(-1700, 28)
        page.keyboard.down('KeyD')
        wait('__campusState().x > 260.15')
        page.keyboard.up('KeyD')
        assert evaluate('Math.abs(__weaponState().yaw) < .001 && Math.abs(__campusState().y + 82) < .01')
        evaluate('__setCampusPose(260, -82, 0)')
        print(target, 'free look beyond 360 degrees, POV and strafe OK', flush=True)
        page.keyboard.down('Tab')
        press('ArrowUp')
        page.keyboard.up('Tab')
        assert evaluate('__weaponState().weapon === "pistol"')
        press('KeyV')
        wait('__campusState().walkEffective === "first"')
        fire()
        wait('__weaponState().ammo === 11')
        press('KeyR')
        wait('__weaponState().ammo === 12')
        assert evaluate('__campusState().y === -82')
        press('KeyV')
        press('Digit6')
        page.mouse.down(button='right')
        wait('__campusState().cameraFov === 39')
        page.mouse.down()
        wait('__weaponState().ammo <= 28')
        page.mouse.up()
        page.mouse.up(button='right')
        wait('__campusState().cameraFov === 58')
        assert evaluate('__weaponState().ruins.length === 0')
        print(target, 'wheel, pistol, reload, aim and automatic fire OK', flush=True)
        # Parts of the site have a raised terrace. Compare every sample to
        # its original ground level, including after a reset.
        heights = '''() => {
          const points = [];
          for (let x=211; x<282; x++) for (let y=-52; y<-19; y++)
            points.push({x, y, z:__vehiclePhysics.getGroundHeight(x,y)});
          return points;
        }'''
        before = evaluate(heights)
        distance = evaluate('__weaponState().distance')
        press('Digit7')
        wait('__weaponState().target === "main"')
        fire()
        wait('__weaponState().ruins[0]?.falling')
        assert evaluate('__weaponState().ruins[0].id === "main"')
        press('Escape')
        page.wait_for_selector('#pause-screen:visible')
        paused = evaluate('__weaponState()')
        press('Digit5')
        assert evaluate('__weaponState()') == paused
        press('Escape')
        page.wait_for_selector('#pause-screen', state='hidden')
        print(target, 'RPG hit, collapse paused and resumed', flush=True)
        # Software WebGL can take seconds per frame. Wait for actual impacts
        # and settlement, without advancing the physics clock from the test.
        wait('!__weaponState().ruins[0].falling', timeout=420000)
        wait('!__weaponState().ruins[0].moving && __weaponState().ammo === 1')
        first = evaluate('__weaponState().ruins[0]')
        assert first['hits'] == 1 and 0 < first['broken'] < first['intact']
        assert evaluate('__weaponState().distance') > distance + 2
        evaluate('__setCampusPose(232, -82, 0)')
        wait('__weaponState().target === "main" && __weaponState().distance < 56')
        fire()
        wait('__weaponState().ruins[0].hits === 2')
        wait('!__weaponState().ruins[0].falling && !__weaponState().ruins[0].moving && __weaponState().ammo === 1')
        second = evaluate('__weaponState().ruins[0]')
        assert second['intact'] < first['intact'] and second['broken'] > first['broken']
        assert second['intact']+second['broken'] == first['intact']+first['broken']
        assert evaluate('__weaponState().ruins.length === 1')
        rubble = second['rubble']
        assert rubble > first['rubble'] > 0
        evaluate('__setCampusPose(260, -82, 0)')
        wait('__weaponState().distance > 60')
        print(target, 'two persistent hits on one building, intact sections remain', flush=True)
        after = evaluate(heights)
        rise, point = max(((p['z']-base['z'], p) for base, p in zip(before, after)), key=lambda item: item[0])
        assert rise > 0
        evaluate('p => __setCampusPose(p.x,p.y,0)', point)
        wait('__campusState().z > 0')
        assert abs(evaluate('__campusState().z') - point['z']) < .01
        print(target, 'walked on debris at height', round(point['z'], 2), flush=True)
        press('Escape')
        page.get_by_role('button', name='复原场景并回南门').click()
        wait('__weaponState().ruins.length === 0 && !__weaponState().weapon')
        assert evaluate(heights) == before
        assert evaluate('__campusState().y < -200')
        press('Digit7')
        wait('__weaponState().weapon === "rpg"')
        evaluate('__setCampusPose(260, -82, 0)')
        wait('__weaponState().target === "main"')
        press('KeyQ')
        assert evaluate('__weaponState().weapon === null')
        wait('!document.pointerLockElement')
        # A straight part of a walking loop. Let a live pedestrian enter
        # the sight line rather than injecting a target or setting its HP.
        evaluate('__setCampusPose(272.85, -225, 0)')
        press('Digit5')
        press('KeyV')
        look(0, 17)
        # Process the two clicks on animation frames. Software WebGL can
        # otherwise move the target out of view between remote input calls.
        result = evaluate("""() => new Promise(resolve => {
          const canvas = document.querySelector('#canvas-wrap canvas');
          let target = null, fired = 0, frames = 0, panic = 0;
          function sample() {
            const w = __weaponState();
            panic = Math.max(panic,w.crowd.fleeing);
            if (w.crowd.deaths || ++frames > 220 || (w.shots === 2 && !w.cooldown))
              return resolve({w,panic});
            if (w.person && w.distance > 7 && w.distance < 23 && !w.cooldown &&
                (fired === 0 || (fired === 1 && w.person.id === target && w.person.health === 50))) {
              target = w.person.id;
              fired++;
              for (const type of ['mousedown','mouseup'])
                canvas.dispatchEvent(new MouseEvent(type,{bubbles:true,button:0}));
            }
            requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        })""")
        assert result['panic'] > 0, result
        crowd = result['w']['crowd']
        assert crowd['hits'] == 2 and crowd['deaths'] == 1 and crowd['down'] == 1, result
        press('Escape')
        page.get_by_role('button', name='复原场景并回南门').click()
        wait('!__weaponState().crowd.hits && !__weaponState().crowd.deaths && !__weaponState().weapon')
        print(target, 'live crowd, damage, panic, fall and reset OK', flush=True)
        assert not errors, errors
        print(target, 'collapse, pause,', rubble, 'settled shards, walking and reset OK', flush=True)
    finally:
        if errors:
            print(errors[:3])
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        chromium = os.getenv('CHROMIUM') or shutil.which('chromium')
        browser = pw.chromium.launch(executable_path=chromium, args=['--enable-unsafe-swiftshader'])
        for path in sys.argv[1:] or ['dist/offline.html']:
            check(browser, path)
        browser.close()
