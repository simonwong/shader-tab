import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { browserSession, fromRoot } from './lib/browser.mjs';
// Reviews the navigation page: the empty board, columns folding with the window, the subfolder
// menu, and edit mode (drag to a new column, rename, make custom, the folder picker).
// Needs `pnpm dev` serving the preview on port 4317.
const output = fromRoot('artifacts/board-review');
const { run, evaluate, waitFor: wait, sleep, errors, close } = browserSession('glass-board');
const shot = name => run('screenshot', resolve(output, `${name}.png`));
const count = selector => evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const stored = () =>
  evaluate(`JSON.parse(localStorage.getItem('glass-tab-preview:board:v1') ?? '{"columns":[]}')`)
    .columns;
const center = selector =>
  evaluate(
    `(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`,
  );
const overflows = () => evaluate('document.documentElement.scrollWidth > innerWidth');

try {
  await mkdir(output, { recursive: true });
  run('open', 'http://localhost:4317/src/entrypoints/newtab/index.html');
  run('set', 'media', 'light', 'reduced-motion');
  run('set', 'viewport', '1440', '900');
  evaluate(
    `(()=>{localStorage.removeItem('glass-tab-preview:board:v1');localStorage.setItem('glass-tab-preview:preference:v1:pageLayout','"board"');})()`,
  );
  run('reload');

  // An empty board names the folders its button adds, and has no dock under it.
  wait('document.querySelector(".board-empty") !== null');
  const starters = evaluate(
    '[...document.querySelectorAll(".board-starters li")].map(item=>item.textContent)',
  );
  assert.deepEqual(starters, ['工作', '阅读', '设计', '工具']);
  assert.equal(count('.bookmark-dock'), 0);
  shot('empty');
  click('.board-empty .primary-button');
  wait('document.querySelectorAll(".board-group").length === 4');
  assert.equal(stored().flat().length, 4);
  assert.equal(count('.board-column'), 3);
  shot('board-day');

  // A subfolder is one row that opens the bookmark menu.
  click('.board-row[aria-haspopup]');
  wait('document.querySelector(".bookmark-menu") !== null');
  assert.ok(count('.bookmark-menu a') > 0);
  shot('subfolder-menu');
  run('press', 'Escape');
  wait('document.querySelector(".bookmark-menu") === null');

  // Columns that do not fit fold under the others; nothing is lost or scrolls sideways.
  const widths = [];
  for (const [width, columns] of [
    [1440, 3],
    [700, 2],
    [390, 1],
  ]) {
    run('set', 'viewport', String(width), '900');
    wait(`document.querySelectorAll(".board-column").length === ${columns}`);
    assert.equal(count('.board-group'), 4);
    assert.equal(overflows(), false, `sideways scroll at ${width}`);
    widths.push({ width, columns });
    if (width === 390) shot('board-narrow');
  }
  assert.equal(stored().length, 3, 'a narrow window leaves the stored columns alone');
  run('set', 'viewport', '1440', '900');
  wait('document.querySelectorAll(".board-column").length === 3');

  // Edit mode: a spare column stands open, and a group dragged into it starts a fourth.
  run('find', 'role', 'button', 'click', '--name', '编辑', '--exact');
  wait('document.querySelectorAll(".board-group-edit").length === 4');
  assert.equal(count('.board-column-edit'), 4);
  assert.equal(count('.board-column-edit[data-empty]'), 1);
  const before = stored().map(column => column.map(group => group.id));
  const moved = before[0][0];
  const from = center('.board-column-edit .drag-handle');
  const to = center('.board-column-edit[data-empty]');
  run('mouse', 'move', String(from.x), String(from.y));
  run('mouse', 'down');
  for (let step = 1; step <= 6; step++)
    run(
      'mouse',
      'move',
      String(Math.round(from.x + ((to.x - from.x) * step) / 6)),
      String(Math.round(from.y + ((to.y - from.y) * step) / 6)),
    );
  run('mouse', 'up');
  wait(
    `JSON.parse(localStorage.getItem('glass-tab-preview:board:v1')).columns.at(-1)[0].id === ${JSON.stringify(moved)}`,
  );
  const after = stored().map(column => column.map(group => group.id));
  assert.deepEqual(after.at(-1), [moved]);
  assert.deepEqual(after.flat().toSorted(), before.flat().toSorted());

  // A title typed over the folder's name is saved; the group keeps following the folder.
  evaluate(
    `(()=>{const input=document.querySelector('.board-title-input');input.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Daily');input.dispatchEvent(new Event('input',{bubbles:true}));input.blur();})()`,
  );
  wait(
    `JSON.parse(localStorage.getItem('glass-tab-preview:board:v1')).columns.flat().some(group=>group.title==='Daily')`,
  );
  const renamed = stored()
    .flat()
    .find(group => group.title === 'Daily');
  assert.equal(renamed.kind, 'folder');

  // Make custom: the group becomes a list of the folder's own links, each a row to drag.
  click('.board-group-action');
  wait(
    `JSON.parse(localStorage.getItem('glass-tab-preview:board:v1')).columns.flat().some(group=>group.kind==='list')`,
  );
  const list = stored()
    .flat()
    .find(group => group.kind === 'list');
  assert.ok(list.id.startsWith('list:'));
  assert.ok(list.items.length > 0 && list.items.every(item => item.id && item.url));
  wait(`document.querySelectorAll(".board-item").length === ${list.items.length}`);
  shot('edit');

  // The folder picker marks folders already on the board; the converted one is free again.
  run('find', 'role', 'button', 'click', '--name', '添加文件夹', '--exact');
  wait('document.querySelector(".board-picker") !== null');
  assert.equal(
    count('.board-picker-row input:disabled'),
    stored()
      .flat()
      .filter(group => group.kind === 'folder').length,
  );
  shot('folder-picker');
  run('press', 'Escape');
  wait('document.querySelector(".board-picker") === null');

  run('find', 'role', 'button', 'click', '--name', '完成', '--exact');
  wait('document.querySelector(".board-group-edit") === null');
  run('set', 'media', 'dark', 'reduced-motion');
  sleep(400);
  assert.equal(overflows(), false);
  shot('board-night');

  assert.deepEqual(errors(), []);
  console.log(
    JSON.stringify({ starters, widths, columns: stored().length, list: list.items.length }),
  );
} finally {
  close();
}
