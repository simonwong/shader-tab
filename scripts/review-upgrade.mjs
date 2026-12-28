import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { browserSession, removeDir, root as project, tempDir } from './lib/browser.mjs';
// Usage: node scripts/review-upgrade.mjs [previous version]; both ZIPs must exist in .output/.
const previous = process.argv[2] ?? '0.8.0';
const current = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8')).version;
const temp = await tempDir('shader-upgrade');
const extension = join(temp, 'extension'),
  profile = join(temp, 'profile');
mkdirSync(extension);
// The upgraded extension opens in a fresh session, as after a browser restart.
const first = browserSession('shader-upgrade'),
  updated = browserSession('shader-upgrade-updated');
let browser = first;
const run = (...args) => browser.run(...args);
const evaluate = code => browser.evaluate(code);
try {
  execFileSync('unzip', [
    '-q',
    join(project, `.output/shader-tab-${previous}-chrome.zip`),
    '-d',
    extension,
  ]);
  run('--profile', profile, '--extension', extension, 'open', 'chrome://newtab');
  run('wait', '--fn', "document.querySelector('main')?.dataset.mode==='extension'");
  const before = evaluate(
    `(async()=>{const b=await chrome.bookmarks.create({parentId:'1',title:'Upgrade persistence fixture',url:'https://example.invalid/upgrade'});await chrome.storage.local.set({'favorites:v2':[b.id],'preference:v1:appearance':'night'});return {id:chrome.runtime.id,version:chrome.runtime.getManifest().version,favorite:b.id};})()`,
  );
  execFileSync('unzip', [
    '-oq',
    join(project, `.output/shader-tab-${current}-chrome.zip`),
    '-d',
    extension,
  ]);
  first.close();
  browser = updated;
  run('--profile', profile, '--extension', extension, 'open', 'chrome://newtab');
  run(
    'wait',
    '--fn',
    `typeof chrome!=='undefined'&&chrome.runtime?.id&&chrome.runtime.getManifest().version==='${current}'&&document.querySelector('main')?.dataset.mode==='extension'`,
  );
  const after = evaluate(
    `(async()=>({id:chrome.runtime.id,version:chrome.runtime.getManifest().version,storage:await chrome.storage.local.get(['favorites:v2','preference:v1:appearance'])}))()`,
  );
  assert.equal(before.version, previous);
  assert.equal(after.id, before.id);
  assert.deepEqual(after.storage['favorites:v2'], [before.favorite]);
  assert.equal(after.storage['preference:v1:appearance'], 'night');
  run('press', 'Tab');
  run('hover', '[aria-controls="favorites-tray"]');
  run(
    'wait',
    '--fn',
    "document.querySelector('.favorites-tray a .truncate')?.textContent==='Upgrade persistence fixture'",
  );
  writeFileSync(
    join(project, `artifacts/upgrade-${previous}-to-${current}.json`),
    JSON.stringify({ before, after, renderedFavorite: true }, null, 2),
  );
  console.log(
    'Same-directory extension upgrade with browser restart retained extension ID, favorites, theme and rendered favorite.',
  );
} finally {
  browser.close();
  await removeDir(temp);
}
