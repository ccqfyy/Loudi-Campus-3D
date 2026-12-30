"""Reproduce a short campus route on Chromium. Pass the site URL, optional tier and lap count."""
from pathlib import Path
import json
import os
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173/'
tier = sys.argv[2] if len(sys.argv) > 2 else 'auto'
laps = int(sys.argv[3]) if len(sys.argv) > 3 else 1
if laps < 1:
    raise SystemExit('lap count must be positive')


def memory_snapshot(session):
    # Collect dead objects after pausing, outside the timed route.
    session.send('HeapProfiler.collectGarbage')
    heap = session.send('Runtime.getHeapUsage')
    return {name: round(value / 2**20, 2) for name, value in heap.items()
            if name in ('usedSize', 'backingStorageSize')}


def browser_pss(browser):
    # Linux PSS apportions shared memory. Includes software GPU processes.
    if not Path('/proc/self/smaps_rollup').exists():
        return None
    session = browser.new_browser_cdp_session()
    try:
        processes = session.send('SystemInfo.getProcessInfo')['processInfo']
        total_kib = 0
        for process in processes:
            path = Path('/proc', str(process['id']), 'smaps_rollup')
            for line in path.read_text().splitlines():
                if line.startswith('Pss:'):
                    total_kib += int(line.split()[1])
                    break
        return round(total_kib / 1024, 1)
    except OSError:
        return None
    finally:
        session.detach()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    session = page.context.new_cdp_session(page)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def inspect_message(msg):
        if msg.type == 'error' or 'GL_INVALID' in msg.text:
            errors.append(msg.text)

    page.on('console', inspect_message)
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('window.__campusState && !document.querySelector("#btn-start").disabled', timeout=90000)
    route = """async ([tier, lap]) => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      if (lap) document.querySelector('#paper-buttons button:last-child').click();
      else if (tier !== 'auto') document.querySelector('[data-quality="'+tier+'"]').click();
      const start = performance.now();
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
        const {submittedGrass} = __grassAndPuddleStats();
        samples.push({ms: Math.round(now-previous), drawCalls, triangles, submittedGrass});
        previous = now;
      }
      document.querySelector('#hold-btn').click();
      const sorted = samples.map(x=>x.ms).sort((a,b)=>a-b);
      const mean = k=>Math.round(samples.reduce((sum,x)=>sum+x[k],0)/samples.length);
      const mark = name => performance.getEntriesByName('campus:' + name)[0].startTime;
      const {geometries, textures} = __perfAudit();
      return {samples, readyMs: Math.round(mark('ready')), firstFrameMs: lap ? null : Math.round(mark('first-frame') - start),
        geometries, textures, tier:__getQualityState().tier, resolution:document.querySelector('#quality-label').textContent,
        frames:samples.length, medianMs:(sorted[5]+sorted[6])/2, maxMs:sorted.at(-1),
        meanGrass:samples[0].submittedGrass == null ? null : mean('submittedGrass'),
        meanCalls:mean('drawCalls'), meanTriangles:mean('triangles')};
    }"""
    for lap in range(laps):
        report = page.evaluate(route, [tier, lap])
        # Keep per-frame logs out of the renderer's console and timed loop.
        for sample in report.pop('samples'):
            print(json.dumps(sample, separators=(',', ':')))
        report['lap'] = lap + 1
        report['heapMiB'] = memory_snapshot(session)
        report['dom'] = session.send('Memory.getDOMCounters')
        report['browserPssMiB'] = browser_pss(browser)
        assert not errors, errors
        assert report['meanTriangles'] > 0
        assert tier == 'auto' or report['tier'] == tier, report
        print(json.dumps(report, ensure_ascii=False), flush=True)
    browser.close()
