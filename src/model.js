// Everything about workstreams, boards, tasks and links. Pure: no DOM, no Tauri, no texts for the user.
//
// data    { version, cur, streams }
// stream  { id, name, boards, links }          links = [[from, to], …]: "to" waits for "from"
// board   { id, title, x, y, widths, note, kind, names, tasks, ideas, text }
//         kind 'tasks', or 'notes' for a board that only has a text; names = own names of its columns
// task    { id, text, doing, done, wait, note, subs }
// sub     { id, text, done }
// An idea is a task kept apart in its board: it does not count, block or show in "Now" until it moves to a column.
// A link joins two items, and an item is a task or a subtask.
export const VERSION = 1;
export const COLUMNS = ['done', 'todo', 'doing'];
export const columnsOf = (board) => (board.kind === 'notes' ? ['notes'] : COLUMNS);

let serial = 0;
export const uid = () => Date.now().toString(36) + (serial++).toString(36) + Math.random().toString(36).slice(2, 6);

export const newSub = (text, id = uid()) => ({ id, text, done: false });
export const newTask = (text, more = {}) => ({ id: uid(), text, doing: false, done: false, wait: '', note: '', subs: [], ...more });
export const newBoard = (title, x = 0, y = 0, more = {}) => ({ id: uid(), title, x, y, widths: {}, note: '', kind: 'tasks', names: {}, tasks: [], ideas: [], text: '', ...more });
export const newStream = (name, more = {}) => ({ id: uid(), name, boards: [], links: [], ...more });

export const columnOf = (task) => (task.done ? 'done' : task.doing ? 'doing' : 'todo');
export const idsOf = (task) => [task.id, ...task.subs.map((s) => s.id)];
const isTask = (item) => !!item.subs;

/** Read-only questions about a stream. Build a new one after every change: it indexes the stream once. */
export function graph(stream) {
  const items = new Map(); // id → { item, task, board }
  for (const board of stream.boards) {
    for (const task of board.tasks) {
      items.set(task.id, { item: task, task, board });
      for (const sub of task.subs) items.set(sub.id, { item: sub, task, board });
    }
  }
  const into = new Map(), out = new Map();
  for (const link of stream.links) {
    out.set(link[0], [...(out.get(link[0]) ?? []), link]);
    into.set(link[1], [...(into.get(link[1]) ?? []), link]);
  }
  const item = (id) => items.get(id)?.item;
  const taskOf = (id) => items.get(id)?.task;
  const boardOf = (id) => items.get(id)?.board;

  /** Links that still hold an item back. */
  const blockers = (x) => (into.get(x.id) ?? []).filter(([from]) => !item(from).done);
  /** A task is also stuck when every subtask left in it is blocked. */
  const stuck = (task) => {
    const open = task.subs.filter((s) => !s.done);
    return open.length > 0 && open.every((s) => blockers(s).length > 0);
  };
  // Two reasons not to start: something of yours comes first (locked), or someone else has to act (waiting).
  const locked = (x) => !x.done && (blockers(x).length > 0 || (isTask(x) && stuck(x)));
  const waiting = (x) => !x.done && !!x.wait;
  const blocked = (x) => locked(x) || waiting(x);
  /** Every link that holds back an item or, in a task, its open subtasks. */
  const holding = (x) => [...blockers(x), ...(x.subs ?? []).filter((s) => !s.done).flatMap(blockers)];

  // Order of things. A task has a start (its subtasks come after it) and an end (it comes after them).
  const startOf = (id) => (isTask(item(id)) ? 'start:' + id : id);
  const endOf = (id) => (isTask(item(id)) ? 'end:' + id : id);
  const after = (node) => {
    if (node.startsWith('start:')) {
      const task = item(node.slice(6));
      return ['end:' + task.id, ...task.subs.map((s) => s.id)];
    }
    const id = node.replace('end:', '');
    const next = (out.get(id) ?? []).map(([, to]) => startOf(to));
    if (node === id) next.push('end:' + taskOf(id).id);
    return next;
  };
  const reach = (...nodes) => {
    const seen = new Set();
    while (nodes.length) for (const n of after(nodes.pop())) if (!seen.has(n)) { seen.add(n); nodes.push(n); }
    return seen;
  };

  /** Open tasks, and subtasks of tasks not in the list, that come after this task. */
  const unlocks = (task) => {
    const seen = reach(endOf(task.id), ...task.subs.filter((s) => !s.done).map((s) => s.id));
    return [...items.values()].filter(({ item: x, task: t }) => !x.done && t !== task
      && (x === t ? seen.has('start:' + x.id) : seen.has(x.id) && !seen.has('start:' + t.id))).map((e) => e.item);
  };

  /** Why "to" cannot wait for "from": 'same', 'own', 'linked', 'loop', or null when it can. */
  const refusal = (from, to) => {
    if (from === to) return 'same';
    if (taskOf(from) === taskOf(to) && (isTask(item(from)) || isTask(item(to)))) return 'own';
    if ((out.get(from) ?? []).some((l) => l[1] === to)) return 'linked';
    return reach(startOf(to)).has(endOf(from)) ? 'loop' : null;
  };

  /** Links of a task and its subtasks, from either end, done or not. */
  const linksOf = (task) => {
    const ids = new Set(idsOf(task));
    return stream.links.filter(([a, b]) => ids.has(a) || ids.has(b));
  };
  /** Links to draw for an item: a subtask with links shows its own, anything else those of the whole task. */
  const linksToShow = (id) => {
    if (!items.has(id)) return [];
    const own = isTask(item(id)) ? [] : stream.links.filter((l) => l.includes(id));
    return own.length ? own : linksOf(taskOf(id));
  };

  /** What can be done now, with what unblocks the most first, and what waits for someone else. */
  const now = () => {
    const open = stream.boards.flatMap((board) => board.tasks.filter((t) => !t.done).map((task) => ({ board, task })));
    const withUnlocks = (e) => ({ ...e, unlocks: unlocks(e.task) });
    return {
      left: open.length,
      ready: open.filter((e) => !blocked(e.task)).map(withUnlocks)
        .sort((a, b) => b.unlocks.length - a.unlocks.length || b.task.doing - a.task.doing),
      waiting: open.filter((e) => waiting(e.task)).map(withUnlocks),
    };
  };
  const readyCount = () => stream.boards.reduce((n, b) => n + b.tasks.filter((t) => !t.done && !blocked(t)).length, 0);
  const blockedIds = () => new Set([...items.values()].filter((e) => blocked(e.item)).map((e) => e.item.id));

  return { item, taskOf, boardOf, blockers, locked, waiting, blocked, holding, unlocks, refusal, linksOf, linksToShow, now, readyCount, blockedIds };
}

/** Items that were blocked before and are free now, except those of the task that was just changed. */
export function freed(before, stream, changed) {
  const g = graph(stream);
  return [...before].filter((id) => g.item(id) && !g.item(id).done && !g.blocked(g.item(id)) && g.taskOf(id) !== changed).map(g.item);
}

// Changes. They edit the stream in place; the caller keeps the copy for undo.
export function setDone(task, done) {
  task.done = done;
  if (!done) return;
  task.doing = false;
  task.wait = '';
  for (const s of task.subs) s.done = true;
}

/** Move a task or an idea to a column of a board, or to its 'ideas', before another one or at the end. */
export function moveTask(stream, id, boardId, column, beforeId) {
  const board = stream.boards.find((b) => b.id === boardId), to = column === 'ideas' ? board.ideas : board.tasks;
  const from = stream.boards.flatMap((b) => [b.tasks, b.ideas]).find((l) => l.some((t) => t.id === id));
  const [task] = from.splice(from.findIndex((t) => t.id === id), 1);
  const at = to.findIndex((t) => t.id === beforeId);
  to.splice(at < 0 ? to.length : at, 0, task);
  if (column === 'ideas') {
    dropLinks(stream, idsOf(task));
    task.wait = '';
  }
  if (task.done !== (column === 'done')) setDone(task, column === 'done');
  task.doing = column === 'doing';
}

export const addLink = (stream, from, to) => { stream.links.push([from, to]); };
export const removeLink = (stream, [from, to]) => { stream.links = stream.links.filter((l) => l[0] !== from || l[1] !== to); };
const dropLinks = (stream, ids) => { stream.links = stream.links.filter((l) => !ids.includes(l[0]) && !ids.includes(l[1])); };
export function removeSub(stream, task, id) {
  dropLinks(stream, [id]);
  task.subs = task.subs.filter((s) => s.id !== id);
}
export function removeTask(stream, task) {
  dropLinks(stream, idsOf(task));
  for (const b of stream.boards) for (const k of ['tasks', 'ideas']) b[k] = b[k].filter((t) => t !== task);
}
export function removeBoard(stream, board) {
  dropLinks(stream, board.tasks.flatMap(idsOf));
  stream.boards = stream.boards.filter((b) => b !== board);
}

// Files
const text = (v, or = '') => (typeof v === 'string' ? v : or);
const number = (v) => (Number.isFinite(v) ? v : 0);
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

/** Clean copy of data read from a file: right types, unique ids, no links to missing items. null = not our data. */
export function normalize(raw) {
  if (!raw || !Array.isArray(raw.streams) || !(raw.version >= 1)) return null;
  const streams = list(raw.streams).map((s) => {
    const used = new Set();
    const id = (v) => { const x = typeof v === 'string' && v && !used.has(v) ? v : uid(); used.add(x); return x; };
    const tasks = (v) => list(v).map((t) => ({
      id: id(t.id), text: text(t.text), doing: !!t.doing && !t.done, done: !!t.done, wait: text(t.wait), note: text(t.note),
      subs: list(t.subs).map((u) => ({ id: id(u.id), text: text(u.text), done: !!u.done })),
    }));
    const stream = {
      id: text(s.id) || uid(), name: text(s.name),
      boards: list(s.boards).map((b) => ({
        id: id(b.id), title: text(b.title), x: number(b.x), y: number(b.y), note: text(b.note),
        widths: Object.fromEntries([...COLUMNS, 'notes'].filter((k) => b.widths?.[k] > 0).map((k) => [k, number(b.widths[k])])),
        kind: b.kind === 'notes' && !list(b.tasks).length && !list(b.ideas).length ? 'notes' : 'tasks', // never hide tasks
        names: Object.fromEntries(COLUMNS.filter((k) => text(b.names?.[k])).map((k) => [k, b.names[k]])),
        tasks: tasks(b.tasks), ideas: tasks(b.ideas).map((t) => ({ ...t, doing: false, done: false })), text: text(b.text),
      })),
      links: [],
    };
    // One by one, so a file edited by hand cannot bring a loop
    for (const l of Array.isArray(s.links) ? s.links : []) {
      const g = graph(stream);
      if (Array.isArray(l) && g.item(l[0]) && g.item(l[1]) && !g.refusal(l[0], l[1])) stream.links.push([l[0], l[1]]);
    }
    return stream;
  });
  if (!streams.length) return null;
  return { version: VERSION, cur: Math.min(Math.max(0, Math.trunc(number(raw.cur))), streams.length - 1), streams };
}

/** Same stream with new ids, to add it next to others. */
export function copyStream(stream) {
  const ids = new Map();
  const fresh = (id) => { ids.set(id, uid()); return ids.get(id); };
  const tasks = (list) => list.map((t) => ({ ...t, id: fresh(t.id), subs: t.subs.map((s) => ({ ...s, id: fresh(s.id) })) }));
  const boards = stream.boards.map((b) => ({ ...b, id: uid(), widths: { ...b.widths }, names: { ...b.names }, tasks: tasks(b.tasks), ideas: tasks(b.ideas) }));
  return { id: uid(), name: stream.name, boards, links: stream.links.map(([a, b]) => [ids.get(a), ids.get(b)]) };
}
