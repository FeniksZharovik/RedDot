import assert from 'node:assert';
import test from 'node:test';
import { formatTime, normalizeCode } from '../js/core/format.js';
import { positionAt } from '../js/core/geo.js';
import { rankRuns, sectorClass } from '../js/core/ranking.js';
import { Tracker } from '../js/core/tracker.js';

// Titik di garis khatulistiwa, `meters` ke timur dari asal.
const point = (meters) => ({ lng: 113 + meters / 111195, lat: 0, name: '' });
const fix = (second, meters, speed) => ({ ...point(meters), t: second * 1000, speed, acc: 5 });

// plan: [[durasiDetik, meterPerDetik], ...]
function drive(finishes, plan, { withSpeed = true } = {}) {
  const tracker = new Tracker(finishes.map(point), 0);
  let second = 0;
  let meters = 0;
  tracker.add(fix(0, 0, withSpeed ? 0 : null));
  for (const [duration, speed] of plan) {
    for (let i = 0; i < duration; i++) {
      second += 1;
      meters += speed;
      tracker.add(fix(second, meters, withSpeed ? speed : null));
    }
  }
  return tracker;
}

test('berhenti lebih dari 5 detik tidak dihitung', () => {
  const result = drive(
    [0, 1000],
    [
      [50, 10],
      [12, 0],
      [60, 10],
    ],
  ).result();
  assert.ok(result.complete);
  assert.equal(result.stops, 1);
  assert.equal(result.penalty, 12000);
  assert.equal(result.counted + result.penalty, result.total);
});

test('berhenti singkat tetap dihitung', () => {
  assert.equal(
    drive(
      [0, 500],
      [
        [20, 10],
        [4, 0],
        [40, 10],
      ],
    ).result().penalty,
    0,
  );
});

test('berhenti terdeteksi tanpa data kecepatan GPS', () => {
  const result = drive(
    [0, 500],
    [
      [20, 10],
      [20, 0],
      [40, 10],
    ],
    { withSpeed: false },
  ).result();
  assert.equal(result.penalty, 20000);
});

test('timer membeku saat diam tanpa fix baru', () => {
  const tracker = drive([0, 5000], [[10, 10]]);
  assert.equal(tracker.snapshot(14000).stopped, false);
  assert.equal(tracker.snapshot(20000).counted, 10000);
  assert.equal(tracker.snapshot(30000).counted, 10000);
});

test('sinyal hilang bukan penalti', () => {
  const tracker = drive([0, 5000], [[10, 10]]);
  tracker.add(fix(40, 400, 10));
  assert.equal(tracker.pauses.length, 0);
});

test('jumlah sektor sama dengan waktu terhitung', () => {
  const result = drive([0, 300, 600], [[70, 10]]).result();
  assert.equal(result.sectors.length, 2);
  assert.equal(result.sectors[0] + result.sectors[1], result.counted);
});

test('selesai sebelum finish menjadi DNF', () => {
  const tracker = drive([0, 900], [[10, 10]]);
  tracker.finish(10000);
  assert.equal(tracker.result().complete, false);
});

test('hasil sementara untuk DNF tidak mengubah perekaman', () => {
  const tracker = drive([0, 900], [[10, 10]]);
  const partial = tracker.result(30000);
  assert.equal(partial.complete, false);
  assert.equal(partial.counted, 10000);
  assert.equal(tracker.done, false);
  assert.equal(tracker.pauses.length, 0);
});

test('rute memutar tidak langsung finish', () => {
  assert.equal(drive([0, 0], [[3, 10]]).done, false);
});

test('lompatan GPS ditolak', () => {
  assert.equal(drive([0, 5000], [[5, 10]]).add(fix(6, 3000, 10)), false);
});

test('interpolasi, format, dan peringkat', () => {
  assert.deepEqual(
    positionAt(
      [
        [0, 0, 0, 0],
        [1000, 2, 4, 0],
      ],
      500,
    ),
    [1, 2],
  );
  assert.equal(formatTime(65432), '1:05.432');
  assert.equal(normalizeCode(' kantor pagi '), 'KANTOR-PAGI');
  const ranked = rankRuns([
    { complete: false, counted: 1 },
    { complete: true, counted: 9 },
  ]);
  assert.equal(ranked[0].counted, 9);
  assert.equal(sectorClass(5, { best: 5, average: 7 }), 'purple');
});