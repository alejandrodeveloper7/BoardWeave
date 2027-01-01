// Draws boards, tasks and subtasks. `app` gives the questions (graph) and the actions; nothing here changes data.
import { t } from '../i18n.js';
import { columnOf, columnsOf } from '../model.js';
import { h, icon } from './dom.js';

const LEAST = { done: 100, todo: 150, doing: 120 };
export const GAP = 28, LEAST_GAP = 16; // room for the lines between tasks
/** A column fits its longest task on one line until someone sets its width. Between two columns goes their gap. */
export const columnTracks = (board) => columnsOf(board).map((k) => (board.widths[k] ? board.widths[k] + 'px' : k === 'notes' ? '340px' : `minmax(${LEAST[k]}px, auto)`))
  .map((track, i, all) => (i < all.length - 1 ? `${track} ${board.gaps[columnsOf(board)[i]] ?? GAP}px` : track)).join(' ');
export const columnName = (board, column) => board.names[column] ?? t(column);

export const checkbox = (item, toggle) => h('button.check', { 'aria-label': t(item.done ? 'markOpen' : 'markDone', item.text), onclick: toggle }, item.done && '✓');
/** Padlock, open padlock or clock. With `open` it is a button. */
export function badge(kind, text, open) {
  const spec = { clock: '.badge.wait', unlock: '.badge.past' }[kind] ?? '.badge';
  return open ? h('button' + spec, { title: t(kind + 'Tip'), onclick: (e) => open(e.currentTarget) }, icon(kind), text) : h('div' + spec, icon(kind), text);
}
const editable = (spec, item, key, app) => h(spec, { ondblclick: (e) => app.edit(e.currentTarget, item, key) }, item[key]);
const commentMark = (item, app) => item.note && h('button.mark', { 'aria-label': t('editComment'), onclick: (e) => app.comment(item, e.currentTarget) });
/** On something that is free now, what it waited for. */
const past = (x, app) => !x.done && !app.graph.locked(x) && app.graph.waits(x).some((l) => l[1] === x.id) && badge('unlock', '', (n) => app.lockMenu(x, n));
const dot = () => h('div.dot', { title: t('dotTip') });

function drawSub(task, sub, app) {
  const locked = app.graph.locked(sub);
  return h('div.sub' + (sub.done ? '.done' : locked ? '.locked' : ''), { data: { id: sub.id } },
    checkbox(sub, () => app.toggle(sub)), locked && badge('lock', '', (n) => app.lockMenu(sub, n)),
    editable('div.text', sub, 'text', app), past(sub, app),
    h('button.remove', { 'aria-label': t('deleteSub'), onclick: () => app.deleteSub(task, sub) }, '×'), dot());
}

function drawTask(task, app) {
  const locked = app.graph.locked(task), waiting = app.graph.waiting(task);
  const state = task.done ? '.done' : locked ? '.locked' : waiting ? '.waiting' : task.doing ? '.doing' : '';
  return h('div.task' + state, { data: { id: task.id } },
    (locked || waiting) && h('div.badges', locked && badge('lock', t('blocked'), (n) => app.lockMenu(task, n)), waiting && badge('clock', t('waiting'), (n) => app.lockMenu(task, n))),
    h('div.row', checkbox(task, () => app.toggle(task)), editable('div.text', task, 'text', app), past(task, app)),
    !task.done && task.subs.length > 0 && h('div.subs', task.subs.map((s) => drawSub(task, s, app))),
    commentMark(task, app),
    h('button.more', { 'aria-label': t('taskActions'), onclick: (e) => app.taskMenu(task, e.currentTarget) }, '⋯'), dot());
}

/** Input that adds what is typed on Enter and stays ready for the next one. */
const adder = (id, hint, label, add) => h('input.add', { id, size: 12, placeholder: hint, 'aria-label': label, onkeydown: (e) => {
  const text = e.target.value.trim();
  if (e.key === 'Enter' && text) { e.target.value = ''; add(text); }
} });

function drawColumn(board, column, app) {
  return h('div.column.' + column, { data: { board: board.id, column } },
    h('h3', { title: t('renameTip'), ondblclick: (e) => app.renameColumn(e.currentTarget, board, column) }, columnName(board, column)),
    board.tasks.filter((x) => columnOf(x) === column).map((x) => drawTask(x, app)),
    column === 'todo' && adder('add-' + board.id, t('addTask'), t('addTaskTo', board.title), (text) => app.addTask(board, text)),
    column === 'todo' && !board.tasks.length && !board.ideas.length && h('button.useNotes', { onclick: () => app.useFor(board, 'notes') }, t('useNotes')),
    h('div.edge', { title: t('columnTip'), ondblclick: () => app.fitColumn(board, column) }));
}

const drawIdea = (idea, app) => h('div.idea', { data: { id: idea.id } },
  editable('div.text', idea, 'text', app), idea.subs.map((s) => h('div.part', s.text)),
  commentMark(idea, app), h('button.more', { 'aria-label': t('ideaActions'), onclick: (e) => app.ideaMenu(idea, e.currentTarget) }, '⋯'));

/** The ideas of a board, folded in a tab on its left edge. Tasks can be dropped on the tab too. */
function drawIdeas(board, app) {
  const data = { board: board.id, column: 'ideas' }, toggle = () => app.toggleIdeas(board), n = board.ideas.length;
  if (!app.ideasOpen(board)) return h('button.flap' + (n ? '.some' : ''), { data, title: t('showIdeas'), 'aria-label': t('ideasOf', board.title, n), onclick: toggle }, '‹', n > 0 && h('b', n));
  return h('div.column.ideas', { data },
    h('div.row', h('h3', t('ideas')), h('button.fold', { title: t('hideIdeas'), 'aria-label': t('hideIdeas'), onclick: toggle }, '›')),
    board.ideas.map((x) => drawIdea(x, app)),
    adder('idea-' + board.id, t('addIdea'), t('addIdeaTo', board.title), (text) => app.addIdea(board, text)));
}

/** A board with only a text, saved while it is typed. */
const drawNotes = (board, app) => h('section.board.notes', { data: { id: board.id, color: board.color }, style: `left:${board.x}px;top:${board.y}px` },
  h('div.head', editable('h2', board, 'title', app), board.opens && h('small', t('opens')), h('button.more', { 'aria-label': t('boardActions'), onclick: (e) => app.boardMenu(board, e.currentTarget) }, '⋯'), commentMark(board, app)),
  h('div.columns', { style: 'grid-template-columns:' + columnTracks(board) }, h('div.column.page', { data: { board: board.id, column: 'notes' } },
    h('textarea', { id: 'notes-' + board.id, value: board.text, spellcheck: false, placeholder: t('notesHint'), 'aria-label': board.title,
      onfocus: app.startNotes, oninput: (e) => app.typeNotes(board, e.target.value), onblur: app.endNotes }),
    h('div.edge', { ondblclick: () => app.fitColumn(board, 'notes') }))));

export function drawBoard(board, app) {
  if (board.kind === 'notes') return drawNotes(board, app);
  const count = (test) => board.tasks.filter(test).length;
  const done = count((x) => x.done), locked = count(app.graph.locked), waiting = count(app.graph.waiting), all = board.tasks.length, stuck = app.graph.locked(board);
  return h('section.board' + (all && done === all ? '.finished' : '') + (board.names.done ? '.renamed' : '') + (stuck ? '.locked' : ''), { data: { id: board.id, color: board.color }, style: `left:${board.x}px;top:${board.y}px` },
    h('div.head', editable('h2', board, 'title', app),
      waiting > 0 && badge('clock', t('nWaiting', waiting)), stuck ? badge('lock', t('boardBlocked'), (n) => app.lockMenu(board, n)) : locked > 0 && badge('lock', t('nBlocked', locked)), past(board, app), h('small', t('count', done, all)),
      h('button.more', { 'aria-label': t('boardActions'), onclick: (e) => app.boardMenu(board, e.currentTarget) }, '⋯'), commentMark(board, app), dot()),
    h('div.progress', h('i', { style: `width:${all ? done / all * 100 : 0}%` })),
    h('div.columns', { style: 'grid-template-columns:' + columnTracks(board) }, columnsOf(board).map((k, i, all) => [drawColumn(board, k, app), i < all.length - 1 && h('div.gap.' + k, { data: { column: k }, title: t('gapTip'), ondblclick: () => app.usualGap(board, k) })])),
    drawIdeas(board, app));
}
