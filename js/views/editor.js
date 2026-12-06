import { ACCENT, MUTED } from '../config.js';
import { formatEta, formatKm, pointLabel } from '../core/format.js';
import { toCoord } from '../core/geo.js';
import { planRoute, searchAddress } from '../data/services.js';
import { addRoute } from '../data/storage.js';
import { $, el, listItem, toast } from '../ui/dom.js';
import { clearMap, drawLines, drawPins, map } from '../ui/map.js';
import { currentView, navigate, registerView } from '../ui/router.js';

const SEARCH_DELAY_MS = 450;
const PLAN_DELAY_MS = 600;

let draft = null;
let searchTimer = 0;
let searchAbort = null;
let planTimer = 0;
let planId = 0; // jawaban untuk susunan titik lama diabaikan
let plan = null; // { options, points }
let chosen = 0;

// Pilihan jalur: yang dipilih berwarna merah, alternatif abu-abu.
function renderPlan() {
  const options = plan?.options ?? [];
  $('options').replaceChildren(
    ...options.map(({ duration, distance }, i) => {
      const row = el(
        'button',
        {
          className: `item${i === chosen ? ' selected' : ''}`,
          onclick: () => {
            chosen = i;
            renderPlan();
          },
        },
        el('b', { textContent: i ? `ALT ${i}` : 'CEPAT' }),
        el('span', { textContent: `±${formatEta(duration)} · ${formatKm(distance)} km` }),
      );
      return row;
    }),
  );
  drawLines(
    options
      .map(({ line }, i) => ({ coords: line, color: i === chosen ? ACCENT : MUTED }))
      .sort((a, b) => (a.color === ACCENT) - (b.color === ACCENT)),
  );
}

async function updatePlan(id) {
  const { points } = draft;
  try {
    const result = await planRoute(points);
    if (id !== planId) return;
    plan = result;
    renderPlan();
    drawPins(plan.points);
  } catch {
    if (id !== planId) return;
    drawLines([{ coords: points.map(toCoord), color: MUTED }]);
    toast('Jalur jalan tidak tersedia, sementara dipakai garis lurus.');
  }
  $('planInfo').textContent = plan ? 'Estimasi tanpa data kemacetan.' : '';
  $('saveRoute').disabled = false;
}

function schedulePlan() {
  clearTimeout(planTimer);
  planId += 1;
  plan = null;
  chosen = 0;
  renderPlan();
  const complete = draft.points.length >= 2;
  $('planInfo').textContent = complete ? 'Mencari jalur tercepat…' : '';
  $('saveRoute').disabled = true;
  if (complete) planTimer = setTimeout(updatePlan, PLAN_DELAY_MS, planId);
}

function render() {
  const { points } = draft;
  const rows = points.map((point, i) => {
    const remove = el('button', {
      textContent: '✕',
      title: 'Hapus titik',
      onclick: () => {
        points.splice(i, 1);
        render();
      },
    });
    return listItem(pointLabel(i, Math.max(points.length, 2)), point.name, remove);
  });

  // Slot kosong supaya jelas titik apa yang masih harus diisi.
  for (let i = points.length; i < 2; i++) {
    const row = listItem(pointLabel(i, 2), 'Ketuk peta atau cari alamat');
    row.classList.add('empty');
    rows.push(row);
  }

  $('points').replaceChildren(...rows);
  drawPins(points);
  schedulePlan();
}

function addPoint({ lng, lat, name }) {
  draft.points.push({ lng, lat, name: name || `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
  render();
}

// Di HP: titik diambil dari crosshair, bukan dari ketukan, agar tidak terhalang jari dan panel.
function addAtCrosshair() {
  const box = $('crosshair').getBoundingClientRect();
  const { lng, lat } = map.unproject([box.left + box.width / 2, box.top + box.height / 2]);
  addPoint({ lng, lat });
}

function resetSearch() {
  clearTimeout(searchTimer);
  searchAbort?.abort();
  $('results').replaceChildren();
}

function selectResult(place) {
  addPoint(place);
  map.easeTo({ center: toCoord(place), zoom: 15 });
  $('search').value = '';
  resetSearch();
}

async function runSearch(query) {
  searchAbort = new AbortController();
  try {
    const places = await searchAddress(query, map.getCenter(), searchAbort.signal);
    $('results').replaceChildren(
      ...places.map((place) =>
        el(
          'button',
          { className: 'item', onclick: () => selectResult(place) },
          el('span', { textContent: place.name }),
        ),
      ),
    );
    if (!places.length) toast('Alamat tidak ditemukan. Ketuk langsung di peta.');
  } catch (error) {
    if (error.name !== 'AbortError') toast('Pencarian gagal. Ketuk langsung di peta.');
  }
}

function onSearchInput() {
  resetSearch();
  const query = $('search').value.trim();
  if (query.length >= 3) searchTimer = setTimeout(() => runSearch(query), SEARCH_DELAY_MS);
}

function addCurrentPosition() {
  if (!navigator.geolocation) {
    toast('Perangkat tidak mendukung GPS.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const point = { lng: coords.longitude, lat: coords.latitude, name: 'Posisi saya' };
      addPoint(point);
      map.easeTo({ center: toCoord(point), zoom: 16 });
    },
    () => toast('Lokasi tidak bisa diakses.'),
    { enableHighAccuracy: true, timeout: 15000 },
  );
}

function saveRoute() {
  const option = plan?.options[chosen];
  const route = {
    id: crypto.randomUUID(),
    code: draft.code,
    points: plan?.points ?? draft.points,
    line: option?.line ?? null,
    duration: option?.duration ?? null,
    distance: option?.distance ?? null,
    created: Date.now(),
  };
  if (!addRoute(route)) toast('Rute tidak bisa disimpan di perangkat ini.');
  navigate('ready', route);
}

function leave() {
  resetSearch();
  clearTimeout(planTimer);
  planId += 1;
}

export function initEditor() {
  registerView('edit', {
    enter(code) {
      draft = { code, points: [] };
      $('editTitle').textContent = code;
      $('search').value = '';
      clearMap();
      render();
    },
    leave,
  });
  map.on('click', ({ lngLat }) => {
    if (currentView() === 'edit') addPoint({ lng: lngLat.lng, lat: lngLat.lat });
  });
  $('search').oninput = onSearchInput;
  $('useHere').onclick = addCurrentPosition;
  $('addCenter').onclick = addAtCrosshair;
  $('saveRoute').onclick = saveRoute;
}