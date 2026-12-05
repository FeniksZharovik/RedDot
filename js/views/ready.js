import { formatEta, formatKm, formatTime, pointLabel } from '../core/format.js';
import { rankRuns } from '../core/ranking.js';
import { getRuns } from '../data/storage.js';
import { $, listItem, toast } from '../ui/dom.js';
import { showRoute } from '../ui/map.js';
import { navigate, registerView } from '../ui/router.js';

let route = null;

function enter(selected) {
  route = selected;
  const runs = getRuns(route.id);
  const best = rankRuns(runs).find((run) => run.complete);
  const bestText = best ? `, terbaik ${formatTime(best.counted)}` : '';

  $('readyTitle').textContent = route.code;
  const estimate = route.duration
    ? `Estimasi ±${formatEta(route.duration)}, ${formatKm(route.distance)} km. `
    : '';
  $('readyInfo').textContent =
    estimate +
    `Cek titik di peta. ${runs.length} run tersimpan${bestText}. ` +
    'Tidak cocok? Kembali lalu buat rute baru.';
  $('readyPoints').replaceChildren(
    ...route.points.map((point, i) => listItem(pointLabel(i, route.points.length), point.name)),
  );
  $('compare').disabled = !runs.length;
  showRoute(route);
}

function startWithGps() {
  if (!navigator.geolocation) toast('Perangkat tidak mendukung GPS.');
  else if (!window.isSecureContext) toast('GPS butuh HTTPS (atau localhost).');
  else navigate('run', { route, simulate: false });
}

export function initReady() {
  registerView('ready', { enter });
  $('startGps').onclick = startWithGps;
  $('startSim').onclick = () =>
    navigate('run', { route, simulate: true, speedUp: Number($('simSpeed').value) });
  $('compare').onclick = () => navigate('compare', route);
}