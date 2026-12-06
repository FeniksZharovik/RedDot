// Satu-satunya modul yang menyentuh Firebase SDK (dimuat dari CDN).
import { FIREBASE, FIREBASE_VERSION } from '../config.js';
import { routeFromDoc, routeToDoc, runFromDoc, runToDoc } from './cloud-format.js';

const TIMEOUT_MS = 15000;

const sdk = (name) =>
  import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-${name}.js`);

// Tulisan Firestore tidak pernah selesai saat offline; batasi agar antrean tidak macet.
function withTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Waktu koneksi habis')), TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function connectFirebase() {
  const [{ initializeApp }, auth, store] = await Promise.all([
    sdk('app'),
    sdk('auth'),
    sdk('firestore'),
  ]);
  const app = initializeApp(FIREBASE);
  const session = auth.getAuth(app);
  const db = store.getFirestore(app);

  const routeRef = (id) => store.doc(db, 'routes', id);
  const runRef = (uid, id) => store.doc(db, 'users', uid, 'runs', id);

  async function list(path, convert) {
    // Wajib dari server: hasil ini dipakai untuk memutuskan penghapusan lokal.
    const snapshot = await withTimeout(store.getDocsFromServer(store.collection(db, ...path)));
    return snapshot.docs.map((doc) => convert(doc.data()));
  }

  return {
    onUser: (listener) => auth.onAuthStateChanged(session, listener),
    // Harus dipanggil langsung dari klik agar popup tidak diblokir.
    signIn: () => auth.signInWithPopup(session, new auth.GoogleAuthProvider()),
    signOut: () => auth.signOut(session),
    listRoutes: () => list(['routes'], routeFromDoc),
    listRuns: (uid) => list(['users', uid, 'runs'], runFromDoc),
    saveRoute: (route) => withTimeout(store.setDoc(routeRef(route.id), routeToDoc(route))),
    saveRun: (uid, run) => withTimeout(store.setDoc(runRef(uid, run.id), runToDoc(run))),
    deleteRun: (uid, id) => withTimeout(store.deleteDoc(runRef(uid, id))),
  };
}
