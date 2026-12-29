import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { browserSession, removeDir, root, tempDir } from './lib/browser.mjs';
// Usage: node scripts/measure-performance.mjs [output name, default "latest"]
const outputName = process.argv[2] ?? 'latest';
const COLD_LOADS = 5;
const median = values => {
  const sorted = values.filter(value => value !== null).toSorted((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};
const fcp = entry =>
  entry.paints.find(paint => paint.name === 'first-contentful-paint')?.start ?? null;
const profile = await tempDir('glass-tab-performance');
const { run, evaluate, close } = browserSession('glass-performance');
/*
 * While the Mac's display sleeps, Chrome with an extension runs at one rAF a
 * second as soon as a page has had a CSS animation, and every sample would
 * measure that. Wait until frames flow at 40+ per second, in case it is
 * passing, and say what to do when it is not. Returns the milliseconds waited.
 */
const framesFlowing = () => {
  const start = Date.now();
  while (Date.now() - start < 15_000) {
    const frames = evaluate(`(async()=>{
      let frames=0,counting=true;
      const tick=()=>{frames++;if(counting)requestAnimationFrame(tick)};
      requestAnimationFrame(tick);
      await new Promise(r=>setTimeout(r,250));
      counting=false;
      return frames;
    })()`);
    if (frames >= 10) return Math.max(0, Date.now() - start - 400);
  }
  throw new Error('Chrome is held at 1 fps: is the display asleep? Wake it and run this again.');
};
const sampleOnce = ms => {
  const waitedMs = framesFlowing();
  if (waitedMs > 300) console.log(`  (waited ${waitedMs} ms for the browser to deliver frames)`);
  return {
    ...evaluate(
      `(async()=>{window.__glassProbe.reset();const start=performance.now();await new Promise(r=>setTimeout(r,${ms}));return {...window.__glassProbe.read(),seconds:(performance.now()-start)/1000,hidden:document.hidden}})()`,
    ),
    waitedMs,
  };
};
/*
 * The browser can start holding frames back in the middle of a sample too.
 * Take that one again: the page asks for 40 frames a second or more here.
 */
const sample = ms => {
  let result;
  for (let attempt = 0; attempt < 4; attempt++) {
    result = sampleOnce(ms);
    if (result.raf >= result.seconds * 20) return result;
    console.log('  (the browser held frames back during the sample; sampling again)');
  }
  throw new Error(
    `The browser held frames back in every sample: ${result.raf} frames and ${result.draws} draws in ${result.seconds.toFixed(1)} s.`,
  );
};
// A late timer (main thread busy opening a panel) lengthens the window, so bound draws by its real length.
const withinRate = (result, fps) => result.draws > 0 && result.draws <= result.seconds * fps + 2;
let extensionUrl;
try {
  run(
    '--profile',
    profile,
    '--args',
    '--force-device-scale-factor=2',
    '--extension',
    `${root}.output/chrome-mv3`,
    'open',
    '--init-script',
    `${root}scripts/performance-probe.js`,
    'about:blank',
  );
  run('set', 'viewport', '1440', '900', '2');
  run('open', 'chrome://newtab');
  extensionUrl = evaluate('location.href');
  evaluate(`(async()=>{
    const folder=await chrome.bookmarks.create({parentId:'1',title:'Glass Tab Performance Fixture'});
    const ids=[];
    for(let i=0;i<6;i++) ids.push((await chrome.bookmarks.create({parentId:folder.id,title:'Example '+i,url:'https://example.com/'+i})).id);
    await chrome.storage.local.set({'favorites:v2':ids,'preference:v1:appearance':'day','preference:v1:shuffle':false,'preference:v1:activeEffect':'dithering','preference:v1:language':'zh-CN'});
    return folder.id;
  })()`);
  run('press', 'Control+,');
  run('wait', '--fn', 'document.querySelector("[role=dialog]") !== null');
  // Clicked in the page: turning one off can move the rows under it, and a click by position would miss.
  const saved = 'document.querySelector("[role=dialog]").ariaBusy !== "true"';
  evaluate(`document.querySelector('[data-section="page"]').click()`);
  run('wait', '--fn', 'document.querySelector("[role=switch][aria-label=常用书签]") !== null');
  evaluate('document.querySelector("[role=switch][aria-label=常用书签]").click()');
  run(
    'wait',
    '--fn',
    `document.querySelector('[role=switch][aria-label=常用书签]').ariaChecked === 'false' && ${saved}`,
  );
  evaluate('document.querySelector("[role=switch][aria-label=全部书签]").click()');
  run(
    'wait',
    '--fn',
    `document.querySelector('[role=switch][aria-label=全部书签]').ariaChecked === 'false' && ${saved}`,
  );
  run('press', 'Escape');
  run('wait', '--fn', 'document.querySelector("[aria-label=书签导航]") === null');
  const navigationPreferences = evaluate(
    "chrome.storage.local.get(['preference:v1:showFavorites','preference:v1:showBookmarks'])",
  );
  assert.deepEqual(navigationPreferences, {
    'preference:v1:showFavorites': false,
    'preference:v1:showBookmarks': false,
  });
  run('open', extensionUrl);
  run(
    'wait',
    '--fn',
    'document.querySelector("[aria-label=书签导航]") === null && document.querySelector("button[aria-label=设置]") !== null',
  );
  evaluate(
    "chrome.storage.local.set({'preference:v1:showFavorites':true,'preference:v1:showBookmarks':true})",
  );
  run('wait', '--fn', 'document.querySelectorAll("[aria-label=书签导航] button").length === 2');
  run('set', 'offline', 'on');
  run('open', extensionUrl);
  run('wait', '--fn', 'document.querySelector(".ambient-background")?.dataset.renderer === "live"');
  run('wait', '--fn', 'performance.getEntriesByType("paint").length > 0');
  const startups = [];
  for (let i = 0; i < COLD_LOADS; i++) {
    run('open', extensionUrl);
    run(
      'wait',
      '--fn',
      'document.querySelector(".ambient-background")?.dataset.renderer === "live" && window.__glassProbe.startup().readyMs !== null',
    );
    run('wait', '1000');
    startups.push(evaluate('window.__glassProbe.startup()'));
  }
  const startup = {
    loads: startups.length,
    medianStartMs: median(startups.map(entry => entry.startMs)),
    medianReadyMs: median(startups.map(entry => entry.readyMs)),
    medianFcpMs: median(startups.map(fcp)),
    medianLongTaskMs: median(startups.map(entry => entry.longTaskMs)),
    runs: startups,
  };
  console.log(
    `startup: ambient ready ${Math.round(startup.medianReadyMs)} ms, FCP ${Math.round(startup.medianFcpMs)} ms, long tasks ${Math.round(startup.medianLongTaskMs)} ms (median of ${startups.length})`,
  );
  const effects = [];
  for (const theme of ['day', 'night'])
    for (const id of [
      'grain-gradient',
      'shader-gradient',
      'dithering',
      'fluted-glass',
      'pixel-blast',
      'data-pixel-arc',
      'mesh-gradient',
      'warp',
      'simplex-noise',
      'perlin-noise',
      'neuro-noise',
      'dot-orbit',
      'smoke-ring',
      'god-rays',
      'water',
      'gradient-ribbon',
      'glass-gradient',
    ]) {
      evaluate(
        `chrome.storage.local.set({'preference:v1:appearance':${JSON.stringify(theme)},'preference:v1:activeEffect':${JSON.stringify(id)}})`,
      );
      run(
        'wait',
        '--fn',
        `document.querySelector('main').dataset.effect === '${id}' && document.documentElement.dataset.theme === '${theme}'`,
      );
      run(
        'wait',
        '--fn',
        'document.querySelector(".ambient-background").dataset.transitioning === "false"',
      );
      const result = sample(2000);
      assert.ok(result.draws > 0 && result.draws <= 42);
      effects.push({ id, theme, ...result });
      console.log(
        `${id}/${theme}: ${result.draws} draw passes, ${result.raf} rAF / 2s, buffer ${result.buffer}`,
      );
    }
  evaluate(
    "chrome.storage.local.set({'preference:v1:appearance':'day','preference:v1:activeEffect':'dithering'})",
  );
  run('wait', '--fn', 'document.documentElement.dataset.theme === "day"');
  run(
    'wait',
    '--fn',
    'document.querySelector(".ambient-background").dataset.transitioning === "false"',
  );
  const idle = sample(10_000);
  // The frame loop is pure rAF (one callback per vsync), so only draw passes are bounded.
  assert.equal(idle.hidden, false);
  console.log(`idle: ${idle.draws} draws / 10s`);
  assert.ok(withinRate(idle, 20), JSON.stringify(idle.seconds));
  assert.ok(Math.max(...idle.buffer) <= 2560);
  assert.ok(idle.buffer[0] * idle.buffer[1] <= 4_000_000);
  run('mouse', 'move', '720', '820');
  run('find', 'role', 'button', 'hover', '--name', '全部书签', '--exact');
  run('wait', '--fn', 'document.querySelector(".bookmark-menu") !== null');
  const glass = sample(5000);
  // Open dock panels keep the base 20 fps (the glass blur re-filters every drawn frame).
  console.log(
    `dock panel open: ${glass.draws} draws, ${glass.raf} rAF / ${glass.seconds.toFixed(2)}s`,
  );
  assert.ok(withinRate(glass, 20), JSON.stringify(glass.seconds));
  assert.equal(evaluate('document.querySelectorAll("canvas").length'), 1);
  run('mouse', 'move', '720', '300');
  run('press', 'Control+,');
  run('wait', '--fn', 'document.querySelector("[role=dialog]") !== null');
  run('wait', '1000');
  const settings = sample(5000);
  // The settings dialog covers the background with a blurred panel: 10 fps.
  console.log(
    `settings dialog: ${settings.draws} draws, ${settings.raf} rAF / ${settings.seconds.toFixed(2)}s`,
  );
  assert.ok(withinRate(settings, 10), JSON.stringify(settings.seconds));
  framesFlowing();
  run('press', 'Escape');
  run('wait', '--fn', 'document.querySelector("[role=dialog]") === null');
  evaluate(
    `window.__hiddenSamples=[];for(const ms of [1500,12000,32000]) setTimeout(()=>window.__hiddenSamples.push({at:ms,hidden:document.hidden,...window.__glassProbe.read()}),ms);`,
  );
  run('tab', 'new', 'about:blank');
  await new Promise(resolve => setTimeout(resolve, 33500));
  run('tab', 't1');
  const hidden = evaluate('window.__hiddenSamples');
  assert.equal(hidden.length, 3);
  assert.ok(hidden.every(x => x.hidden));
  // Hidden tabs release their WebGL context after 10 s.
  assert.equal(hidden[0].draws, hidden[2].draws);
  assert.notEqual(hidden[0].buffer, null);
  assert.equal(hidden[1].buffer, null);
  console.log(
    `hidden: buffer at 1.5s ${hidden[0].buffer}, 12s ${hidden[1].buffer}, 32s ${hidden[2].buffer}`,
  );
  run('wait', '--fn', 'document.querySelector(".ambient-background")?.dataset.renderer === "live"');
  run('press', 'Control+,');
  run('wait', '--fn', 'document.querySelector("[role=dialog]") !== null');
  run('press', 'Escape');
  assert.equal(evaluate('document.querySelector("main").inert'), false);
  const errors = run('errors').errors;
  assert.equal(errors.length, 0);
  await mkdir(`${root}artifacts/performance`, { recursive: true });
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  }).trim();
  await writeFile(
    `${root}artifacts/performance/${outputName}.json`,
    JSON.stringify(
      {
        date: new Date().toISOString(),
        commit,
        viewport: [1440, 900],
        dpr: 2,
        offline: true,
        navigationPreferences,
        visibilityPersisted: true,
        effect: 'dithering/day',
        startup,
        effects,
        idle,
        glass,
        settings,
        hidden,
        errors,
      },
      null,
      2,
    ),
  );
  console.log(
    `Performance checks passed: idle ${idle.draws}/10s, glass ${glass.draws}/5s, settings ${settings.draws}/5s, hidden draws unchanged, context released, errors 0.`,
  );
} finally {
  close();
  await removeDir(profile);
}
