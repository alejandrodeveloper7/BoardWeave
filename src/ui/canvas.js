// The canvas: view, lines on hover and everything that is dragged. `app` gives the data and the actions.
import { fitView, zoomView } from '../layout.js';
import { t } from '../i18n.js';
import { $, h } from './dom.js';
import { columnTracks } from './boards.js';
import { boxOf, connect, curve } from './lines.js';
import { closePopups, showTip } from './popups.js';

const el = (id) => $('boards').querySelector(`[data-id="${CSS.escape(id)}"]`);
export const boardElement = el;

export function createCanvas(app) {
  const canvas = $('canvas');
  let view = { x: 40, y: 40, z: 1 }, drag = null, hovered = null;

  // View
  const place = (v) => {
    view = v;
    $('world').style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`;
    canvas.style.backgroundPosition = `${v.x}px ${v.y}px`;
  };
  const boxes = () => app.stream.boards.map((b) => ({ id: b.id, x: b.x, y: b.y, w: el(b.id).offsetWidth, h: el(b.id).offsetHeight }));
  const fit = () => place(fitView(boxes(), canvas.clientWidth, canvas.clientHeight));
  const zoom = (f, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) => place(zoomView(view, f, x, y));
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const toWorld = ([x, y]) => ({ x: Math.round((x - view.x) / view.z), y: Math.round((y - view.y) / view.z) });

  // Lines of whatever is under the mouse
  // The title stands for its board, and a finished task for its subtasks, which are not drawn
  const shown = (id) => el(id)?.querySelector(':scope > .head') ?? el(id) ?? el(app.graph.taskOf(id).id);
  const idOf = (n) => (n.matches('.head') ? n.parentNode : n).dataset.id;
  function hover(id) {
    if (id === hovered) return;
    hovered = id;
    for (const n of canvas.querySelectorAll('.related')) n.classList.remove('related');
    $('lines').replaceChildren(...(id ? app.graph.linksToShow(id) : []).map(([a, b]) => {
      const p = shown(a), q = shown(b);
      p.classList.add('related'); q.classList.add('related');
      return connect(boxOf(p, view.z), boxOf(q, view.z), app.graph.done(app.graph.any(a)) ? '--done' : '--block');
    }));
  }
  function look(e) {
    const n = e.target.closest?.('.sub, .task, .idea, .head');
    if (!n || !canvas.contains(n)) { hover(null); $('tip').hidden = true; return; }
    const board = n.matches('.head') && app.board(n.parentNode.dataset.id), id = idOf(n);
    hover(id);
    const about = board || (app.graph.taskOf(id) ?? app.idea(id));
    showTip(n.closest('.task') ?? n, about && [about.wait && !about.done && t('waitsFor', about.wait), about.note].filter(Boolean).join('\n'));
  }

  // Dragging. Each kind has move(dx, dy, event), and drop(event) unless there is nothing to do at the end.
  const COLUMN = '.column:not(.page), .flap'; // where a task can be dropped
  const under = (e, selector) => document.elementFromPoint(e.clientX, e.clientY)?.closest(selector);
  const only = (cls, n) => { for (const o of canvas.querySelectorAll('.' + cls)) o.classList.remove(cls); n?.classList.add(cls); };
  const kinds = {
    pan() {
      const { x, y } = view;
      return { start: () => canvas.classList.add('panning'), move: (dx, dy) => place({ ...view, x: x + dx, y: y + dy }) };
    },
    board(id) {
      const board = app.board(id), { x, y } = board, n = el(id);
      return {
        edits: true,
        move(dx, dy) { board.x = x + dx / view.z; board.y = y + dy / view.z; n.style.left = board.x + 'px'; n.style.top = board.y + 'px'; hover(null); },
      };
    },
    column(edge) {
      const { board: id, column } = edge.parentNode.dataset, board = app.board(id), width = edge.parentNode.offsetWidth;
      return {
        edits: true,
        start: () => edge.classList.add('on'),
        move(dx) { board.widths[column] = Math.round(Math.max(80, width + dx / view.z)); edge.closest('.columns').style.gridTemplateColumns = columnTracks(board); },
      };
    },
    task(id) {
      const ghost = h('div.ghost', (app.graph.item(id) ?? app.idea(id)).text);
      return {
        start() { el(id).classList.add('dragged'); document.body.append(ghost); hover(null); },
        move(dx, dy, e) { ghost.style.left = e.clientX + 8 + 'px'; ghost.style.top = e.clientY + 4 + 'px'; only('over', under(e, COLUMN)); },
        drop(e) {
          const column = under(e, COLUMN);
          if (!column) return;
          const next = [...column.querySelectorAll('.task, .idea')].find((n) => { const r = n.getBoundingClientRect(); return n.dataset.id !== id && e.clientY < r.top + r.height / 2; });
          app.moveTask(id, column.dataset.board, column.dataset.column, next?.dataset.id);
        },
        end: () => ghost.remove(),
      };
    },
    link(id) {
      const target = (e) => {
        const n = under(e, '.sub, .task') ?? (under(e, '.ideas, .flap') ? null : under(e, '.board:not(.notes)'));
        if (!n || n.dataset.id === id) return null;
        return n.matches('.board') && app.graph.refusal(id, n.dataset.id) === 'own' ? null : n; // crossing its own board
      };
      return {
        start: () => hover(null),
        move(dx, dy, e) {
          const p = boxOf(shown(id), view.z), q = toWorld(local(e));
          $('lines').replaceChildren(curve(p.r, p.y, q.x, q.y, '--link'));
          only('target', target(e));
        },
        drop(e) { const n = target(e); if (n) app.link(id, n.dataset.id); },
      };
    },
  };
  function begin(e) {
    if (e.button || drag || e.target.closest('button, input, textarea')) return;
    const on = (s) => e.target.closest(s);
    const kind = on('.edge') ? kinds.column(on('.edge')) : on('.dot') ? kinds.link(idOf(on('.sub, .task, .head'))) : on('.task, .idea') ? kinds.task(on('.task, .idea').dataset.id)
      : on('.head') ? kinds.board(on('.board').dataset.id) : on('.board') ? null : kinds.pan();
    if (!kind) return;
    if (document.activeElement !== document.body) document.activeElement.blur();
    drag = { kind, x: e.clientX, y: e.clientY, before: kind.edits && app.snapshot(), moving: false };
  }
  function move(e) {
    if (!drag) return look(e);
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.moving = true;
      closePopups();
      drag.kind.start?.();
    }
    drag.kind.move(dx, dy, e);
  }
  function finish(e) {
    if (!drag) return;
    const { kind, moving, before } = drag;
    drag = null;
    if (moving && e) kind.drop?.(e);
    kind.end?.();
    canvas.classList.remove('panning');
    for (const cls of ['over', 'dragged', 'target', 'on']) only(cls);
    if (!moving) return;
    $('lines').replaceChildren();
    hovered = null;
    if (kind.edits) { if (e) app.changed(before); else app.restore(before); }
  }
  canvas.addEventListener('pointerdown', begin);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', () => finish(null));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') finish(null); });
  canvas.addEventListener('contextmenu', (e) => {
    const n = e.target.closest('.task:not(.done)');
    if (n && !drag && !e.target.closest('input')) app.addSubs(app.graph.item(n.dataset.id));
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); closePopups(); zoom(Math.exp(-e.deltaY * 0.0012), ...local(e)); }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { if (e.target === canvas) app.addBoard(toWorld(local(e))); });

  return {
    boxes, fit, zoom,
    get dragging() { return !!drag; },
    /** After drawing the boards again: the old lines point to elements that are gone. */
    reset() { hovered = null; $('lines').replaceChildren(); },
    /** Move the view just enough to show an element that is out on the left. */
    reveal(node) {
      const hiddenPart = canvas.getBoundingClientRect().left + 12 - node.getBoundingClientRect().left;
      if (hiddenPart > 0) place({ ...view, x: view.x + hiddenPart });
    },
    /** Mark items for a moment. */
    flash(ids) { for (const id of ids) el(id)?.classList.add('freed'); },
    /** Let the boards slide to their new place. */
    slide(change) { canvas.classList.add('sliding'); change(); setTimeout(() => canvas.classList.remove('sliding'), 400); },
  };
}
