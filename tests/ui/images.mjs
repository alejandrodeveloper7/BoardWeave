// Makes the README images in docs/images/ by driving the real app with an invented game. The GIF needs ffmpeg in the PATH.
//   NODE_PATH=$(npm root -g) node tests/ui/images.mjs
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, close, root } from './app.mjs';
import { serialize } from '../../src/store.js';
import { newBoard, newStream, newSub, newTask } from '../../src/model.js';

const out = fileURLToPath(new URL('docs/images/', root));

// Screenshot: the example of the first run, with the lines of one task
const shot = await app({}, { width: 1400, height: 800, scale: 2 });
await shot.item('Publish the page').locator('.text').hover();
await shot.addStyleTag({ content: '#help { visibility: hidden }' });
await shot.screenshot({ path: out + 'screenshot.png' });

// Animation: link two tasks, then finish them one by one and watch the rest unblock
const T = (id, text, more = {}) => ({ ...newTask(text, more), id }), U = (id, text) => newSub(text, id);
const board = (id, x, y, tasks) => ({ ...newBoard(id, x, y, { tasks, widths: { done: 130, todo: 150, doing: 96 } }), id });
const demo = newStream('Demo', {
  boards: [
    board('Level', 0, 0, [T('enemies', 'Enemies', { subs: [U('harbor', 'Harbor'), U('cave', 'Cave')] })]),
    board('Art', 0, 210, [T('logo', 'Logo'), T('cover', 'Cover')]),
    board('Store page', 480, 85, [T('trailer', 'Trailer'), T('publish', 'Publish')]),
    board('Release', 960, 85, [T('demo', 'Demo'), T('party', 'Party')]),
  ],
  links: [['logo', 'cover'], ['cover', 'publish'], ['trailer', 'publish'], ['publish', 'demo'], ['demo', 'party']],
});
const W = 1200, H = 420, FPS = 20; // the window is taller, because the app keeps room for its controls
const page = await app({ 'boards.json': serialize({ version: 1, cur: 0, streams: [demo] }, { lang: 'en', help: false }) }, { width: W, height: H + 50 });
await page.addStyleTag({ content: `header, footer, #toast { display: none !important } .task .more { display: none }
  #cursor { position: fixed; z-index: 99; width: 26px; height: 26px; pointer-events: none; filter: drop-shadow(0 2px 3px #000a) } #cursor.down { transform: scale(.85) }` });
await page.evaluate(() => {
  document.querySelector('#fit').click();
  document.body.insertAdjacentHTML('beforeend', '<svg id="cursor" viewBox="0 0 24 24"><path d="M4 2l15 11.5-7 .8 4 7-3 1.6-4-7.2-5 5z" fill="#fff" stroke="#211c26" stroke-width="1.4"/></svg>');
});
const frames = mkdtempSync(join(tmpdir(), 'hero-'));
let n = 0, at = [W * 0.5, H - 30];
async function frame(count = 1) {
  for (let i = 0; i < count; i++) {
    await page.evaluate(([[x, y], ms]) => {
      const c = document.querySelector('#cursor');
      c.style.left = x - 4 + 'px'; c.style.top = y - 2 + 'px';
      for (const a of document.getAnimations()) { a.pause(); a.currentTime += ms; if (a.currentTime >= 1400) a.finish(); } // the clock goes by frames
    }, [at, 1000 / FPS]);
    await page.screenshot({ path: join(frames, `${String(n++).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 95, clip: { x: 0, y: 0, width: W, height: H } });
  }
}
async function go(to, steps = 9) {
  const from = at;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, e = k * k * (3 - 2 * k);
    at = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e];
    await page.mouse.move(...at);
    await frame();
  }
}
const press = (down) => page.evaluate((d) => document.querySelector('#cursor').classList.toggle('down', d), down);
async function tick(text) {
  await go(await page.middle(page.item(text).locator('.check').first()));
  await frame(7);
  await press(true); await page.mouse.down(); await frame(2); await page.mouse.up(); await press(false);
  await frame(8);
}
await page.mouse.move(...at);
await frame(8);
// Two links: from a subtask to a task
await go(await page.middle(page.item('Cave').locator('.text')));
await go(await page.middle(page.item('Cave').locator('> .dot')), 4);
await press(true); await page.mouse.down();
await go(await page.middle(page.item('Trailer').locator('.text')), 14);
await page.mouse.up(); await press(false);
await go([at[0] + 6, at[1] + 4], 2); // moving shows the new line
await frame(14);
for (const x of ['Cave', 'Logo', 'Cover', 'Trailer', 'Publish', 'Demo', 'Party']) await tick(x);
await tick('Enemies');
await go([W * 0.5, H - 30]);
await frame(24);
for (const p of [shot, page]) if (p.errors.length) throw new Error(p.errors.join('\n'));
await close();
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(frames, '%03d.jpg'),
  '-vf', 'split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', out + 'hero.gif']);
rmSync(frames, { recursive: true });
console.log(`${n} frames`);
