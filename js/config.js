export const TRACKING = {
  STOP_AFTER_MS: 5000, // diam lebih lama dari ini = penalti
  STOP_SPEED: 0.8, // m/s (~3 km/jam), di bawah ini dianggap diam (noise GPS)
  MAX_SPEED: 70, // m/s, di atas ini dianggap lompatan GPS
  MAX_ACCURACY: 50, // m, fix yang lebih buruk diabaikan
  RADIUS: 40, // m, radius start, checkpoint, dan finish
};

export const SERVICES = {
  MAP_STYLE: 'https://tiles.openfreemap.org/styles/liberty',
  SEARCH: 'https://photon.komoot.io/api/',
  ROUTING: 'https://routing.openstreetmap.de/routed-car/route/v1/driving/',
};

export const DEFAULT_CENTER = [113.7, -8.17]; // [lng, lat]
export const RUN_COLORS = ['#a855f7', '#22c55e', '#facc15', '#38bdf8', '#fb923c', '#f472b6'];
export const ACCENT = '#e10600';
export const MUTED = '#8b93a7';

// Konfigurasi web Firebase memang boleh publik; akses data dibatasi oleh Firestore Rules.
export const FIREBASE_VERSION = '13.4.0';
export const FIREBASE = {
  apiKey: 'AIzaSyDYj5sLQDEf78NsI0RnnQWkd2eaW2lz33g',
  authDomain: 'reddot-46f95.firebaseapp.com',
  projectId: 'reddot-46f95',
  storageBucket: 'reddot-46f95.firebasestorage.app',
  messagingSenderId: '790632799949',
  appId: '1:790632799949:web:49397da52da5e782db5384',
};