// Penyimpanan lokal. Menjadi sumber data aplikasi, juga saat offline atau belum login.
const KEY = 'reddot.v1';
const ACTIVE_KEY = 'reddot.active';
const LEGACY_KEY = 'pitwall.v1'; // nama proyek lama, agar data tidak hilang
const COLLECTIONS = ['routes', 'runs'];

const emptyData = () => ({ routes: [], runs: [], deletedRuns: [], uid: null });

function load() {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    return { ...emptyData(), ...JSON.parse(raw) };
  } catch {
    return emptyData();
  }
}

let data = load();
const listeners = new Set();

// Mengembalikan false jika penyimpanan penuh atau diblokir.
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

// Dipanggil setiap ada perubahan yang perlu dikirim ke cloud.
export function onLocalChange(listener) {
  listeners.add(listener);
}

function saveAndNotify() {
  const saved = save();
  listeners.forEach((listener) => listener());
  return saved;
}

// Run milik akun lain di perangkat ini tidak ditampilkan.
const isVisible = (run) => !run.ownerId || run.ownerId === data.uid;

export const getRoutes = () => data.routes;
export const getRuns = (routeId) =>
  data.runs.filter((run) => run.routeId === routeId && isVisible(run));

const withOwner = (item) => (data.uid ? { ...item, ownerId: data.uid } : item);

export function addRoute(route) {
  data.routes.push(withOwner(route));
  return saveAndNotify();
}

export function addRun(run) {
  data.runs.push(withOwner(run));
  return saveAndNotify();
}

export function removeRun(id) {
  const run = data.runs.find((item) => item.id === id);
  // Dicatat agar penghapusan juga sampai ke cloud, termasuk jika sedang offline.
  if (run?.ownerId) data.deletedRuns.push({ id, ownerId: run.ownerId });
  data.runs = data.runs.filter((item) => item.id !== id);
  return saveAndNotify();
}

// ---- Dipakai oleh sinkronisasi cloud ----

export const getAll = () => data;

export function setUser(uid) {
  data.uid = uid;
  return save();
}

export function updateData(changes) {
  Object.assign(data, changes);
  return save();
}

// Saat keluar akun, salinan yang sudah ada di cloud dibuang dari perangkat.
export function signOutCleanup() {
  data.routes = data.routes.filter((route) => !route.synced);
  data.runs = data.runs.filter((run) => !run.synced);
  data.uid = null;
  return save();
}

// ---- Perjalanan yang sedang direkam ----

// Salinan perjalanan, untuk dijadikan DNF jika aplikasi ditutup.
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

// ---- Ekspor / impor ----

export const exportData = () => JSON.stringify({ routes: data.routes, runs: data.runs });

// Menggabungkan data dari file; item dengan id yang sama dilewati.
export function importData(json) {
  const incoming = JSON.parse(json);
  if (!COLLECTIONS.every((key) => Array.isArray(incoming[key]))) {
    throw new Error('Format data tidak valid');
  }
  for (const key of COLLECTIONS) {
    const known = new Set(data[key].map((item) => item.id));
    const added = incoming[key]
      .filter((item) => !known.has(item.id))
      .map((item) => ({ ...item, synced: false }));
    data[key].push(...added);
  }
  return saveAndNotify();
}