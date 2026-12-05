import { ACCENT, DEFAULT_CENTER, SERVICES } from '../config.js';
import { lerp, toCoord } from '../core/geo.js';
import { pointLabel } from '../core/format.js';
import { el, isMobile } from './dom.js';

const { maplibregl } = window;
const emptyCollection = { type: 'FeatureCollection', features: [] };

export const map = new maplibregl.Map({
  container: 'map',
  style: SERVICES.MAP_STYLE,
  center: DEFAULT_CENTER,
  zoom: 12,
  attributionControl: { compact: true },
});

const ready = new Promise((resolve) => map.once('load', resolve));

ready.then(() => {
  map.addSource('line', { type: 'geojson', data: emptyCollection });
  map.addLayer({
    id: 'line',
    type: 'line',
    source: 'line',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': 5, 'line-opacity': 0.85 },
  });
});

// lines: [{ coords, color }]
export async function drawLines(lines) {
  await ready;
  map.getSource('line').setData({
    type: 'FeatureCollection',
    features: lines
      .filter(({ coords }) => coords.length > 1)
      .map(({ coords, color }) => ({
        type: 'Feature',
        properties: { color },
        geometry: { type: 'LineString', coordinates: coords },
      })),
  });
}

export function createMarker(className, coord, text = '') {
  const element = el('div', { className, textContent: text });
  return new maplibregl.Marker({ element }).setLngLat(coord).addTo(map);
}

let pins = [];

export function drawPins(points) {
  pins.forEach((pin) => pin.remove());
  pins = points.map((point, i) =>
    createMarker('pin', toCoord(point), pointLabel(i, points.length)),
  );
}

export const routeLine = (route) => route.line || route.points.map(toCoord);

export function fitTo(coords) {
  if (!coords.length) return;
  const bounds = coords.reduce(
    (box, coord) => box.extend(coord),
    new maplibregl.LngLatBounds(coords[0], coords[0]),
  );
  const padding = isMobile()
    ? { top: 50, left: 40, right: 40, bottom: window.innerHeight * 0.58 + 30 }
    : { top: 60, bottom: 60, right: 60, left: 420 };
  map.fitBounds(bounds, { padding, maxZoom: 16, duration: 700 });
}

export function showRoute(route) {
  drawPins(route.points);
  drawLines([{ coords: routeLine(route), color: ACCENT }]);
  fitTo(routeLine(route));
}

export function clearMap() {
  drawPins([]);
  drawLines([]);
}

// Menggeser pusat peta agar tidak tertutup panel.
export function setPanelPadding(active) {
  const padding = { top: 0, right: 0, bottom: 0, left: 0 };
  if (active && isMobile()) padding.bottom = window.innerHeight * 0.5;
  else if (active) padding.left = 370;
  map.setPadding(padding);
}

// Marker bergerak halus; loop animasi berhenti sendiri saat sampai tujuan.
export function createGlider(marker, onMove) {
  let frame = 0;
  return {
    moveTo(target, duration) {
      const from = marker.getLngLat().toArray();
      const startedAt = performance.now();
      const step = (now) => {
        const progress = Math.max(0, Math.min(1, (now - startedAt) / duration));
        const position = lerp(from, target, progress);
        marker.setLngLat(position);
        onMove(position);
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(step);
    },
    remove() {
      cancelAnimationFrame(frame);
      marker.remove();
    },
  };
}
