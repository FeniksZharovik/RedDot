import { distanceToSegment, toCoord } from '../core/geo.js';
import { fetchRoutes } from '../data/services.js';

const REFRESH_MS = 30000;
const OFF_ROUTE_MS = 6000; // jeda minimum saat keluar jalur
const OFF_ROUTE_METERS = 60;

const isOffRoute = (position, line) =>
  line.every((end, i) => !i || distanceToSegment(position, line[i - 1], end) > OFF_ROUTE_METERS);

// Menghitung ulang jalur tercepat dari posisi saat ini melewati titik yang tersisa:
// berkala, atau lebih cepat jika pengguna keluar jalur.
export function createLiveRoute(route, onUpdate) {
  let line = null;
  let requestedAt = -Infinity;
  let busy = false;
  let stopped = false;

  return {
    async update(position, passed) {
      const age = performance.now() - requestedAt;
      if (busy || age < OFF_ROUTE_MS) return;
      if (line && age < REFRESH_MS && !isOffRoute(position, line)) return;

      busy = true;
      requestedAt = performance.now();
      try {
        const remaining = route.points.slice(passed + 1).map(toCoord);
        const [fastest] = (await fetchRoutes([position, ...remaining])).options;
        if (!stopped) {
          line = fastest.line;
          onUpdate(fastest);
        }
      } catch {
        // Jaringan bermasalah: jalur terakhir tetap dipakai.
      } finally {
        busy = false;
      }
    },
    stop() {
      stopped = true;
    },
  };
}