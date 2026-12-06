// Firestore tidak menerima array di dalam array dan membatasi dokumen 1 MiB,
// jadi garis rute dan jejak disimpan sebagai teks JSON.
const MAX_TEXT = 900000;

// Menipiskan titik sampai muat; titik pertama dan terakhir dipertahankan.
function packPoints(points) {
  let kept = points;
  let text = JSON.stringify(kept);
  while (text.length > MAX_TEXT) {
    kept = kept.filter((_, i) => i % 2 === 0 || i === kept.length - 1);
    text = JSON.stringify(kept);
  }
  return text;
}

const unpack = (text) => (text ? JSON.parse(text) : null);

export function routeToDoc(route) {
  const { synced: _synced, ...fields } = route;
  return { ...fields, line: route.line ? packPoints(route.line) : null };
}

export function runToDoc(run) {
  const { synced: _synced, ...fields } = run;
  return { ...fields, trace: packPoints(run.trace) };
}

export const routeFromDoc = (doc) => ({ ...doc, line: unpack(doc.line), synced: true });

export const runFromDoc = (doc) => ({ ...doc, trace: unpack(doc.trace), synced: true });