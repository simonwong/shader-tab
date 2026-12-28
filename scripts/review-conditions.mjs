// The navigation page, the dock, settings and the first-run card under the conditions a quick look
// misses: an input method composing, keyboard only, touch, reduced transparency, a storage that
// refuses to save, and two tabs at once. Needs `pnpm dev` on port 4317.
// `node scripts/review-conditions.mjs [part of a check's name]…` runs only those checks.
import assert from 'node:assert/strict';
import { openBrowser } from './lib/cdp.mjs';

const PAGE = 'http://localhost:4317/src/entrypoints/newtab/index.html';
const PREFIX = 'glass-tab-preview:';
const SETTLED = {
  'preference:v1:onboarding': false,
  'preference:v1:motion': 'still',
  // Long enough that no control fades in the middle of a check.
  'preference:v1:idleDelay': 5000,
  'preference:v1:shuffle': false,
  'preference:v1:activeEffect': 'grain-gradient',
  'preference:v1:language': 'en',
  'preference:v1:favoritesLayout': 'tray',
};
const GROUPS = ['work', 'reading', 'design'].map(id => ({
  id: `folder:${id}`,
  kind: 'folder',
  folderId: id,
}));

/**
 * Seeds the storage of a new context, and lets a check refuse writes: `__fail` is a pattern the
 * failing keys match, `__unreadable` refuses reads. `__latency` holds every lock that many ms longer.
 */
const init = data => `(()=>{
  const seed=${JSON.stringify(data)};
  if(!localStorage.getItem('seeded')){
    for(const [key,value] of Object.entries(seed))localStorage.setItem(${JSON.stringify(PREFIX)}+key,JSON.stringify(value));
    localStorage.setItem('seeded','1');
  }
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
    if(window.__fail&&key.startsWith(${JSON.stringify(PREFIX)})&&new RegExp(window.__fail).test(key))throw new Error('full');
    return set.call(this,key,value);
  };
  const key=Storage.prototype.key;
  Storage.prototype.key=function(index){if(window.__unreadable)throw new Error('unreadable');return key.call(this,index)};
  const request=LockManager.prototype.request;
  LockManager.prototype.request=function(name,task){
    return request.call(this,name,async lock=>{if(window.__latency)await new Promise(r=>setTimeout(r,window.__latency));return task(lock)});
  };
})()`;

const stored = (page, key) =>
  page.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(PREFIX + key)}))`);
/** Waits until the value saved under `key` passes `test`, a page function of it. */
const saved = (page, key, test) =>
  page.waitFor(`(${test})(JSON.parse(localStorage.getItem(${JSON.stringify(PREFIX + key)})))`);
/** The focused control's label, for messages that say where focus went. */
const focused = page =>
  page.evaluate(
    `(()=>{const e=document.activeElement;return e===document.body?'body':(e.getAttribute('aria-label')||e.textContent.trim()||e.className).slice(0,60)})()`,
  );
const STAR = '.dock-button[aria-controls="favorites-tray"]';
const ALL = '.bookmark-dock .dock-button[aria-haspopup="menu"]';

/** Adds a bookmark to the favorites; the search has its folder open. */
const add = title =>
  `document.querySelector('.settings-dialog .picker-add[aria-label="Add ${title}"]').click()`;

/** The last row of the open bookmark menus that holds `text`. */
const row = text =>
  `[...document.querySelectorAll('.bookmark-menu .menu-row')].findLast(row=>row.textContent.includes('${text}'))`;

const checks = [];
/** `data` adds to the stored preferences; null values leave a key out. */
const check = (name, options, run) => checks.push({ name, options, run });

const openSettings = async (page, section) => {
  await page.press(',', { ctrl: true });
  await page.waitFor(`document.querySelector('.settings-dialog [role=tab]')`);
  await page.evaluate(`document.querySelector('[data-section="${section}"]').click()`);
  await page.waitFor(`document.querySelector('[data-section="${section}"]').ariaSelected==='true'`);
  await page.sleep(350);
};

// ── Touch ────────────────────────────────────────────────────────────────────────────────────
check('touch: a tap opens the favorites tray, another closes it', { touch: true }, async page => {
  await page.tap(STAR);
  await page.sleep(600);
  assert.ok(
    await page.evaluate(`document.querySelector('.favorites-tray')!==null`),
    'the tray closed by itself',
  );
  await page.tap(STAR);
  await page.sleep(600);
  assert.ok(
    await page.evaluate(`document.querySelector('.favorites-tray')===null`),
    'the tray stayed open',
  );
});
check('touch: a tap opens the bookmark menu, another closes it', { touch: true }, async page => {
  await page.waitFor(`document.querySelector('${ALL}')?.id`);
  await page.tap(ALL);
  await page.sleep(600);
  assert.ok(
    await page.evaluate(`document.querySelector('.bookmark-menu')!==null`),
    'the menu closed by itself',
  );
  await page.tap(ALL);
  await page.sleep(600);
  assert.ok(
    await page.evaluate(`document.querySelector('.bookmark-menu')===null`),
    'the menu stayed open',
  );
});
check('touch: a tap opens a folder of the bookmark menu', { touch: true }, async page => {
  await page.waitFor(`document.querySelector('${ALL}')?.id`);
  await page.tap(ALL);
  await page.sleep(600);
  await page.tap('.bookmark-menu .menu-row[aria-haspopup="menu"]');
  await page.sleep(600);
  assert.equal(await page.evaluate(`document.querySelectorAll('.bookmark-menu').length`), 2);
});
check(
  'touch: a tap opens a folder on the navigation page',
  { touch: true, board: true },
  async page => {
    await page.tap('.board-row[aria-haspopup="menu"]');
    await page.sleep(600);
    assert.equal(await page.evaluate(`document.querySelectorAll('.bookmark-menu').length`), 1);
  },
);

// ── Mouse ────────────────────────────────────────────────────────────────────────────────────
for (const [name, button, panel] of [
  ['favorites tray', STAR, '.favorites-tray'],
  ['bookmark menu', ALL, '.bookmark-menu'],
])
  check(`mouse: a click on the button whose ${name} hover opened keeps it open`, {}, async page => {
    await page.waitFor(`document.querySelector('${ALL}')?.id`);
    const [x, y] = await page.center(button);
    await page.mouse('mouseMoved', x, y);
    await page.waitFor(`document.querySelector('${panel}')`);
    await page.sleep(300);
    await page.click(button);
    await page.sleep(600);
    assert.ok(await page.evaluate(`document.querySelector('${panel}')!==null`), 'it closed');
  });

// ── Keyboard ─────────────────────────────────────────────────────────────────────────────────
check('keyboard: the favorites tray takes focus and gives it back', {}, async page => {
  await page.focus(STAR);
  await page.press('Enter');
  await page.waitFor(`document.activeElement.matches('.favorite-tile')`);
  await page.press('Escape');
  assert.equal(await focused(page), 'Favorites');
});
check(
  'keyboard: a control that faded is focused again by the next key',
  { data: { 'preference:v1:idleDelay': 1000 } },
  async page => {
    await page.press('Tab');
    await page.focus(STAR);
    await page.press('Tab');
    const before = await focused(page);
    await page.waitFor(`document.querySelector('.bookmark-dock').dataset.visible==='false'`);
    await page.sleep(400);
    await page.press('Tab');
    await page.press('Tab', { shift: true });
    assert.equal(await focused(page), before);
  },
);
check(
  'keyboard: Enter still reaches a control that faded',
  { data: { 'preference:v1:idleDelay': 1000 } },
  async page => {
    await page.press('Tab');
    await page.focus(STAR);
    await page.waitFor(`document.querySelector('.bookmark-dock').dataset.visible==='false'`);
    await page.sleep(400);
    await page.press('Enter');
    await page.sleep(300);
    assert.ok(await page.evaluate(`document.activeElement.matches('.favorite-tile')`));
  },
);
check(
  'keyboard: settings opened by shortcut give focus back to where it was',
  { board: true },
  async page => {
    await page.focus('.board-row');
    const before = await focused(page);
    await openSettings(page, 'page');
    await page.press('Escape');
    await page.waitFor(`document.querySelector('[role=dialog]')===null`);
    assert.equal(await focused(page), before);
  },
);
check(
  'keyboard: the shortcut opens settings again while they are closing',
  { board: true },
  async page => {
    await page.focus('.board-row');
    const before = await focused(page);
    await openSettings(page, 'page');
    await page.press('Escape');
    await page.press(',', { ctrl: true });
    await page.sleep(600);
    assert.ok(
      await page.evaluate(`document.querySelector('.settings-dialog[data-open]')!==null`),
      'settings stayed closed',
    );
    await page.press('Escape');
    await page.waitFor(`document.querySelector('[role=dialog]')===null`);
    assert.equal(await focused(page), before);
  },
);
check('keyboard: arrow keys choose a background', {}, async page => {
  await openSettings(page, 'background');
  await page.focus('.effect-card[aria-checked=true]');
  await page.press('ArrowRight');
  await page.sleep(200);
  const now = await page.evaluate(
    `document.querySelector('.effect-card[aria-checked=true]')===document.activeElement`,
  );
  assert.ok(now, `focus is on ${await focused(page)}`);
  assert.notEqual(await stored(page, 'preference:v1:activeEffect'), 'grain-gradient');
  assert.equal(
    await page.evaluate(
      `[...document.querySelectorAll('.effect-card')].filter(card=>card.tabIndex===0).length`,
    ),
    1,
  );
});
check('keyboard: Escape during a drag in settings only ends the drag', {}, async page => {
  await openSettings(page, 'bookmarks');
  await page.focus('.pinned-row .drag-handle');
  await page.press(' ');
  await page.sleep(200);
  await page.press('ArrowDown');
  await page.sleep(300);
  await page.press('Escape');
  await page.sleep(400);
  assert.ok(
    await page.evaluate(`document.querySelector('.settings-dialog')!==null`),
    'settings closed',
  );
  assert.ok(
    await page.evaluate(`document.querySelector('.drag-handle[aria-pressed=true]')===null`),
    'the drag goes on',
  );
  assert.equal((await stored(page, 'favorites:v2'))[0].id, 'github');
});
check('mouse: Escape during a drag in settings only ends the drag', {}, async page => {
  await openSettings(page, 'bookmarks');
  const [x, y] = await page.center('.pinned-row .drag-handle');
  await page.mouse('mousePressed', x, y);
  for (let step = 1; step <= 6; step++) {
    await page.mouse('mouseMoved', x, y + step * 8);
    await page.sleep(40);
  }
  await page.press('Escape');
  await page.sleep(300);
  assert.ok(
    await page.evaluate(`document.querySelector('.settings-dialog[data-open]')!==null`),
    'settings closed',
  );
  await page.mouse('mouseReleased', x, y + 48);
  await page.sleep(400);
  assert.equal((await stored(page, 'favorites:v2'))[0].id, 'github', 'the drop was saved');
});
check(
  'keyboard: hiding the last background that may go keeps focus in the pill',
  { data: { 'preference:v1:activeEffect': 'perlin' } },
  async page => {
    await page.waitFor(`document.querySelector('.source-hide')`);
    for (
      let left = 12;
      left && (await page.evaluate(`document.querySelector('.source-hide')!==null`));
      left--
    ) {
      await page.focus('.source-hide');
      await page.press('Enter');
      await page.sleep(250);
    }
    assert.ok(
      await page.evaluate(`document.activeElement.closest('.source-zone')!==null`),
      `focus is on ${await focused(page)}`,
    );
  },
);
check('keyboard: closing a notice leaves focus on a control', {}, async page => {
  await page.evaluate(`window.__fail='preference'`);
  await page.focus('.source-pin');
  await page.press('Enter');
  await page.waitFor(`document.querySelector('.error-notice')`);
  await page.focus('.error-notice button');
  await page.press('Enter');
  await page.sleep(300);
  assert.notEqual(await focused(page), 'body');
});

// ── Input method ─────────────────────────────────────────────────────────────────────────────
check('input method: Escape cancels the composition, not settings', {}, async page => {
  await openSettings(page, 'bookmarks');
  await page.focus('.settings-dialog input[type=search]');
  await page.compose('git');
  await page.press('Escape', { composing: true });
  await page.sleep(400);
  assert.ok(
    await page.evaluate(`document.querySelector('.settings-dialog')!==null`),
    'settings closed',
  );
});
check('keyboard: Escape in a search clears it before it closes settings', {}, async page => {
  await openSettings(page, 'bookmarks');
  await page.focus('.settings-dialog input[type=search]');
  await page.type('git');
  await page.press('Escape');
  await page.sleep(400);
  assert.ok(
    await page.evaluate(`document.querySelector('.settings-dialog')!==null`),
    'settings closed',
  );
  assert.equal(
    await page.evaluate(`document.querySelector('.settings-dialog input[type=search]').value`),
    '',
  );
  await page.press('Escape');
  await page.waitFor(`document.querySelector('.settings-dialog')===null`);
});
check(
  'input method: Escape in the panel search keeps the page in edit mode',
  { board: true },
  async page => {
    await page.evaluate(`document.querySelector('.board-tools button').click()`);
    await page.waitFor(`document.querySelector('.board-zone input[type=search]')`);
    await page.focus('.board-zone input[type=search]');
    await page.compose('git');
    await page.press('Escape', { composing: true });
    await page.sleep(300);
    assert.ok(
      await page.evaluate(`document.querySelector('.board-zone[data-editing]')!==null`),
      'edit mode ended',
    );
  },
);

// ── A save that fails ────────────────────────────────────────────────────────────────────────
check('failed save: settings say so in view, without moving a row', {}, async page => {
  await openSettings(page, 'bookmarks');
  await page.evaluate(`document.querySelector('.settings-content').scrollTop=1e5`);
  await page.sleep(100);
  await page.evaluate(`window.__fail='favorites'`);
  const button = `document.querySelector('.picker-add:not([aria-disabled])')`;
  const before = await page.evaluate(
    `(()=>{const b=${button};b.id='probe';return b.getBoundingClientRect().top})()`,
  );
  await page.evaluate(`document.querySelector('#probe').click()`);
  await page.waitFor(`document.querySelector('.settings-dialog [role=alert]')`);
  await page.sleep(300);
  const after = await page.evaluate(
    `(()=>{const e=document.querySelector('.settings-dialog [role=alert]').getBoundingClientRect(),d=document.querySelector('.settings-dialog').getBoundingClientRect();return {row:document.querySelector('#probe').getBoundingClientRect().top,seen:e.top>=d.top&&e.bottom<=d.bottom}})()`,
  );
  assert.ok(after.seen, 'the message is scrolled out of view');
  assert.ok(Math.abs(after.row - before) < 1, `the row moved ${after.row - before}px`);
});
check('failed save: a preference goes back and the switch says so', {}, async page => {
  await openSettings(page, 'page');
  await page.evaluate(`window.__fail='preference'`);
  await page.click('.settings-dialog .switch');
  await page.waitFor(`document.querySelector('.settings-dialog [role=alert]')`);
  await page.sleep(100);
  assert.equal(
    await page.evaluate(`document.querySelector('.settings-dialog .switch').ariaChecked`),
    'true',
  );
});
check(
  'failed save: choosing the navigation page comes back to the minimal page',
  {},
  async page => {
    await openSettings(page, 'page');
    await page.evaluate(`window.__latency=300;window.__fail='preference'`);
    await page.click('.page-styles [role=radio]:nth-of-type(2)');
    await page.waitFor(`document.querySelector('.settings-dialog [role=alert]')`);
    await page.press('Escape');
    await page.sleep(900);
    assert.ok(
      await page.evaluate(
        `document.querySelector('.bookmark-dock')!==null&&document.querySelector('.board-zone')===null`,
      ),
    );
  },
);
const FRESH = {
  data: {
    'preference:v1:onboarding': true,
    'preference:v1:favoritesLayout': null,
    'favorites:v2': [],
  },
};
const secondStep = async page => {
  await page.waitFor(`document.querySelector('.onboarding')`);
  await page.click('.layout-option:nth-of-type(2)');
  await page.focus('.onboarding .primary-button');
  await page.press('Enter');
  await page.waitFor(`document.querySelector('.onboarding-picks')`);
  await page.sleep(100);
};
check('failed save: the first-run card keeps focus when the import fails', FRESH, async page => {
  await secondStep(page);
  await page.evaluate(`window.__latency=200;window.__fail='favorites'`);
  await page.press('Enter');
  await page.waitFor(`document.querySelector('.error-notice')`);
  await page.sleep(200);
  assert.ok(
    await page.evaluate(`document.activeElement.matches('.onboarding .primary-button')`),
    `focus is on ${await focused(page)}`,
  );
});
check('failed save: the first-run card keeps its step and choice', FRESH, async page => {
  await secondStep(page);
  await page.evaluate(`window.__latency=200;window.__fail='preference'`);
  await page.click('.onboarding .text-button');
  await page.waitFor(`document.querySelector('.error-notice')`);
  await page.sleep(300);
  assert.ok(
    await page.evaluate(`document.querySelector('.onboarding-picks')!==null`),
    'the card went back to its first step',
  );
  await page.evaluate(`window.__fail=''`);
  await page.click('.onboarding .text-button');
  await page.waitFor(`document.querySelector('.onboarding')===null`);
  await page.sleep(400);
  // The tray is what an unsaved layout reads as; only the dock is written.
  assert.notEqual(await stored(page, 'preference:v1:favoritesLayout'), 'dock');
});
check('keyboard: finishing the first-run card leaves focus on a control', FRESH, async page => {
  await secondStep(page);
  await page.press('Enter');
  await page.waitFor(`document.querySelector('.onboarding')===null`);
  await page.sleep(300);
  assert.notEqual(await focused(page), 'body');
});

// ── Two tabs ─────────────────────────────────────────────────────────────────────────────────
check('two tabs: favorites added at the same moment are both kept', { tabs: 2 }, async (a, b) => {
  for (const page of [a, b]) {
    await openSettings(page, 'bookmarks');
    await page.focus('.settings-dialog input[type=search]');
    await page.type('l');
    await page.waitFor(`document.querySelector('.settings-dialog [aria-label="Add Slack"]')`);
  }
  for (const page of [a, b]) await page.evaluate(`window.__latency=150`);
  await Promise.all([a.evaluate(add('Linear')), b.evaluate(add('Slack'))]);
  await saved(a, 'favorites:v2', `refs=>['linear','slack'].every(id=>refs.some(r=>r.id===id))`);
  const { length } = await stored(a, 'favorites:v2');
  for (const page of [a, b])
    await page.waitFor(`document.querySelectorAll('.pinned-row').length===${length}`);
});
check(
  'two tabs: preferences changed at the same moment are both kept',
  { tabs: 2 },
  async (a, b) => {
    await openSettings(a, 'page');
    await openSettings(b, 'general');
    for (const page of [a, b]) await page.evaluate(`window.__latency=150`);
    await Promise.all([
      a.evaluate(`document.querySelector('.settings-dialog .switch').click()`),
      b.evaluate(`document.querySelectorAll('.settings-dialog .segmented button')[2].click()`),
    ]);
    await saved(a, 'preference:v1:showFavorites', `shown=>shown===false`);
    await saved(a, 'preference:v1:appearance', `theme=>theme==='night'`);
    for (const page of [a, b])
      await page.waitFor(`document.documentElement.dataset.theme==='night'`);
  },
);
check(
  'two tabs: a card clicked as another tab turns shuffle on chooses nothing by mistake',
  { tabs: 2, data: { 'preference:v1:pinnedVariant': 'grain-gradient/ripple' } },
  async (a, b) => {
    for (const page of [a, b]) await openSettings(page, 'background');
    // The other tab holds the lock first; this click still stands on what its own page shows.
    await b.evaluate(`window.__latency=300`);
    await b.evaluate(`document.querySelector('.settings-dialog .switch').click()`);
    await a.sleep(100);
    await a.evaluate(`document.querySelectorAll('.effect-card')[3].click()`);
    await saved(a, 'preference:v1:shuffle', `on=>on===true`);
    await a.sleep(400);
    assert.equal(await stored(a, 'preference:v1:effects'), null);
    assert.equal(await stored(a, 'preference:v1:activeEffect'), 'grain-gradient');
    assert.equal(await stored(a, 'preference:v1:pinnedVariant'), 'grain-gradient/ripple');
  },
);
check('failed save: closing one notice leaves the other to be read', {}, async page => {
  const notice = `document.querySelector('.error-notice')?.firstChild.data`;
  await page.evaluate(`window.__fail='preference'`);
  await page.focus('.source-pin');
  await page.press('Enter');
  await page.waitFor(notice);
  const saving = await page.evaluate(notice);
  // The preview's stand-in for the tabs API logs what it would open; here it fails.
  await page.evaluate(`console.info=()=>{throw new Error('no tab')}`);
  await page.focus(ALL);
  await page.press('Enter');
  await page.waitFor(row('工具'));
  await page.evaluate(`${row('工具')}.click()`);
  await page.waitFor(row('Chrome 设置'));
  await page.evaluate(`${row('Chrome 设置')}.click()`);
  await page.waitFor(`${notice}!==${JSON.stringify(saving)}`);
  await page.evaluate(`document.querySelector('.error-notice button').click()`);
  await page.sleep(200);
  assert.equal(await page.evaluate(notice), saving);
});
check('touch: the first-run card works by taps', { ...FRESH, touch: true }, async page => {
  await page.waitFor(`document.querySelector('.onboarding')`);
  await page.tap('.layout-option:nth-of-type(1)');
  await page.tap('.onboarding .primary-button');
  await page.waitFor(`document.querySelector('.onboarding-picks')`);
  await page.tap('.onboarding .primary-button');
  await page.waitFor(`document.querySelector('.onboarding')===null`);
  await saved(page, 'preference:v1:favoritesLayout', `layout=>layout==='dock'`);
  await saved(page, 'favorites:v2', `refs=>refs?.length>0`);
});
check('failed read: a failed save it stood in front of is shown after a retry', {}, async page => {
  const notice = `document.querySelector('.error-notice')?.firstChild.data`;
  await openSettings(page, 'page');
  await page.evaluate(`window.__fail='preference'`);
  await page.evaluate(`document.querySelector('.settings-dialog .switch').click()`);
  await page.waitFor(`document.querySelector('.settings-error')`);
  const saving = await page.evaluate(`document.querySelector('.settings-error').textContent`);
  await page.evaluate(`window.__unreadable=true`);
  await page.evaluate(
    `dispatchEvent(new StorageEvent('storage',{key:'glass-tab-preview:favorites:v2'}))`,
  );
  await page.waitFor(
    `document.querySelector('.settings-error').textContent!==${JSON.stringify(saving)}`,
  );
  await page.press('Escape');
  await page.waitFor(notice);
  await page.evaluate(`window.__unreadable=false`);
  await page.evaluate(`document.querySelector('.error-notice button').click()`);
  await page.sleep(400);
  assert.equal(await page.evaluate(notice), saving);
});
const removeFirst = `document.querySelector('.board-group-bar .icon-button').click()`;
const edit = async page => {
  await page.evaluate(`document.querySelector('.board-tools button').click()`);
  await page.waitFor(`document.querySelector('.board-group-edit .icon-button')`);
};
check(
  'two tabs: Undo does not take back what another tab did since',
  { tabs: 2, board: true },
  async (a, b) => {
    await edit(a);
    await edit(b);
    await a.evaluate(removeFirst);
    await a.waitFor(`document.querySelector('.board-toast')`);
    await b.waitFor(`document.querySelectorAll('.board-group-edit').length===2`);
    await b.evaluate(
      `[...document.querySelectorAll('.board-group-bar .icon-button')].at(-1).click()`,
    );
    await a.waitFor(`document.querySelectorAll('.board-group-edit').length===1`);
    await a.evaluate(`document.querySelector('.board-toast button').click()`);
    await a.sleep(600);
    const ids = (await stored(a, 'board:v1')).columns.flat().map(group => group.id);
    assert.ok(ids.includes('folder:work'), `the group this tab removed is not back: ${ids.join()}`);
    assert.ok(
      !ids.includes('folder:design'),
      `the group the other tab removed is back: ${ids.join()}`,
    );
  },
);
check(
  'slow storage: a second board edit stays on screen while the first is saved',
  { board: true },
  async page => {
    await edit(page);
    await page.evaluate(
      `window.__latency=400;window.__counts=[3];setInterval(()=>{const n=document.querySelectorAll('.board-group-edit').length;if(window.__counts.at(-1)!==n)window.__counts.push(n)},10)`,
    );
    await page.evaluate(removeFirst);
    await page.sleep(250);
    await page.evaluate(removeFirst);
    await page.sleep(1400);
    assert.deepEqual(await page.evaluate(`window.__counts`), [3, 2, 1]);
  },
);

// ── What an action leaves behind: focus where it was, and nothing moved under the pointer ─────
check('keyboard: Undo gives focus to the group it brings back', { board: true }, async page => {
  await edit(page);
  await page.focus('.board-group-bar .remove-button');
  await page.press('Enter');
  await page.waitFor(`document.querySelector('.board-toast button')`);
  const removed = `document.querySelectorAll('.board-group-edit').length`;
  assert.equal(await page.evaluate(removed), 2);
  await page.focus('.board-toast button');
  await page.press('Enter');
  await page.sleep(300);
  assert.equal(await page.evaluate(removed), 3);
  assert.ok(
    await page.evaluate(
      `document.activeElement===document.querySelector('.board-group-edit .drag-handle')`,
    ),
    `focus is on ${await focused(page)}`,
  );
});
check(
  'keyboard: Undo of a first board gives focus back to the proposal',
  { data: { 'preference:v1:pageLayout': 'board' } },
  async page => {
    await page.focus('.board-proposal-actions .primary-button');
    await page.press('Enter');
    await page.waitFor(`document.querySelector('.board-toast button')`);
    await page.focus('.board-toast button');
    await page.press('Enter');
    await page.sleep(300);
    assert.ok(
      await page.evaluate(`document.activeElement.closest('.board-proposal')!==null`),
      `focus is on ${await focused(page)}`,
    );
  },
);
check('failed save: an Undo that failed is offered again', { board: true }, async page => {
  await edit(page);
  await page.focus('.board-group-bar .remove-button');
  await page.press('Enter');
  await page.waitFor(`document.querySelector('.board-toast button')`);
  await page.evaluate(`window.__fail='board'`);
  await page.focus('.board-toast button');
  await page.press('Enter');
  await page.waitFor(`document.querySelector('.error-notice')`);
  await page.sleep(300);
  assert.ok(
    await page.evaluate(`document.activeElement.matches('.board-toast button')`),
    `focus is on ${await focused(page)}`,
  );
  await page.evaluate(`window.__fail=''`);
  await page.press('Enter');
  await page.sleep(300);
  assert.equal(await page.evaluate(`document.querySelectorAll('.board-group-edit').length`), 3);
});
check(
  'failed save: a first board that was not kept leaves focus on its button',
  { data: { 'preference:v1:pageLayout': 'board' } },
  async page => {
    await page.evaluate(`window.__fail='board'`);
    await page.focus('.board-proposal-actions .primary-button');
    await page.press('Enter');
    await page.waitFor(`document.querySelector('.error-notice')`);
    await page.sleep(300);
    assert.ok(
      await page.evaluate(
        `document.activeElement.matches('.board-proposal-actions .primary-button')`,
      ),
      `focus is on ${await focused(page)}`,
    );
  },
);
check('layout: the board keeps its top while it is edited', { board: true }, async page => {
  const top = () => page.evaluate(`document.querySelector('.board').offsetTop`);
  const before = await top();
  await edit(page);
  await page.sleep(300);
  assert.equal(await top(), before, 'on entering');
  for (let left = 3; left; left--) {
    await page.evaluate(removeFirst);
    await page.sleep(200);
    assert.equal(await top(), before, `with ${left - 1} groups`);
  }
});
check(
  'layout: unpinning in settings moves nothing, and can be taken back',
  { data: { 'preference:v1:pinnedVariant': 'grain-gradient/ripple' } },
  async page => {
    await openSettings(page, 'background');
    const top = () =>
      page.evaluate(`document.querySelector('.effect-grid').getBoundingClientRect().top`);
    const before = await top();
    await page.focus('.settings-banner button');
    await page.press('Enter');
    await page.sleep(300);
    assert.equal(await stored(page, 'preference:v1:pinnedVariant'), null);
    assert.equal(await top(), before);
    await page.press('Enter');
    await page.sleep(300);
    assert.equal(await stored(page, 'preference:v1:pinnedVariant'), 'grain-gradient/ripple');
    await page.evaluate(`document.querySelectorAll('.effect-card')[3].click()`);
    await page.sleep(300);
    assert.equal(await stored(page, 'preference:v1:pinnedVariant'), null);
    assert.equal(await top(), before);
  },
);
check(
  'keyboard: removing a favorite moves focus to the next, however frames fall',
  {},
  async page => {
    await openSettings(page, 'bookmarks');
    // The dialog takes focus back in a frame of its own, asked for before or after the page's.
    await page.evaluate(
      `(()=>{let batch;window.requestAnimationFrame=task=>{if(!batch){const own=batch=[];setTimeout(()=>{batch=undefined;own.reverse().forEach(each=>each(performance.now()))},16)}batch.push(task);return 0}})()`,
    );
    await page.focus('.pinned-row .remove-button');
    await page.press('Enter');
    await page.sleep(400);
    assert.equal(await focused(page), 'Remove Gmail');
  },
);

// ── Reduced transparency ─────────────────────────────────────────────────────────────────────
const REDUCED = { 'prefers-reduced-transparency': 'reduce' };
/** Alpha of the background a surface paints itself; nothing may shine through. */
const solid = async (page, selector) => {
  const found = await page.evaluate(
    `(()=>{const e=document.querySelector('${selector}');if(!e)return 'missing';const s=getComputedStyle(e),c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});c.fillStyle=s.backgroundColor;c.fillRect(0,0,1,1);const blur=s.backdropFilter;return c.getImageData(0,0,1,1).data[3]+' '+blur})()`,
  );
  assert.equal(found, '255 none', selector);
};
for (const theme of ['day', 'night'])
  check(
    `reduced transparency: every surface is solid by ${theme}`,
    { features: REDUCED, data: { 'preference:v1:appearance': theme } },
    async page => {
      await solid(page, '.bookmark-dock .dock');
      await solid(page, '.settings-zone .dock');
      await page.focus(STAR);
      await page.press('Enter');
      await page.waitFor(`document.querySelector('.favorites-tray')`);
      await solid(page, '.favorites-tray');
      await page.press('Escape');
      await page.waitFor(`document.querySelector('${ALL}')?.id`);
      await page.focus(ALL);
      await page.press('Enter');
      await page.waitFor(`document.querySelector('.bookmark-menu')`);
      await solid(page, '.bookmark-menu');
      await page.press('Escape');
      // The menu gives its button focus back a moment after it closes.
      await page.waitFor(`document.activeElement===document.querySelector('${ALL}')`);
      await page.focus('.effect-source');
      await page.sleep(500);
      await solid(page, '.source-glass');
      await page.evaluate(`window.__fail='preference'`);
      await page.focus('.source-pin');
      await page.press('Enter');
      await page.waitFor(`document.querySelector('.error-notice')`);
      await solid(page, '.error-notice');
      await openSettings(page, 'page');
      await solid(page, '.settings-dialog');
    },
  );
check(
  'reduced transparency: the first-run card is solid',
  { ...FRESH, features: REDUCED },
  async page => {
    await page.waitFor(`document.querySelector('.onboarding')`);
    await solid(page, '.onboarding');
  },
);

// ── Under the pointer ────────────────────────────────────────────────────────────────────────
const favorites = async page => (await stored(page, 'favorites:v2')).map(({ id }) => id);
/** The label of the button at a point. */
const under = (page, x, y) =>
  page.evaluate(`document.elementFromPoint(${x},${y})?.closest('button')?.ariaLabel??null`);
const press = async (page, x, y) => {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.mouse(type, x, y);
};
for (const [place, scrollTop] of [
  ['unscrolled', 0],
  ['half way', 60],
  ['at the end', 1e5],
])
  check(
    `mouse: adding favorites keeps the bookmark under the pointer, ${place}`,
    { data: { 'favorites:v2': [{ id: 'github' }] } },
    async page => {
      await openSettings(page, 'bookmarks');
      await page.evaluate(
        `document.querySelector('.bookmark-picker details details summary').click()`,
      );
      await page.sleep(100);
      await page.evaluate(`document.querySelector('.settings-content').scrollTop=${scrollTop}`);
      await page.sleep(100);
      const [x, y] = await page.evaluate(
        `(()=>{const box=document.querySelector('.settings-content').getBoundingClientRect();const b=[...document.querySelectorAll('.picker-add:not([aria-disabled])')].findLast(b=>b.getBoundingClientRect().bottom<box.bottom-90);const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
      );
      const added = (await under(page, x, y)).replace('Add ', '');
      await press(page, x, y);
      for (let look = 0; look < 6; look++) {
        assert.equal(await under(page, x, y), `Added ${added}`);
        await page.sleep(60);
      }
      assert.equal((await favorites(page)).length, 2);
      // A save that fails takes the row out again, and moves nothing either.
      await page.evaluate(`window.__fail='favorites'`);
      const next = `document.querySelector('.picker-add:not([aria-disabled])')`;
      await page.evaluate(`${next}.focus({preventScroll:true})`);
      const at = await page.evaluate(`(window.probe=${next}).getBoundingClientRect().top`);
      await page.evaluate(`probe.click()`);
      await page.waitFor(`document.querySelector('.settings-dialog [role=alert]')`);
      await page.sleep(200);
      const moved = (await page.evaluate(`probe.getBoundingClientRect().top`)) - at;
      assert.ok(Math.abs(moved) < 1, `the row moved ${moved}px`);
    },
  );
check('mouse: a section too short to scroll makes the room to', {}, async page => {
  await openSettings(page, 'bookmarks');
  await page.evaluate(
    `document.querySelectorAll('.bookmark-picker details details').forEach(e=>e.remove());document.querySelectorAll('.picker-bookmark').forEach((e,i)=>{if(i>5)e.style.display='none'})`,
  );
  const [x, y] = await page.center('.picker-add:not([aria-disabled])');
  const label = await under(page, x, y);
  await press(page, x, y);
  await page.sleep(200);
  assert.equal(await under(page, x, y), label.replace('Add ', 'Added '));
});
check('a removed favorite folds away, and Undo puts it back in its place', {}, async page => {
  await openSettings(page, 'bookmarks');
  const before = await favorites(page);
  const heights = await page.evaluate(
    `(async()=>{const list=document.querySelector('.pinned-list'),all=[list.offsetHeight];document.querySelectorAll('.pinned-row .remove-button')[1].click();for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,10));all.push(list.offsetHeight)}return all})()`,
  );
  const [full] = heights;
  assert.equal(heights.at(-1), full - 40);
  assert.ok(heights.filter(h => h < full && h > full - 40).length > 3, `jumped: ${heights}`);
  assert.equal(await page.evaluate(`document.querySelector('.pinned-leaving')`), null);
  await saved(page, 'favorites:v2', `refs=>refs.length===${before.length - 1}`);
  await page.click('.settings-toast button');
  await page.sleep(400);
  assert.deepEqual(await favorites(page), before);
  assert.equal(await focused(page), 'Reorder Gmail');
  assert.equal(await page.evaluate(`document.querySelector('.settings-toast')`), null);
  assert.equal(await page.evaluate(`document.querySelector('.pinned-list').offsetHeight`), full);
});
check('failed save: a removed favorite stays, with no Undo', {}, async page => {
  await openSettings(page, 'bookmarks');
  await page.evaluate(`window.__fail='favorites'`);
  await page.click('.pinned-row .remove-button');
  await page.waitFor(`document.querySelector('.settings-dialog [role=alert]')`);
  await page.sleep(300);
  assert.equal(await page.evaluate(`document.querySelectorAll('.pinned-row').length`), 4);
  assert.equal(
    await page.evaluate(`document.querySelector('.settings-toast,.pinned-leaving')`),
    null,
  );
});
check('failed save: an Undo that fails is offered again', {}, async page => {
  await openSettings(page, 'bookmarks');
  await page.click('.pinned-row .remove-button');
  await page.waitFor(`document.querySelector('.settings-toast')`);
  await page.evaluate(`window.__fail='favorites'`);
  await page.click('.settings-toast button');
  await page.waitFor(`document.querySelector('.settings-dialog [role=alert]')`);
  await page.waitFor(`document.querySelector('.settings-toast')`);
  assert.equal(await page.evaluate(`document.querySelectorAll('.pinned-row').length`), 3);
});
check(
  'reduced motion: a removed favorite is gone at once',
  { features: { 'prefers-reduced-motion': 'reduce' } },
  async page => {
    await openSettings(page, 'bookmarks');
    const change = await page.evaluate(
      `(()=>{const list=document.querySelector('.pinned-list'),before=list.offsetHeight;document.querySelector('.remove-button').click();return new Promise(r=>setTimeout(()=>r(list.offsetHeight-before),30))})()`,
    );
    assert.equal(change, -40);
  },
);
check(
  'mouse: along the dock only the first name waits',
  { data: { 'preference:v1:favoritesLayout': 'dock' } },
  async page => {
    const icons = await page.evaluate(
      `[...document.querySelectorAll('.dock-favorite')].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})`,
    );
    const names = () =>
      page.evaluate(
        `[...document.querySelectorAll('.dock-favorite')].map(e=>Math.round(getComputedStyle(e,'::after').opacity*100)/100)`,
      );
    await page.mouse('mouseMoved', ...icons[0]);
    await page.sleep(120);
    assert.deepEqual(await names(), [0, 0, 0, 0], 'a name flashes up under a pointer passing by');
    await page.sleep(500);
    assert.deepEqual(await names(), [1, 0, 0, 0]);
    for (const [index, name] of [
      [1, [0, 1, 0, 0]],
      [2, [0, 0, 1, 0]],
    ]) {
      await page.mouse('mouseMoved', ...icons[index]);
      assert.deepEqual(await names(), name);
    }
    await page.mouse('mouseMoved', 640, 300);
    await page.sleep(700);
    await page.mouse('mouseMoved', ...icons[3]);
    await page.sleep(120);
    assert.deepEqual(await names(), [0, 0, 0, 0], 'the wait does not come back');
  },
);
check(
  'a bookmark menu that is cut fades there, its glass does not',
  { height: 500 },
  async page => {
    await page.waitFor(`document.querySelector('${ALL}')?.id`);
    await page.click(ALL);
    await page.waitFor(`document.querySelector('.menu-scroll')`);
    const fades = () =>
      page.evaluate(
        `(()=>{const e=document.querySelector('.menu-scroll'),s=getComputedStyle(e);return [s.getPropertyValue('--fade-top'),s.getPropertyValue('--fade-bottom'),e.scrollHeight>e.clientHeight,getComputedStyle(e.parentElement).maskImage]})()`,
      );
    await page.sleep(500);
    assert.deepEqual(await fades(), ['0px', '28px', true, 'none']);
    await page.evaluate(`document.querySelector('.menu-scroll').scrollTop=1e5`);
    await page.sleep(100);
    assert.deepEqual(await fades(), ['28px', '0px', true, 'none']);
    await page.evaluate(`document.querySelector('.menu-scroll').scrollTop=0`);
    for (let step = 0; step < 8; step++) {
      await page.press('ArrowDown');
      await page.sleep(40);
      const inside = await page.evaluate(
        `(()=>{const row=document.activeElement.getBoundingClientRect(),e=document.querySelector('.menu-scroll'),box=e.getBoundingClientRect(),end=e.scrollTop+e.clientHeight>=e.scrollHeight-1;return row.top>=box.top&&row.bottom<=box.bottom-(end?0:27)})()`,
      );
      assert.ok(inside, `row ${step + 1} is under the fade`);
    }
  },
);
check('a name shows in full on hover only while it is cut', {}, async page => {
  await openSettings(page, 'bookmarks');
  const second = '.pinned-row:nth-child(2)';
  const title = () => page.evaluate(`document.querySelector('${second}').getAttribute('title')`);
  const away = () => page.mouse('mouseMoved', 2, 2);
  await page.mouse('mouseMoved', ...(await page.center(second)));
  assert.equal(await title(), null);
  await away();
  await page.evaluate(`document.querySelector('${second} .truncate').style.maxWidth='20px'`);
  await page.mouse('mouseMoved', ...(await page.center(second)));
  assert.equal(await title(), 'Gmail');
  await away();
  await page.evaluate(`document.querySelector('${second} .truncate').style.maxWidth=''`);
  await page.mouse('mouseMoved', ...(await page.center(second)));
  assert.equal(await title(), null);
});

const wanted = process.argv.slice(2);
const chosen = checks.filter(
  ({ name }) => !wanted.length || wanted.some(part => name.includes(part)),
);
if (!chosen.length) throw new Error(`No check has ${wanted.join(' or ')} in its name`);
/** Tabs open at the same time in each browser; a check that needs two waits for two. */
const PAGES = 3;
/** No check takes nearly this long; one that hangs fails instead of holding up the rest. */
const LIMIT_MS = 30_000;
const failures = [];
async function runCheck(browser, { name, options, run }) {
  const context = await browser.context();
  const data = {
    ...SETTLED,
    'favorites:v2': ['github', 'gmail', 'youtube', 'zhihu'].map(id => ({ id })),
    ...options.data,
  };
  if (options.board)
    Object.assign(data, { 'preference:v1:pageLayout': 'board', 'board:v1': { columns: [GROUPS] } });
  for (const [key, value] of Object.entries(data)) if (value === null) delete data[key];
  try {
    const pages = [];
    const work = async () => {
      for (let index = 0; index < (options.tabs ?? 1); index++) {
        const page = await context.tab(PAGE, {
          init: [init(data)],
          width: 1280,
          height: options.height ?? 800,
          touch: options.touch,
          features: options.features,
        });
        await page.waitFor(`document.querySelector('.bookmark-dock,.board-zone,.onboarding')`);
        await page.sleep(300);
        pages.push(page);
      }
      await run(...pages);
    };
    let timer;
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Not done after ${LIMIT_MS / 1000} s`)), LIMIT_MS);
    });
    await Promise.race([work(), limit]).finally(() => clearTimeout(timer));
    console.log(`ok    ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(
      `FAIL  ${name}\n      ${error.message.split('\n').filter(Boolean).slice(0, 5).join(' ')}`,
    );
  } finally {
    // A page that hangs may never close; its browser does.
    await Promise.race([context.close().catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
  }
}
async function runAll(queue, name) {
  const browser = await openBrowser(name);
  try {
    // A few at a time: each has a storage of its own, and the waits add up otherwise.
    let free = PAGES;
    const running = new Set();
    while (queue.length) {
      const tabs = queue[0].options.tabs ?? 1;
      if (tabs > free) {
        await Promise.race(running);
        continue;
      }
      free -= tabs;
      const done = runCheck(browser, queue.shift()).finally(() => {
        free += tabs;
        running.delete(done);
      });
      running.add(done);
    }
    await Promise.all(running);
  } finally {
    await browser.close();
  }
}
// Two browsers: one without a window hangs for good after it has closed some forty pages.
await Promise.all(
  [0, 1].map(half =>
    runAll(
      chosen.filter((_, index) => index % 2 === half),
      `glass-conditions-${half}`,
    ),
  ),
);
console.log(`${chosen.length - failures.length}/${chosen.length} conditions hold`);
if (failures.length) process.exitCode = 1;
