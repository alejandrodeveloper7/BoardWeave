import test from 'node:test';
import assert from 'node:assert/strict';
import { BACKUPS, DATA, KEEP, createStore, deserialize, localDay, serialize } from '../src/store.js';
import { newStream } from '../src/model.js';

const data = (name) => ({ version: 1, cur: 0, streams: [{ ...newStream(name), id: 'x' }] });
function disk(start = {}) {
  const map = new Map(Object.entries(start));
  return { map, fail: false,
    read: async (n) => map.get(n) ?? null,
    async write(n, t) { if (this.fail) throw new Error('disk full'); map.set(n, t); },
    list: async (f) => [...map.keys()].filter((k) => k.startsWith(f + '/')).map((k) => k.slice(f.length + 1)),
    remove: async (n) => { map.delete(n); } };
}
const days = (d) => [...d.map.keys()].filter((k) => k.startsWith(BACKUPS)).sort();

test('first run, save and load', async () => {
  const d = disk(), s = createStore(d);
  assert.deepEqual(await s.load(), { data: null, problem: null });
  s.save(data('one')); s.save(data('two'));
  assert.ok(await s.flush());
  const back = await createStore(d).load();
  assert.deepEqual([back.data.streams[0].name, back.lang, back.problem], ['two', undefined, null]);
  assert.equal(deserialize(JSON.stringify({ app: 'BoardWeave', ...data('old'), settings: { lang: 'es' } })).lang, 'es', 'files until 0.4 kept the language');
});

test('one backup per day with the state before the first change, and only the newest are kept', async () => {
  const d = disk({ [DATA]: serialize(data('start')) });
  let day = 0;
  const s = createStore(d, { today: () => `2026-01-${String(day).padStart(2, '0')}` });
  await s.load();
  for (day = 1; day <= KEEP + 3; day++) for (const n of ['a', 'b']) { s.save(data(n + day)); await s.flush(); }
  assert.equal(days(d).length, KEEP);
  assert.equal(deserialize(d.map.get(days(d).at(-1))).data.streams[0].name, 'b' + (KEEP + 2));
});

test('a damaged file is kept and the last good backup opens', async () => {
  const d = disk({ [DATA]: '{"app":"BoardWe', [`${BACKUPS}/boards-2026-01-02.json`]: 'nope', [`${BACKUPS}/boards-2026-01-01.json`]: serialize(data('good')) });
  const r = await createStore(d).load();
  assert.deepEqual([r.data.streams[0].name, r.problem], ['good', 'restored']);
  assert.ok([...d.map].some(([k, v]) => k.startsWith('boards-damaged-') && v === '{"app":"BoardWe'));
  assert.equal((await createStore(disk({ [DATA]: '' })).load()).problem, 'damaged');
});

test('a failed save is reported and tried again', async () => {
  const errors = [], d = disk(), s = createStore(d, { onError: (e) => errors.push(e.message) });
  await s.load();
  d.fail = true;
  s.save(data('kept'));
  assert.equal(await s.flush(), false);
  d.fail = false;
  assert.equal(await s.flush(), true);
  assert.deepEqual([errors, deserialize(d.map.get(DATA)).data.streams[0].name], [['disk full'], 'kept']);
});

test('saves by itself after a moment', async () => {
  const d = disk(), s = createStore(d, { delay: 5 });
  s.save(data('auto'));
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(d.map.has(DATA));
});

test('localDay uses the local date', () => assert.equal(localDay(new Date(2026, 0, 5, 23, 59)), '2026-01-05'));
