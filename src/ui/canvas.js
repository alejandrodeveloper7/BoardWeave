// The canvas: view, lines on hover, selection and everything that is dragged, workstreams included. `app` gives the data and the actions.
import { fitView, zoomView } from '../layout.js';
import { t } from '../i18n.js';
import { $, h } from './dom.js';
import { columnTracks, GAP, LEAST_GAP } from './boards.js';
import { boxOf, connect, toPoint } from './lines.js';
import { closePopups, menuOpen, showTip } from './popups.js';

const el = (id) => $('boards').querySelector(`[data-id="${CSS.escape(id)}"]`);
export const boardElement = el;

export function createCanvas(app) {
  const canvas = $('canvas'), tabs = $('streams');
  const selected = new Set(); // ids of boards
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
  // What is in another workstream is shown by its tab
  const tab = (id) => tabs.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const shown = (id) => el(id)?.querySelector(':scope > .head') ?? el(id) ?? el(app.graph.taskOf(id)?.id ?? '') ?? tab(app.graph.streamOf(id).id);
  const idOf = (n) => (n.matches('.head') ? n.parentNode : n).dataset.id;
  function hover(id) {
    if (id === hovered) return;
    hovered = id;
    draw(id ? app.graph.linksToShow(id) : []);
  }
  function draw(links) {
    for (const n of document.querySelectorAll('.related')) n.classList.remove('related');
    $('lines').replaceChildren(...links.flatMap(([a, b]) => {
      const p = shown(a), q = shown(b);
      p.classList.add('related'); q.classList.add('related');
      if (p.matches('.stream') && q.matches('.stream')) return [];
      return connect(boxOf(p, view.z), boxOf(q, view.z), app.graph.done(app.graph.any(a)) ? '--done' : '--block');
    }));
  }
  function look(e) {
    if (menuOpen()) return; // the menu decides which line is seen
    const stream = !e.buttons && e.target.closest?.('.stream');
    if (stream) {
      const { id } = stream.dataset, g = app.graph;
      hover(id);
      showTip(stream, g.locked(g.any(id)) && t('waitsFor', g.blockers(g.any(id)).map((l) => app.label(l[0])).join(', ')));
      return;
    }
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
  const only = (cls, n) => { for (const o of document.querySelectorAll('.' + cls)) o.classList.remove(cls); n?.classList.add(cls); };
  // Where something will land: a bar in `box`, before `next` or after `last`. Out of the flow, so nothing moves while dragging.
  const bar = h('div.bar');
  function mark(box, next, last) {
    if (!box) return bar.remove();
    if (bar.parentNode !== box) box.append(bar);
    const across = box === tabs, n = next ?? last, side = across ? ['offsetLeft', 'offsetWidth'] : ['offsetTop', 'offsetHeight'];
    const at = n ? n[side[0]] + (next ? -4 : n[side[1]] + 1) : 0;
    bar.className = across ? 'bar across' : 'bar';
    bar.style.cssText = across ? `left:${at}px;top:${n.offsetTop}px;height:${n.offsetHeight}px` : `top:${at}px`;
  }
  const before = (list, y) => list.find((n) => { const r = n.getBoundingClientRect(); return y < r.top + r.height / 2; });
  const ghostOf = (text) => {
    const n = h('div.ghost', text);
    return { show: () => document.body.append(n), hide: () => n.remove(), move(e) { n.style.left = e.clientX + 8 + 'px'; n.style.top = e.clientY + 4 + 'px'; } };
  };
  const showSelected = () => { for (const n of canvas.querySelectorAll('.board')) n.classList.toggle('selected', selected.has(n.dataset.id)); };
  const together = (board) => (selected.has(board.id) ? app.stream.boards.filter((b) => selected.has(b.id)) : [board]);
  const kinds = {
    pan() {
      const { x, y } = view;
      return { start: () => canvas.classList.add('panning'), move: (dx, dy) => place({ ...view, x: x + dx, y: y + dy }) };
    },
    board(id) {
      const all = together(app.board(id)).map((board) => ({ board, x: board.x, y: board.y, n: el(board.id) }));
      return {
        edits: true,
        move(dx, dy) {
          for (const { board, x, y, n } of all) { board.x = x + dx / view.z; board.y = y + dy / view.z; n.style.left = board.x + 'px'; n.style.top = board.y + 'px'; }
          hover(null);
        },
      };
    },
    /** Shift: a rectangle selects the boards it touches, and a click on a board adds it or takes it out. */
    select(e, board) {
      const area = $('area'), from = local(e), start = new Set(selected);
      return {
        click() { if (board && !selected.delete(board)) selected.add(board); showSelected(); },
        start() { area.hidden = false; hover(null); },
        move(dx, dy, e) {
          const to = local(e), [l, r] = [from[0], to[0]].sort((a, b) => a - b), [t, b] = [from[1], to[1]].sort((a, b) => a - b);
          area.style.cssText = `left:${l}px;top:${t}px;width:${r - l}px;height:${b - t}px`;
          const box = area.getBoundingClientRect();
          selected.clear();
          for (const n of canvas.querySelectorAll('.board')) {
            const q = n.getBoundingClientRect();
            if (start.has(n.dataset.id) || (q.left < box.right && box.left < q.right && q.top < box.bottom && box.top < q.bottom)) selected.add(n.dataset.id);
          }
          showSelected();
        },
        end() { area.hidden = true; },
      };
    },
    stream(id) {
      const ghost = ghostOf(app.graph.name(id)), all = [...tabs.querySelectorAll('.stream')];
      const next = (e) => all.find((n) => { const r = n.getBoundingClientRect(); return e.clientY < r.bottom && e.clientX < r.left + r.width / 2; });
      return {
        start() { tab(id).classList.add('dragged'); ghost.show(); },
        move(dx, dy, e) { ghost.move(e); mark(tabs, next(e), all.at(-1)); },
        drop(e) { const n = next(e); if (n?.dataset.id !== id) app.moveStream(id, n?.dataset.id); },
        end: ghost.hide,
      };
    },
    sub(id) {
      const ghost = ghostOf(app.graph.item(id).text);
      const spot = (e) => { const task = under(e, '.task:not(.done)'); return task && [task, before([...task.querySelectorAll('.sub')], e.clientY)]; };
      return {
        start() { el(id).classList.add('dragged'); ghost.show(); hover(null); },
        move(dx, dy, e) {
          ghost.move(e);
          const [task, next] = spot(e) ?? [], subs = task?.querySelector('.subs');
          mark(subs ?? task, next, subs?.querySelector('.sub:last-of-type') ?? task?.querySelector('.row'));
        },
        drop(e) { const [task, next] = spot(e) ?? []; if (task && next?.dataset.id !== id) app.moveSub(id, task.dataset.id, next?.dataset.id); },
        end: ghost.hide,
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
    /** The space after a column, in all the selected boards. */
    gap(strip) {
      const { column } = strip.dataset, board = app.board(strip.closest('.board').dataset.id), width = board.gaps[column] ?? GAP;
      const all = together(board).filter((b) => b.kind !== 'notes');
      return {
        edits: true,
        start: () => strip.classList.add('on'),
        move(dx) {
          for (const b of all) { b.gaps[column] = Math.round(Math.max(LEAST_GAP, width + dx / view.z)); el(b.id).querySelector('.columns').style.gridTemplateColumns = columnTracks(b); }
        },
      };
    },
    task(id) {
      const ghost = ghostOf((app.graph.item(id) ?? app.idea(id)).text);
      const cards = (column) => [...column.querySelectorAll('.task, .idea')];
      const next = (column, e) => before(cards(column), e.clientY);
      return {
        start() { el(id).classList.add('dragged'); ghost.show(); hover(null); },
        move(dx, dy, e) {
          const column = under(e, COLUMN);
          ghost.move(e);
          only('over', column);
          if (column?.matches('.column')) mark(column, next(column, e), cards(column).at(-1) ?? column.querySelector('h3')); else mark(null);
        },
        drop(e) {
          const column = under(e, COLUMN);
          if (!column) return;
          const at = next(column, e)?.dataset.id;
          if (at !== id) app.moveTask(id, column.dataset.board, column.dataset.column, at);
        },
        end: ghost.hide,
      };
    },
    link(id) {
      const target = (e) => {
        const n = under(e, '.stream, .sub, .task') ?? (under(e, '.ideas, .flap') ? null : under(e, '.board:not(.notes)'));
        if (!n || n.dataset.id === id) return null;
        return n.matches('.board, .stream') && app.graph.refusal(id, n.dataset.id) === 'own' ? null : n; // crossing what it is in
      };
      return {
        start: () => hover(null),
        move(dx, dy, e) {
          const q = toWorld(local(e));
          $('lines').replaceChildren(toPoint(boxOf(shown(id), view.z), q.x, q.y, '--link'));
          only('target', target(e));
        },
        drop(e) { const n = target(e); if (n) app.link(id, n.dataset.id); },
      };
    },
  };
  function begin(e) {
    if (e.button || drag || e.target.closest('input, textarea, button:not(.stream)')) return;
    const on = (s) => e.target.closest(s), shift = e.shiftKey && !on('.stream');
    if (!shift && !on('.stream') && !selected.has(on('.head, .gap')?.closest('.board').dataset.id)) { selected.clear(); showSelected(); }
    const kind = shift ? kinds.select(e, on('.board')?.dataset.id) : on('.edge') ? kinds.column(on('.edge')) : on('.gap') ? kinds.gap(on('.gap')) : on('.dot') ? kinds.link(idOf(on('.stream, .sub, .task, .head'))) : on('.stream') ? kinds.stream(on('.stream').dataset.id) : on('.sub') ? kinds.sub(on('.sub').dataset.id) : on('.task, .idea') ? kinds.task(on('.task, .idea').dataset.id)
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
    mark(null);
    if (!moving && e) kind.click?.();
    if (moving) { dragged = true; setTimeout(() => { dragged = false; }); }
    if (moving && e) kind.drop?.(e);
    kind.end?.();
    canvas.classList.remove('panning');
    for (const cls of ['over', 'dragged', 'target', 'on']) only(cls);
    if (!moving) return;
    $('lines').replaceChildren();
    hovered = null;
    if (kind.edits) { if (e) app.changed(before); else app.restore(before); }
  }
  // The click that ends a drag on a tab does not open it
  let dragged = false;
  tabs.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  canvas.addEventListener('pointerdown', begin);
  tabs.addEventListener('pointerdown', begin);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', () => finish(null));
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!drag) { selected.clear(); showSelected(); }
    finish(null);
  });
  canvas.addEventListener('contextmenu', (e) => {
    const n = e.target.closest('.task:not(.done)');
    if (n && !drag && !e.target.closest('input')) app.addSubs(app.graph.item(n.dataset.id));
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); closePopups(); zoom(Math.exp(-e.deltaY * 0.0012), ...local(e)); }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { if (e.target === canvas) app.addBoard(toWorld(local(e))); });

  return {
    boxes, fit, zoom,
    /** The selected boards when this one is among them, or only this one. */
    together,
    /** Show only the line of a link and mark its two ends. Returns how to end it. */
    point(link) {
      hovered = null;
      draw([link]);
      for (const id of link) shown(id).classList.add('target');
      return () => { only('target'); draw([]); };
    },
    get dragging() { return !!drag; },
    /** After drawing the boards again: the old lines point to elements that are gone. */
    reset() {
      hovered = null;
      $('lines').replaceChildren();
      for (const id of selected) if (!app.board(id)) selected.delete(id);
      showSelected();
    },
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
