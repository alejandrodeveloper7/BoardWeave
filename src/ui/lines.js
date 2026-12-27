// The lines between linked tasks. Drawn in the coordinates of the canvas, over the boards.
import { $, svg } from './dom.js';

/** Box of an element in canvas coordinates. */
export function boxOf(el, zoom) {
  const r = el.getBoundingClientRect(), w = $('world').getBoundingClientRect();
  return { l: (r.left - w.left) / zoom, r: (r.right - w.left) / zoom, y: (r.top + r.bottom - 2 * w.top) / 2 / zoom };
}

const line = (color, d, x, y, dir) => svg('g', { class: 'line', style: `stroke:var(${color})` },
  svg('path', { d }), svg('path', { d: `M${x - 8 * dir} ${y - 6}L${x} ${y}L${x - 8 * dir} ${y + 6}` }));
/** dir = 1 to the right, -1 to the left. */
export function curve(x1, y1, x2, y2, color, dir = 1) {
  const k = dir * Math.max(30, Math.abs(x2 - x1) / 2);
  return line(color, `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`, x2, y2, dir);
}
/** From one box to another by the sides that face each other, or by the left when one is above the other. */
export function connect(p, q, color) {
  if (q.r <= p.l) return curve(p.l, p.y, q.r + 3, q.y, color, -1);
  if (q.l >= p.r) return curve(p.r, p.y, q.l - 3, q.y, color);
  const x = Math.min(p.l, q.l) - 26;
  return line(color, `M${p.l} ${p.y}C${x} ${p.y} ${x} ${q.y} ${q.l - 2} ${q.y}`, q.l - 2, q.y, 1);
}
