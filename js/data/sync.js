// Menyamakan data lokal dengan cloud. `storage` dan `remote` disuntikkan agar bisa dites.
export function createSync({ storage, remote, confirmShare }) {
  let queue = Promise.resolve();

  // Operasi dijalankan berurutan supaya tidak saling menimpa.
  function enqueue(task) {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  }

  const mark = (key, id, changes) =>
    storage.updateData({
      [key]: storage.getAll()[key].map((item) => (item.id === id ? { ...item, ...changes } : item)),
    });

  async function pushDeletions(uid) {
    for (const { id, ownerId } of [...storage.getAll().deletedRuns]) {
      if (ownerId !== uid) continue;
      await remote.deleteRun(uid, id);
      storage.updateData({
        deletedRuns: storage.getAll().deletedRuns.filter((item) => item.id !== id),
      });
    }
  }

  const isPending = (uid) => (item) => !item.synced && (!item.ownerId || item.ownerId === uid);

  // Rute terlihat oleh semua pengguna, jadi data yang dibuat sebelum login perlu izin dulu.
  function askAboutLocalRoutes() {
    const unowned = storage.getAll().routes.filter((r) => !r.ownerId && !r.synced && !r.private);
    if (!unowned.length || confirmShare(unowned.length)) return;
    for (const route of unowned) mark('routes', route.id, { private: true });
  }

  async function push(uid) {
    await pushDeletions(uid);
    askAboutLocalRoutes();

    for (const route of storage.getAll().routes.filter(isPending(uid))) {
      if (route.private) continue;
      const owned = { ...route, ownerId: uid };
      await remote.saveRoute(owned);
      mark('routes', route.id, { ownerId: uid, synced: true });
    }

    const privateRoutes = new Set(
      storage
        .getAll()
        .routes.filter((route) => route.private)
        .map((route) => route.id),
    );
    for (const run of storage.getAll().runs.filter(isPending(uid))) {
      if (privateRoutes.has(run.routeId)) continue;
      await remote.saveRun(uid, { ...run, ownerId: uid });
      mark('runs', run.id, { ownerId: uid, synced: true });
    }
  }

  async function pull(uid) {
    // Dicatat sebelum mengambil data: hanya item ini yang boleh dianggap terhapus.
    const syncedBefore = new Set(
      storage
        .getAll()
        .runs.filter((run) => run.synced && run.ownerId === uid)
        .map((run) => run.id),
    );
    const [routes, runs] = await Promise.all([remote.listRoutes(), remote.listRuns(uid)]);
    const data = storage.getAll();
    const deleted = new Set(data.deletedRuns.map((item) => item.id));
    const remoteRunIds = new Set(runs.map((run) => run.id));

    const merge = (local, incoming) => {
      const known = new Set(local.map((item) => item.id));
      return [...local, ...incoming.filter((item) => !known.has(item.id))];
    };

    storage.updateData({
      routes: merge(data.routes, routes),
      runs: merge(
        // Dihapus di perangkat lain.
        data.runs.filter((run) => !syncedBefore.has(run.id) || remoteRunIds.has(run.id)),
        runs.filter((run) => !deleted.has(run.id)),
      ),
    });
  }

  return {
    push: (uid) => enqueue(() => push(uid)),
    full: (uid) =>
      enqueue(async () => {
        await pull(uid);
        await push(uid);
      }),
  };
}