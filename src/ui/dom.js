// Small DOM helpers shared by the whole UI.
export const $ = (id) => document.getElementById(id);

/** Build an element: h('div.card', { onclick }, 'text', child). Strings are text nodes, never HTML. */
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props instanceof Node || typeof props !== 'object' || props === null || Array.isArray(props)) { kids.unshift(props); props = {}; }
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) continue;
    if (k === 'style') el.style.cssText = v;
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
const ICONS = {
  lock: 'M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z',
  unlock: 'M4 7V5a4 4 0 0 1 7.5-2l-1.8 1A2 2 0 0 0 6 5v2h7v8H3V7z',
  clock: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zM7 4h2v3.6l2.4 2.4-1.4 1.4-3-3z',
};
export const icon = (name) => svg('svg', { viewBox: '0 0 16 16', class: 'icon', 'aria-hidden': 'true' }, svg('path', { 'fill-rule': 'evenodd', d: ICONS[name] }));

let timer;
export function toast(msg, err = false) {
  const el = $('toast');
  el.textContent = msg; el.classList.toggle('err', err); el.hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { el.hidden = true; }, err ? 8000 : 3500);
}

// A text being edited is saved when it loses the focus, and saving draws everything again. If that happened between
// pressing a button and releasing it, the button would be replaced and the click lost, so it waits for the release.
let pressed = false;
const waiting = [];
const release = () => { pressed = false; setTimeout(() => { while (!pressed && waiting.length) waiting.shift()(); }); };
window.addEventListener('pointerdown', () => { pressed = true; }, true);
window.addEventListener('pointerup', release, true);
window.addEventListener('pointercancel', release, true);
export const afterPress = (fn) => { if (pressed) waiting.push(fn); else fn(); };

/** Replace a text with an input. `done(text)` gets the new text, or null when nothing changed. */
export function editInPlace(node, value, label, done) {
  const input = h('input.edit', { value, 'aria-label': label });
  let over = false;
  const finish = (keep) => {
    if (over) return;
    over = true;
    const v = input.value.trim();
    afterPress(() => done(keep && v && v !== value ? v : null));
  };
  input.onkeydown = (e) => { if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); };
  input.onblur = () => finish(true);
  node.replaceWith(input);
  input.focus();
  input.select();
}
