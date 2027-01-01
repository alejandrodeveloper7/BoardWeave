// State and actions. The model answers and edits, ui/ draws, and this file joins them.
import * as model from './model.js';
import { arrange, settle } from './layout.js';
import { exampleData } from './examples.js';
import { createHistory } from './history.js';
import { createStore, deserialize, localDay, serialize } from './store.js';
import { files, onClose, openCopy, saveCopy } from './io.js';
import { getLang, t } from './i18n.js';
import { startBase } from './setup.js';
import { wireBase } from './common/dialog.js';
import { $, afterPress, editInPlace, h, icon, toast } from './ui/dom.js';
import { askText, askTexts, closePopups, openMenu } from './ui/popups.js';
import { columnName, drawBoard } from './ui/boards.js';
import { drawNow } from './ui/now.js';
import { boardElement, createCanvas } from './ui/canvas.js';

let S = null;                       // data: { version, cur, streams, links }
let showNow = false;
let unread = null;                  // why the data file could not be read
let typing = null;                  // how the data was before writing in a board of notes
let drawing = false;
const openIdeas = new Set();        // boards with their ideas unfolded; not saved
const history = createHistory();
const store = createStore(files, { onError: (e) => toast(t('saveFailed', e.message ?? e), true) });

/** What ui/ can ask and do. */
const app = {
  graph: null, // rebuilt by render()
  get stream() { return S.streams[S.cur]; },
  board: (id) => app.stream.boards.find((b) => b.id === id),
  /** Name of anything; what is in another workstream says in which one. */
  label(id) {
    const g = app.graph, s = g.streamOf(id);
    return s === app.stream || s.id === id ? g.name(id) : `${g.name(id)} (${s.name})`;
  },
  idea: (id) => app.stream.boards.flatMap((b) => b.ideas).find((x) => x.id === id),
  ideasOpen: (board) => openIdeas.has(board.id),
  snapshot: () => JSON.stringify(S),
  /** After editing the data: remember it for undo, save and draw. */
  changed(before) {
    if (app.snapshot() !== before) { history.push(before); save(); }
    if (typing !== null) typing = app.snapshot();
    render();
  },
  restore(text) {
    const cur = S.cur;
    S = JSON.parse(text);
    save();
    render();
    if (S.cur !== cur) canvas.fit();
  },

  edit(node, item, key) {
    editInPlace(node, item[key], t('editText'), (v) => change(() => { if (v !== null) item[key] = v; }));
  },
  addBoard({ x, y }) {
    const board = model.newBoard(t('newBoard'), x, y);
    change(() => app.stream.boards.push(board));
    app.edit(boardElement(board.id).querySelector('h2'), board, 'title');
  },
  useFor(board, kind) {
    change(() => model.setKind(S, board, kind));
    if (kind === 'notes') $('notes-' + board.id).focus();
  },
  renameColumn(node, board, column) {
    editInPlace(node, columnName(board, column), t('editText'), (v) => change(() => {
      if (v === t(column)) delete board.names[column]; else if (v !== null) board.names[column] = v;
    }));
  },

  // A text of notes is kept with every key, and is one step of undo from the first key until the focus leaves
  startNotes() { typing ??= app.snapshot(); },
  typeNotes(board, text) { board.text = text; save(); },
  endNotes() {
    if (drawing || typing === null) return;
    const before = typing;
    typing = null;
    if (app.snapshot() === before) return;
    history.push(before);
    afterPress(render);
  },

  toggleIdeas(board) {
    const open = !openIdeas.delete(board.id);
    if (open) openIdeas.add(board.id);
    render();
    if (!open) return;
    canvas.reveal(boardElement(board.id).querySelector('.ideas'));
    $('idea-' + board.id).focus({ preventScroll: true });
  },
  addIdea(board, text) { change(() => board.ideas.push(model.newTask(text))); },
  addTask(board, text) { change(() => board.tasks.push(model.newTask(text))); },
  toggle(item) {
    freeing(item, () => { if (item.subs) model.setDone(item, !item.done); else item.done = !item.done; });
  },
  toggleDoing(task) { change(() => { task.doing = !task.doing; }); },
  stopWaiting(task) { freeing(task, () => { task.wait = ''; }); },
  moveTask(id, boardId, column, beforeId) {
    const task = app.graph.item(id);
    if (!task || column === 'ideas') return freeing({ id }, () => model.moveTask(S, id, boardId, column, beforeId));
    if (column === 'doing' && !task.doing) {
      const g = app.graph, open = { ...task, done: false };
      const holds = [...(g.locked(open) ? g.holding(open) : []), ...[app.board(boardId), app.stream].filter(g.locked).flatMap(g.blockers)];
      if (task.wait || holds.length) return toast(t('stillBlocked', task.wait || app.label(holds[0][0])));
    }
    let lost = 0;
    freeing(task, () => { lost = model.moveTask(S, id, boardId, column, beforeId); });
    if (lost) toast(t('linksLost', lost));
  },
  moveSub(id, taskId, beforeId) {
    let lost = 0;
    freeing({ id }, () => { lost = model.moveSub(S, id, taskId, beforeId); });
    if (lost) toast(t('linksLost', lost));
  },
  moveStream(id, beforeId) { change(() => model.moveStream(S, id, beforeId)); },
  link(from, to) {
    const why = app.graph.refusal(from, to);
    if (why) toast(t({ own: 'linkOwn', linked: 'linkLinked', loop: 'linkLoop' }[why]));
    else change(() => model.addLink(S, from, to));
  },
  comment(item, anchor) { askText(anchor, t('comment'), item.note, (v) => change(() => { item.note = v; })); },
  fitColumn(board, column) { change(() => { delete board.widths[column]; }); },
  usualGap(board, column) { change(() => { for (const b of canvas.together(board)) delete b.gaps[column]; }); },
  addSubs(task) { askTexts(boardElement(task.id), t('newSub'), (text) => change(() => task.subs.push(model.newSub(text)))); },
  deleteSub(task, sub) { change(() => model.removeSub(S, task, sub.id)); },

  /** What it waits for, with what is finished at the end. */
  lockMenu(item, anchor) {
    const g = app.graph, held = g.holding(item), past = g.waits(item).filter((l) => !held.includes(l));
    openMenu(anchor, [
      item.wait && [t('stopWaiting', item.wait), () => app.stopWaiting(item)],
      ...[...held, ...past].map((l) => linkEntry(l, t('unlink', app.label(l[0])) + (held.includes(l) ? '' : ' ✓'))),
    ]);
  },
  taskMenu(task, anchor) {
    openMenu(anchor, [
      [t('addSub'), () => app.addSubs(task)],
      [t(task.note ? 'editComment' : 'addComment'), (a) => app.comment(task, a)],
      linksItem(task),
      !task.done && [t('waitFor'), (a) => askText(a, t('waitQuestion'), task.wait, (v) => change(() => { task.wait = v; }))],
      [t('toIdea'), () => app.moveTask(task.id, app.graph.boardOf(task.id).id, 'ideas')],
      [t('deleteTask'), () => { change(() => model.removeTask(S, task)); toast(t('taskDeleted')); }],
    ]);
  },
  ideaMenu(idea, anchor) {
    const board = app.stream.boards.find((b) => b.ideas.includes(idea));
    openMenu(anchor, [
      [t('toTask'), () => app.moveTask(idea.id, board.id, 'todo')],
      [t(idea.note ? 'editComment' : 'addComment'), (a) => app.comment(idea, a)],
      [t('deleteIdea'), () => { change(() => model.removeTask(S, idea)); toast(t('ideaDeleted')); }],
    ]);
  },
  boardMenu(board, anchor) {
    const notes = board.kind === 'notes', all = canvas.together(board);
    openMenu(anchor, [
      [t('rename'), () => app.edit(boardElement(board.id).querySelector('h2'), board, 'title')],
      Object.keys(board.names).length > 0 && [t('usualNames'), () => change(() => { board.names = {}; })],
      notes && !board.text && [t('useTasks'), () => app.useFor(board, 'tasks')],
      !notes && Object.keys(board.widths).length > 0 && [t('fitColumns'), () => change(() => { board.widths = {}; })],
      [t(board.note ? 'editComment' : 'addComment'), (a) => app.comment(board, a)],
      !notes && linksItem(board),
      [t('color'), (a) => openMenu(a, ['', ...model.COLORS].map((c) => [[h('i.swatch', { data: { color: c } }), t(c || 'usualColor')], () => change(() => { for (const b of all) b.color = c; })]))],
      notes && [t(board.opens ? 'notOnOpening' : 'onOpening'), () => change(() => { board.opens = !board.opens; })],
      [t('moveTo'), (a) => openMenu(a, [
        ...S.streams.filter((s) => s !== app.stream).map((s) => [s.name, () => moveBoards(all, s)]),
        [t('toNewStream'), () => askText(a, t('newStream'), '', (v) => { if (v) moveBoards(all, model.newStream(v)); })],
      ])],
      [t('deleteBoard'), () => { change(() => model.removeBoard(S, board)); toast(t('boardDeleted')); }],
    ]);
  },
};
const canvas = createCanvas(app);

// If the file exists but could not be read, nothing is saved: that would replace it
const save = () => { if (!unread) store.save(S); };
function change(edit) {
  const before = app.snapshot();
  edit();
  app.changed(before);
}
/** A change that may unblock other things: say which. */
function freeing(item, edit) {
  const blocked = app.graph.blockedIds(), task = app.graph.taskOf(item.id);
  change(edit);
  const free = model.freed(blocked, S, task);
  if (!free.length) return;
  canvas.flash(free.map((x) => x.id));
  toast(t('unblocked', free.map((x) => x.text).join(', ')));
}
/** Menu entry that removes a link, and shows its line meanwhile. */
const linkEntry = (link, label) => [label, () => unlink(link), () => canvas.point(link)];
/** Menu entry with the links of anything. */
function linksItem(x) {
  const links = app.graph.linksOf(x);
  return links.length > 0 && [t('removeLinks'), (a) => openMenu(a, links.map((l) => linkEntry(l, `${app.label(l[0])} → ${app.label(l[1])}`)))];
}
/** To another workstream, or to a new one. The view stays where it is, to go on moving boards. */
function moveBoards(boards, to) {
  let lost = 0;
  change(() => {
    if (!S.streams.includes(to)) S.streams.push(to);
    for (const b of boards) lost += model.moveBoard(S, b, to);
  });
  toast([t('boardsMoved', boards.length, to.name), lost > 0 && t('linksLost', lost)].filter(Boolean).join(' '));
}
const unlink = (link) => change(() => model.removeLink(S, link));

// Workstreams
function openStream(i) {
  if (i === S.cur) return;
  S.cur = i;
  save();
  render();
  canvas.fit();
}
const renameStream = () => app.edit($('streams').children[S.cur], app.stream, 'name');
function addStream() {
  showNow = false;
  change(() => { S.streams.push(model.newStream(t('newStream'))); S.cur = S.streams.length - 1; });
  canvas.fit();
  renameStream();
}
function addStreams(data) {
  change(() => { model.addData(S, data); S.cur = S.streams.length - data.streams.length; });
  canvas.fit();
}
const streamMenu = (e) => openMenu(e.currentTarget, [
  [t('rename'), renameStream],
  linksItem(app.stream),
  S.streams.length > 1 && [t('deleteStream'), () => {
    change(() => model.removeStream(S, app.stream));
    canvas.fit();
    toast(t('streamDeleted'));
  }],
]);

// Drawing
function render() {
  const g = app.graph = model.graph(S), ready = g.readyCount();
  // Texts being typed survive, and so does the focus
  const typed = [...document.querySelectorAll('.add')].map((i) => [i.id, i.value]), focus = document.activeElement?.closest?.('.add, .page textarea');
  const id = focus?.id, caret = focus && [focus.selectionStart, focus.selectionEnd];
  drawing = true;
  $('boards').replaceChildren(...app.stream.boards.map((b) => drawBoard(b, app)));
  for (const [id, value] of typed) if ($(id)) $(id).value = value;
  if (id && $(id)) { $(id).focus({ preventScroll: true }); $(id).setSelectionRange(...caret); }
  drawing = false;
  push();
  canvas.reset();

  $('streams').replaceChildren(...S.streams.map((s, i) => h('button.stream' + (g.locked(s) ? '.locked' : ''), { data: { id: s.id }, 'aria-pressed': i === S.cur, onclick: () => openStream(i), ondblclick: renameStream },
    g.locked(s) && h('span.badge', { onclick: (e) => { e.stopPropagation(); app.lockMenu(s, e.currentTarget); }, ondblclick: (e) => e.stopPropagation() }, icon('lock')), s.name, h('span.dot'))),
    h('button.small', { id: 'streamMore', 'aria-label': t('streamActions'), onclick: streamMenu }, '⋯'),
    h('button.small', { id: 'streamAdd', title: t('newStream'), 'aria-label': t('newStream'), onclick: addStream }, '+'));
  $('now').textContent = showNow ? t('backToBoards') : t('now', ready);
  $('now').setAttribute('aria-pressed', showNow);
  $('undo').disabled = !history.canUndo;
  $('helpList').replaceChildren(h('h3', { id: 'helpTitle' }, t('helpTitle')), h('dl', t('help').map(([how, what]) => [h('dt', how), h('dd', what)])));
  $('empty').hidden = app.stream.boards.length > 0;
  $('list').hidden = !showNow;
  if (showNow) $('list').replaceChildren(drawNow(app));
}
/** Move the boards that a bigger one would cover. */
function push() {
  for (const { id, x, y } of settle(canvas.boxes())) {
    const board = app.board(id), n = boardElement(id);
    board.x = x; board.y = y;
    n.style.left = x + 'px'; n.style.top = y + 'px';
  }
}
function arrangeBoards() {
  if (showNow) { showNow = false; render(); }
  const g = app.graph, here = (id) => g.streamOf(id) === app.stream && g.boardOf(id)?.id;
  const edges = S.links.map((l) => l.map(here)).filter(([a, b]) => a && b);
  const spots = arrange(canvas.boxes(), edges);
  canvas.slide(() => {
    change(() => { for (const b of app.stream.boards) Object.assign(b, spots.get(b.id)); });
    canvas.fit();
  });
}

// Copies
async function exportCopy() {
  try { if (await saveCopy(`BoardWeave-${localDay()}.json`, serialize(S))) toast(t('copySaved')); } catch (e) { toast(t('saveFailed', e.message ?? e), true); }
}
async function importCopy() {
  let text;
  try { text = await openCopy(); } catch (e) { return toast(t('readFailed', e.message ?? e), true); }
  if (text === null) return;
  const copy = deserialize(text);
  if (!copy) return toast(t('copyBad'), true);
  addStreams(copy.data);
  toast(t('copyAdded', copy.data.streams.length));
}
const moreMenu = (e) => openMenu(e.currentTarget, [
  [t('saveCopy'), exportCopy],
  [t('addCopy'), importCopy],
  [t('addExamples'), () => addStreams(exampleData(getLang()))],
]);

/** The notes marked for it, of every workstream, in the middle of the window until they are closed. */
function showOpening() {
  const notes = S.streams.flatMap((s) => s.boards.filter((b) => b.opens && b.text.trim()).map((b) => [s, b]));
  if (!notes.length) return;
  const close = () => { $('opening').hidden = true; };
  $('opening').replaceChildren(h('div', notes.map(([s, b]) => h('article', { data: { color: b.color } }, h('h2', b.title), h('small', s.name), h('p', b.text))),
    h('button', { onclick: close }, t('close'))));
  $('opening').hidden = false;
  $('opening').onclick = (e) => { if (e.target === $('opening')) close(); };
  $('opening').onkeydown = (e) => { if (e.key === 'Escape') close(); };
  $('opening').querySelector('button').focus();
}

function step(kind) {
  const text = history[kind](app.snapshot());
  if (text === null) return;
  closePopups();
  app.restore(text);
}

$('now').onclick = () => { showNow = !showNow; render(); };
$('arrange').onclick = () => { if (app.stream.boards.length) arrangeBoards(); };
$('undo').onclick = () => step('undo');
$('more').onclick = moreMenu;
$('fit').onclick = canvas.fit;
$('zoomIn').onclick = () => canvas.zoom(1.2);
$('zoomOut').onclick = () => canvas.zoom(1 / 1.2);
window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.closest('input, textarea') || canvas.dragging) return;
  const key = e.key.toLowerCase(), kind = key === 'y' || (key === 'z' && e.shiftKey) ? 'redo' : key === 'z' ? 'undo' : null;
  if (kind) { e.preventDefault(); step(kind); }
});
window.addEventListener('contextmenu', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
onClose(() => { document.activeElement?.blur(); return store.flush(); });

let loaded = { data: null, problem: null };
try { loaded = await store.load(); } catch (e) { unread = e; }
const base = await startBase({ oldLang: loaded.lang, onChange: (name) => { if (name === 'lang') { base.localize(); render(); } refreshBase(); } });
base.localize();
const refreshBase = wireBase(base, { settings: $('settings'), update: $('update'), failed: (text) => toast(text, true) });
S = loaded.data ?? exampleData(getLang());
await document.fonts.ready;
render();
await document.fonts.ready; // the first texts ask for the font
render();
canvas.fit();
showOpening();
if (unread) toast(t('readFailed', unread.message ?? unread), true);
if (loaded.problem) toast(t(loaded.problem), true);
document.body.dataset.ready = '';
