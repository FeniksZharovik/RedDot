import { formatEta, formatKm, formatTime, pointLabel } from '../core/format.js';
import { rankRuns } from '../core/ranking.js';
import { orient, sameDirection } from '../core/route.js';
import { getRuns } from '../data/storage.js';
import { $, listItem, toast } from '../ui/dom.js';
import { showRoute } from '../ui/map.js';
import { navigate, registerView } from '../ui/router.js';

let base = null;
let reverse = false;

const current = () => orient(base, reverse);

function render() {
  const route = current();
  const all = getRuns(base.id);
  const runs = all.filter((run) => sameDirection(run, route));
  const best = rankRuns(runs).find((run) => run.complete);
  const [first, last] = [base.points[0].name, base.points.at(-1).name];

  $('direction').options[0].textContent = `Maju: ${first} → ${last}`;
  $('direction').options[1].textContent = `Balik: ${last} → ${first}`;
  $('direction').value = reverse ? '1' : '0';

  const estimate =
    !reverse && route.duration
      ? `Estimasi ±${formatEta(route.duration)}, ${formatKm(route.distance)} km. `
      : '';
  const note = reverse
    ? 'Arah balik memakai garis yang sama dibalik; jalur tercepat dihitung ulang saat berjalan. '
    : '';
  const bestText = best ? `, terbaik ${formatTime(best.counted)}` : '';

  $('readyTitle').textContent = route.code;
  $('readyInfo').textContent =
    `${estimate}${note}Cek titik di peta. ${runs.length} run arah ini${bestText}. ` +
    'Tidak cocok? Kembali lalu buat rute baru.';
  $('readyPoints').replaceChildren(
    ...route.points.map((point, i) => listItem(pointLabel(i, route.points.length), point.name)),
  );
  $('compare').disabled = !all.length;
  showRoute(route);
}

function enter(selected) {
  base = selected.base ?? selected;
  reverse = Boolean(selected.reverse);
  render();
}

function startWithGps() {
  if (!navigator.geolocation) toast('Perangkat tidak mendukung GPS.');
  else if (!window.isSecureContext) toast('GPS butuh HTTPS (atau localhost).');
  else navigate('run', { route: current(), simulate: false });
}

export function initReady() {
  registerView('ready', { enter });
  $('direction').onchange = () => {
    reverse = $('direction').value === '1';
    render();
  };
  $('startGps').onclick = startWithGps;
  $('startSim').onclick = () =>
    navigate('run', { route: current(), simulate: true, speedUp: Number($('simSpeed').value) });
  $('compare').onclick = () => navigate('compare', current());
}