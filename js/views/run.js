import { ACCENT, MUTED, TRACKING } from '../config.js';
import { formatEta, formatKm, formatTime } from '../core/format.js';
import { distance, toCoord } from '../core/geo.js';
import { sameDirection } from '../core/route.js';
import { Tracker } from '../core/tracker.js';
import { addRun, clearActiveRun, getRuns, saveActiveRun } from '../data/storage.js';
import { startGps } from '../recording/gps.js';
import { createLiveRoute } from '../recording/live-route.js';
import { startSimulator } from '../recording/simulator.js';
import { $, el, toast } from '../ui/dom.js';
import {
  createGlider,
  createMarker,
  drawLines,
  map,
  routeLine,
  setPanelPadding,
} from '../ui/map.js';
import { navigate, registerView } from '../ui/router.js';

const TRAIL_REDRAW_MS = 950;
const HUD_REFRESH_MS = 100;
const BACKUP_MS = 3000;
// Dipegang selama merekam, agar tab lain tidak menganggap perjalanan ini terputus.
export const RECORDING_LOCK = 'reddot-recording';

let session = null;
let followCamera = true;

function setFollow(value) {
  followCamera = value;
  $('follow').textContent = `Kunci kamera: ${value ? 'ON' : 'OFF'}`;
}

function paintHud() {
  const { tracker, source } = session;
  const stats = tracker?.snapshot(source.now()) ?? {
    counted: 0,
    penalty: 0,
    stops: 0,
    stopped: false,
  };

  $('clock').textContent = formatTime(stats.counted);
  $('kmh').textContent = !tracker || stats.stopped ? 0 : Math.round(tracker.kmh);
  $('km').textContent = formatKm(tracker?.distance ?? 0);
  $('pen').textContent = `${(stats.penalty / 1000).toFixed(1)}s`;
  $('stops').textContent = stats.stops;

  const [text, state] = !tracker
    ? ['SIAP', '']
    : stats.stopped
      ? ['PENALTI', 'stop']
      : ['MELAJU', 'go'];
  $('flag').textContent = text;
  $('flag').className = `flag ${state}`;

  tracker?.sectorTimes().forEach((time, i) => {
    const box = $('sectors').children[i];
    box.textContent = `S${i + 1} ${formatTime(time)}`;
    box.className = 'sec green';
  });
}

// Timer baru dimulai setelah posisi berada di titik START.
function tryStart(fix) {
  const away = distance(toCoord(fix), toCoord(session.route.points[0]));
  const atStart = fix.acc <= TRACKING.MAX_ACCURACY && away <= TRACKING.RADIUS + fix.acc;

  if (!session.simulate && !atStart) {
    session.glider.moveTo(toCoord(fix), 400);
    $('runInfo').textContent =
      `Menuju START: ${Math.round(away)} m lagi (akurasi ±${Math.round(fix.acc)} m).`;
    return false;
  }

  session.tracker = new Tracker(session.route.points, fix.t);
  $('runInfo').textContent = session.simulate ? 'Mode simulasi.' : 'Merekam. Timer berjalan.';
  return true;
}

function drawTrail() {
  const now = performance.now();
  if (now - session.drawnAt < TRAIL_REDRAW_MS && !session.tracker.done) return;
  session.drawnAt = now;
  drawLines([
    { coords: session.ahead, color: MUTED },
    { coords: session.trail, color: ACCENT },
  ]);
}

function onFix(fix, draw = true) {
  if (!session || (!session.tracker && !tryStart(fix))) return;
  if (!session.tracker.add(fix)) return;

  const position = toCoord(fix);
  session.trail.push(position);
  if (draw) session.glider.moveTo(position, session.simulate ? 1000 : 900);
  drawTrail();
  if (session.tracker.done) complete();
  else session.live.update(position, session.tracker.splits.length);
}

function showFastest({ line, duration, distance }) {
  session.ahead = line;
  $('eta').hidden = false;
  $('eta').textContent =
    `Jalur tercepat: sisa ±${formatEta(duration)} · ${formatKm(distance)} km (tanpa data macet)`;
  session.drawnAt = 0;
  drawTrail();
}

function buildRun() {
  const { id, route, tracker, source, simulate, name } = session;
  return {
    id,
    routeId: route.id,
    name,
    sim: simulate,
    reverse: Boolean(route.reverse),
    created: Date.now(),
    ...tracker.result(source.now()),
  };
}

function backup() {
  if (session?.tracker && !session.tracker.done) saveActiveRun(buildRun());
}

// Dipanggil saat FINISH tercapai.
function complete() {
  const { route } = session;
  const run = buildRun();
  if (addRun(run)) toast(`Finish! ${formatTime(run.counted)}`);
  else toast('Penyimpanan penuh atau diblokir. Hapus run lama.');
  navigate('compare', route);
}

// Dibatalkan dari dalam aplikasi: tidak disimpan.
function abort(message) {
  const { route } = session;
  toast(message);
  navigate('ready', route);
}

function cancel() {
  if (!session.tracker || window.confirm('Batalkan perjalanan? Rekaman tidak disimpan.')) {
    abort('Perjalanan dibatalkan.');
  }
}

function holdRecordingLock() {
  let release = () => {};
  const held = new Promise((resolve) => {
    release = resolve;
  });
  navigator.locks?.request(RECORDING_LOCK, { mode: 'shared' }, () => held);
  return release;
}

function runName(route, simulate) {
  const count = getRuns(route.id).filter((run) => sameDirection(run, route)).length;
  return `${simulate ? 'SIM' : 'RUN'}${route.reverse ? ' BALIK' : ''} ${count + 1}`;
}

function enter({ route, simulate, speedUp }) {
  const start = toCoord(route.points[0]);
  const marker = createMarker('car', start);

  session = {
    id: crypto.randomUUID(),
    name: runName(route, simulate),
    route,
    simulate,
    tracker: null,
    trail: [],
    drawnAt: 0,
    ahead: routeLine(route),
    live: createLiveRoute(route, showFastest),
    glider: createGlider(marker, (position) => {
      if (followCamera && !map.isZooming()) map.jumpTo({ center: position });
    }),
  };

  setFollow(true);
  $('eta').hidden = true;
  drawLines([{ coords: routeLine(route), color: MUTED }]);
  setPanelPadding(true);
  map.easeTo({ center: start, zoom: 16, duration: 600 });

  $('sectors').replaceChildren(
    ...route.points
      .slice(1)
      .map((_, i) => el('div', { className: 'sec', textContent: `S${i + 1} —` })),
  );
  $('runInfo').textContent = 'Menunggu GPS. Jaga layar tetap menyala.';

  session.source = simulate
    ? startSimulator(routeLine(route), speedUp, onFix, () =>
        abort('Simulasi tidak melewati semua titik, tidak disimpan.'),
      )
    : startGps(onFix, (error) => {
        $('runInfo').textContent = error.code === 1 ? 'Izin lokasi ditolak.' : 'Sinyal GPS lemah…';
      });

  paintHud();
  session.hudTimer = setInterval(paintHud, HUD_REFRESH_MS);
  session.backupTimer = setInterval(backup, BACKUP_MS);
  session.releaseLock = holdRecordingLock();
}

function leave() {
  clearInterval(session.hudTimer);
  clearInterval(session.backupTimer);
  session.releaseLock();
  session.live.stop();
  clearActiveRun();
  session.source.stop();
  session.glider.remove();
  setPanelPadding(false);
  session = null;
}

export function initRun() {
  registerView('run', { enter, leave });
  $('stopRun').onclick = cancel;
  $('follow').onclick = () => setFollow(!followCamera);
  map.on('dragstart', () => {
    if (session) setFollow(false);
  });
  window.addEventListener('beforeunload', (event) => {
    if (session?.tracker) event.preventDefault();
  });
  window.addEventListener('pagehide', backup);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) backup();
  });
}