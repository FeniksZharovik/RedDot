const KEY = 'reddot.v1';
const ACTIVE_KEY = 'reddot.active';
const LEGACY_KEY = 'pitwall.v1'; // nama proyek lama, agar data tidak hilang
const COLLECTIONS = ['routes', 'runs'];

function load() {
  try {
    return (
      JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY)) || {
        routes: [],
        runs: [],
      }
    );
  } catch {
    return { routes: [], runs: [] };
  }
}

let data = load();

// Mengembalikan false jika penyimpanan penuh atau diblokir.
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export const getRoutes = () => data.routes;
export const getRuns = (routeId) => data.runs.filter((run) => run.routeId === routeId);

export function addRoute(route) {
  data.routes.push(route);
  return save();
}

export function addRun(run) {
  data.runs.push(run);
  return save();
}

export function removeRun(id) {
  data.runs = data.runs.filter((run) => run.id !== id);
  return save();
}

// Salinan perjalanan yang sedang direkam, untuk dijadikan DNF jika aplikasi ditutup.
export function saveActiveRun(run) {
  try {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(run));
  } catch {
    // Penyimpanan penuh: perekaman tetap berjalan.
  }
}

export function clearActiveRun() {
  try {
    localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // Penyimpanan diblokir: tidak ada yang perlu dihapus.
  }
}

// Mengembalikan true jika ada perjalanan terputus yang disimpan sebagai DNF.
export function recoverActiveRun() {
  try {
    const run = JSON.parse(localStorage.getItem(ACTIVE_KEY));
    if (!run) return false;
    const saved = addRun({ ...run, complete: false });
    if (saved) clearActiveRun();
    return saved;
  } catch {
    return false;
  }
}

export const exportData = () => JSON.stringify(data);

// Menggabungkan data dari file; item dengan id yang sama dilewati.
export function importData(json) {
  const incoming = JSON.parse(json);
  if (!COLLECTIONS.every((key) => Array.isArray(incoming[key]))) {
    throw new Error('Format data tidak valid');
  }
  for (const key of COLLECTIONS) {
    const known = new Set(data[key].map((item) => item.id));
    data[key].push(...incoming[key].filter((item) => !known.has(item.id)));
  }
  return save();
}