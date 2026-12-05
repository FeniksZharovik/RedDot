import { distance, lerp } from '../core/geo.js';

const STOP_CHANCE = 0.012; // peluang berhenti per detik simulasi

// Menyusuri `path` dengan kecepatan acak dan sesekali berhenti, agar hasil antar
// simulasi bisa dibandingkan. `speedUp` = jumlah detik simulasi per detik nyata.
export function startSimulator(path, speedUp, onFix, onEnd) {
  const cruise = 6 + Math.random() * 8; // m/s
  let speed = cruise;
  let position = path[0];
  let segment = 0;
  let holdSeconds = 0;
  let elapsed = 0;
  let clock = Date.now();
  let timer = 0;

  const emit = (currentSpeed, draw) =>
    onFix({ t: clock, lng: position[0], lat: position[1], speed: currentSpeed, acc: 5 }, draw);

  function advance(meters) {
    let left = meters;
    while (left > 0 && segment < path.length - 1) {
      const gap = distance(position, path[segment + 1]);
      if (gap <= left) {
        left -= gap;
        position = path[++segment];
      } else {
        position = lerp(position, path[segment + 1], left / gap);
        left = 0;
      }
    }
  }

  function tickSecond(draw) {
    clock += 1000;
    elapsed += 1;
    if (!holdSeconds && elapsed > 5 && Math.random() < STOP_CHANCE) {
      holdSeconds = 3 + Math.floor(Math.random() * 15);
    }
    if (holdSeconds) {
      holdSeconds -= 1;
      emit(0, draw);
      return;
    }
    const drift = (Math.random() - 0.5) * 2 + (cruise - speed) * 0.1;
    speed = Math.max(3, Math.min(20, speed + drift));
    advance(speed);
    emit(speed, draw);
  }

  let stopped = false;
  const source = {
    now: () => clock,
    stop() {
      stopped = true;
      clearInterval(timer);
    },
  };

  // Dimulai setelah pemanggil menerima objek sumber.
  queueMicrotask(() => {
    if (stopped) return;
    emit(0, true);
    timer = setInterval(() => {
      for (let i = 0; i < speedUp && !stopped; i++) {
        tickSecond(i === speedUp - 1);
        if (!stopped && segment >= path.length - 1) onEnd();
      }
    }, 1000);
  });

  return source;
}
