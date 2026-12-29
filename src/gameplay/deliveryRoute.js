import { MathUtils } from 'three';

export function distanceTo(player, point) {
  return Math.hypot(player.x - point[0], player.y - point[1]);
}

export function directionTo(player, point) {
  const angle = Math.atan2(player.x - point[0], point[1] - player.y) - player.yaw;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// Each leg starts at a checkpoint. A pickup or a reboarding stop can be a single point.
export function setLeg(job, path, reach, goal = path.at(-1)) {
  job.path = path;
  job.index = path.length > 1 ? 1 : 0;
  job.goal = goal;
  job.reach = reach;
  if (job.r.bag) {
    // Only the distance to the next waypoint changes between frames.
    const remaining = job.remaining = new Float64Array(path.length);
    for (let i = path.length - 2; i >= 0; i--) {
      const [x, y] = path[i], [u, v] = path[i + 1];
      remaining[i] = remaining[i + 1] + Math.hypot(u - x, v - y);
    }
  }
}

export function nextWaypoint({ job, player, camMode }) {
  const speed = Math.abs(player.speed);
  // The mailbag route can cross narrow paths between buildings.
  const lead = job.r.bag ? MathUtils.clamp(speed * .51, 1.7, 3.8)
    : camMode === 2 ? (job.r.spring ? 1.15 : 1.2) : Math.max(3, speed * .63);
  while (job.index < job.path.length - 1 && distanceTo(player, job.path[job.index]) < lead) {
    job.index++;
  }
  return job.path[job.index];
}

export function readyToDeliver({ job, player, camMode }, gap) {
  if (!job.goal) return false;
  gap ??= distanceTo(player, job.goal);
  if (job.r.bag) return gap < job.reach && (camMode !== 4 || Math.abs(player.speed) < 1.8);
  if (job.r.spring && camMode !== 2 && camMode !== 4) return false;
  return gap <= job.reach && (camMode !== 4 || Math.abs(player.speed) < 1.7);
}

export function steerDelivery(runtime, fwd, turn, brake, dt) {
  const { job, player, camMode, assists, loop727 } = runtime;
  if (!assists || !job?.goal || Math.abs(turn) > .28) return [fwd, turn, brake];
  const { bag, spring, rain } = job.r;
  if (rain && (loop727.onboard || job.stage === 'pickup' || job.stage === 'reboard')) return [fwd, turn, brake];
  if (!spring && brake) return [fwd, turn, brake];

  const gap = distanceTo(player, job.goal);
  if ((bag || camMode === 4) && gap < job.reach && fwd >= 0 && (!spring || Math.abs(turn) < .28)) {
    return [0, 0, true];
  }
  if (fwd <= .05 || brake) return [fwd, turn, brake];
  const target = nextWaypoint(runtime);
  if (!target || job.routeError) return [fwd, turn, brake];
  const delta = directionTo(player, target);
  const angle = Math.abs(delta);
  if (!bag && camMode === 2) {
    return [angle > .65 || readyToDeliver(runtime, gap) ? 0 : fwd, MathUtils.clamp(delta * 2.3, -1, 1), false];
  }

  const distance = distanceTo(player, target);
  if (bag) {
    const speed = Math.abs(player.speed);
    // Face a newly selected destination at low speed while holding forward.
    if (angle > 1.02 && speed < 1.4) {
      player.yaw += Math.sign(delta) * Math.min(angle, 2.25 * dt);
      return [0, 0, true];
    }
    const desired = angle > .55 ? 3 : gap < 9 ? 3.8 : distance < 8 ? 4.8 : 8.8;
    return [speed > desired + .4 ? 0 : fwd, MathUtils.clamp(delta * 2.35, -1, 1), speed > desired + 1.05];
  }
  const desired = angle > .58 ? 3 : distance < 9 ? (rain ? 4.05 : 4.1) : (rain ? 9.1 : 10);
  const speed = Math.max(0, player.speed);
  return [speed > desired + .4 ? 0 : fwd, MathUtils.clamp(delta * 2.45, -1, 1), speed > desired + 1];
}
