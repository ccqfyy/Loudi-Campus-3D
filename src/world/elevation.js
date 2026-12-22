import * as THREE from 'three';

export function createElevation(streets61, lakeHeight) {
  // Campus speed bump zones (synced 1:1 with web/campus_models.js)
  const SPEED_BUMPS=[[260,-175,0],[166,-120,Math.PI/2],[167,45,Math.PI/2],[171,225,Math.PI/2],[348,-50,Math.PI/2],[400,65,Math.PI/2],[562,85,Math.PI/2],[-6,-19,0],[58,-18.5,0],[220,9,0],[376,10,0],[420,10,0],[495,10,0],[-122,59,Math.PI/2]].map(([bx,by,ang])=>({bx,by,cos:Math.cos(ang),sin:Math.sin(ang),half:streets61.nearest(bx,by).road.h-.21}));

  // Accurate ground elevation query: Main Teaching Building upper terrace (Z=2.10m),
  // symmetrical left/right sloped ramps (Z=0.14 -> 2.12m), central 3-flight stairs, & speed bumps
  function getGroundHeight(x, y) {
    if(Math.abs(x+85)<3.19&&y>=71.7&&y<=128)return .086;
    if(x>524&&x<648&&y>=-88&&y<4&&!(x<548&&Math.abs(y+56)<7))return lakeHeight(x, y);
    if(x>=350.81&&x<=373.19&&y>31.7&&y<84){
      const d=(71-y)/.91-36;
      if(d>1.92)return .056+.045*THREE.MathUtils.smoothstep(y,31.7,36.4928);
      if(d>0)return .10+.246*(Math.abs(x-362)<3.075?1-d/1.92:1-Math.floor(d/.64)/3);
      return .346-.246*THREE.MathUtils.clamp((-d-2.91)/1.99,0,1);
    }
    let z=0;
    if(Math.hypot(x-541,y+56)<6.0)return .55;
    if(x>=524&&x<537&&Math.abs(y+56)<=1.92)return .5*Math.min(1,(x-524)/3);
    if(x>175&&x<337&&y<-28&&y>-70){x=260+(x-255)/1.09;y+=13;}
    // 1. Main Teaching Building Forecourt zone (X: 188..332, Y: -54..-20)
    if (x >= 188 && x <= 332 && y >= -54 && y <= -20) {
      // Upper drop-off terrace apron (X=191..329, Y=-32.2..-20.8, Z=2.10)
      if (x >= 191 && x <= 329 && y >= -32.2 && y <= -20.8) {
        z = Math.max(z, 2.10);
      }
      // Central 3-flight grand ceremonial staircase (X=247..273, Y=-48.5..-31.5)
      if (x >= 246.8 && x <= 273.2 && y >= -48.6 && y <= -31.4) {
        const t = Math.max(0, Math.min(1, (y - (-48.5)) / 17.0));
        // Add subtle step cadence ripple over the 3 flights (flat on landings)
        const onLanding = (y >= -44.0 && y <= -42.2) || (y >= -37.7 && y <= -35.9);
        const ripple = onLanding ? 0 : Math.sin(t * Math.PI * 36) * 0.018;
        z = Math.max(z, 0.05 + t * 2.05 + ripple);
      }
      // Symmetrical Left (side=-1) & Right (side=+1) upward sloped asphalt ramps
      for (let sIdx = 0; sIdx < 2; sIdx++) {
        const side = sIdx === 0 ? -1 : 1;
        const x0 = 260 + side * 58.0, y0 = -48.6;
        const ux = -side * 36.0, uy = 16.8;  // uphill axis (0 -> 1)
        const vx =  side * 8.2,  vy = -3.4;  // width axis (0 -> 1)
        const det = ux * vy - uy * vx;
        const dx = x - x0, dy = y - y0;
        const u = (dx * vy - dy * vx) / det;
        const v = (ux * dy - uy * dx) / det;
        if (u >= -0.05 && u <= 1.06 && v >= -0.08 && v <= 1.08) {
          const uc = Math.max(0, Math.min(1, u));
          z = Math.max(z, 0.14 + uc * (2.12 - 0.14));
        }
        // Triangular sloped green island between staircase and ramp
        const ax = 260 + side * 15.6, ay = -48.4;
        const bx = 260 + side * 55.8, by = -48.4;
        const cx = 260 + side * 15.6, cy = -32.2;
        const d00 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
        const d01 = (bx - ax) * (cx - ax) + (by - ay) * (cy - ay);
        const d11 = (cx - ax) * (cx - ax) + (cy - ay) * (cy - ay);
        const d20 = (x - ax) * (bx - ax) + (y - ay) * (by - ay);
        const d21 = (x - ax) * (cx - ax) + (y - ay) * (cy - ay);
        const denom = d00 * d11 - d01 * d01;
        const bw = (d11 * d20 - d01 * d21) / denom;
        const cw = (d00 * d21 - d01 * d20) / denom;
        if (bw >= -0.02 && cw >= -0.02 && (bw + cw) <= 1.02) {
          z = Math.max(z, 0.18 + Math.max(0, Math.min(1, cw)) * (2.12 - 0.18));
        }
      }
    }
    return z;
  }

  function findSpeedBumpHit(x, y) {
    for (let i = 0; i < SPEED_BUMPS.length; i++) {
      const sb = SPEED_BUMPS[i];
      const dx = x - sb.bx, dy = y - sb.by;
      const lx = dx * sb.cos + dy * sb.sin;
      const ly = -dx * sb.sin + dy * sb.cos;
      if (Math.abs(lx) <= 0.42 && Math.abs(ly) <= sb.half) return i;
    }
    return -1;
  }

  return { getGroundHeight, findSpeedBumpHit };
}
