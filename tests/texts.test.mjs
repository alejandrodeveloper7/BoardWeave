import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHistory } from '../src/history.js';
import { LANGS, keysOf, kindOf, setLang, systemLang, t } from '../src/i18n.js';

test('both languages have the same texts, of the same kind', () => {
  assert.deepEqual(keysOf('es'), keysOf('en'));
  for (const k of keysOf('en')) assert.equal(kindOf('es', k), kindOf('en', k), k);
  const rows = LANGS.map((l) => { setLang(l); return t('help').map((r) => r.length); });
  assert.deepEqual(rows[1], rows[0]);
});

test('every text asked for exists, and none is left over', () => {
  const dir = new URL('../src/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8');
  const code = [...readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'i18n.js'), ...readdirSync(new URL('ui/', dir)).map((f) => 'ui/' + f), 'index.html'].map(read).join('\n');
  const keys = keysOf('en'), asked = [...code.matchAll(/\bt\('(\w+)'|data-(?:t|title)="(\w+)"/g)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(asked.filter((k) => !keys.includes(k)), []);
  assert.deepEqual(keys.filter((k) => !new RegExp(`['"]${k}['"]`).test(code) && !['lockTip', 'clockTip'].includes(k)), []);
});

test('language', () => {
  assert.deepEqual(['es-ES', 'ES', 'en-US', 'est', undefined].map(systemLang), ['es', 'es', 'en', 'en', 'en']);
  setLang('es'); assert.equal(t('nBlocked', 1), '1 bloqueada');
  setLang('xx'); assert.equal(t('nBlocked', 2), '2 blocked');
});

test('undo and redo', () => {
  const h = createHistory(2);
  assert.equal(h.undo('a'), null);
  h.push('a'); h.push('b'); h.push('c');
  assert.equal(h.undo('d'), 'c');
  assert.equal(h.undo('c'), 'b');
  assert.equal(h.undo('b'), null, 'only the last ones are kept');
  assert.equal(h.redo('b'), 'c');
  h.push('c');
  assert.equal(h.redo('x'), null, 'a new change forgets what was undone');
});
