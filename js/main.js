import { recoverActiveRun } from './data/storage.js';
import { $, toast } from './ui/dom.js';
import { map } from './ui/map.js';
import { currentView, navigate } from './ui/router.js';
import { initAccount } from './views/account.js';
import { initCompare } from './views/compare.js';
import { initEditor } from './views/editor.js';
import { initHome } from './views/home.js';
import { initReady } from './views/ready.js';
import { initRun, RECORDING_LOCK } from './views/run.js';

[initHome, initEditor, initReady, initRun, initCompare].forEach((init) => init());

for (const button of document.querySelectorAll('[data-go]')) {
  button.onclick = () => navigate(button.dataset.go);
}
$('collapse').onclick = () => $('panel').classList.toggle('min');

function recover() {
  if (!recoverActiveRun()) return;
  toast('Perjalanan sebelumnya terputus, disimpan sebagai DNF.');
  if (currentView() === 'home') navigate('home');
}

navigate('home');
initAccount(() => {
  if (currentView() === 'home') navigate('home');
});

if (navigator.locks) {
  navigator.locks.request(RECORDING_LOCK, { ifAvailable: true }, (lock) => {
    if (lock) recover();
  });
} else {
  recover();
}

navigator.geolocation?.getCurrentPosition(
  ({ coords }) => {
    if (currentView() === 'home') {
      map.jumpTo({ center: [coords.longitude, coords.latitude], zoom: 14 });
    }
  },
  () => {},
  { maximumAge: 600000, timeout: 8000 },
);