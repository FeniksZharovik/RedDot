import assert from 'node:assert';
import test from 'node:test';
import { orient, sameDirection } from '../js/core/route.js';

const base = {
  id: 'r1',
  code: 'A',
  points: [{ name: 'a' }, { name: 'b' }, { name: 'c' }],
  line: [
    [1, 1],
    [2, 2],
    [3, 3],
  ],
};

test('arah balik membalik titik dan garis tanpa mengubah rute asli', () => {
  const back = orient(base, true);
  assert.deepEqual(
    back.points.map((p) => p.name),
    ['c', 'b', 'a'],
  );
  assert.deepEqual(back.line[0], [3, 3]);
  assert.equal(back.id, base.id);
  assert.equal(back.code, base.code);
  assert.equal(base.points[0].name, 'a');
});

test('orient dari rute yang sudah berarah tetap memakai rute asli', () => {
  const forward = orient(orient(base, true), false);
  assert.deepEqual(
    forward.points.map((p) => p.name),
    ['a', 'b', 'c'],
  );
  assert.equal(forward.reverse, false);
});

test('garis kosong tetap aman dan run lama dianggap arah maju', () => {
  assert.equal(orient({ ...base, line: null }, true).line, null);
  assert.ok(sameDirection({}, orient(base, false)));
  assert.ok(!sameDirection({}, orient(base, true)));
  assert.ok(sameDirection({ reverse: true }, orient(base, true)));
});