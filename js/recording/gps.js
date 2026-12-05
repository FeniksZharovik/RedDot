// Sumber posisi dari GPS perangkat. Mengembalikan objek dengan now() dan stop().
export function startGps(onFix, onError) {
  let wakeLock = null;
  let stopped = false;

  async function keepAwake() {
    if (document.hidden || !navigator.wakeLock) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (stopped) lock.release();
      else wakeLock = lock;
    } catch {
      // Opsional: perekaman tetap berjalan tanpa wake lock.
    }
  }

  const watchId = navigator.geolocation.watchPosition(
    ({ coords, timestamp }) =>
      onFix({
        t: Math.min(Date.now(), timestamp || Date.now()),
        lng: coords.longitude,
        lat: coords.latitude,
        speed: coords.speed,
        acc: coords.accuracy,
      }),
    onError,
    { enableHighAccuracy: true, maximumAge: 0 },
  );

  document.addEventListener('visibilitychange', keepAwake);
  keepAwake();

  return {
    now: () => Date.now(),
    stop() {
      stopped = true;
      navigator.geolocation.clearWatch(watchId);
      document.removeEventListener('visibilitychange', keepAwake);
      wakeLock?.release().catch(() => {});
    },
  };
}
