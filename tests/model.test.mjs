import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/model.js';
import { exampleStreams } from '../src/examples.js';

const T = (id, more = {}) => ({ ...m.newTask(id), id, ...more });
const sub = (id, done = false) => ({ id, text: id, done });
/** Two boards: A with a (subs a1, a2) and b; B with c and d. */
const make = (links = []) => m.newStream('s', { links, boards: [
  { ...m.newBoard('A'), id: 'A', tasks: [T('a', { subs: [sub('a1'), sub('a2')] }), T('b')] },
  { ...m.newBoard('B'), id: 'B', tasks: [T('c'), T('d')] },
] });

test('a link blocks until its source is done', () => {
  const s = make([['b', 'c']]);
  let g = m.graph(s);
  assert.ok(g.locked(g.item('c')));
  assert.ok(!g.blocked(g.item('b')));
  const before = g.blockedIds();
  m.setDone(g.item('b'), true);
  assert.deepEqual(m.freed(before, s, g.item('b')).map((x) => x.id), ['c']);
  g = m.graph(s);
  assert.ok(!g.locked(g.item('c')));
});

test('a subtask can block a task or another subtask', () => {
  const s = make([['a1', 'c'], ['b', 'a2']]), g = m.graph(s);
  assert.ok(g.locked(g.item('c')));
  assert.ok(g.locked(g.item('a2')));
  assert.ok(!g.locked(g.item('a')), 'a1 can still be done');
  g.item('a1').done = true;
  assert.ok(g.locked(g.item('a')), 'only blocked subtasks are left');
  assert.deepEqual(g.holding(g.item('a')), [['b', 'a2']]);
  assert.ok(!g.locked(g.item('c')));
});

test('waiting for someone is not the same as locked', () => {
  const s = make(), g = m.graph(s);
  g.item('b').wait = 'the plumber';
  assert.ok(g.waiting(g.item('b')) && g.blocked(g.item('b')) && !g.locked(g.item('b')));
  m.setDone(g.item('b'), true);
  assert.equal(g.item('b').wait, '');
});

test('links that make no sense are refused', () => {
  const g = m.graph(make([['a1', 'c'], ['c', 'd']]));
  assert.equal(g.refusal('b', 'b'), 'same');
  assert.equal(g.refusal('a', 'a1'), 'own');
  assert.equal(g.refusal('a1', 'a'), 'own');
  assert.equal(g.refusal('a1', 'c'), 'linked');
  assert.equal(g.refusal('d', 'a1'), 'loop');
  assert.equal(g.refusal('d', 'a'), 'loop', 'the task cannot start, so a1 cannot be done');
  assert.equal(g.refusal('a', 'd'), null);
  assert.equal(g.refusal('d', 'a2'), null, 'a2 is not needed by c');
  assert.equal(g.refusal('a1', 'a2'), null, 'subtasks of the same task can be in order');
  assert.equal(g.refusal('d', 'b'), null);
});

test('Now lists what unblocks the most first', () => {
  const s = make([['b', 'c'], ['c', 'd']]);
  s.boards[1].tasks.push(T('e', { wait: 'someone' }));
  const n = m.graph(s).now();
  assert.deepEqual(n.ready.map((r) => [r.task.id, r.unlocks.map((x) => x.id)]), [['b', ['c', 'd']], ['a', []]]);
  assert.deepEqual(n.waiting.map((r) => r.task.id), ['e']);
  assert.equal(n.left, 5);
});

test('unlocks counts what the open subtasks hold back, once', () => {
  const g = m.graph(make([['a1', 'c'], ['a2', 'c'], ['c', 'd']]));
  assert.deepEqual(g.unlocks(g.item('a')).map((x) => x.id), ['c', 'd']);
});

test('lines to show: a subtask with links shows its own, without them those of its task', () => {
  const g = m.graph(make([['a1', 'c'], ['a', 'd']]));
  assert.deepEqual(g.linksToShow('a1'), [['a1', 'c']]);
  assert.equal(g.linksToShow('a2').length, 2);
  assert.equal(g.linksToShow('a').length, 2);
  assert.deepEqual(g.linksToShow('nothing'), []);
});

test('moving a task changes board, place and state', () => {
  const s = make();
  m.moveTask(s, 'a', 'B', 'doing', 'd');
  assert.deepEqual(s.boards.map((b) => b.tasks.map((t) => t.id)), [['b'], ['c', 'a', 'd']]);
  assert.equal(m.columnOf(s.boards[1].tasks[1]), 'doing');
  m.moveTask(s, 'a', 'A', 'done');
  const a = s.boards[0].tasks[1];
  assert.ok(a.done && !a.doing && a.subs.every((x) => x.done));
  m.moveTask(s, 'a', 'A', 'todo', 'b');
  assert.equal(m.columnOf(s.boards[0].tasks[0]), 'todo');
});

test('deleting takes the links along', () => {
  const all = [['a1', 'c'], ['a', 'd'], ['b', 'd']];
  let s = make(all);
  m.removeSub(s, s.boards[0].tasks[0], 'a1');
  assert.deepEqual(s.links, [['a', 'd'], ['b', 'd']]);
  s = make(all); m.removeTask(s, s.boards[0].tasks[0]);
  assert.deepEqual(s.links, [['b', 'd']]);
  s = make(all); m.removeBoard(s, s.boards[0]);
  assert.deepEqual([s.links, s.boards.length], [[], 1]);
  s = make(all); m.removeLink(s, ['a', 'd']);
  assert.equal(s.links.length, 2);
});

test('ideas are apart: they do not count until they move to a column', () => {
  const s = make([['b', 'c'], ['c', 'd']]), count = m.graph(s).readyCount();
  s.boards[0].ideas.push(T('i', { subs: [sub('i1')], note: 'n' }));
  assert.equal(m.graph(s).readyCount(), count);
  m.moveTask(s, 'i', 'B', 'todo', 'd');
  assert.deepEqual(s.boards.map((b) => [b.tasks.length, b.ideas.length]), [[2, 0], [3, 0]]);
  m.moveTask(s, 'c', 'A', 'ideas');
  assert.deepEqual([s.boards[0].ideas[0].id, s.links], ['c', []], 'its links go away');
  m.removeTask(s, s.boards[0].ideas[0]);
  assert.equal(s.boards[0].ideas.length, 0);
});

test('files of 0.1 open, and notes never hide tasks', () => {
  const { kind, names, ideas, text, ...old } = m.newBoard('Old', 0, 0, { tasks: [T('x')] });
  const [b] = m.normalize({ version: 1, cur: 0, streams: [{ boards: [old] }] }).streams[0].boards;
  assert.deepEqual([b.kind, b.names, b.ideas, b.text, b.tasks.length], ['tasks', {}, [], '', 1]);
  const [c] = m.normalize({ version: 1, cur: 0, streams: [{ boards: [{ ...old, kind: 'notes', names: { done: 'Ready', doing: 3, other: 'x' } }] }] }).streams[0].boards;
  assert.deepEqual([c.kind, c.names], ['tasks', { done: 'Ready' }]);
});

test('normalize repairs what it can and refuses what is not ours', () => {
  for (const bad of [null, 3, {}, { version: 1 }, { version: 1, streams: [] }, { streams: [{}] }]) assert.equal(m.normalize(bad), null);
  const s = make([['a1', 'c']]);
  assert.deepEqual(m.normalize({ version: 1, cur: 0, streams: [s] }), { version: 1, cur: 0, streams: [s] }, 'good data stays the same');
  const odd = m.normalize({ version: 1, cur: 9, streams: [{ name: 5, links: [['x', 'y'], ['p', 'q'], ['q', 'p'], 7], boards: [null, { x: 'no', widths: { todo: -3, doing: 200 }, tasks: [{ id: 'p', text: 'P', done: 1, doing: 1 }, { id: 'q' }, { id: 'q', text: 'twin' }] }] }] });
  const [b] = odd.streams[0].boards;
  assert.equal(odd.cur, 0);
  assert.deepEqual(odd.streams[0].links, [['p', 'q']], 'no missing items, no loops');
  assert.deepEqual(b.widths, { doing: 200 });
  assert.equal(new Set(b.tasks.map((t) => t.id)).size, 3);
  assert.ok(b.tasks[0].done && !b.tasks[0].doing);
});

test('a copied stream has its own ids and the same links', () => {
  const s = exampleStreams('en')[0], c = m.copyStream(s), names = (x) => { const g = m.graph(x); return x.links.map((l) => l.map((id) => g.item(id).text)); };
  assert.deepEqual(names(c), names(s));
  const ids = (x) => x.boards.flatMap((b) => [b.id, ...[...b.tasks, ...b.ideas].flatMap(m.idsOf)]);
  assert.equal(new Set([...ids(s), ...ids(c)]).size, ids(s).length * 2);
});

test('the examples are valid, without loops, and equal in both languages', () => {
  const [en, es] = ['en', 'es'].map(exampleStreams);
  for (const list of [en, es]) assert.deepEqual(m.normalize({ version: 1, cur: 0, streams: list }).streams, list);
  assert.deepEqual(en.map((s) => s.links.length), es.map((s) => s.links.length));
  assert.ok(en.every((s) => m.graph(s).readyCount() > 0));
});
