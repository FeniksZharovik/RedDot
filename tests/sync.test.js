import assert from 'node:assert';
import test from 'node:test';
import { routeFromDoc, routeToDoc, runFromDoc, runToDoc } from '../js/data/cloud-format.js';
import * as storage from '../js/data/storage.js';
import { createSync } from '../js/data/sync.js';

function fakeRemote() {
  const routes = new Map();
  const runs = new Map();
  return {
    routes,
    runs,
    listRoutes: async () => [...routes.values()].map(routeFromDoc),
    listRuns: async () => [...runs.values()].map(runFromDoc),
    saveRoute: async (route) => routes.set(route.id, routeToDoc(route)),
    saveRun: async (uid, run) => runs.set(run.id, runToDoc(run)),
    deleteRun: async (uid, id) => runs.delete(id),
  };
}

function setup({ share = true } = {}) {
  storage.updateData({ routes: [], runs: [], deletedRuns: [], uid: null });
  const remote = fakeRemote();
  const sync = createSync({ storage, remote, confirmShare: () => share });
  return { remote, sync };
}

const route = {
  id: 'r1',
  code: 'A',
  points: [],
  line: [
    [1, 2],
    [3, 4],
  ],
};
const run = { id: 'x1', routeId: 'r1', trace: [[0, 1, 2, 0]] };

test('format cloud tidak memakai array di dalam array', () => {
  assert.equal(typeof routeToDoc(route).line, 'string');
  assert.deepEqual(runFromDoc(runToDoc(run)).trace, run.trace);
  const huge = {
    ...run,
    trace: Array.from({ length: 60000 }, (_, i) => [i, 113.123456, -8.1, 40]),
  };
  const packed = runToDoc(huge).trace;
  assert.ok(packed.length <= 900000);
  assert.equal(JSON.parse(packed).at(-1)[0], 59999);
});

test('data lama diunggah saat pertama login', async () => {
  const { remote, sync } = setup();
  storage.addRoute(route);
  storage.addRun(run);
  storage.setUser('u1');
  await sync.full('u1');
  assert.equal(remote.routes.get('r1').ownerId, 'u1');
  assert.equal(remote.runs.size, 1);
});

test('menolak berbagi: rute dan run-nya tetap di perangkat', async () => {
  const { remote, sync } = setup({ share: false });
  storage.addRoute(route);
  storage.addRun(run);
  await sync.full('u1');
  assert.equal(remote.routes.size + remote.runs.size, 0);
  assert.equal(storage.getRuns('r1').length, 1);
});

test('hapus lokal sampai ke cloud, hapus di cloud sampai ke lokal', async () => {
  const { remote, sync } = setup();
  storage.setUser('u1');
  storage.addRun(run);
  storage.addRun({ ...run, id: 'x2' });
  await sync.full('u1');
  storage.removeRun('x1');
  remote.runs.delete('x2');
  await sync.full('u1');
  assert.equal(remote.runs.size, 0);
  assert.equal(storage.getRuns('r1').length, 0);
});

test('run akun lain tidak tampil dan tidak diunggah', async () => {
  const { remote, sync } = setup();
  storage.setUser('u1');
  storage.addRun(run);
  storage.setUser('u2');
  await sync.full('u2');
  assert.equal(storage.getRuns('r1').length, 0);
  assert.equal(remote.runs.size, 0);
});