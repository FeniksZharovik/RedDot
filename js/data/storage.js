
const KEY = 'reddot.v1';
const ACTIVE_KEY = 'reddot.active';
const LEGACY_KEY = 'pitwall.v1';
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

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function onLocalChange(listener) {
  listeners.add(listener);
}

function saveAndNotify() {
  const saved = save();
  listeners.forEach((listener) => listener());
  return saved;
}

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

  if (run?.ownerId) data.deletedRuns.push({ id, ownerId: run.ownerId });
  data.runs = data.runs.filter((item) => item.id !== id);
  return saveAndNotify();
}

export const getAll = () => data;

export function setUser(uid) {
  data.uid = uid;
  return save();
}

export function updateData(changes) {
  Object.assign(data, changes);
  return save();
}

export function signOutCleanup() {
  data.routes = data.routes.filter((route) => !route.synced);
  data.runs = data.runs.filter((run) => !run.synced);
  data.uid = null;
  return save();
}

export function saveActiveRun(run) {
  try {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(run));
  } catch {

  }
}

export function clearActiveRun() {
  try {
    localStorage.removeItem(ACTIVE_KEY);
  } catch {

  }
}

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

export const exportData = () => JSON.stringify({ routes: data.routes, runs: data.runs });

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