// The lines between linked tasks. Drawn in the coordinates of the canvas, over the boards.
import { $, svg } from './dom.js';

/** Box of an element in canvas coordinates. A tab is out of the canvas: its box is a point at the top edge, under it. */
export function boxOf(el, zoom) {
  const r = el.getBoundingClientRect(), w = $('world').getBoundingClientRect();
  if (el.matches('.stream')) return { tab: true, x: ((r.left + r.right) / 2 - w.left) / zoom, y: ($('canvas').getBoundingClientRect().top + 3 - w.top) / zoom };
  return { l: (r.left - w.left) / zoom, r: (r.right - w.left) / zoom, y: (r.top + r.bottom - 2 * w.top) / 2 / zoom };
}

/** Path that ends in an arrow. (dx, dy) = where it points to. */
const line = (color, d, x, y, dx, dy = 0) => svg('g', { class: 'line', style: `stroke:var(${color})` }, svg('path', { d }),
  svg('path', { d: `M${x - 8 * dx - 6 * dy} ${y - 8 * dy - 6 * dx}L${x} ${y}L${x - 8 * dx + 6 * dy} ${y - 8 * dy + 6 * dx}` }));
/** dir = 1 to the right, -1 to the left. */
export function curve(x1, y1, x2, y2, color, dir = 1) {
  const gap = Math.abs(x2 - x1), k = dir * Math.max(Math.min(30, gap), gap / 2);
  return line(color, `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`, x2, y2, dir);
}
/** From a box, or a tab, to a point: what is drawn while linking. */
export function toPoint(p, x, y, color) {
  return p.tab ? line(color, `M${p.x} ${p.y}C${p.x} ${p.y + 50} ${x} ${y - 50} ${x} ${y}`, x, y, 0, 1) : curve(p.r, p.y, x, y, color);
}
/** From one box to another by the sides that face each other, or by the left when one is above the other. */
export function connect(p, q, color) {
  if (p.tab) {
    const left = p.x <= q.r, x = left ? q.l - 3 : q.r + 3, dir = left ? 1 : -1;
    return line(color, `M${p.x} ${p.y}C${p.x} ${(p.y + q.y) / 2} ${x - 50 * dir} ${q.y} ${x} ${q.y}`, x, q.y, dir);
  }
  if (q.tab) {
    const right = q.x >= p.l, x = right ? p.r : p.l;
    return line(color, `M${x} ${p.y}C${x + (right ? 50 : -50)} ${p.y} ${q.x} ${(p.y + q.y) / 2} ${q.x} ${q.y}`, q.x, q.y, 0, -1);
  }
  if (q.r <= p.l) return curve(p.l, p.y, q.r + 3, q.y, color, -1);
  if (q.l >= p.r) return curve(p.r, p.y, q.l - 3, q.y, color);
  const x = Math.min(p.l, q.l) - 26;
  return line(color, `M${p.l} ${p.y}C${x} ${p.y} ${x} ${q.y} ${q.l - 2} ${q.y}`, q.l - 2, q.y, 1);
}
