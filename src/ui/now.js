// The "Now" list: only what can be done, with what unblocks the most first.
import { t } from '../i18n.js';
import { h } from './dom.js';
import { badge, checkbox, columnName } from './boards.js';

const unlocksLine = (list) => list.length > 0 && h('p.unlocks', t('unlocks', list.length, list.slice(0, 3).map((x) => x.text).join(', ') + (list.length > 3 ? '…' : '')));

export function drawNow(app) {
  const { ready, waiting, left } = app.graph.now(), any = app.stream.boards.some((b) => b.tasks.length);
  return h('div',
    h('h2', t(ready.length ? 'nowTitle' : left ? 'nowStuck' : any ? 'nowDone' : 'nowEmpty')),
    ready.map(({ board, task, unlocks }) => h('div.entry',
      checkbox(task, () => app.toggle(task)),
      h('div', h('b', task.text), h('p', board.title + (task.subs.length ? ', ' + t('subsDone', task.subs.filter((s) => s.done).length, task.subs.length) : '')),
        task.subs.length > 0 && h('div.subs', task.subs.filter((s) => !s.done).map((s) => {
          const locked = app.graph.locked(s);
          return h('div.sub' + (locked ? '.locked' : ''), checkbox(s, () => app.toggle(s)), locked && badge('lock', '', (n) => app.lockMenu(s, n)), h('div.text', s.text));
        })),
        unlocksLine(unlocks), task.note && h('p.note', task.note)),
      h('button.state' + (task.doing ? '.on' : ''), { onclick: () => app.toggleDoing(task) }, task.doing ? columnName(board, 'doing') : t('start')))),
    waiting.length > 0 && h('h3', t('waitingTitle')),
    waiting.map(({ board, task, unlocks }) => h('div.entry',
      h('div', h('b', task.text), h('p', `${board.title} · ${t('waitsFor', task.wait)}`), unlocksLine(unlocks)),
      h('button.state', { onclick: () => app.stopWaiting(task) }, t('arrived')))));
}
