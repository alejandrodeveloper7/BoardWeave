// The app in headless Chromium with a fake Tauri backend (files live in memory). Needs Playwright installed globally.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
export const root = new URL('../../', import.meta.url);
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' };
const CSP = JSON.parse(readFileSync(new URL('src-tauri/tauri.conf.json', root))).app.security.csp;
const server = createServer((q, r) => {
  const f = new URL('src' + (q.url === '/' ? '/index.html' : q.url), root);
  if (!existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': MIME[f.pathname.split('.').pop()] ?? 'application/octet-stream', 'content-security-policy': CSP }).end(readFileSync(f));
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
export const browser = await chromium.launch();
export const close = async () => { await browser.close(); server.close(); };

/** Page with an in-memory data folder: files = { name: text }; `__latest` is the tag of the newest release on GitHub. `page.next(...)` answers the file dialogs. */
export async function app(files = {}, { width = 1400, height = 800, scale = 1, locale = 'en-US' } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, locale });
  page.setDefaultTimeout(4000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  await page.addInitScript((files) => {
    const disk = window.__disk = new Map(files), next = window.__next = [];
    const cmds = {
      read_data: ({ name }) => { if (window.__failReads || name === window.__locked) throw 'file in use'; return disk.get(name) ?? null; },
      write_data: ({ name, text }) => { if (window.__failWrites) throw 'disk full'; disk.set(name, text); },
      list_data: ({ folder }) => [...disk.keys()].filter((k) => k.startsWith(folder + '/')).map((k) => k.slice(folder.length + 1)),
      remove_data: ({ name }) => { disk.delete(name); },
      open_url: ({ url }) => { window.__opened = url; },
      read_copy: ({ path }) => disk.get(path), write_copy: ({ path, text }) => { disk.set(path, text); },
    };
    if (disk.has('__locked')) window.__locked = 'boards.json';
    window.fetch = async (url) => { window.__asked = String(url); return new Response(JSON.stringify({ tag_name: disk.get('__latest') ?? 'v0.0.1' })); };
    const ask = async () => next.shift() ?? null;
    window.__TAURI__ = {
      core: { invoke: async (c, a) => cmds[c](a) }, app: { getVersion: async () => '0.5.0' }, dialog: { open: ask, save: ask },
      window: { getCurrentWindow: () => ({ onCloseRequested: (f) => { window.__close = f; }, destroy: () => { window.__closed = true; } }) },
    };
  }, Object.entries(files));
  await page.goto(url);
  await page.locator('body[data-ready]').waitFor();
  return Object.assign(page, {
    next: (...a) => page.evaluate((a) => window.__next.push(...a), a),
    disk: (name) => page.evaluate((n) => window.__disk.get(n) ?? null, name),
    saved: async () => { await page.evaluate(() => window.__close({ preventDefault() {} })); return JSON.parse(await page.disk('boards.json')); },
    /** A task or subtask by its text, and a board by its title. */
    item: (text) => page.locator('.task, .sub').filter({ has: page.locator(':scope > .row > .text, :scope > .text').getByText(text, { exact: true }) }),
    tab: (name) => page.locator('.stream').filter({ hasText: name }),
    board: (title) => page.locator('.board').filter({ has: page.locator('h2').getByText(title, { exact: true }) }),
    is: (item, cls) => item.evaluate((n, c) => n.classList.contains(c), cls),
    async middle(l) { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; },
    async drag(from, to, { drop = true } = {}) {
      await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(from[0] + 8, from[1] + 8); await page.mouse.move(...to, { steps: 5 });
      if (drop) await page.mouse.up();
    },
    /** From the dot of a board, by its title, onto an item or a point. */
    async linkBoard(title, to) {
      const head = page.board(title).locator('.head');
      await head.locator('h2').hover();
      await page.drag(await page.middle(head.locator('.dot')), Array.isArray(to) ? to : await page.middle(to));
    },
    async link(a, b) {
      // From the dot of an item, a tab or a board, to the text of an item or the middle of anything else
      const dot = a.locator('> .dot, > .head > .dot'), text = b.locator('.text').first();
      await a.locator('.text, h2').or(a).first().hover();
      await page.drag(await page.middle(dot), await page.middle(await text.count() ? text : b));
    },
    menu: async (button, ...labels) => { await button.click(); for (const l of labels) await page.locator('#menu').getByRole('button', { name: l, exact: true }).click(); },
    async language(code) {
      await page.locator('#settings').click();
      await page.locator('.base select').selectOption(code);
      await page.locator('.base-dialog .base-main').click();
    },
    toast: () => page.locator('#toast').textContent(),
  });
}
