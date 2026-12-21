"""Reproduce a short campus route on Chromium. Pass the site URL and optional tier."""
import json
import os
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173/'
tier = sys.argv[2] if len(sys.argv) > 2 else 'auto'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: print(msg.text, flush=True) if msg.type == 'log' else None)
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('window.__campusState && !document.querySelector("#btn-start").disabled', timeout=90000)
    report = page.evaluate("""async tier => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      if (tier !== 'auto') document.querySelector('[data-quality="'+tier+'"]').click();
      document.querySelector('#btn-start').click();
      const {x, y, yaw} = __campusState();
      for (let i = 0; i < 3; i++) await frame();
      const samples = [];
      let previous = performance.now();
      for (const [cx,cy,angle] of [
        [x,y,yaw], [x,y+2,yaw], [x,y+4,yaw], [x,y+6,yaw],
        [260,-160,0], [260,-152,0], [260,-144,.5], [260,-136,1],
        [530,-56,-1.57], [532,-56,-1.57], [534,-56,-1.57], [536,-56,-1.57]
      ]) {
        __setCampusPose(cx,cy,angle);
        await frame();
        const now = performance.now();
        const {drawCalls,triangles} = __renderStats();
        const row = {ms: Math.round(now-previous), drawCalls, triangles};
        samples.push(row);
        console.log(JSON.stringify(row));
        previous = now;
      }
      document.querySelector('#hold-btn').click();
      const sorted = samples.map(x=>x.ms).sort((a,b)=>a-b);
      const mean = k=>Math.round(samples.reduce((sum,x)=>sum+x[k],0)/samples.length);
      return {tier:__getQualityState().tier, resolution:document.querySelector('#quality-label').textContent,
        frames:samples.length, medianMs:(sorted[5]+sorted[6])/2, maxMs:sorted.at(-1),
        meanCalls:mean('drawCalls'), meanTriangles:mean('triangles')};
    }""", tier)
    assert not errors, errors
    assert report['meanTriangles'] > 0
    print(json.dumps(report, ensure_ascii=False))
    browser.close()
