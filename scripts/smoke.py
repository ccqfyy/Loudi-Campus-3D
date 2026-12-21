"""Run against a built page, dev server, or original HTML with Chromium."""
import json
import os
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(browser, target):
    url = target if '://' in target else Path(target).resolve().as_uri()
    page = browser.new_page(viewport={'width': 800, 'height': 600})
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    if url.startswith('file:'):
        # Serve only this document. Reject every external subrequest.
        url = 'http://offline.invalid/'
        def serve(route):
            if route.request.url == url:
                route.fulfill(path=target, content_type='text/html')
            else:
                errors.append('External dependency: ' + route.request.url)
                route.abort()
        page.route('**/*', serve)
    try:
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_function("!document.querySelector('#btn-start').disabled")
        assert page.evaluate("!!window.__campusState"), page.inner_text('#load-note')
        print(target, page.evaluate("""() => ({
            paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
            ready: Math.round(performance.now()), landmarks: __heroGlbStats().loaded
        })"""), flush=True)
        assert page.evaluate('__heroGlbStats().loaded === 4 && __courierInfo().bones > 0')
        revised = page.locator('[data-quality=auto]').count() > 0
        if revised:
            if page.locator('#economy').count():
                page.check('#economy')
                assert page.evaluate('!__getQualityState().auto && !__getQualityState().csmCast.some(Boolean)')
                assert page.evaluate("localStorage.getItem('yuetang.ride.2.economy') === '1'")
            page.keyboard.press('F3')
            if os.getenv('CAMPUS_TIER'):
                tier = os.environ['CAMPUS_TIER']
                page.locator(f'[data-quality={tier}]').evaluate('el => el.click()')
                assert page.evaluate('__getQualityState().tier') == tier
        page.locator('#btn-start').evaluate("""el => {
            el.click();
            // Pause after two animation frames to keep software rendering tests bounded.
            requestAnimationFrame(() => requestAnimationFrame(() => {
                document.dispatchEvent(new KeyboardEvent('keydown', {code:'Escape', bubbles:true}));
            }));
        }""")
        page.wait_for_function("!document.querySelector('#cover').classList.contains('entering') && __renderStats().triangles > 0")
        print(page.evaluate("""() => ({...__renderStats(), elapsed: Math.round(performance.now())})"""), flush=True)
        page.wait_for_selector('#cover', state='hidden')
        page.wait_for_selector('#pause-screen:visible')
        if revised:
            assert 'FPS' in page.inner_text('#perf-overlay')
            assert page.evaluate('!!__frameDiagnostics().frames')
            assert page.evaluate('!!performance.getEntriesByName("campus:ready").length')
            page.locator('[data-quality=medium]').evaluate('el => el.click()')
            assert page.evaluate('!__getQualityState().auto && __grassAndPuddleStats().grassCount === 1800')
            assert page.evaluate('__getQualityState().csmCast.filter(Boolean).length === 2')
            page.locator('[data-quality=auto]').evaluate('el => el.click()')
            assert page.evaluate('__getQualityState().auto')
            if page.locator('#economy').count():
                assert not page.is_checked('#economy')
                assert page.evaluate("localStorage.getItem('yuetang.ride.2.economy') === '0'")
            route = page.evaluate("__smartGuide.planRoute('main_bldg','new_library')")
            assert route and route['nodes'] >= 2, route
            page.evaluate("__smartGuide.clearRoute()")
            page.evaluate("__setWeather('rain')")
            assert page.evaluate("__renderStats().weather === 'rain'")
            page.evaluate("__setWeather('clear')")
            page.locator('#paper-buttons button').last.evaluate('el => el.click()')
            page.wait_for_selector('#cover:visible')
            for vehicle in ('yellow', 'scooter', 'sport'):
                page.locator(f'[data-veh={vehicle}]').evaluate('el => el.click()')
                assert page.evaluate('__campusState().veh') == vehicle
            page.locator('[data-tour=bus]').evaluate('el => el.click()')
            page.locator('#btn-start').evaluate('el => el.click()')
            page.wait_for_selector('body.on727')
            print('F3, quality, grass, route, weather, vehicles, bus OK', flush=True)
        assert not errors, errors
    finally:
        if errors:
            print(json.dumps(errors, ensure_ascii=False)[:1200])
        page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    for path in sys.argv[1:] or ['dist/offline.html']:
        check(browser, path)
    browser.close()
