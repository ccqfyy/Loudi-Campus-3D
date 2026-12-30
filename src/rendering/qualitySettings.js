import { QUALITY_PRESETS, chooseInitialQuality, createFrameBudget } from './quality.js';

function usesSoftwareRenderer(gl) {
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return info && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  } catch {
    return false;
  }
}

// Sizing and automatic decisions share one owner. The scene applies a preset
// only after its materials, lighting and post-processing have been created.
export function createQualitySettings({ renderer, camera, economyOption, device, applyPreset, showActionToast }, runtime) {
  const gl = renderer.getContext();
  const frameLimit = Math.min(renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const softGpu = usesSoftwareRenderer(gl);
  const defaultQuality = chooseInitialQuality({ ...device, software: softGpu });
  const frameBudget = createFrameBudget();
  let currentQuality = economyOption.checked ? 'low' : defaultQuality;
  let userPickedQuality = economyOption.checked;
  let previewScale = 1;

  function computeEffectiveDpr(w, h) {
    const { dprCap, maxPixels } = QUALITY_PRESETS[currentQuality];
    const large = currentQuality === 'uhd' || currentQuality === 'qhd';
    const raw = large ? dprCap : Math.min(window.devicePixelRatio || 1, dprCap);
    const budgetDpr = Math.sqrt(maxPixels / (w * h));
    const limit = frameLimit / Math.max(w, h);
    return Math.min(raw, budgetDpr + 1e-9, limit, softGpu && currentQuality === 'low' ? .66 : 3);
  }

  function applyRenderSize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const rw = runtime.recordSize?.w ?? w, rh = runtime.recordSize?.h ?? h;
    const nativeDpr = computeEffectiveDpr(w, h);
    // Preserve readability on small screens. The HUD stays at CSS resolution.
    const lowerLimit = Math.min(nativeDpr, 300 / Math.min(w, h));
    const dpr = runtime.recordSize ? 1 : Math.max(lowerLimit, nativeDpr * previewScale);
    const canvas = renderer.domElement;
    if (renderer.getPixelRatio() !== dpr || canvas.width !== Math.floor(rw * dpr) || canvas.height !== Math.floor(rh * dpr)) {
      renderer.setDrawingBufferSize(rw, rh, dpr);
    }
    const label = document.getElementById('quality-label');
    if (label) label.textContent = QUALITY_PRESETS[currentQuality].label + ' · ' + canvas.width + ' × ' + canvas.height;
    if (camera.aspect !== rw / rh) {
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
    }
  }
  applyRenderSize();

  function resetPreviewScale() {
    previewScale = 1;
    frameBudget.reset();
    applyRenderSize();
  }
  function adaptQuality(gap) {
    if (runtime.recordSize || document.hidden) return;
    if (runtime.activePhotoSpot && !runtime.cinemaActive) {
      if (previewScale !== 1) resetPreviewScale();
      return;
    }
    if (userPickedQuality && currentQuality !== 'low') return;
    const ceiling = userPickedQuality ? currentQuality : defaultQuality;
    const change = frameBudget.sample(gap, currentQuality, previewScale, runtime.cinemaActive, ceiling);
    if (!change) return;
    if (change.tier) {
      applyQualityTier(change.tier, true, change.scale);
      showActionToast('已自动切换到' + QUALITY_PRESETS[currentQuality].label + '画质，可在设置里手动调整');
    } else {
      previewScale = change.scale;
      applyRenderSize();
    }
  }

  function applyQualityTier(tier, silent = false, scale = 1) {
    if (tier === 'auto') {
      tier = defaultQuality;
      userPickedQuality = false;
    } else if (!silent) {
      userPickedQuality = true;
    }
    if (!Object.hasOwn(QUALITY_PRESETS, tier)) tier = 'medium';
    if (!silent) {
      economyOption.checked = userPickedQuality && tier === 'low';
      try {
        localStorage.setItem('yuetang.ride.2.economy', economyOption.checked ? '1' : '0');
      } catch {
        // The current session still honors the selection.
      }
    }
    currentQuality = tier;
    previewScale = scale;
    frameBudget.reset();
    document.body.classList.toggle('economy', tier === 'low');
    applyRenderSize();
    applyPreset(tier, QUALITY_PRESETS[tier]);
    document.querySelectorAll("#quality-row .q-btn").forEach(b => {
      const active = b.dataset.quality === (userPickedQuality ? tier : 'auto');
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });

    if (!silent) {
      const hint = tier === 'uhd' || tier === 'qhd' ? ' · 如有卡顿可切回电影档' : '';
      showActionToast(document.getElementById('quality-label').textContent + hint);
    }
  }

  function connect() {
    const row = document.getElementById('quality-row');
    row.addEventListener('click', event => {
      const button = event.target.closest('[data-quality]');
      if (button) applyQualityTier(button.dataset.quality);
    });
    economyOption.addEventListener('change', () => applyQualityTier(economyOption.checked ? 'low' : 'auto'));
    window.addEventListener('resize', applyRenderSize);
    userPickedQuality = economyOption.checked;
    applyQualityTier(userPickedQuality ? 'low' : defaultQuality, true);
  }
  return {
    connect, frameLimit, applyQualityTier, applyRenderSize, resetPreviewScale, adaptQuality,
    resetTiming: frameBudget.reset,
    get tier() { return currentQuality; },
    get automatic() { return !userPickedQuality; },
    get scale() { return previewScale; },
    get preset() { return QUALITY_PRESETS[currentQuality]; },
  };
}
