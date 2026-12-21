// Keep a bounded window of frame intervals. GPU execution is asynchronous,
// so renderer submission time must not be reported as GPU time.
export function createFrameMonitor(renderer) {
  const panel = document.createElement('pre');
  panel.id = 'perf-overlay';
  panel.hidden = true;
  document.body.append(panel);
  const samples = new Float32Array(120);
  let cursor = 0, count = 0, nextRefresh = 0;
  window.addEventListener('keydown', event => {
    if (event.code !== 'F3' || event.repeat) return;
    event.preventDefault();
    panel.hidden = !panel.hidden;
    nextRefresh = 0;
  }, { capture: true });

  function stats() {
    const values = samples.slice(0, count).sort();
    const total = values.reduce((sum, ms) => sum + ms, 0);
    return {
      frames: count,
      fps: total ? Math.round(1000 * count / total) : 0,
      p95: count ? values[Math.ceil(count * .95) - 1] : 0,
    };
  }

  function sample(now, gap, frame, tier, calls, triangles) {
    if (gap > 0) {
      samples[cursor] = gap;
      cursor = (cursor + 1) % samples.length;
      count = Math.min(count + 1, samples.length);
    }
    if (panel.hidden || now < nextRefresh) return;
    nextRefresh = now + 500;
    const {fps, p95} = stats();
    const {width, height} = renderer.domElement;
    const {textures, geometries} = renderer.info.memory;
    panel.textContent = [
      tier + ' · ' + width + ' × ' + height,
      fps + ' FPS · P95 ' + p95.toFixed(1) + ' ms',
      '更新 ' + frame.updateMs.toFixed(1) + ' · 提交 ' + frame.submitMs.toFixed(1) + ' ms',
      '主场景 ' + calls + ' 次绘制 · ' + triangles + ' 三角形',
      textures + ' 纹理 · ' + geometries + ' 几何体',
    ].join('\n');
  }
  return { sample, stats };
}
