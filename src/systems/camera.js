import * as THREE from 'three';

export function createCameraCollision({ buildingsAt, treesAt, camRailObstacles, player, getGroundHeight }) {
  function resolveSafeChaseCamDist(px, py, pz, yaw, targetDist, camH) {
    const ox = px, oy = py, oz = pz + 1.32;
    const dx = Math.sin(yaw), dy = -Math.cos(yaw);
    const dz = (camH - oz) / Math.max(0.5, targetDist);
    let minT = targetDist;
    const pad = 0.42;

    // 1. Buildings / walls OBB slab test
    for (const c of buildingsAt(ox, oy, targetDist + 1)) {
      if (oz > c.maxZ + 0.35 && camH > c.maxZ + 0.35) continue;
      // Quick bounding radius reject
      const rx0 = ox - c.cx, ry0 = oy - c.cy;
      const maxR = c.hw + c.hd + targetDist + pad;
      if (Math.abs(rx0) > maxR || Math.abs(ry0) > maxR) continue;
      const lox = rx0 * c.cos + ry0 * c.sin;
      const loy = -rx0 * c.sin + ry0 * c.cos;
      const ldx = dx * c.cos + dy * c.sin;
      const ldy = -dx * c.sin + dy * c.cos;
      const hx = c.hw + pad, hy = c.hd + pad;

      let tMin = 0.0, tMax = minT;
      if (Math.abs(ldx) < 1e-6) {
        if (lox < -hx || lox > hx) continue;
      } else {
        let t1 = (-hx - lox) / ldx, t2 = (hx - lox) / ldx;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      if (Math.abs(ldy) < 1e-6) {
        if (loy < -hy || loy > hy) continue;
      } else {
        let t1 = (-hy - loy) / ldy, t2 = (hy - loy) / ldy;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      if (tMin > 0.12 && tMin < minT) {
        const hitZ = oz + dz * tMin;
        if (c.isOpen) {
          for (let t=tMin; t<=tMax; t+=.18) {
            if (!c.isOpen(ox+dx*t,oy+dy*t,oz+dz*t-.16,.32,pad)) { minT=t; break; }
          }
        } else if (hitZ <= c.maxZ + 0.35) minT = tMin;
      }
    }

    // 2. Tree trunks cylinder test
    for (const tr of treesAt(ox, oy, targetDist + 1.5)) {
      const fx = ox - tr.x, fy = oy - tr.y;
      if (Math.abs(fx) > targetDist + 1.5 || Math.abs(fy) > targetDist + 1.5) continue;
      const b = fx * dx + fy * dy;
      const rad = tr.r + 0.32;
      const cVal = fx * fx + fy * fy - rad * rad;
      const disc = b * b - cVal;
      if (disc > 0) {
        const tHit = -b - Math.sqrt(disc);
        if (tHit > 0.25 && tHit < minT) {
          const hitZ = oz + dz * tHit;
          if (hitZ <= tr.maxZ) minT = tHit;
        }
      }
    }

    // 3. Lake balustrades & terrace railings segment test
    for (let i = 0; i < camRailObstacles.length; i++) {
      const rl = camRailObstacles[i];
      const sx = rl.x1 - rl.x0, sy = rl.y1 - rl.y0;
      const denom = dx * sy - dy * sx;
      if (Math.abs(denom) < 1e-6) continue;
      const qpx = rl.x0 - ox, qpy = rl.y0 - oy;
      const t = (qpx * sy - qpy * sx) / denom;
      const u = (qpx * dy - qpy * dx) / denom;
      if (t > 0.2 && t < minT && u >= -0.02 && u <= 1.02) {
        const hitZ = oz + dz * t;
        if (hitZ <= rl.maxZ + 0.35) minT = t;
      }
    }

    return Math.max(1.15, minT - (minT < targetDist ? 0.18 : 0.0));
  }

  const walkNearWalls=[],walkNearTrees=[];
  function walkMaxArm(yaw,desired,px=player.x,py=player.y,pz=player.z,shoulder=0,pitch=0){
    const cx=Math.sin(yaw),cy=-Math.cos(yaw);
    const rise = shoulder ? -Math.sin(pitch) : .33;
    const depth = shoulder ? Math.cos(pitch) : 1, extra = .16;
    walkNearWalls.length=0;walkNearTrees.length=0;
    for(const c of buildingsAt(px, py, desired + 1)){
      if(c.maxZ<pz+1.04)continue;
      if(Math.abs(c.cx-px)<desired+c.hw+c.hd+.25&&Math.abs(c.cy-py)<desired+c.hw+c.hd+.25)walkNearWalls.push(c);
    }
    for(const tr of treesAt(px, py, desired + 1.5)){
      if(Math.abs(tr.x-px)<desired+1.5&&Math.abs(tr.y-py)<desired+1.5)walkNearTrees.push(tr);
    }
    function constrained(d){
      // Sample the actual arm, including the offset of the aiming camera.
      const across = shoulder * Math.min(1, d / .8);
      const x = px + cx*d*depth - cy*across, y = py + cy*d*depth + cx*across;
      const z = pz + (shoulder ? Math.max(.5, 1.81 + rise*d) : 1.22 + rise*d);
      if(z<getGroundHeight(x,y)+.20)return true;
      for(const c of walkNearWalls){
        if(z>c.maxZ+.14)continue;
        const dx=x-c.cx,dy=y-c.cy;
        if(Math.abs(dx*c.cos+dy*c.sin)<c.hw+extra&&Math.abs(-dx*c.sin+dy*c.cos)<c.hd+extra&&
            !c.isOpen?.(x,y,z-.14,.28,extra))return true;
      }
      for(const tr of walkNearTrees){
        if(z<tr.maxZ&&Math.hypot(x-tr.x,y-tr.y)<tr.r+extra)return true;
      }
      // Low railings use segment bounds (the camera is allowed above a rail).
      for(const rl of camRailObstacles){
        if(z>rl.maxZ+.18||x<Math.min(rl.x0,rl.x1)-.22||x>Math.max(rl.x0,rl.x1)+.22||
           y<Math.min(rl.y0,rl.y1)-.22||y>Math.max(rl.y0,rl.y1)+.22)continue;
        const vx=rl.x1-rl.x0,vy=rl.y1-rl.y0;
        const t=THREE.MathUtils.clamp(((x-rl.x0)*vx+(y-rl.y0)*vy)/(vx*vx+vy*vy||1),0,1);
        if(Math.hypot(x-rl.x0-vx*t,y-rl.y0-vy*t)<.20)return true;
      }
      return false;
    }
    for(let d=.22;d<desired;d+=.19)if(constrained(d))return Math.max(0,d-.24);
    return constrained(desired)?Math.max(0,desired-.24):desired;
  }
  return { resolveSafeChaseCamDist, walkMaxArm };
}
