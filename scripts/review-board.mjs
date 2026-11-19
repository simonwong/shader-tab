import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { browserSession, fromRoot } from './lib/browser.mjs';
// Reviews the navigation page: the empty board's proposal (leaving a group out, keeping it, undo),
// columns folding with the window, the subfolder menu, and edit mode (the bookmarks panel, drags
// within the board and from the panel, a folder dropped in as a row, rename, a group leaving its
// folder, undo, Escape during a drag, adding while the columns are folded).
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
const board = "JSON.parse(localStorage.getItem('glass-tab-preview:board:v1')).columns";
const lists = `${board}.flat().filter(group=>group.kind==='list')`;
const storedLists = () =>
  stored()
    .flat()
    .filter(group => group.kind === 'list');
const drag = (from, to) => {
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
};

try {
  await mkdir(output, { recursive: true });
  run('open', 'http://localhost:4317/src/entrypoints/newtab/index.html');
  run('set', 'media', 'light', 'reduced-motion');
  run('set', 'viewport', '1440', '900');
  evaluate(
    `(()=>{localStorage.removeItem('glass-tab-preview:board:v1');localStorage.setItem('glass-tab-preview:preference:v1:pageLayout','"board"');})()`,
  );
  run('reload');

  // An empty board shows the board the bookmarks would make, not saved yet, with no dock under it.
  wait('document.querySelector(".board-proposal") !== null');
  const starters = evaluate(
    '[...document.querySelectorAll(".board-pick[aria-checked=true] .board-group-title .truncate")].map(item=>item.textContent)',
  );
  assert.deepEqual(starters, ['书签栏', '工作', '阅读', '设计', '工具']);
  assert.equal(count('.board-proposal .board-column'), 3);
  assert.equal(count('.bookmark-dock'), 0);
  assert.equal(stored().length, 0);
  shot('empty');

  // "Start empty" opens the editor on the empty board: the panel, and one column to fill.
  run('find', 'role', 'button', 'click', '--name', '从空白开始', '--exact');
  wait('document.querySelector(".board-source") !== null');
  assert.equal(count('.board-column-edit[data-empty]'), 1);
  shot('arrange');
  run('find', 'role', 'button', 'click', '--name', '完成', '--exact');
  wait('document.querySelector(".board-proposal") !== null');

  // A group left out folds where it stands and is not added. Undo brings the proposal back with
  // the same group still left out.
  click('.board-pick:nth-of-type(2)');
  assert.equal(count('.board-pick[aria-checked=true]'), 4);
  assert.equal(count('.board-proposal .board-column'), 3);
  shot('empty-one-out');
  click('.board-proposal-actions .primary-button');
  wait(`${board}.flat().length === 4`);
  wait('document.querySelector(".board-toast") !== null');
  click('.board-toast button');
  wait('document.querySelector(".board-proposal") !== null');
  assert.equal(stored().length, 0);
  assert.equal(count('.board-pick[aria-checked=true]'), 4);
  click('.board-pick[aria-checked=false]');

  // Keeping it lands on the finished page, not in the editor, every group following its folder,
  // with focus on the first row now that the button is gone.
  click('.board-proposal-actions .primary-button');
  wait(`${board}.flat().length === 5`);
  wait('document.querySelector(".board-proposal") === null');
  wait('document.activeElement?.classList.contains("board-row")');
  assert.equal(count('.board-source'), 0);
  assert.equal(count('.board-group'), 5);
  assert.equal(count('.board-column'), 3);
  assert.deepEqual(
    stored()
      .flat()
      .map(group => group.kind),
    ['folder', 'folder', 'folder', 'folder', 'folder'],
  );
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
    assert.equal(count('.board-group'), 5);
    assert.equal(overflows(), false, `sideways scroll at ${width}`);
    widths.push({ width, columns });
    if (width === 390) shot('board-narrow');
  }
  assert.equal(stored().length, 3, 'a narrow window leaves the stored columns alone');
  run('set', 'viewport', '1440', '900');
  wait('document.querySelectorAll(".board-column").length === 3');

  // Edit mode: the bookmarks panel beside the board, a spare column, and a group dragged into it.
  run('find', 'role', 'button', 'click', '--name', '编辑', '--exact');
  wait('document.querySelectorAll(".board-group-edit").length === 5');
  assert.equal(count('.board-source'), 1);
  assert.equal(count('.board-column-edit'), 4);
  assert.equal(count('.board-column-edit[data-empty]'), 1);
  assert.equal(overflows(), false);
  const before = stored().map(column => column.map(group => group.id));
  const moved = before[0][0];
  drag(center('.board-column-edit .drag-handle'), center('.board-column-edit[data-empty]'));
  wait(`${board}.at(-1)[0].id === ${JSON.stringify(moved)}`);
  const after = stored().map(column => column.map(group => group.id));
  assert.deepEqual(after.at(-1), [moved]);
  assert.deepEqual(after.flat().toSorted(), before.flat().toSorted());

  // A title typed over the folder's name is saved; the group keeps following the folder.
  evaluate(
    `(()=>{const input=document.querySelector('.board-title-input');input.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Daily');input.dispatchEvent(new Event('input',{bubbles:true}));input.blur();})()`,
  );
  wait(`${board}.flat().some(group=>group.title==='Daily')`);
  assert.equal(
    stored()
      .flat()
      .find(group => group.title === 'Daily').kind,
    'folder',
  );

  // The panel marks the folders that are groups already.
  assert.equal(count('.board-source .picker-folder .picker-add:disabled'), 5);

  // A folder dragged onto the rows of the group that follows it changes nothing.
  const own = evaluate(
    `(()=>{const row=[...document.querySelectorAll('.board-source .picker-folder:has(.picker-add:disabled) .truncate')].at(-1);const group=[...document.querySelectorAll('.board-group-edit')].find(item=>{const input=item.querySelector('.board-title-input');return (input.value||input.placeholder)===row.textContent;});const at=element=>{const r=element.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};};return {from:at(row),to:at(group.querySelector('.board-item'))};})()`,
  );
  const untouched = JSON.stringify(stored());
  drag(own.from, own.to);
  sleep(300);
  assert.equal(JSON.stringify(stored()), untouched, 'a folder became a row of its own group');

  // A bookmark dragged from the panel into a group that follows a folder: the group keeps it
  // and becomes a list of its own, which Undo takes back.
  drag(center('.board-source .picker-bookmark'), center('.board-item'));
  wait(`${lists}.length === 1`);
  const list = storedLists()[0];
  assert.ok(list.id.startsWith('list:'));
  assert.ok(list.items.some(item => item.id === 'github'));
  assert.ok(
    list.items.length > 1 && list.items.every(item => item.id && (item.url || item.folder)),
  );
  wait('document.querySelector(".board-toast") !== null');
  shot('edit');
  click('.board-toast button');
  wait(`${lists}.length === 0`);

  // A folder dragged from the panel becomes a group where it is dropped.
  click('.board-group-edit .remove-button');
  wait(`${board}.flat().length === 4`);
  drag(
    center('.board-source .picker-folder:has(.picker-add:not(:disabled)) .truncate'),
    center('.board-slot'),
  );
  wait(`${board}.flat().length === 5`);
  assert.equal(storedLists().length, 0);

  // A column's slot makes an empty group, and a bookmark's add button fills it.
  click('.board-slot');
  wait(`${lists}.length === 1`);
  click('.board-source .picker-bookmark .picker-add');
  wait(`${lists}.some(group=>group.items.length === 1)`);

  // A folder dragged onto a group's rows becomes one of them, even one that is a group already.
  drag(
    center('.board-source .picker-folder:has(.picker-add:disabled) .truncate'),
    center('.board-item'),
  );
  wait(`${board}.flat().some(group=>group.items?.some(item=>item.folder))`);
  assert.equal(count('.board-toast'), 1);

  // Escape while dragging cancels the drag and stays in edit mode.
  const held = center('.board-column-edit .drag-handle');
  const arranged = JSON.stringify(stored());
  run('mouse', 'move', String(held.x), String(held.y));
  run('mouse', 'down');
  run('mouse', 'move', String(held.x + 30), String(held.y + 30));
  run('mouse', 'move', String(held.x + 60), String(held.y + 60));
  run('press', 'Escape');
  run('mouse', 'up');
  sleep(200);
  assert.equal(count('.board-source'), 1, 'Escape during a drag left edit mode');
  assert.equal(JSON.stringify(stored()), arranged);

  // In a window that folds the columns, a slot adds to the saved columns instead of rewriting them.
  const saved = stored().map(column => column.length);
  assert.ok(saved.length > 1);
  run('set', 'viewport', '390', '900');
  wait(`document.querySelectorAll(".board-column-edit").length < ${saved.length}`);
  click('.board-slot');
  wait(`${board}.flat().length === ${saved.reduce((sum, length) => sum + length, 0) + 1}`);
  assert.equal(stored().length, saved.length, 'a click in a narrow window refolded the columns');
  run('set', 'viewport', '1440', '900');
  wait(`document.querySelectorAll(".board-column-edit").length >= ${saved.length}`);

  run('find', 'role', 'button', 'click', '--name', '完成', '--exact');
  wait('document.querySelector(".board-group-edit") === null');
  assert.equal(count('.board-source'), 0);
  run('set', 'media', 'dark', 'reduced-motion');
  sleep(400);
  assert.equal(overflows(), false);
  shot('board-night');

  assert.deepEqual(errors(), []);
  console.log(
    JSON.stringify({ starters, widths, columns: stored().length, groups: stored().flat().length }),
  );
} finally {
  close();
}
