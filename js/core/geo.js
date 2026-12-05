// Semua koordinat berformat [lng, lat].
const EARTH_RADIUS = 6371000;
const RAD = Math.PI / 180;

export const toCoord = ({ lng, lat }) => [lng, lat];

export function distance(a, b) {
  const h =
    Math.sin(((b[1] - a[1]) * RAD) / 2) ** 2 +
    Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function lerp(a, b, u) {
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

// Jarak titik ke ruas a-b, agar checkpoint tidak terlewat saat melaju kencang.
export function distanceToSegment(point, a, b) {
  const k = Math.cos(point[1] * RAD);
  const dx = (b[0] - a[0]) * k;
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const projection = length ? ((point[0] - a[0]) * k * dx + (point[1] - a[1]) * dy) / length : 0;
  return distance(point, lerp(a, b, Math.max(0, Math.min(1, projection))));
}

// Posisi pada waktu `ms` dari trace [[ms, lng, lat, kmh], ...].
export function positionAt(trace, ms) {
  let low = 0;
  let high = trace.length - 1;
  if (ms <= trace[low][0]) return trace[low].slice(1, 3);
  if (ms >= trace[high][0]) return trace[high].slice(1, 3);

  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (trace[mid][0] <= ms) low = mid;
    else high = mid;
  }

  const [t0, ...a] = trace[low];
  const [t1, ...b] = trace[high];
  return lerp(a, b, (ms - t0) / (t1 - t0 || 1));
}
