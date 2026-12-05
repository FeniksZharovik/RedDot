import { SERVICES } from '../config.js';
import { toCoord } from '../core/geo.js';

const MAX_SNAP_METERS = 100;
const ROUTING_GAP_MS = 1100; // server publik: maksimal 1 request per detik

let nextRoutingAt = 0;

function placeName({ name, street, city, county, state }) {
  return [name || street, name && street, city || county, state].filter(Boolean).join(', ');
}

// Pencarian alamat (Photon). Panggil dengan debounce.
export async function searchAddress(query, near, signal) {
  const params = new URLSearchParams({ q: query, limit: 5, lat: near.lat, lon: near.lng });
  const response = await fetch(`${SERVICES.SEARCH}?${params}`, { signal });
  if (!response.ok) throw new Error(`Pencarian gagal: ${response.status}`);

  const { features } = await response.json();
  return features.map(({ geometry, properties }) => ({
    lng: geometry.coordinates[0],
    lat: geometry.coordinates[1],
    name: placeName(properties),
  }));
}

async function waitForRoutingSlot() {
  const wait = Math.max(0, nextRoutingAt - Date.now());
  nextRoutingAt = Date.now() + wait + ROUTING_GAP_MS;
  await new Promise((resolve) => setTimeout(resolve, wait));
}

// Jalur jalan dari OSRM, diurutkan dari yang tercepat. Alternatif hanya tersedia
// untuk dua titik. Melempar error jika jalur tidak bisa dihitung.
export async function fetchRoutes(coords) {
  await waitForRoutingSlot();
  const path = coords.map((c) => c.join(',')).join(';');
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    alternatives: coords.length === 2,
  });
  const response = await fetch(`${SERVICES.ROUTING}${path}?${params}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Rute gagal: ${response.status}`);

  const { routes, waypoints } = await response.json();
  return {
    waypoints,
    options: routes
      .map(({ geometry, duration, distance }) => ({
        line: geometry.coordinates,
        duration,
        distance,
      }))
      .sort((a, b) => a.duration - b.duration),
  };
}

// Rencana rute. Titik ditempelkan ke jalan terdekat agar radius checkpoint terjangkau.
export async function planRoute(points) {
  const { options, waypoints } = await fetchRoutes(points.map(toCoord));
  return {
    options,
    points: points.map((point, i) => {
      const { distance, location } = waypoints[i];
      if (distance > MAX_SNAP_METERS) return point;
      return { ...point, lng: location[0], lat: location[1] };
    }),
  };
}