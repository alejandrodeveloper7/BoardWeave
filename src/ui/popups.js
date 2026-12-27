// Menu, small form and tooltip. They know nothing about boards. `anchor` is an element, or anything with getBoundingClientRect.
import { t } from '../i18n.js';
import { $, h } from './dom.js';

function placeAt(el, anchor) {
  el.hidden = false;
  const r = anchor.getBoundingClientRect(), fit = (v, size, max) => Math.max(8, Math.min(v, max - size - 8));
  el.style.left = fit(r.right + 6, el.offsetWidth, innerWidth) + 'px';
  el.style.top = fit(r.top, el.offsetHeight, innerHeight) + 'px';
}
export const closePopups = () => { $('menu').hidden = $('form').hidden = $('tip').hidden = true; };
const isOpen = () => !$('menu').hidden || !$('form').hidden;

/** items = [[label, action(anchor)], …]; false entries are skipped. */
export function openMenu(anchor, items) {
  closePopups();
  const r = anchor.getBoundingClientRect(), spot = { getBoundingClientRect: () => r }; // the anchor may be redrawn meanwhile
  $('menu').replaceChildren(...items.filter(Boolean).map(([label, action]) => h('button', { onclick: () => { closePopups(); action(spot); } }, label)));
  if (!$('menu').firstChild) return;
  placeAt($('menu'), spot);
  $('menu').firstChild.focus();
}

/** Ask for a text. `save(text)` gets it trimmed; "Remove" sends an empty one. */
export function askText(anchor, label, value, save) {
  closePopups();
  const area = h('textarea', { value, 'aria-label': label }), end = (v) => { closePopups(); save(v.trim()); };
  area.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); end(area.value); } };
  $('form').replaceChildren(h('label', label), area, h('div',
    value && h('button', { onclick: () => end('') }, t('remove')),
    h('button', { onclick: closePopups }, t('cancel')),
    h('button.main', { onclick: () => end(area.value) }, t('save'))));
  placeAt($('form'), anchor);
  area.focus();
}

export function showTip(anchor, text) {
  if (!text || isOpen()) { $('tip').hidden = true; return; }
  $('tip').textContent = text;
  placeAt($('tip'), anchor);
}

window.addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu, #form')) closePopups(); }, true);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePopups(); });
$('menu').addEventListener('keydown', (e) => {
  const step = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key];
  if (step) { e.preventDefault(); document.activeElement[step]?.focus(); }
});
