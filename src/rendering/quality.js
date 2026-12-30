// Quality Presets: low (流畅) / medium (均衡) / high (电影)
const QUALITY_PRESETS = {
  low:    { label: "流畅", dprCap: 1.0,  maxPixels: 518400, csmSizes: [0, 0, 0],    godRayScale: 0.0 },
  medium: { label: "均衡", dprCap: 1.25, maxPixels: 1152000, csmSizes: [1024, 768, 0],   godRayScale: 0.72 },
  high:   { label: "电影", dprCap: 1.5,  maxPixels: 2304000, csmSizes: [1536, 1024, 512], godRayScale: 1.0 },
  qhd: {label:'2K',dprCap:2.5,maxPixels:3686400,csmSizes:[2048,1024,768],godRayScale:1},
  uhd: {label:'4K',dprCap:3,maxPixels:8294400,csmSizes:[2048,1536,768],godRayScale:1},
};
const filmTier=t=>t==='high'||t==='qhd'||t==='uhd';

export { QUALITY_PRESETS, filmTier };

// Prefer a conservative first frame on integrated/unknown mobile hardware.
// Missing deviceMemory (not exposed by Safari) is not a signal of low RAM.
export function chooseInitialQuality({software, mobile, memory, cores}) {
  if (software || (memory && memory <= (mobile ? 4 : 2)) || (cores && cores <= 4)) return 'low';
  if (mobile || (memory && memory <= 4) || (cores && cores <= 8)) return 'medium';
  return 'high';
}

// Use elapsed time, not a fixed number of frames. Isolated compilation stalls
// should not lower quality. Resolution recovers more slowly than it falls.
export function createFrameBudget() {
  let count, elapsed, slow, fast, cooldown;
  let promotionDelay = 0, spareMs = 0;
  function reset(delay = 900) {
    count = elapsed = slow = fast = spareMs = 0;
    cooldown = delay;
  }
  reset();

  function sample(ms, tier, scale, flight = false, ceiling = tier) {
    if (!(ms > 0)) return;
    promotionDelay = Math.max(0, promotionDelay - Math.min(ms, 100));
    if (cooldown > 0) {
      cooldown -= ms;
      return;
    }
    count++;
    elapsed += ms;
    if (ms > 36) slow++;
    if (ms < 24) fast++;
    if (count < 6 || elapsed < 850) return;

    const struggling = slow >= count * .6;
    const severe = elapsed / count > 52;
    const spare = fast >= count * .95;
    const floor = flight ? .6 : tier === 'low' ? .65 : .8;
    if (struggling) {
      reset(1200);
      if (scale > floor) return { scale: Math.max(floor, +(scale - (severe ? .2 : .1)).toFixed(2)) };
      if (!flight && tier !== 'low') {
        // Do not jump back to a higher pixel count when switching presets.
        promotionDelay = 30000;
        return { tier: filmTier(tier) ? 'medium' : 'low', scale };
      }
      return;
    }
    const duration = elapsed;
    const headroom = spare && elapsed / count < 20;
    count = elapsed = slow = fast = 0;
    // Keep evaluating slow frames in short windows even during recovery.
    if (spare && scale < 1) {
      spareMs += duration;
      if (spareMs < 4500) return;
      reset(1800);
      return { scale: Math.min(1, +(scale + .05).toFixed(2)) };
    }
    // Recover one tier only after sustained headroom at full resolution.
    // A failed promotion must not trigger a cycle of expensive shader switches.
    const canPromote = tier === 'low' ? ceiling === 'medium' || ceiling === 'high'
      : tier === 'medium' && ceiling === 'high';
    if (!flight && canPromote && !promotionDelay && headroom) {
      spareMs += duration;
      if (spareMs < 12000) return;
      reset(1800);
      return { tier: tier === 'low' ? 'medium' : 'high', scale: .8 };
    }
    reset(0);
  }
  return { reset, sample };
}
