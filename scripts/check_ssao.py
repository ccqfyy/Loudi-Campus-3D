"""Check film-tier ground shading in WebGL without loading the whole campus."""
import os
import shutil
from playwright.sync_api import sync_playwright


def serve(route):
    paths = {
        'three.js': 'node_modules/three/build/three.module.js',
        'postFx.js': 'src/rendering/postFx.js',
        'quality.js': 'src/rendering/quality.js',
    }
    name = route.request.url.split('/')[-1]
    if not name:
        route.fulfill(content_type='text/html', body="""
          <script type="importmap">{"imports":{"three":"/three.js"}}</script>
        """)
    elif name in paths:
        route.fulfill(path=paths[name], content_type='text/javascript')
    else:
        route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.route('**/*', serve)
    page.goto('http://scene.invalid/')
    samples = page.evaluate("""async () => {
      const THREE = await import('/three.js');
      const {createPostFx} = await import('/postFx.js');
      const {filmTier} = await import('/quality.js');
      const renderer = new THREE.WebGLRenderer();
      const gl = renderer.getContext();
      const scene = new THREE.Scene();
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(200, 200),
                                   new THREE.MeshBasicMaterial({color: 0xbcbcbc}));
      plane.rotation.x = -Math.PI / 2;
      scene.add(plane);
      const camera = new THREE.PerspectiveCamera(54, 1, 0.22, 2400);
      camera.position.y = 1.65;
      camera.rotation.x = -0.1;
      const runtime = {renderer, filmTier, currentHour: 10, clearWater5: {render() {}},
                       skyDome: {uniforms: {uLinearTarget: {}}}};
      const fx = createPostFx(runtime);
      return ['high', 'qhd', 'uhd'].map((tier, i) => {
        runtime.currentQuality = tier;
        const width = 384 + i, height = 692 + i;
        renderer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        fx.render(scene, camera);
        if (gl.getError() !== gl.NO_ERROR) throw new Error("Post-processing failed on " + tier);
        // Isolate horizontal bands from dithering and the smooth vignette.
        const pixels = new Uint8Array(128 * 200 * 4);
        gl.readPixels(128, 25, 128, 200, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const rows = Array.from({length: 200}, (_, y) => {
          let sum = 0;
          for (let x = 0; x < 128; x++) sum += pixels[(y * 128 + x) * 4 + 1];
          return sum / 128;
        });
        const jumps = rows.slice(4).map((v, y) => Math.abs(v - rows[y]));
        return {tier, enabled: fx.stats().ssaoEnabled,
                darkest: Math.min(...rows), maxJump: Math.max(...jumps)};
      });
    }""")
    browser.close()
    for result in samples:
        print(result)
        assert result['enabled'] and result['darkest'] > 100 and result['maxJump'] < 2, result
