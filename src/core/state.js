// Keep each game instance independent, including its route and transient camera state.
export function createSession() {
  return {
    currentSeason: 'spring', currentHour: 9.5, currentWeather: 'clear',
    camMode: 4, ridingPov: 'chase', isMounted: true, parkAssist: false,
    rideMotionBlur: 0, chaseSmoothFov: 54, chaseSmoothRoll: 0,
    chaseSafeArmDist: 5.55, chaseCamPulledIn: false,
    activePhotoSpot: null, spotCamLock: null, spotCamTransition: null,
    cinemaActive: false, recordSize: null, groundObservation: null,
    activeNavPath: [], flyToState: null, currentIndoorVenue: null,
    journey: 'free', panel: '', job: null, lastReceipt: null, assists: true, storageOK: true,
  };
}

// Horizontal stops also apply to cameras and indoor transitions. Only a full
// relocation should discard vertical motion or reset the suspension.
export function stopHorizontal(player) {
  player.speed = player.vx = player.vy = 0;
}

export function relocatePlayer(player, x, y, z, yaw = player.yaw) {
  stopHorizontal(player);
  Object.assign(player, { x, y, z, yaw, vz: 0 });
}
