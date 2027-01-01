// Everything about workstreams, boards, tasks and links. Pure: no DOM, no Tauri, no texts for the user.
//
// data    { version, cur, streams, links }      links = [[from, to], …]: "to" waits for "from"
// stream  { id, name, boards }
// board   { id, title, x, y, widths, gaps, note, kind, color, names, tasks, ideas, text, opens }
//         kind 'tasks', or 'notes' for a board that only has a text; gaps = own space after a column; names = own names of its columns; opens = notes shown first
// task    { id, text, doing, done, wait, note, subs }
// sub     { id, text, done }
// An idea is a task kept apart in its board: it does not count, block or show in "Now" until it moves to a column.
// An item is a task or a subtask. A link joins any two of streams, boards of tasks, tasks and subtasks. Streams and boards are
// done when all their tasks are.
export const VERSION = 1;
export const COLUMNS = ['done', 'todo', 'doing'];
export const COLORS = ['gray', 'violet', 'pink', 'orange', 'yellow', 'green', 'teal', 'blue'];
export const columnsOf = (board) => (board.kind === 'notes' ? ['notes'] : COLUMNS);

let serial = 0;
export const uid = () => Date.now().toString(36) + (serial++).toString(36) + Math.random().toString(36).slice(2, 6);

export const newSub = (text, id = uid()) => ({ id, text, done: false });
export const newTask = (text, more = {}) => ({ id: uid(), text, doing: false, done: false, wait: '', note: '', subs: [], ...more });
export const newBoard = (title, x = 0, y = 0, more = {}) => ({ id: uid(), title, x, y, widths: {}, gaps: {}, note: '', kind: 'tasks', color: '', names: {}, tasks: [], ideas: [], text: '', opens: false, ...more });
export const newStream = (name, more = {}) => ({ id: uid(), name, boards: [], ...more });

export const columnOf = (task) => (task.done ? 'done' : task.doing ? 'doing' : 'todo');
export const idsOf = (task) => [task.id, ...task.subs.map((s) => s.id)];
const isTask = (x) => !!x.subs;
/** What is inside a stream, a board or a task, or null for a subtask. Notes cannot have links, so they are left out. */
const inside = (x) => x.boards?.filter((b) => b.kind !== 'notes') ?? x.tasks ?? x.subs ?? null;
const allIdsOf = (x) => [x.id, ...(inside(x) ?? []).flatMap(allIdsOf)];
const tasksOf = (x) => (x.boards ? x.boards.flatMap((b) => b.tasks) : x.tasks);

/** Read-only questions about all the data; now() and readyCount() are about one stream. Build a new one after every change. */
export function graph(data, stream = data.streams[data.cur]) {
  const at = new Map(); // id → { x, up: ids of what it is in, from the nearest }
  const index = (x, up) => { at.set(x.id, { x, up }); for (const y of inside(x) ?? []) index(y, [x.id, ...up]); };
  for (const s of data.streams) index(s, []);
  const into = new Map(), out = new Map();
  for (const link of data.links) {
    out.set(link[0], [...(out.get(link[0]) ?? []), link]);
    into.set(link[1], [...(into.get(link[1]) ?? []), link]);
  }
  /** Stream, board, task or subtask. */
  const any = (id) => at.get(id)?.x;
  const upOf = (id) => at.get(id)?.up ?? [];
  const nearest = (id, key) => [id, ...upOf(id)].map(any).find((x) => x?.[key]);
  // The one it is in, or itself
  const taskOf = (id) => nearest(id, 'subs');
  const boardOf = (id) => nearest(id, 'tasks');
  const streamOf = (id) => nearest(id, 'boards');
  const item = (id) => (taskOf(id) ? any(id) : undefined);
  const name = (id) => { const x = any(id); return x?.name ?? x?.title ?? x?.text; };
  const done = (x) => { const tasks = tasksOf(x); return tasks ? tasks.length > 0 && tasks.every((t) => t.done) : x.done; };

  const pending = ([from]) => !done(any(from));
  /** Links that still hold something back, without those of what it is in. */
  const blockers = (x) => (into.get(x.id) ?? []).filter(pending);
  /** A task is also stuck when every subtask left in it is blocked. */
  const stuck = (task) => {
    const open = task.subs.filter((s) => !s.done);
    return open.length > 0 && open.every((s) => blockers(s).length > 0);
  };
  // Two reasons not to start: something of yours comes first (locked), or someone else has to act (waiting).
  const locked = (x) => (blockers(x).length > 0 || (isTask(x) && stuck(x))) && !done(x);
  const waiting = (x) => !!x.wait && !x.done;
  /** Also when something it is in is locked. */
  const blocked = (x) => locked(x) || waiting(x) || (!done(x) && upOf(x.id).some((id) => locked(any(id))));
  /** Every link that something or, in a task, its open subtasks wait for, finished or not. */
  const waits = (x) => [x, ...(x.subs ?? []).filter((s) => !s.done)].flatMap((y) => into.get(y.id) ?? []);
  /** Those that still hold it back. */
  const holding = (x) => waits(x).filter(pending);

  // Order of things. All but subtasks have a start (what is inside comes after it) and an end (it comes after what is inside).
  const startOf = (id) => (inside(any(id)) ? 'start:' + id : id);
  const endOf = (id) => (inside(any(id)) ? 'end:' + id : id);
  const after = (node) => {
    if (node.startsWith('start:')) {
      const x = any(node.slice(6));
      return ['end:' + x.id, ...inside(x).map((y) => startOf(y.id))];
    }
    const id = node.replace('end:', ''), next = (out.get(id) ?? []).map(([, to]) => startOf(to));
    return upOf(id).length ? [...next, 'end:' + upOf(id)[0]] : next;
  };
  const reach = (...nodes) => {
    const seen = new Set();
    while (nodes.length) for (const n of after(nodes.pop())) if (!seen.has(n)) { seen.add(n); nodes.push(n); }
    return seen;
  };

  /** Open tasks, and subtasks of tasks not in the list, that come after this task. */
  const unlocks = (task) => {
    const seen = reach(endOf(task.id), ...task.subs.filter((s) => !s.done).map((s) => s.id));
    return [...at.keys()].filter((id) => {
      const x = item(id), t = taskOf(id);
      return x && !x.done && t !== task && (x === t ? seen.has('start:' + id) : seen.has(id) && !seen.has('start:' + t.id));
    }).map(item);
  };

  /** Why "to" cannot wait for "from": 'same', 'own', 'linked', 'loop', or null when it can. */
  const refusal = (from, to) => {
    if (from === to) return 'same';
    if (upOf(from).includes(to) || upOf(to).includes(from)) return 'own';
    if ((out.get(from) ?? []).some((l) => l[1] === to)) return 'linked';
    return reach(startOf(to)).has(endOf(from)) ? 'loop' : null;
  };

  /** Links of a stream or a board, or of a task and its subtasks, from either end, done or not. */
  const linksOf = (x) => {
    const ids = new Set(isTask(x) ? idsOf(x) : [x.id]);
    return data.links.filter(([a, b]) => ids.has(a) || ids.has(b));
  };
  /** Links to draw for something: a subtask without links shows those of its task. */
  const linksToShow = (id) => {
    if (!at.has(id)) return [];
    const own = linksOf(any(id));
    return own.length || !taskOf(id) ? own : linksOf(taskOf(id));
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
  const blockedIds = () => new Set([...at.values()].filter(({ x }) => locked(x) || waiting(x)).map(({ x }) => x.id));

  return { item, any, name, done, taskOf, boardOf, streamOf, blockers, locked, waiting, blocked, waits, holding, unlocks, refusal, linksOf, linksToShow, now, readyCount, blockedIds };
}

/** [{ id, text }] of what was blocked before and is free now, except what belongs to the task that was just changed. */
export function freed(before, data, changed) {
  const g = graph(data);
  return [...before].filter((id) => g.any(id) && !g.done(g.any(id)) && !g.blocked(g.any(id)) && !(changed && g.taskOf(id) === changed))
    .map((id) => ({ id, text: g.name(id) }));
}

// Changes. They edit the data in place; the caller keeps the copy for undo.
export function setDone(task, done) {
  task.done = done;
  if (!done) return;
  task.doing = false;
  task.wait = '';
  for (const s of task.subs) s.done = true;
}

/** Add links one by one, leaving out the ones that cannot be. */
function addSound(data, links) {
  for (const l of links) {
    const g = graph(data);
    if (Array.isArray(l) && g.any(l[0]) && g.any(l[1]) && !g.refusal(l[0], l[1])) data.links.push([l[0], l[1]]);
  }
}
const boardsOf = (data) => data.streams.flatMap((s) => s.boards);
const insert = (list, x, beforeId) => { const i = list.findIndex((y) => y.id === beforeId); list.splice(i < 0 ? list.length : i, 0, x); };
const take = (list, id) => list.splice(list.findIndex((x) => x.id === id), 1)[0];

/** After something has gone into another place, remove those of its links that make no sense there. Returns how many. */
function recheck(data, x) {
  const ids = new Set(allIdsOf(x)), all = data.links, mine = all.filter(([a, b]) => ids.has(a) || ids.has(b));
  if (!mine.length) return 0;
  data.links = all.filter((l) => !mine.includes(l));
  addSound(data, mine);
  return all.length - data.links.length;
}

// The moves put things before another one (beforeId) or at the end, and return how many links were lost on the way.

/** Move a task or an idea to a column of a board, or to its 'ideas'. */
export function moveTask(data, id, boardId, column, beforeId) {
  const board = boardsOf(data).find((b) => b.id === boardId);
  const from = boardsOf(data).flatMap((b) => [b.tasks, b.ideas]).find((l) => l.some((t) => t.id === id));
  const task = take(from, id);
  insert(column === 'ideas' ? board.ideas : board.tasks, task, beforeId);
  if (column === 'ideas') {
    dropLinks(data, idsOf(task));
    task.wait = '';
  }
  if (task.done !== (column === 'done')) setDone(task, column === 'done');
  task.doing = column === 'doing';
  return from === board.tasks ? 0 : recheck(data, task);
}
/** Move a subtask inside its task or to another one. */
export function moveSub(data, id, taskId, beforeId) {
  const g = graph(data), from = g.taskOf(id), to = g.item(taskId), sub = take(from.subs, id);
  insert(to.subs, sub, beforeId);
  return from === to ? 0 : recheck(data, sub);
}
/** Move a board to another stream, after the boards there. */
export function moveBoard(data, board, to) {
  take(data.streams.find((s) => s.boards.includes(board)).boards, board.id);
  // On the right and below all of them, so if there is no room it is this one that moves
  const last = (k) => (to.boards.length ? Math.max(...to.boards.map((b) => b[k])) : 0);
  board.x = last('x');
  board.y = last('y');
  to.boards.push(board);
  return recheck(data, board);
}
/** Change the order of the streams. The current one stays the current one. */
export function moveStream(data, id, beforeId) {
  const current = data.streams[data.cur];
  insert(data.streams, take(data.streams, id), beforeId);
  data.cur = data.streams.indexOf(current);
}
/** Notes have no links. */
export function setKind(data, board, kind) {
  dropLinks(data, [board.id]);
  board.kind = kind;
  if (kind !== 'notes') board.opens = false;
}

export const addLink = (data, from, to) => { data.links.push([from, to]); };
export const removeLink = (data, [from, to]) => { data.links = data.links.filter((l) => l[0] !== from || l[1] !== to); };
const dropLinks = (data, ids) => { data.links = data.links.filter((l) => !ids.includes(l[0]) && !ids.includes(l[1])); };
export function removeSub(data, task, id) {
  dropLinks(data, [id]);
  task.subs = task.subs.filter((s) => s.id !== id);
}
export function removeTask(data, task) {
  dropLinks(data, idsOf(task));
  for (const b of boardsOf(data)) for (const k of ['tasks', 'ideas']) b[k] = b[k].filter((t) => t !== task);
}
export function removeBoard(data, board) {
  dropLinks(data, allIdsOf(board));
  for (const s of data.streams) s.boards = s.boards.filter((b) => b !== board);
}
export function removeStream(data, stream) {
  dropLinks(data, allIdsOf(stream));
  data.streams = data.streams.filter((s) => s !== stream);
  data.cur = Math.max(0, Math.min(data.cur, data.streams.length - 1));
}

// Files
const text = (v, or = '') => (typeof v === 'string' ? v : or);
const number = (v) => (Number.isFinite(v) ? v : 0);
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

/** Clean copy of data read from a file: right types, unique ids, no links to missing things. null = not our data.
 *  Until 0.3 each stream had its own links; they are joined with the rest. */
export function normalize(raw) {
  if (!raw || !Array.isArray(raw.streams) || !(raw.version >= 1)) return null;
  const used = new Set();
  const id = (v) => { const x = typeof v === 'string' && v && !used.has(v) ? v : uid(); used.add(x); return x; };
  const tasks = (v) => list(v).map((t) => ({
    id: id(t.id), text: text(t.text), doing: !!t.doing && !t.done, done: !!t.done, wait: text(t.wait), note: text(t.note),
    subs: list(t.subs).map((u) => ({ id: id(u.id), text: text(u.text), done: !!u.done })),
  }));
  const board = (b) => {
    const kind = b.kind === 'notes' && !list(b.tasks).length && !list(b.ideas).length ? 'notes' : 'tasks'; // never hide tasks
    return {
      id: id(b.id), title: text(b.title), x: number(b.x), y: number(b.y), note: text(b.note), kind,
      color: COLORS.includes(b.color) ? b.color : '', opens: !!b.opens && kind === 'notes',
      widths: Object.fromEntries([...COLUMNS, 'notes'].filter((k) => b.widths?.[k] > 0).map((k) => [k, number(b.widths[k])])),
      gaps: Object.fromEntries(COLUMNS.filter((k) => b.gaps?.[k] > 0).map((k) => [k, number(b.gaps[k])])),
      names: Object.fromEntries(COLUMNS.filter((k) => text(b.names?.[k])).map((k) => [k, b.names[k]])),
      tasks: tasks(b.tasks), ideas: tasks(b.ideas).map((t) => ({ ...t, doing: false, done: false })), text: text(b.text),
    };
  };
  const streams = list(raw.streams).map((s) => ({ id: id(s.id), name: text(s.name), boards: list(s.boards).map(board) }));
  if (!streams.length) return null;
  const data = { version: VERSION, cur: Math.min(Math.max(0, Math.trunc(number(raw.cur))), streams.length - 1), streams, links: [] };
  // One by one, so a file edited by hand cannot bring a loop
  addSound(data, [...list(raw.streams).map((s) => s.links), raw.links].flatMap((l) => (Array.isArray(l) ? l : [])));
  return data;
}

/** Add the streams of other data, with new ids. */
export function addData(data, other) {
  const ids = new Map(), fresh = (x) => { ids.set(x.id, uid()); return { ...x, id: ids.get(x.id) }; };
  const tasks = (l) => l.map((t) => ({ ...fresh(t), subs: t.subs.map(fresh) }));
  data.streams.push(...other.streams.map((s) => ({
    ...fresh(s), boards: s.boards.map((b) => ({ ...fresh(b), widths: { ...b.widths }, gaps: { ...b.gaps }, names: { ...b.names }, tasks: tasks(b.tasks), ideas: tasks(b.ideas) })),
  })));
  data.links.push(...other.links.map((l) => l.map((id) => ids.get(id))));
}
