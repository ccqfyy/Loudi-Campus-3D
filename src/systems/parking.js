import { pointInPoly2D, distToPolyEdge } from '../world/geometry.js';

export const PARK_MAX = 3.05;
const PARK_STEP = 0.15, PARK_HALF = 0.88, PARK_FRONT = 1.82, PARK_BACK = 1.77;
export const DOOR_MAX = 1.03;
const DOOR_SIDE = 0.592, DOOR_FRONT = -0.48, DOOR_LENGTH = 1.04;

// Shared by collision probes and the visible animation. Campus (x, y)
// corresponds to Three.js (x, -z), so positive longitudinal points aft.
export function doorWorld(x, y, yaw, lateral, longitudinal) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [x + lateral * c + longitudinal * s, y + lateral * s - longitudinal * c];
}

export function parkBoxDepth(x, y, r, cx, cy, hw, hd, cs, sn) {
  const dx = x - cx,
    dy = y - cy;
  const u = Math.abs(dx * cs + dy * sn) - hw,
    v = Math.abs(-dx * sn + dy * cs) - hd;
  return r - (Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)));
}

function parkSegmentDist(x, y, rl) {
  const vx = rl.x1 - rl.x0,
    vy = rl.y1 - rl.y0;
  const t = Math.max(0, Math.min(1, ((x - rl.x0) * vx + (y - rl.y0) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(x - rl.x0 - vx * t, y - rl.y0 - vy * t);
}

// Parking, pedestrian contacts and the camera use the same nearby obstacles.
// A crash can invalidate the cached neighbourhood through runtime.parkNear.
export function createParking(world, runtime) {
  const { buildingsAt, getGroundHeight, hitsCollider, trafficDepth, lakePts } = world;

  function parkNeighbourhood(x, y, z) {
    const parkNear = runtime.parkNear;
    if (
      parkNear &&
      Math.abs(parkNear.x - x) < 0.65 &&
      Math.abs(parkNear.y - y) < 0.65 &&
      Math.abs(parkNear.z - z) < 0.28
    ) {
      return parkNear;
    }
    const range = 7.4;
    const near = { x, y, z, boxes: [], trees: [], rails: [] };
    for (const b of buildingsAt(x, y, range)) {
      if (b.maxZ < z - 0.65) continue;
      const wx = b.hw * Math.abs(b.cos) + b.hd * Math.abs(b.sin);
      const wy = b.hw * Math.abs(b.sin) + b.hd * Math.abs(b.cos);
      if (Math.abs(b.cx - x) < range + wx && Math.abs(b.cy - y) < range + wy) near.boxes.push(b);
    }
    for (const tr of world.treesAt(x, y, range)) {
      if (Math.abs(tr.x - x) < range && Math.abs(tr.y - y) < range) near.trees.push(tr);
    }
    for (const r of world.rails) {
      if (
        x > Math.min(r.x0, r.x1) - range &&
        x < Math.max(r.x0, r.x1) + range &&
        y > Math.min(r.y0, r.y1) - range &&
        y < Math.max(r.y0, r.y1) + range
      ) {
        near.rails.push(r);
      }
    }
    runtime.parkNear = near;
    return near;
  }

  // Driving handles movable objects in the separate vehicle contact sweep.
  function parkObstacleDepth(x, y, z, r, near, skip = null, driving = false) {
    let depth = driving ? 0 : trafficDepth(x, y, r, z);
    for (const b of near.boxes) {
      if (z >= b.maxZ || (driving && b.loose12)) continue;
      const d = parkBoxDepth(x, y, r, b.cx, b.cy, b.hw, b.hd, b.cos, b.sin);
      if (d > depth && !b.isOpen?.(x, y, z, 1.42, r)) depth = d;
    }
    if (!driving) {
      for (const t of near.trees) {
        if (z < t.maxZ && Math.abs(x - t.x) < 0.4 + r && Math.abs(y - t.y) < 0.4 + r)
          depth = Math.max(depth, 0.36 + r - Math.hypot(x - t.x, y - t.y));
      }
    }
    for (const rl of near.rails) {
      if (z < rl.maxZ + 0.08) depth = Math.max(depth, 0.1 + r - parkSegmentDist(x, y, rl));
    }
    if (!driving) {
      for (const pv of runtime.parkedVehicles) {
        if (pv === skip || pv.item12?.status) continue;
        const px = pv.mesh.position.x,
          py = -pv.mesh.position.z;
        if (Math.abs(px - x) > 2 + r || Math.abs(py - y) > 2 + r || z > pv.mesh.position.y + 1.3) continue;
        const a = pv.mesh.rotation.y,
          car = pv.type === 'sport';
        depth = Math.max(
          depth,
          parkBoxDepth(x, y, r, px, py, car ? PARK_HALF : 0.3, car ? PARK_BACK : 0.75, Math.cos(a), Math.sin(a)),
        );
      }
    }
    if (x > 528 && x < 624 && y > -78 && y < -7) {
      const pier = x >= 530 && x <= 537.5 && Math.abs(y + 56) <= 1.55 - r * 0.25,
        pavilion = Math.hypot(x - 541, y + 56) <= 5.55 - r * 0.25;
      if (!pier && !pavilion) {
        const gap = distToPolyEdge(x, y, lakePts);
        depth = Math.max(depth, pointInPoly2D(x, y, lakePts) ? r + 0.39 + gap : r + 0.39 - gap);
      }
    }
    return depth;
  }

  // Sensor order matches the HUD: front, rear, left, right.
  function parkRange(x, y, yaw, z, near, axis) {
    const rx = Math.cos(yaw),
      ry = Math.sin(yaw),
      fx = -ry,
      fy = rx;
    const forward = axis < 2,
      sign = axis === 1 || axis === 2 ? -1 : 1;
    const edge = axis === 0 ? PARK_FRONT : axis === 1 ? PARK_BACK : PARK_HALF;
    const parallel = forward ? PARK_HALF : 1.48;
    for (let d = 0; d < PARK_MAX; d += PARK_STEP) {
      const a = sign * (edge + d);
      for (let l = -1; l <= 1; l++) {
        const b = l * parallel,
          px = x + (forward ? fx * a + rx * b : rx * a + fx * b),
          py = y + (forward ? fy * a + ry * b : ry * a + fy * b);
        if (parkObstacleDepth(px, py, z + 0.17, 0.13, near) > 0.005)
          return Math.floor(Math.max(0, d - 0.06) * 10) / 10;
      }
    }
    return PARK_MAX;
  }

  function parkCarDepth(x, y, yaw, z, near) {
    let depth = 0;
    const rx = Math.cos(yaw),
      ry = Math.sin(yaw),
      fx = -ry,
      fy = rx;
    for (let a = -1.29; a <= 1.3; a += 0.43) {
      for (const b of [-0.39, 0.39]) {
        depth = Math.max(
          depth,
          parkObstacleDepth(x + fx * a + rx * b, y + fy * a + ry * b, z + 0.16, 0.49, near, null, true),
        );
      }
    }
    return depth;
  }

  function doorSweepFits(x, y, yaw, z, side, near, skip = null) {
    // Sweep the entire hinged slab. A gap at an endpoint alone is not enough.
    for (let i = 1; i <= 8; i++) {
      const a = (DOOR_MAX * i) / 8,
        si = Math.sin(a),
        co = Math.cos(a);
      for (let f = 0.18; f < DOOR_LENGTH + 0.015; f += 0.14) {
        const [px, py] = doorWorld(
          x,
          y,
          yaw,
          side * (DOOR_SIDE + f * si) * 1.36,
          (DOOR_FRONT + f * co) * 1.48,
        );
        if (parkObstacleDepth(px, py, z + 0.295, 0.135, near, skip) > 0.006) return false;
      }
    }
    return true;
  }

  function doorFootPath(ax, ay, bx, by, z, near, skip) {
    const count = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.14));
    for (let i = 0; i <= count; i++) {
      const t = i / count,
        x = ax + (bx - ax) * t,
        y = ay + (by - ay) * t,
        ground = getGroundHeight(x, y);
      if (Math.abs(ground - z) > 0.34 || parkObstacleDepth(x, y, ground + 0.11, 0.46, near, skip) > 0.006)
        return false;
      if (i === count && hitsCollider(x, y, ground + 0.1)) return false;
    }
    return true;
  }

  function parkExit(x, y, yaw, z, near, sideWanted = 0, skip = null) {
    const base = getGroundHeight(x, y);
    for (const side of sideWanted ? [sideWanted] : [-1, 1]) {
      const [sx, sy] = doorWorld(x, y, yaw, side * 1.86, 0);
      const [ox, oy] = doorWorld(x, y, yaw, side * 0.91, 0.5);
      const [mx, my] = doorWorld(x, y, yaw, side * 1.62, 0.62);
      if (!doorSweepFits(x, y, yaw, z, side, near, skip)) continue;
      if (
        !doorFootPath(ox, oy, mx, my, base, near, skip) ||
        !doorFootPath(mx, my, sx, sy, base, near, skip)
      )
        continue;
      return { x: sx, y: sy, z: getGroundHeight(sx, sy), side };
    }
    return null;
  }

  function parkReentry(obj, pv) {
    const { player } = runtime;
    const x = obj.position.x,
      y = -obj.position.z,
      z = getGroundHeight(x, y),
      yaw = obj.rotation.y;
    if (Math.hypot(x - player.x, y - player.y) > 2.35 || Math.abs(z - player.z) > 0.4) return null;
    const lateral = (player.x - x) * Math.cos(yaw) + (player.y - y) * Math.sin(yaw);
    // Begin beside the doors, not on top of the sill or diagonally across the fender.
    if (Math.abs(lateral) < 1.06) return null;
    const near = parkNeighbourhood(x, y, z),
      post = parkExit(x, y, yaw, z, near, Math.sign(lateral), pv);
    if (!post || !doorFootPath(player.x, player.y, post.x, post.y, z, near, pv)) return null;
    return post;
  }

  return { parkNeighbourhood, parkObstacleDepth, parkCarDepth, parkRange, parkExit, parkReentry };
}
