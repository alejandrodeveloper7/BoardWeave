// Menu, small form and tooltip. They know nothing about boards. `anchor` is an element, or anything with getBoundingClientRect.
import { t } from '../i18n.js';
import { $, h } from './dom.js';

function placeAt(el, anchor) {
  el.hidden = false;
  const r = anchor.getBoundingClientRect(), fit = (v, size, max) => Math.max(8, Math.min(v, max - size - 8));
  // On the right of the anchor, or on its left when it would cover it
  const right = r.right + 6, left = r.left - 6 - el.offsetWidth;
  el.style.left = fit(right + el.offsetWidth + 8 > innerWidth && left >= 8 ? left : right, el.offsetWidth, innerWidth) + 'px';
  el.style.top = fit(r.top, el.offsetHeight, innerHeight) + 'px';
}
let endPeek = null;
const peek = (show) => { endPeek?.(); endPeek = show?.() ?? null; };
export const closePopups = () => { peek(null); $('menu').hidden = $('form').hidden = $('tip').hidden = true; };
export const menuOpen = () => !$('menu').hidden;
const isOpen = () => menuOpen() || !$('form').hidden;

/** items = [[label, action(anchor), show], …]; false entries are skipped. `show()` runs while an entry is pointed at, and returns how to end it. */
export function openMenu(anchor, items) {
  closePopups();
  const r = anchor.getBoundingClientRect(), spot = { getBoundingClientRect: () => r }; // the anchor may be redrawn meanwhile
  $('menu').replaceChildren(...items.filter(Boolean).map(([label, action, show]) => h('button', { onclick: () => { closePopups(); action(spot); }, onfocus: () => peek(show), onpointerenter: () => peek(show) }, label)));
  if (!$('menu').firstChild) return;
  placeAt($('menu'), spot);
  $('menu').firstChild.focus();
}

/** Ask for a text. `save(text)` gets it trimmed; "Remove" sends an empty one. */
export function askText(anchor, label, value, save) { ask(anchor, label, value, save, false); }
/** Ask for one text after another until it is closed, or an empty one is entered. `add(text)` gets each one. */
export function askTexts(anchor, label, add) { ask(anchor, label, '', add, true); }

function ask(anchor, label, value, save, several) {
  closePopups();
  const area = h('textarea', { value, 'aria-label': label }), end = (v) => {
    const text = v.trim();
    if (!several || !text) closePopups();
    if (!several || text) save(text);
    if (several && text) { area.value = ''; area.focus(); }
  };
  area.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); end(area.value); } };
  $('form').replaceChildren(h('label', label), area, h('div',
    value && h('button', { onclick: () => end('') }, t('remove')),
    h('button', { onclick: closePopups }, t(several ? 'close' : 'cancel')),
    h('button.main', { onclick: () => end(area.value) }, t(several ? 'add' : 'save'))));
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
