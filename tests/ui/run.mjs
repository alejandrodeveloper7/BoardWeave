// UI check: drives the app (see app.mjs) through its main flows. ONLY=<part of a name> runs one scenario.
//   NODE_PATH=$(npm root -g) node tests/ui/run.mjs [screenshot folder]
import assert from 'node:assert/strict';
import { app, close } from './app.mjs';
import { serialize } from '../../src/store.js';
import { exampleData } from '../../src/examples.js';
import { newBoard, newStream, newTask } from '../../src/model.js';

const shots = process.argv[2], only = process.env.ONLY ?? '';
const saved = (data) => ({ 'boards.json': serialize(data) }), file = (streams) => saved({ version: 1, cur: 0, streams, links: [] });
const overlaps = (p) => p.evaluate(() => {
  const r = [...document.querySelectorAll('.board')].map((e) => e.getBoundingClientRect());
  return r.some((a, i) => r.slice(i + 1).some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
});
const wrapped = (p) => p.evaluate(() => [...document.querySelectorAll('#boards .text')].filter((e) => e.offsetHeight > 26).map((e) => e.textContent));
const lines = (p) => p.locator('#lines g').count();

const all = [
  ['first run shows the examples, one line per task', {}, async (p) => {
    assert.equal(await p.locator('.board').count(), 5);
    assert.deepEqual(await wrapped(p), []);
    assert.equal(await overlaps(p), false);
    if (shots) await p.screenshot({ path: shots + '/first.png' });
    await p.getByText('Home', { exact: true }).click();
    assert.deepEqual([await wrapped(p), await overlaps(p)], [[], false]);
    if (shots) await p.screenshot({ path: shots + '/home.png' });
  }],
  ['lines show only on hover', {}, async (p) => {
    assert.equal(await lines(p), 0);
    await p.item('Publish the page').locator('.text').hover();
    assert.equal(await lines(p), 5);
    if (shots) await p.screenshot({ path: shots + '/lines.png' });
    await p.item('Cave').locator('.text').hover();
    assert.equal(await lines(p), 1);
    await p.mouse.move(700, 5);
    assert.equal(await lines(p), 0);
  }],
  ['finishing unblocks, by button and by dragging; undo and redo', {}, async (p) => {
    const trailer = p.item('Record the trailer'), cave = p.item('Cave');
    assert.ok(await p.is(trailer, 'locked'));
    await cave.locator('.check').click();
    assert.ok(!await p.is(trailer, 'locked') && await p.is(trailer, 'freed'));
    assert.equal(await p.toast(), 'Unblocked: Record the trailer');
    await p.keyboard.press('Control+z');
    assert.ok(await p.is(trailer, 'locked'));
    await p.keyboard.press('Control+y');
    assert.ok(!await p.is(trailer, 'locked'));
    await p.drag(await p.middle(trailer.locator('.text')), await p.middle(p.board('Store page').locator('.column.done h3')));
    assert.ok(await p.is(trailer, 'done'));
    await p.drag(await p.middle(trailer.locator('.text')), await p.middle(p.board('Demo').locator('.column.doing h3')));
    assert.ok(await p.is(trailer, 'doing'));
    assert.equal(await p.board('Demo').locator('.task').count(), 4);
  }],
  ['a blocked task cannot start', {}, async (p) => {
    await p.drag(await p.middle(p.item('Publish the page').locator('.text')), await p.middle(p.board('Store page').locator('.column.doing h3')));
    assert.match(await p.toast(), /^Still blocked\. It waits for: /);
    assert.equal(await p.board('Store page').locator('.column.doing .task').count(), 0);
    await p.drag(await p.middle(p.item('Final logo').locator('.text')), await p.middle(p.board('Art').locator('.column.doing h3')));
    assert.match(await p.toast(), /the logo artist/);
  }],
  ['linking and unlinking', {}, async (p) => {
    await p.link(p.item('Lighthouse'), p.item('Main menu'));
    assert.ok(await p.is(p.item('Main menu'), 'locked'));
    await p.link(p.item('Main menu'), p.item('Lighthouse'));
    assert.match(await p.toast(), /loop/);
    await p.link(p.item('Write the description'), p.item('Cave'));
    assert.ok(await p.is(p.item('Cave'), 'locked'));
    await p.menu(p.item('Main menu').locator('.badge'), 'Stop waiting for: Lighthouse');
    assert.ok(!await p.is(p.item('Main menu'), 'locked'));
    await p.item('Write the description').hover();
    await p.menu(p.item('Write the description').locator('> .more'), 'Remove links…', 'Write the description → Cave');
    assert.ok(!await p.is(p.item('Cave'), 'locked'));
  }],
  ['boards block and are blocked', {}, async (p) => {
    const art = p.board('Art'), demo = p.board('Demo');
    await p.linkBoard('Level 1', p.item('Final logo').locator('.text'));
    assert.ok(await p.is(p.item('Final logo'), 'locked'));
    await p.link(p.item('Final logo'), p.item('Main menu'));
    await p.linkBoard('Art', demo.locator('h2'));
    assert.ok(await p.is(demo, 'locked'));
    await demo.locator('h2').hover();
    assert.equal(await lines(p), 1);
    if (shots) await p.screenshot({ path: shots + '/boards.png' });
    await p.linkBoard('Demo', art.locator('h2'));
    assert.match(await p.toast(), /loop/);
    await p.drag(await p.middle(p.item('Send it to players').locator('.text')), await p.middle(demo.locator('.column.doing h3')));
    assert.match(await p.toast(), /^Still blocked/);
    await p.menu(demo.locator('.head .badge'), 'Stop waiting for: Art');
    assert.ok(!await p.is(demo, 'locked'));
    await p.menu(p.board('Level 1').locator('.head .more'), 'Remove links…', 'Level 1 → Final logo');
    assert.ok(!await p.is(p.item('Final logo'), 'locked'));
  }],
  ['a finished board unblocks another one', {}, async (p) => {
    await p.locator('#streams').getByText('Home').click();
    await p.linkBoard('Garden shelter', p.board('Bathroom').locator('.column.done')); // anywhere on the board
    assert.ok(await p.is(p.board('Bathroom'), 'locked'));
    await p.item('Buy wood').locator('.check').click();
    assert.ok(await p.is(p.board('Bathroom'), 'locked'));
    await p.item('Build the frame').locator('> .row .check').click();
    assert.ok(!await p.is(p.board('Bathroom'), 'locked') && await p.is(p.board('Bathroom'), 'freed'));
    assert.match(await p.toast(), /Unblocked: .*Bathroom/);
  }],
  ['move a board to another workstream', {}, async (p) => {
    await p.menu(p.board('Art').locator('.head .more'), 'Move to another workstream…', 'Home');
    assert.match(await p.toast(), /^Board moved to Home\.$/);
    assert.ok(await p.is(p.item('Publish the page'), 'locked'), 'its links go with it');
    await p.item('Publish the page').locator('.text').hover();
    assert.ok(await p.is(p.tab('Home'), 'related'));
    if (shots) await p.screenshot({ path: shots + '/moved.png' });
    await p.menu(p.item('Publish the page').locator('.badge'), 'Stop waiting for: Store cover (Home)');
    assert.equal(await p.locator('.board').count(), 4);
    await p.locator('#streams').getByText('Home').click();
    assert.equal(await p.board('Art').count(), 1);
    assert.equal(await overlaps(p), false);
    await p.menu(p.board('Art').locator('.head .more'), 'Move to another workstream…', 'New workstream…');
    await p.locator('#form textarea').fill('Drawing'); await p.keyboard.press('Enter');
    assert.equal(await p.board('Art').count(), 0);
    await p.locator('#streams').getByText('Drawing').click();
    assert.equal(await p.board('Art').locator('.task').count(), 3);
    await p.keyboard.press('Control+z');
    assert.equal(await p.locator('#streams [aria-pressed]').count(), 2);
    assert.equal(await p.board('Art').count(), 1);
  }],
  ['workstreams block and are blocked', {}, async (p) => {
    const home = p.tab('Home');
    await p.link(p.item('Cave'), home);
    assert.ok(await p.is(home, 'locked'));
    await home.hover();
    assert.equal(await p.locator('#tip').textContent(), 'Waiting for: Cave');
    await p.item('Cave').locator('.text').hover();
    assert.equal(await lines(p), 2);
    if (shots) await p.screenshot({ path: shots + '/streams.png' });
    await home.click();
    assert.equal(await p.locator('#now').textContent(), 'Now (0)');
    // From a tab: to another tab, which would be a loop, and to a board
    await p.link(home, p.tab('Small game'));
    assert.match(await p.toast(), /loop/);
    await p.tab('Small game').click();
    await p.link(home, p.board('Demo').locator('h2'));
    assert.ok(await p.is(p.board('Demo'), 'locked'));
    await p.item('Cave').locator('.check').click();
    assert.match(await p.toast(), /Unblocked: .*Home/);
    assert.ok(!await p.is(home, 'locked'));
    await p.link(p.board('Art'), home);
    await home.locator('.badge').click();
    await p.locator('#menu').getByText('Stop waiting for: Art').click();
    assert.ok(!await p.is(home, 'locked'));
    assert.ok(await p.is(p.tab('Small game'), 'stream') && await p.board('Demo').count() === 1, 'the padlock does not open the tab');
  }],
  ['order of workstreams and subtasks, with a mark of the place', {}, async (p) => {
    const names = () => p.locator('.stream').allTextContents(), subs = () => p.item('Place the enemies').locator('.sub .text').allTextContents();
    const home = await p.middle(p.tab('Home')), game = await p.middle(p.tab('Small game'));
    await p.drag(home, [game[0] - 20, game[1]], { drop: false });
    assert.ok(await p.locator('#streams .bar').isVisible());
    if (shots) await p.screenshot({ path: shots + '/tabs.png' });
    await p.mouse.up();
    assert.deepEqual(await names(), ['Home', 'Small game']);
    assert.equal(await p.locator('.stream[aria-pressed=true]').textContent(), 'Small game', 'dragging does not open');
    const cave = await p.middle(p.item('Cave').locator('.text')), harbor = await p.item('Harbor').boundingBox();
    await p.drag(cave, [cave[0], harbor.y + 2], { drop: false });
    assert.ok(await p.locator('.subs .bar').isVisible());
    if (shots) await p.screenshot({ path: shots + '/subs.png' });
    await p.mouse.up();
    assert.deepEqual(await subs(), ['Cave', 'Harbor', 'Lighthouse']);
    await p.drag(await p.middle(p.item('Cave').locator('.text')), await p.middle(p.item('Main menu').locator('.text')));
    assert.deepEqual([await subs(), await p.item('Main menu').locator('.sub .text').allTextContents()], [['Harbor', 'Lighthouse'], ['Cave']]);
  }],
  ['a mark shows where a task will land', {}, async (p) => {
    const store = p.board('Store page').locator('.column.todo'), first = await p.item('Write the description').boundingBox();
    const texts = () => store.locator('.text').allTextContents();
    await p.drag(await p.middle(p.item('Publish the page').locator('.text')), [first.x + 60, first.y + 4], { drop: false });
    const bar = await store.locator('.bar').boundingBox();
    assert.ok(Math.abs(bar.y - first.y) < 8);
    if (shots) await p.screenshot({ path: shots + '/bar.png' });
    await p.mouse.up();
    assert.deepEqual(await texts(), ['Publish the page', 'Write the description', 'Record the trailer']);
    assert.equal(await p.locator('.bar').count(), 0);
    await p.drag(await p.middle(p.item('Main menu').locator('.text')), await p.middle(p.board('Art').locator('.column.done')), { drop: false });
    assert.ok(await p.board('Art').locator('.column.done .bar').isVisible(), 'also in an empty column');
    await p.keyboard.press('Escape'); await p.mouse.up();
    assert.equal(await p.locator('.bar').count(), 0);
  }],
  ['Shift selects several boards, that move together', {}, async (p) => {
    const at = async (n) => { const b = await p.board(n).boundingBox(); return [Math.round(b.x), Math.round(b.y)]; };
    const level = await p.board('Level 1').boundingBox(), before = { level: await at('Level 1'), art: await at('Art'), demo: await at('Demo') };
    await p.keyboard.down('Shift');
    await p.drag([level.x + level.width + 12, level.y - 30], [level.x + 60, 560], { drop: false });
    if (shots) await p.screenshot({ path: shots + '/select.png' });
    await p.mouse.up(); await p.keyboard.up('Shift');
    assert.equal(await p.locator('.board.selected').count(), 2);
    const head = await p.middle(p.board('Art').locator('h2'));
    await p.drag(head, [head[0] + 5, head[1] + 60]);
    assert.deepEqual([await at('Level 1'), await at('Art')], [before.level, before.art].map(([x, y]) => [x + 5, y + 60]));
    assert.deepEqual(await at('Demo'), before.demo);
    await p.menu(p.board('Art').locator('.head .more'), 'Color…', 'Teal');
    assert.equal(await p.locator('.board[data-color=teal]').count(), 2);
    await p.keyboard.down('Shift'); await p.board('Demo').locator('h2').click(); await p.keyboard.up('Shift');
    assert.equal(await p.locator('.board.selected').count(), 3);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.board.selected').count(), 0);
    await p.menu(p.board('Remember').locator('.head .more'), 'Color…', 'Pink');
    if (shots) await p.screenshot({ path: shots + '/colors.png' });
    assert.deepEqual((await p.saved()).streams[0].boards.map((b) => b.color), ['teal', 'teal', '', '', 'pink']);
  }],
  ['notes shown on opening', saved((() => { const d = exampleData('en'); d.cur = 1; d.streams[0].boards.at(-1).opens = true; return d; })()), async (p) => {
    const box = p.locator('#opening');
    assert.match(await box.textContent(), /Remember.*20 minutes/s);
    if (shots) await p.screenshot({ path: shots + '/opening.png' });
    await p.keyboard.press('Escape');
    assert.ok(await box.isHidden());
    await p.tab('Small game').click();
    await p.menu(p.board('Remember').locator('.head .more'), 'Do not show when the app opens');
    assert.equal((await p.saved()).streams[0].boards.at(-1).opens, false);
  }],
  ['waiting for someone has its own look', {}, async (p) => {
    const menu = p.item('Main menu');
    await menu.hover();
    await p.menu(menu.locator('.more'), 'Wait for someone');
    await p.locator('#form textarea').fill('Ana'); await p.keyboard.press('Enter');
    assert.ok(await p.is(menu, 'waiting'));
    await menu.locator('.text').hover();
    assert.equal(await p.locator('#tip').textContent(), 'Waiting for: Ana');
    await p.menu(menu.locator('.badge.wait'), 'No longer waiting for: Ana');
    assert.ok(!await p.is(menu, 'waiting'));
    assert.match(await p.toast(), /^$|Unblocked/);
  }],
  ['comments', {}, async (p) => {
    await p.item('Write the description').locator('.text').hover();
    assert.match(await p.locator('#tip').textContent(), /first line/);
    await p.menu(p.board('Demo').locator('.head .more'), 'Add comment');
    await p.locator('#form textarea').fill('Only level 1'); await p.locator('#form .main').click();
    await p.board('Demo').locator('h2').hover();
    assert.equal(await p.locator('#tip').textContent(), 'Only level 1');
    await p.board('Demo').locator('.mark').click();
    await p.locator('#form').getByText('Remove').click();
    assert.equal(await p.board('Demo').locator('.mark').count(), 0);
  }],
  ['create a workstream, boards, tasks and subtasks, and keep them', {}, async (p) => {
    await p.locator('#streamAdd').click(); await p.keyboard.type('New'); await p.keyboard.press('Enter');
    assert.ok(await p.locator('#empty').isVisible());
    if (shots) await p.screenshot({ path: shots + '/empty.png' });
    await p.mouse.dblclick(500, 300); await p.keyboard.type('Sound'); await p.keyboard.press('Enter');
    const at = await p.board('Sound').boundingBox();
    assert.ok(Math.abs(at.x - 500) < 3);
    await p.board('Sound').locator('.add').click();
    for (const x of ['Steps', 'Music']) { await p.keyboard.type(x); await p.keyboard.press('Enter'); }
    assert.equal(await p.board('Sound').locator('.task').count(), 2);
    await p.item('Steps').hover();
    await p.menu(p.item('Steps').locator('.more'), 'Add subtask');
    await p.locator('#form textarea').fill('Grass'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
    await p.item('Music').locator('.text').dblclick(); await p.keyboard.type('Theme'); await p.keyboard.press('Enter');
    const saved = await p.saved(), s = saved.streams.at(-1);
    assert.deepEqual([s.name, s.boards[0].title, s.boards[0].tasks.map((t) => t.text), s.boards[0].tasks[0].subs[0].text], ['New', 'Sound', ['Steps', 'Theme'], 'Grass']);
    assert.ok(await p.evaluate(() => window.__closed));
    await p.menu(p.locator('#streamMore'), 'Delete workstream');
    assert.equal(await p.locator('#streams [aria-pressed]').count(), 2);
    await p.keyboard.press('Control+z');
    assert.equal(await p.board('Sound').count(), 1);
  }],
  ['help on hover, in the language in use', {}, async (p) => {
    const list = p.locator('#helpList');
    assert.ok(await list.isHidden());
    await p.locator('#help button').hover();
    assert.ok(await list.isVisible());
    assert.equal(await list.locator('dt').count(), await list.locator('dd').count());
    assert.ok((await list.boundingBox()).y > 60, 'it fits under the top bar');
    if (shots) { await p.waitForTimeout(200); await p.screenshot({ path: shots + '/help.png' }); }
    const [x, y] = await p.middle(p.locator('#help button'));
    await p.mouse.move(x, y - 60, { steps: 12 });
    assert.ok(await list.isVisible(), 'the mouse can go up to the list');
    await p.mouse.move(700, 5);
    assert.ok(await list.isHidden());
    await p.language('es');
    await p.locator('#help button').hover();
    assert.equal(await list.locator('h3').textContent(), 'Cómo funciona');
  }],
  ['subtasks one after another, with a right click', {}, async (p) => {
    const menu = p.item('Main menu'), subs = menu.locator('.sub .text');
    await menu.locator('.text').first().click({ button: 'right' });
    for (const x of ['Buttons', 'Music']) { await p.keyboard.type(x); await p.keyboard.press('Enter'); }
    await p.keyboard.type('Credits'); await p.locator('#form .main').click();
    assert.deepEqual(await subs.allTextContents(), ['Buttons', 'Music', 'Credits']);
    const box = await p.locator('#form').boundingBox(), card = await menu.boundingBox();
    assert.ok(box.x + box.width <= card.x || card.x + card.width <= box.x, 'the box does not cover the task');
    if (shots) await p.screenshot({ path: shots + '/subtasks.png' });
    await p.keyboard.press('Enter');
    assert.ok(await p.locator('#form').isHidden(), 'an empty one closes the box');
    await subs.first().click({ button: 'right' }); await p.keyboard.type('Logo'); await p.keyboard.press('Enter');
    await p.locator('#form').getByText('Close').click();
    assert.equal(await subs.count(), 4, 'a subtask stands for its task');
    await p.keyboard.press('Control+z');
    assert.equal(await subs.count(), 3);
  }],
  ['editing does not swallow the next click, nor create boards', {}, async (p) => {
    await p.board('Demo').locator('h2').dblclick(); await p.keyboard.type('Beta');
    await p.item('Cave').locator('.check').click();
    assert.ok(await p.is(p.item('Cave'), 'done'));
    assert.equal(await p.board('Beta').count(), 1);
    await p.board('Beta').locator('h2').dblclick(); await p.keyboard.type('No'); await p.keyboard.press('Escape');
    assert.equal(await p.board('Beta').count(), 1);
    assert.equal(await p.locator('.board').count(), 5);
    await p.item('Test the level').locator('.text').dblclick(); await p.keyboard.type('Try it');
    await p.board('Art').locator('.add').click(); await p.keyboard.type('Icon'); await p.keyboard.press('Enter');
    await p.item('Try it').waitFor(); await p.item('Icon').waitFor(); // the new name is saved a moment after the click
    // Whatever is being typed survives that moment too
    await p.item('Try it').locator('.text').dblclick(); await p.keyboard.type('Test it');
    const add = p.board('Art').locator('.add');
    await add.click(); await p.keyboard.type('So'); await p.item('Test it').waitFor(); await p.keyboard.type('und'); await p.keyboard.press('Enter');
    await p.item('Sound').waitFor();
  }],
  ['ideas: unfold, add, turn into a task by dragging and back', {}, async (p) => {
    const level = p.board('Level 1'), idea = (x) => p.locator('.idea').filter({ hasText: x });
    assert.equal(await level.locator('.flap b').textContent(), '2');
    await level.locator('.flap').click();
    assert.ok((await level.locator('.ideas').boundingBox()).x > 0, 'it can be seen even when the board was next to the edge');
    await p.keyboard.type('Rain'); await p.keyboard.press('Enter');
    assert.equal(await idea('Rain').count(), 1);
    assert.equal((await p.saved()).streams[0].boards[2].x, 660, 'no other board moves');
    if (shots) await p.screenshot({ path: shots + '/ideas.png' });
    const ready = await p.locator('#now').textContent();
    await p.drag(await p.middle(idea('Rain').locator('.text')), await p.middle(level.locator('.column.todo h3')));
    assert.equal(await level.locator('.column.todo').locator(p.item('Rain')).count(), 1);
    assert.notEqual(await p.locator('#now').textContent(), ready);
    await level.locator('.fold').click();
    // A task that others wait for goes back to the ideas, dropped on the closed tab
    await p.drag(await p.middle(p.item('Publish the page').locator('.text')), await p.middle(p.board('Store page').locator('.flap')));
    assert.equal(await p.board('Store page').locator('.flap b').textContent(), '1');
    assert.ok(!await p.is(p.item('Link to the store'), 'locked'));
    await p.keyboard.press('Control+z');
    assert.ok(await p.is(p.item('Link to the store'), 'locked'));
    await level.locator('.flap').click();
    await idea('Fog').hover();
    await p.menu(idea('Fog').locator('.more'), 'Delete idea');
    assert.equal(await idea('Fog').count(), 0);
    await idea('secret').locator('.text').dblclick(); await p.keyboard.type('Cellar'); await p.keyboard.press('Enter');
    await idea('Cellar').hover();
    await p.menu(idea('Cellar').locator('.more'), 'Turn into a task');
    assert.equal(await p.item('Cellar').count(), 1);
  }],
  ['boards of notes', {}, async (p) => {
    await p.locator('#streamAdd').click(); await p.keyboard.type('New'); await p.keyboard.press('Enter');
    await p.mouse.dblclick(500, 300); await p.keyboard.type('Remember');
    await p.locator('.useNotes').click(); // while the title is still being edited
    await p.board('Remember').waitFor();
    await p.keyboard.type('One'); await p.keyboard.press('Enter'); await p.keyboard.type('Two');
    const text = p.locator('.notes textarea');
    assert.equal(await text.inputValue(), 'One\nTwo');
    await p.locator('#undo').click();
    assert.equal(await text.inputValue(), '', 'one step of undo');
    await p.keyboard.press('Control+y');
    assert.equal(await text.inputValue(), 'One\nTwo');
    await text.click(); await p.keyboard.press('Control+End'); await p.keyboard.type('!');
    await p.locator('#streams').getByText('Home').click(); // changing workstream right after typing
    await p.locator('#streams').getByText('New', { exact: true }).click();
    assert.equal(await text.inputValue(), 'One\nTwo!');
    // A task cannot be dropped there
    await p.mouse.dblclick(200, 500); await p.keyboard.press('Enter');
    await p.board('New board').locator('.add').click(); await p.keyboard.type('Task'); await p.keyboard.press('Enter');
    await p.drag(await p.middle(p.item('Task').locator('.text')), await p.middle(text));
    assert.equal(await p.item('Task').count(), 1);
    const [note] = (await p.saved()).streams.at(-1).boards;
    assert.deepEqual([note.kind, note.title, note.text, note.tasks.length], ['notes', 'Remember', 'One\nTwo!', 0]);
  }],
  ['own names for the columns of a board', {}, async (p) => {
    const demo = p.board('Demo');
    await demo.locator('.column.doing h3').dblclick(); await p.keyboard.type('In development'); await p.keyboard.press('Enter');
    await demo.locator('.column.done h3').dblclick(); await p.keyboard.type('Ready to use'); await p.keyboard.press('Enter');
    await p.item('Main menu').locator('.check').click();
    assert.equal(await p.item('Main menu').locator('.text').evaluate((e) => getComputedStyle(e).textDecorationLine), 'none');
    assert.equal(await p.board('Art').locator('.column.done h3').textContent(), 'Done');
    await p.language('es');
    assert.deepEqual(await demo.locator('h3').allTextContents(), ['Ready to use', 'Pendiente', 'In development']);
    if (shots) await p.screenshot({ path: shots + '/names.png' });
    await p.menu(demo.locator('.head .more'), 'Usar los nombres de siempre en las columnas');
    assert.deepEqual(await demo.locator('h3').allTextContents(), ['Hechas', 'Pendiente', 'En proceso']);
  }],
  ['column width: drag, double click and undo', {}, async (p) => {
    const column = p.board('Store page').locator('.column.todo'), width = () => column.evaluate((e) => e.offsetWidth), before = await width();
    const [x, y] = await p.middle(column.locator('.edge'));
    await p.drag([x, y], [x - 70, y]);
    assert.ok(await width() < before - 40);
    assert.ok((await wrapped(p)).length > 0);
    await column.locator('.edge').dblclick();
    assert.equal(await width(), before);
    await p.keyboard.press('Control+z');
    assert.ok(await width() < before - 40);
    await p.menu(p.board('Store page').locator('.head .more'), 'Fit columns to their text');
    assert.equal(await width(), before);
  }],
  ['space between columns: drag, several boards, double click', {}, async (p) => {
    const gap = (b, k = 'todo') => p.board(b).locator('.gap.' + k), width = (...a) => gap(...a).evaluate((e) => e.offsetWidth);
    const widen = async (dx) => { const [x, y] = await p.middle(gap('Demo')); await p.drag([x + 2, y], [x + 2 + dx, y]); };
    assert.equal(await width('Demo'), 28);
    await widen(60);
    assert.ok(await width('Demo') > 80 && await width('Demo', 'done') === 28 && await width('Art') === 28);
    assert.equal(await overlaps(p), false);
    await widen(-300);
    assert.equal(await width('Demo'), 16);
    await p.keyboard.down('Shift');
    for (const b of ['Demo', 'Art']) await p.board(b).locator('h2').click();
    await p.keyboard.up('Shift');
    await widen(40);
    assert.ok(await width('Demo') > 50 && await width('Art') === await width('Demo') && await width('Store page') === 28);
    if (shots) await p.screenshot({ path: shots + '/gaps.png' });
    assert.ok((await p.saved()).streams[0].boards.find((b) => b.title === 'Art').gaps.todo > 50);
    await gap('Art').dblclick({ position: { x: 20, y: 30 } });
    assert.deepEqual([await width('Demo'), await width('Art')], [28, 28]);
  }],
  ['a finished link can be removed, and a menu shows the line of each one', {}, async (p) => {
    const trailer = p.item('Record the trailer'), past = trailer.locator('.past');
    await p.link(p.item('Main menu'), trailer);
    await p.item('Cave').locator('.check').click();
    assert.ok(await p.is(trailer, 'locked'), 'one of the two is left');
    await trailer.locator('.badge').click();
    const entry = (x) => p.locator('#menu button', { hasText: x });
    for (const x of ['Main menu', 'Cave ✓']) {
      await entry(x).hover();
      assert.equal(await lines(p), 1);
      assert.ok(await p.is(x === 'Main menu' ? p.item(x) : p.item('Cave'), 'target'));
      assert.equal(await p.locator('.target').count(), 2);
    }
    if (shots) await p.screenshot({ path: shots + '/peek.png' });
    await p.keyboard.press('Escape');
    assert.deepEqual([await lines(p), await p.locator('.target').count()], [0, 0]);
    await p.item('Main menu').locator('.check').click();
    assert.ok(!await p.is(trailer, 'locked'));
    await p.mouse.move(700, 5);
    assert.equal(await past.evaluate((e) => getComputedStyle(e).opacity), '0');
    await trailer.hover();
    assert.equal(await past.evaluate((e) => getComputedStyle(e).opacity), '1');
    if (shots) await p.screenshot({ path: shots + '/past.png' });
    await p.menu(past, 'Stop waiting for: Cave ✓');
    await trailer.hover();
    await p.menu(past, 'Stop waiting for: Main menu ✓');
    assert.equal(await past.count(), 0);
    assert.ok(await p.is(p.item('Cave'), 'done'));
  }],
  ['moving boards: no overlaps, Escape puts it back, Arrange', {}, async (p) => {
    const demo = p.board('Demo'), start = await demo.boundingBox(), head = await p.middle(demo.locator('h2'));
    await p.drag(head, [head[0] - 500, head[1]], { drop: false });
    await p.keyboard.press('Escape'); await p.mouse.up();
    assert.deepEqual(await demo.boundingBox(), start);
    await p.drag(head, [head[0] - 500, head[1]]);
    assert.equal(await overlaps(p), false);
    await p.locator('#arrange').click(); await p.waitForTimeout(450);
    assert.equal(await overlaps(p), false);
    const x = async (n) => (await p.board(n).boundingBox()).x;
    assert.ok(await x('Level 1') < await x('Art') && await x('Art') < await x('Store page') && await x('Store page') < await x('Demo'));
    if (shots) await p.screenshot({ path: shots + '/arranged.png' });
  }],
  ['Now', {}, async (p) => {
    await p.locator('#now').click();
    assert.equal(await p.locator('#list h2').textContent(), 'What you can do now');
    assert.equal(await p.locator('.entry b').first().textContent(), 'Place the enemies');
    if (shots) await p.screenshot({ path: shots + '/now.png' });
    await p.locator('.entry', { hasText: 'Final logo' }).getByText('Done waiting').click();
    assert.equal(await p.locator('.entry', { hasText: 'Final logo' }).getByText('Start').count(), 1);
    await p.locator('.entry').first().locator('> .check').click();
    assert.notEqual(await p.locator('.entry b').first().textContent(), 'Place the enemies');
    await p.locator('#now').click();
    assert.ok(await p.is(p.item('Place the enemies'), 'done'));
  }],
  ['language: from the system, chosen and remembered', {}, async (p) => {
    assert.equal(await p.locator('#arrange').textContent(), 'Ordenar');
    assert.equal(await p.board('Arte').count(), 1);
    await p.language('en');
    assert.equal(await p.locator('#arrange').textContent(), 'Arrange');
    assert.equal(await p.locator('#more').getAttribute('title'), 'More options');
    await p.reload();
    await p.locator('body[data-ready]').waitFor();
    assert.equal(await p.locator('#arrange').textContent(), 'Arrange');
  }, { locale: 'es-ES' }],
  ['the language that an old data file kept is still used', { 'boards.json': JSON.stringify({ app: 'BoardWeave', ...exampleData('en'), settings: { lang: 'es' } }) }, async (p) => {
    assert.equal(await p.locator('#arrange').textContent(), 'Ordenar');
    await p.language('en');
    await p.reload();
    await p.locator('body[data-ready]').waitFor();
    assert.equal(await p.locator('#arrange').textContent(), 'Arrange', 'a later choice wins');
  }],
  ['settings: colors, without touching those with a meaning', {}, async (p) => {
    const css = (sel, prop) => p.locator(sel).first().evaluate((e, k) => getComputedStyle(e)[k], prop);
    const ground = await css('body', 'backgroundColor'), dot = await css('.task .dot', 'backgroundColor'), locked = await css('.task.locked', 'backgroundColor');
    await p.locator('#settings').click();
    await p.locator('[data-kind=back] [title=forest]').click();
    await p.locator('[data-kind=accent] [title=orange]').click();
    if (shots) await p.screenshot({ path: shots + '/settings.png' });
    await p.keyboard.press('Escape');
    await p.locator('.base-dialog').waitFor({ state: 'detached' }); // a dialog says that it closed a moment later
    assert.notEqual(await css('body', 'backgroundColor'), ground);
    assert.deepEqual([await css('.task .dot', 'backgroundColor'), await css('.task.locked', 'backgroundColor')], [dot, locked]);
    if (shots) await p.screenshot({ path: shots + '/colors.png' });
    await p.locator('#now').click();
    assert.equal(await css('#now', 'backgroundColor'), 'rgb(255, 156, 102)');
    if (shots) await p.screenshot({ path: shots + '/colors-now.png' });
    await p.reload();
    await p.locator('body[data-ready]').waitFor();
    assert.notEqual(await css('body', 'backgroundColor'), ground, 'it is remembered');
  }],
  ['a new version: open its page, or skip it', { __latest: 'v9.1.0' }, async (p) => {
    const update = p.locator('#update');
    await update.waitFor();
    assert.equal(await p.evaluate(() => window.__asked), 'https://api.github.com/repos/alejandrodeveloper7/BoardWeave/releases/latest');
    assert.equal(await update.textContent(), 'New version 9.1.0');
    await update.click();
    if (shots) await p.screenshot({ path: shots + '/update.png' });
    assert.match(await p.locator('.base-dialog').textContent(), /Your boards and settings are in the "BoardWeave_data" folder/);
    await p.locator('.base-main').click();
    assert.equal(await p.evaluate(() => window.__opened), 'https://github.com/alejandrodeveloper7/BoardWeave/releases/latest');
    await update.click();
    await p.getByRole('button', { name: 'Skip this version' }).click();
    assert.ok(await update.isHidden());
    await p.reload();
    await p.locator('body[data-ready]').waitFor();
    assert.ok(await update.isHidden());
  }],
  ['copies: save, add and refuse other files', { 'C:\\other.json': '{"a":1}' }, async (p) => {
    await p.next('C:\\copy');
    await p.menu(p.locator('#more'), 'Save a copy…');
    await p.locator('#toast').getByText('Copy saved.').waitFor();
    await p.next('C:\\copy.json');
    await p.menu(p.locator('#more'), 'Add workstreams from a copy…');
    await p.locator('#toast').getByText('2 workstreams added.').waitFor();
    assert.equal(await p.locator('#streams [aria-pressed]').count(), 4);
    await p.next('C:\\other.json');
    await p.menu(p.locator('#more'), 'Add workstreams from a copy…');
    await p.locator('#toast.err').waitFor();
  }],
  ['a damaged file opens the last backup', { 'boards.json': '{"version":', 'backups/boards-2026-01-01.json': saved(exampleData('en'))['boards.json'] }, async (p) => {
    assert.match(await p.toast(), /damaged/);
    assert.equal(await p.locator('.board').count(), 5);
  }],
  ['a file that cannot be read is never replaced', { ...saved(exampleData('en')), __locked: '1' }, async (p) => {
    assert.match(await p.toast(), /Could not read the file: file in use/);
    const before = await p.disk('boards.json');
    await p.item('Cave').locator('.check').click();
    await p.evaluate(() => window.__close({ preventDefault() {} }));
    assert.equal(await p.disk('boards.json'), before);
  }],
  ['a failed save warns and keeps the window open once', {}, async (p) => {
    await p.evaluate(() => { window.__failWrites = true; });
    await p.item('Cave').locator('.check').click();
    await p.evaluate(() => window.__close({ preventDefault() {} }));
    assert.match(await p.toast(), /disk full/);
    assert.ok(!await p.evaluate(() => window.__closed));
    await p.evaluate(() => { window.__failWrites = false; return window.__close({ preventDefault() {} }); });
    assert.ok(await p.evaluate(() => window.__closed));
    assert.ok(await p.disk('boards.json'));
  }],
  ['texts are never read as HTML', file([newStream('<b>s</b>', { boards: [newBoard('<img src=x>', 0, 0, { tasks: [newTask('<i>t</i>', { wait: '<u>w</u>' })] })] })]), async (p) => {
    await p.locator('#now').click();
    assert.equal(await p.locator('b b, .board img, i i, u').count(), 0);
  }],
  ['300 tasks stay quick', file([newStream('big', { boards: Array.from({ length: 30 }, (_, i) => newBoard('B' + i, (i % 6) * 420, Math.floor(i / 6) * 600, { tasks: Array.from({ length: 10 }, (_, j) => newTask(`Task ${i}-${j}`)) })) })]), async (p) => {
    const ms = await p.evaluate(() => { const c = document.querySelector('.check'), t = performance.now(); c.click(); document.body.offsetHeight; return performance.now() - t; });
    assert.ok(ms < 250, `${ms} ms`);
  }],
];

let failed = 0;
const queue = all.filter(([name]) => name.includes(only));
async function worker() {
  for (let s; (s = queue.shift());) {
    const [name, files, run, options] = s, p = await app(files, options);
    try { await run(p); assert.deepEqual(p.errors, []); console.log('ok    ', name); } catch (e) {
      failed++;
      console.log('FAILED', name, '\n ', e.message.split('\n').slice(0, 10).join('\n  '), p.errors);
      await p.screenshot({ path: `/tmp/failed-${name.replace(/\W+/g, '-')}.png` });
    }
    await p.close();
  }
}
await Promise.all([worker(), worker(), worker()]);
await close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
