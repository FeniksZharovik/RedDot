import { connectFirebase } from '../data/firebase.js';
import * as storage from '../data/storage.js';
import { createSync } from '../data/sync.js';
import { $, toast } from '../ui/dom.js';

const confirmShare = (count) =>
  window.confirm(
    `Ada ${count} rute di perangkat ini. Bagikan ke semua pengguna RedDot yang login?\n\n` +
      'Titik rumah atau kantor akan terlihat. Pilih Batal untuk tetap menyimpannya di perangkat.',
  );

const LOGIN_ERRORS = {
  'auth/popup-blocked': 'Popup diblokir. Izinkan popup untuk situs ini.',
  'auth/unauthorized-domain': 'Domain ini belum ada di Authorized domains Firebase.',
  'auth/operation-not-allowed': 'Login Google belum diaktifkan di Firebase.',
};

// Popup ditutup atau digantikan klik berikutnya: bukan kegagalan.
const IGNORED_ERRORS = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

function showStatus(text) {
  $('syncStatus').textContent = text;
}

function describeError(error) {
  if (error.code === 'permission-denied') return 'Akses ditolak: periksa Firestore Rules.';
  return 'Belum tersinkron. Data aman di perangkat dan dicoba lagi nanti.';
}

// `onSynced` dipanggil setelah data lokal berubah karena akun atau cloud.
export async function initAccount(onSynced) {
  const button = $('login');
  let cloud;

  try {
    cloud = await connectFirebase();
  } catch (error) {
    console.error(error);
    showStatus('Cloud tidak bisa dimuat. Data disimpan di perangkat.');
    return;
  }

  const sync = createSync({ storage, remote: cloud, confirmShare });
  let user = null;

  async function run(action) {
    if (!user) return;
    showStatus('Menyinkronkan…');
    try {
      await sync[action](user.uid);
      showStatus(`Tersinkron sebagai ${user.displayName || user.email}.`);
    } catch (error) {
      console.error(error);
      showStatus(describeError(error));
    }
    onSynced();
  }

  cloud.onUser((current) => {
    user = current;
    button.textContent = user ? 'Keluar' : 'Masuk dengan Google';
    button.disabled = false;
    if (!user) {
      showStatus('Belum masuk: data hanya di perangkat ini.');
      return;
    }
    storage.setUser(user.uid);
    run('full');
  });

  button.onclick = async () => {
    // Cegah klik ganda membuka dua permintaan login sekaligus.
    button.disabled = true;
    const wasSignedIn = Boolean(user);
    try {
      if (!wasSignedIn) {
        await cloud.signIn();
        return;
      }
      await cloud.signOut();
      storage.signOutCleanup();
      onSynced();
    } catch (error) {
      console.error(error);
      // Jika akun ternyata sudah masuk, jangan tampilkan pesan gagal.
      if (IGNORED_ERRORS.includes(error.code) || (!wasSignedIn && user)) return;
      toast(LOGIN_ERRORS[error.code] ?? `Gagal masuk (${error.code ?? error.message}).`);
    } finally {
      button.disabled = false;
    }
  };

  storage.onLocalChange(() => run('push'));
  window.addEventListener('online', () => run('full'));
}