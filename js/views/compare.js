import { RUN_COLORS } from '../config.js';
import { formatKm, formatTime } from '../core/format.js';
import { positionAt } from '../core/geo.js';
import { orient, sameDirection } from '../core/route.js';
import { rankRuns, sectorClass, sectorStats } from '../core/ranking.js';
import { getRuns, removeRun } from '../data/storage.js';
import { $, el } from '../ui/dom.js';
import { createMarker, drawLines, drawPins, fitTo, routeLine } from '../ui/map.js';
import { navigate, registerView } from '../ui/router.js';

const MAX_GHOSTS = 6;
const replay = { frame: 0, time: 0, duration: 1, ghosts: [], playing: false };
let route = null;

const colorOf = (index) => RUN_COLORS[index % RUN_COLORS.length];
const seconds = (ms) => (ms / 1000).toFixed(3);

function verdict(ranked) {
  if (!ranked.length) return 'Belum ada run untuk arah ini.';
  const [winner, second] = ranked.filter((run) => run.complete);
  if (!winner) return 'Belum ada run yang mencapai finish.';
  const gap = second
    ? ` Unggul ${seconds(second.counted - winner.counted)}s dari ${second.name}.`
    : '';
  return (
    `Terbaik: ${winner.name} — ${formatTime(winner.counted)}, ` +
    `${winner.stops} stop, ${formatKm(winner.distance)} km.${gap}`
  );
}

function towerRow(run, index, leader, stats) {
  const stripe = el('i');
  stripe.style.background = colorOf(index);

  const average = run.counted ? (run.distance / (run.counted / 1000)) * 3.6 : 0;
  const detail =
    `${formatKm(run.distance)} km · rata ${average.toFixed(0)} / maks ${run.maxKmh.toFixed(0)} km/j` +
    ` · ${run.stops} stop (${(run.penalty / 1000).toFixed(0)}s)`;
  const gap = run.complete && index ? `+${seconds(run.counted - leader.counted)}` : '';

  const remove = el('button', {
    className: 'ghost',
    textContent: '✕',
    title: 'Hapus run',
    onclick: () => {
      if (!window.confirm(`Hapus ${run.name}?`)) return;
      removeRun(run.id);
      navigate(getRuns(route.id).length ? 'compare' : 'ready', route);
    },
  });

  const sectors = run.sectors.map((time, i) =>
    el('div', {
      className: `sec ${sectorClass(time, stats[i])}`,
      textContent: `S${i + 1} ${formatTime(time)}`,
    }),
  );

  const row = el(
    'li',
    {},
    el('em', { textContent: index + 1 }),
    stripe,
    el('div', {}, el('strong', { textContent: run.name }), el('small', { textContent: detail })),
    el(
      'div',
      { className: 'time' },
      el('div', { textContent: run.complete ? formatTime(run.counted) : 'DNF' }),
      el('small', { textContent: gap }),
    ),
    remove,
    el('div', { className: 'sectors' }, ...sectors),
  );
  row.style.animationDelay = `${index * 40}ms`;
  return row;
}

function setTime(time) {
  replay.time = Math.min(time, replay.duration);
  for (const { run, marker } of replay.ghosts) {
    marker.setLngLat(positionAt(run.trace, replay.time));
  }
  $('scrub').value = (replay.time / replay.duration) * 1000;
  $('replayTime').textContent =
    `Waktu terhitung ${formatTime(replay.time)} / ${formatTime(replay.duration)}`;
}

function pause() {
  replay.playing = false;
  cancelAnimationFrame(replay.frame);
  $('replay').textContent = '▶ Replay balapan';
}

function play() {
  if (replay.time >= replay.duration) replay.time = 0;
  replay.playing = true;
  $('replay').textContent = '❚❚ Jeda';

  let last = performance.now();
  const step = (now) => {
    setTime(replay.time + Math.max(0, now - last) * Number($('replaySpeed').value));
    last = now;
    if (replay.time >= replay.duration) pause();
    else replay.frame = requestAnimationFrame(step);
  };
  replay.frame = requestAnimationFrame(step);
}

function createGhosts(ranked) {
  replay.ghosts = ranked.slice(0, MAX_GHOSTS).map((run, i) => {
    const marker = createMarker('car ghostcar', run.trace[0].slice(1, 3), run.name);
    marker.getElement().style.background = colorOf(i);
    return { run, marker };
  });
  replay.duration = Math.max(1, ...replay.ghosts.map(({ run }) => run.trace.at(-1)[0]));
}

function enter(selected) {
  route = selected;
  const ranked = rankRuns(getRuns(route.id).filter((run) => sameDirection(run, route)));
  const stats = sectorStats(ranked, route.points.length - 1);

  $('cmpTitle').textContent = `${route.code} · Klasemen`;
  $('cmpDirection').textContent = route.reverse
    ? 'Arah: Balik — ketuk untuk lihat Maju'
    : 'Arah: Maju — ketuk untuk lihat Balik';
  $('verdict').textContent = verdict(ranked);
  $('tower').replaceChildren(...ranked.map((run, i) => towerRow(run, i, ranked[0], stats)));

  drawPins(route.points);
  // Digambar terbalik agar jejak tercepat berada paling atas.
  drawLines(
    ranked
      .slice(0, MAX_GHOSTS)
      .map((run, i) => ({ coords: run.trace.map((p) => [p[1], p[2]]), color: colorOf(i) }))
      .reverse(),
  );
  fitTo(routeLine(route));
  createGhosts(ranked);
  setTime(0);
}

function leave() {
  pause();
  replay.ghosts.forEach(({ marker }) => marker.remove());
  replay.ghosts = [];
}

export function initCompare() {
  registerView('compare', { enter, leave });
  $('replay').onclick = () => (replay.playing ? pause() : play());
  $('scrub').oninput = ({ target }) => {
    pause();
    setTime((target.value / 1000) * replay.duration);
  };
  $('cmpDirection').onclick = () => navigate('compare', orient(route, !route.reverse));
  $('backReady').onclick = () => navigate('ready', route);
}