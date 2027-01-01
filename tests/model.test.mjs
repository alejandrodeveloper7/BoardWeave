import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/model.js';
import { exampleData } from '../src/examples.js';

const T = (id, more = {}) => ({ ...m.newTask(id), id, ...more });
const sub = (id, done = false) => ({ id, text: id, done });
/** Data with one stream S and two boards: A with a (subs a1, a2) and b; B with c and d. `boards` is a shortcut to them. */
const make = (links = []) => {
  const data = { version: 1, cur: 0, links, streams: [{ ...m.newStream('S'), id: 'S', boards: [
    { ...m.newBoard('A'), id: 'A', tasks: [T('a', { subs: [sub('a1'), sub('a2')] }), T('b')] },
    { ...m.newBoard('B'), id: 'B', tasks: [T('c'), T('d')] },
  ] }] };
  return Object.defineProperty(data, 'boards', { get: () => data.streams[0].boards });
};
/** The same with a second stream Z: board Y with y and z. */
const two = (links) => {
  const data = make(links);
  data.streams.push({ ...m.newStream('Z'), id: 'Z', boards: [{ ...m.newBoard('Y', 100, 50), id: 'Y', tasks: [T('y'), T('z')] }] });
  return data;
};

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
  g.item('b').done = true;
  assert.deepEqual([g.holding(g.item('a')), g.waits(g.item('a'))], [[], [['b', 'a2']]], 'a finished link is still there');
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

test('a board can block and be blocked', () => {
  const s = make([['A', 'c'], ['b', 'B']]);
  let g = m.graph(s);
  assert.ok(g.locked(g.item('c')) && g.locked(g.any('B')));
  assert.ok(!g.locked(g.item('d')) && g.blocked(g.item('d')), 'held back by its board only');
  assert.deepEqual(g.now().ready.map((r) => r.task.id), ['b', 'a']);
  let before = g.blockedIds();
  m.setDone(g.item('b'), true);
  assert.deepEqual(m.freed(before, s, g.item('b')), [{ id: 'B', text: 'B' }], 'not every task in it');
  g = m.graph(s); before = g.blockedIds();
  m.setDone(g.item('a'), true);
  assert.deepEqual(m.freed(before, s, g.item('a')).map((x) => x.id), ['c'], 'A is done when all its tasks are');
  s.boards[0].tasks = [];
  assert.ok(m.graph(s).locked(g.item('c')), 'an empty board is not done');
});

test('loops through boards are refused', () => {
  let g = m.graph(make([['A', 'B']]));
  assert.equal(g.refusal('B', 'A'), 'loop');
  assert.equal(g.refusal('c', 'a1'), 'loop', 'c is in B, which waits for all of A');
  assert.equal(g.refusal('a1', 'c'), null);
  assert.equal(g.refusal('A', 'a1'), 'own');
  assert.equal(g.refusal('b', 'A'), 'own');
  g = m.graph(make([['c', 'b']]));
  assert.equal(g.refusal('A', 'B'), 'loop');
  assert.equal(g.refusal('B', 'A'), null);
  assert.equal(g.refusal('A', 'd'), null, 'only c is needed by A');
});

test('moving a task to another board removes the links that no longer fit', () => {
  const s = make([['b', 'B'], ['a', 'c']]);
  assert.equal(m.moveTask(s, 'b', 'B', 'todo'), 1);
  assert.deepEqual(s.links, [['a', 'c']]);
  const r = make([['A', 'B'], ['c', 'd']]);
  assert.equal(m.moveTask(r, 'd', 'A', 'todo'), 1, 'd would wait for c, and c for all of A');
  assert.deepEqual(r.links, [['A', 'B']]);
  assert.equal(m.moveTask(r, 'c', 'B', 'todo'), 0);
});

test('a board moves to another stream with its links', () => {
  const s = two([['a1', 'b'], ['b', 'c'], ['A', 'y']]);
  assert.equal(m.moveBoard(s, s.boards[0], s.streams[1]), 0);
  assert.deepEqual([s.boards.length, s.links.length, s.streams[1].boards.length], [1, 3, 2]);
  assert.deepEqual([s.streams[1].boards[1].x, s.streams[1].boards[1].y], [100, 50]);
  const r = two([['b', 'Z'], ['a', 'c']]);
  assert.equal(m.moveBoard(r, r.boards[0], r.streams[1]), 1, 'b would block the stream it is in');
  assert.deepEqual(r.links, [['a', 'c']]);
  const fresh = m.newStream('new');
  r.streams.push(fresh);
  m.moveBoard(r, r.boards[0], fresh);
  assert.deepEqual([r.boards.length, fresh.boards[0].x, fresh.boards[0].y], [0, 0, 0]);
});

test('streams block and are blocked, by anything', () => {
  const s = two([['b', 'Z'], ['Z', 'c']]);
  let g = m.graph(s);
  assert.ok(g.locked(g.any('Z')) && g.locked(g.item('c')));
  assert.ok(!g.locked(g.item('y')) && g.blocked(g.item('y')), 'held back by its stream only');
  assert.equal(m.graph(s, s.streams[1]).readyCount(), 0);
  assert.equal(g.refusal('c', 'b'), 'loop', 'b, then Z, then c');
  assert.equal(g.refusal('y', 'Z'), 'own');
  assert.equal(g.refusal('Z', 'S'), 'loop', 'Z waits for something in S');
  assert.equal(m.graph(two()).refusal('S', 'Z'), null);
  const before = g.blockedIds();
  m.setDone(g.item('b'), true);
  assert.deepEqual(m.freed(before, s, g.item('b')).map((x) => x.id), ['Z']);
  for (const id of ['y', 'z']) m.setDone(g.item(id), true);
  g = m.graph(s);
  assert.ok(g.done(g.any('Z')) && !g.locked(g.item('c')));
  m.removeStream(s, s.streams[1]);
  assert.deepEqual([s.links, s.streams.length], [[], 1]);
});

test('order of streams and subtasks', () => {
  const s = two([['a1', 'c']]);
  m.moveStream(s, 'Z', 'S');
  assert.deepEqual([s.streams.map((x) => x.id), s.cur], [['Z', 'S'], 1]);
  m.moveStream(s, 'Z');
  assert.deepEqual([s.streams.map((x) => x.id), s.cur], [['S', 'Z'], 0]);
  const subs = (id) => m.graph(s).item(id).subs.map((x) => x.id);
  assert.equal(m.moveSub(s, 'a2', 'a', 'a1'), 0);
  assert.deepEqual(subs('a'), ['a2', 'a1']);
  assert.equal(m.moveSub(s, 'a1', 'd'), 0);
  assert.deepEqual([subs('a'), subs('d')], [['a2'], ['a1']]);
  assert.equal(m.moveSub(s, 'a1', 'c'), 1, 'it blocked the task it is in now');
});

test('links of files until 0.3, copies, and notes', () => {
  const s = make([['A', 'B']]), { links, ...old } = structuredClone(s);
  old.streams[0].links = links;
  const read = m.normalize(old);
  assert.deepEqual([read.links, read.streams[0].links], [[['A', 'B']], undefined]);
  m.addData(read, s);
  assert.deepEqual(read.links[1], read.streams[1].boards.map((b) => b.id));
  s.boards[1].tasks = [];
  m.setKind(s, s.boards[1], 'notes');
  assert.deepEqual(s.links, []);
  assert.equal(m.graph(s).any('B'), undefined);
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
  const { kind, names, ideas, text, color, opens, ...old } = m.newBoard('Old', 0, 0, { tasks: [T('x')] });
  const [b] = m.normalize({ version: 1, cur: 0, streams: [{ boards: [old] }] }).streams[0].boards;
  assert.deepEqual([b.kind, b.names, b.ideas, b.text, b.tasks.length], ['tasks', {}, [], '', 1]);
  const [c] = m.normalize({ version: 1, cur: 0, streams: [{ boards: [{ ...old, kind: 'notes', names: { done: 'Ready', doing: 3, other: 'x' } }] }] }).streams[0].boards;
  assert.deepEqual([c.kind, c.names], ['tasks', { done: 'Ready' }]);
});

test('normalize repairs what it can and refuses what is not ours', () => {
  for (const bad of [null, 3, {}, { version: 1 }, { version: 1, streams: [] }, { streams: [{}] }]) assert.equal(m.normalize(bad), null);
  const s = make([['a1', 'c']]);
  assert.deepEqual(m.normalize(s), s, 'good data stays the same');
  const odd = m.normalize({ version: 1, cur: 9, streams: [{ name: 5, links: [['x', 'y'], ['p', 'q'], ['q', 'p'], 7], boards: [null, { x: 'no', widths: { todo: -3, doing: 200 }, gaps: { todo: 60, done: 'x', other: 9 }, tasks: [{ id: 'p', text: 'P', done: 1, doing: 1 }, { id: 'q' }, { id: 'q', text: 'twin' }] }] }] });
  const [b] = odd.streams[0].boards;
  assert.equal(odd.cur, 0);
  assert.deepEqual(odd.links, [['p', 'q']], 'no missing items, no loops');
  assert.deepEqual([b.widths, b.gaps], [{ doing: 200 }, { todo: 60 }]);
  assert.equal(new Set(b.tasks.map((t) => t.id)).size, 3);
  assert.ok(b.tasks[0].done && !b.tasks[0].doing);
});

test('added data has its own ids and the same links', () => {
  const s = exampleData('en'), all = exampleData('en'), names = (x) => { const g = m.graph(x); return x.links.map((l) => l.map(g.name)); };
  m.addData(all, s);
  assert.deepEqual(names(all), [...names(s), ...names(s)]);
  const ids = all.streams.flatMap((x) => [x.id, ...x.boards.flatMap((b) => [b.id, ...[...b.tasks, ...b.ideas].flatMap(m.idsOf)])]);
  assert.equal(new Set(ids).size, ids.length);
});

test('the examples are valid, without loops, and equal in both languages', () => {
  const [en, es] = ['en', 'es'].map(exampleData);
  for (const data of [en, es]) assert.deepEqual(m.normalize(data), data);
  assert.equal(en.links.length, es.links.length);
  assert.ok(en.streams.every((s) => m.graph(en, s).readyCount() > 0));
});
