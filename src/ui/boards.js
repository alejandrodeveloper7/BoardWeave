// Draws boards, tasks and subtasks. `app` gives the questions (graph) and the actions; nothing here changes data.
import { t } from '../i18n.js';
import { COLUMNS, columnOf } from '../model.js';
import { h, icon } from './dom.js';

const LEAST = { done: 100, todo: 150, doing: 120 };
/** A column fits its longest task on one line until someone sets its width. */
export const columnTracks = (board) => COLUMNS.map((k) => (board.widths[k] ? board.widths[k] + 'px' : `minmax(${LEAST[k]}px, auto)`)).join(' ');

export const checkbox = (item, toggle) => h('button.check', { 'aria-label': t(item.done ? 'markOpen' : 'markDone', item.text), onclick: toggle }, item.done && '✓');
/** Padlock or clock. With `open` it is a button. */
export function badge(kind, text, open) {
  const spec = kind === 'clock' ? '.badge.wait' : '.badge';
  return open ? h('button' + spec, { title: t(kind + 'Tip'), onclick: (e) => open(e.currentTarget) }, icon(kind), text) : h('div' + spec, icon(kind), text);
}
const editable = (spec, item, key, app) => h(spec, { ondblclick: (e) => app.edit(e.currentTarget, item, key) }, item[key]);
const commentMark = (item, app) => item.note && h('button.mark', { 'aria-label': t('editComment'), onclick: (e) => app.comment(item, e.currentTarget) });
const dot = () => h('div.dot', { title: t('dotTip') });

function drawSub(task, sub, app) {
  const locked = app.graph.locked(sub);
  return h('div.sub' + (sub.done ? '.done' : locked ? '.locked' : ''), { data: { id: sub.id } },
    checkbox(sub, () => app.toggle(sub)), locked && badge('lock', '', (n) => app.lockMenu(sub, n)),
    editable('div.text', sub, 'text', app),
    h('button.remove', { 'aria-label': t('deleteSub'), onclick: () => app.deleteSub(task, sub) }, '×'), dot());
}

function drawTask(task, app) {
  const locked = app.graph.locked(task), waiting = app.graph.waiting(task);
  const state = task.done ? '.done' : locked ? '.locked' : waiting ? '.waiting' : task.doing ? '.doing' : '';
  return h('div.task' + state, { data: { id: task.id } },
    (locked || waiting) && h('div.badges', locked && badge('lock', t('blocked'), (n) => app.lockMenu(task, n)), waiting && badge('clock', t('waiting'), (n) => app.lockMenu(task, n))),
    h('div.row', checkbox(task, () => app.toggle(task)), editable('div.text', task, 'text', app)),
    !task.done && task.subs.length > 0 && h('div.subs', task.subs.map((s) => drawSub(task, s, app))),
    commentMark(task, app),
    h('button.more', { 'aria-label': t('taskActions'), onclick: (e) => app.taskMenu(task, e.currentTarget) }, '⋯'), dot());
}

function drawColumn(board, column, app) {
  return h('div.column.' + column, { data: { board: board.id, column } },
    h('h3', t(column)), board.tasks.filter((x) => columnOf(x) === column).map((x) => drawTask(x, app)),
    column === 'todo' && h('input.add', { id: 'add-' + board.id, size: 12, placeholder: t('addTask'), 'aria-label': t('addTaskTo', board.title), onkeydown: (e) => {
      const text = e.target.value.trim();
      if (e.key === 'Enter' && text) { e.target.value = ''; app.addTask(board, text); }
    } }),
    h('div.edge', { title: t('columnTip'), ondblclick: () => app.fitColumn(board, column) }));
}

export function drawBoard(board, app) {
  const count = (test) => board.tasks.filter(test).length;
  const done = count((x) => x.done), locked = count(app.graph.locked), waiting = count(app.graph.waiting), all = board.tasks.length;
  return h('section.board' + (all && done === all ? '.finished' : ''), { data: { id: board.id }, style: `left:${board.x}px;top:${board.y}px` },
    h('div.head', editable('h2', board, 'title', app),
      waiting > 0 && badge('clock', t('nWaiting', waiting)), locked > 0 && badge('lock', t('nBlocked', locked)), h('small', t('count', done, all)),
      h('button.more', { 'aria-label': t('boardActions'), onclick: (e) => app.boardMenu(board, e.currentTarget) }, '⋯'), commentMark(board, app)),
    h('div.progress', h('i', { style: `width:${all ? done / all * 100 : 0}%` })),
    h('div.columns', { style: 'grid-template-columns:' + columnTracks(board) }, COLUMNS.map((k) => drawColumn(board, k, app))));
}
