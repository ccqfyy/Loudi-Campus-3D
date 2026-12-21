import * as THREE from 'three';

function makeGlowTexture(innerHex, outerRgba) {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0.0, innerHex);
  g.addColorStop(0.35, outerRgba);
  g.addColorStop(1.0, "rgba(255,190,100,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export { makeGlowTexture };
