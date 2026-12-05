import { normalizeCode } from '../core/format.js';
import { exportData, getRoutes, getRuns, importData } from '../data/storage.js';
import { $, el, toast } from '../ui/dom.js';
import { clearMap } from '../ui/map.js';
import { navigate, registerView } from '../ui/router.js';

// Rekomendasi rute berdasarkan kode yang diketik.
function renderMatches() {
  const query = normalizeCode($('code').value);
  const matches = getRoutes()
    .filter((route) => !query || route.code.includes(query))
    .sort((a, b) => (b.code === query) - (a.code === query) || b.created - a.created)
    .slice(0, 8);

  $('matches').replaceChildren(
    ...matches.map((route) => {
      const [first, last] = [route.points[0], route.points.at(-1)];
      const summary = `${first.name} → ${last.name} · ${getRuns(route.id).length} run`;
      return el(
        'button',
        { className: 'item', onclick: () => navigate('ready', route) },
        el('b', { textContent: route.code }),
        el('span', { textContent: summary }),
      );
    }),
  );
}

function createRoute() {
  const code = normalizeCode($('code').value);
  if (!code) {
    $('code').focus();
    toast('Isi kode rute dulu.');
    return;
  }
  navigate('edit', code);
}

function download() {
  const url = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }));
  el('a', { href: url, download: 'pitwall-data.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function upload({ target }) {
  try {
    const saved = importData(await target.files[0].text());
    toast(saved ? 'Data berhasil digabung.' : 'Data tidak bisa disimpan.');
    renderMatches();
  } catch {
    toast('File tidak valid.');
  }
  target.value = '';
}

export function initHome() {
  registerView('home', {
    enter() {
      clearMap();
      renderMatches();
    },
  });
  $('code').oninput = renderMatches;
  $('newRoute').onclick = createRoute;
  $('export').onclick = download;
  $('import').onchange = upload;
}
