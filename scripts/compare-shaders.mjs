import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { browserSession, fromRoot } from './lib/browser.mjs';
import { loadVariants } from './lib/variants.mjs';

/*
 * Draws background variants with the shaders of an earlier commit and with the
 * working copy, and compares the frames pixel by pixel: three moments per
 * variant, pointer off centre, at the density the page gives them.
 *
 * Usage: node scripts/compare-shaders.mjs [--against ref] [--theme day|night]
 *   [--scale 2] [--allow 0] [effect or effect/variant ...]
 * Prints the largest and the mean difference per variant, in steps of 1/255, and
 * fails when one is over --allow. Needs `pnpm dev` on port 4317. The earlier
 * source is unpacked under node_modules/, which the dev server serves but does not
 * watch: new files anywhere else reload every page open on it.
 */
const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? fallback : argv.splice(index, 2)[1];
};
const against = option('against', 'HEAD');
const theme = option('theme', 'day');
const scale = option('scale', '2');
const allow = Number(option('allow', '0'));
if (!(allow >= 0)) throw new Error('--allow takes a number of steps, 0 to 255');
const WIDTH = 1440,
  HEIGHT = 900;

const { variantIds } = await loadVariants();
const cases = Object.entries(variantIds)
  .flatMap(([effect, ids]) => ids.map(id => [effect, id]))
  .filter(
    ([effect, id]) => !argv.length || argv.includes(effect) || argv.includes(`${effect}/${id}`),
  );

if (!cases.length) throw new Error(`No background variant is called ${argv.join(' or ')}`);

const folder = `node_modules/.cache/compare-shaders-${process.pid}`;
await mkdir(fromRoot(folder), { recursive: true });
const { run, evaluate, close } = browserSession('glass-compare', {
  timeout: 120_000,
});
try {
  const archive = execFileSync('git', ['archive', against, 'src/effects', 'src/assets'], {
    cwd: fromRoot('.'),
    maxBuffer: 1 << 30,
  });
  execFileSync('tar', ['-x', '-C', fromRoot(folder)], { input: archive });
  // A launch flag: with an emulated scale factor, Paper sees 1x device pixels.
  run(
    '--args',
    `--force-device-scale-factor=${scale}`,
    'open',
    'http://localhost:4317/privacy.html',
  );
  evaluate(`(async () => {
    const load = async base => ({
      variants: (await import(base + 'effects/variants.ts')).EFFECT_VARIANTS,
      density: (await import(base + 'effects/drivers/surface.ts')).pixelDensity,
    });
    const sources = [await load('/${folder}/src/'), await load('/src/')];
    document.body.replaceChildren();
    const shoot = async ({ variants, density }, effect, id) => {
      const host = document.body.appendChild(document.createElement('div'));
      host.style.cssText = 'position:fixed;top:0;left:0;width:${WIDTH}px;height:${HEIGHT}px';
      const variant = variants[effect].find(item => item.id === id);
      const createDriver = await variant.load();
      const driver = await createDriver(host, { effect, theme: '${theme}', variant: id });
      const drawn = density(${WIDTH}, ${HEIGHT}, variant.density);
      driver.resize(${WIDTH}, ${HEIGHT}, drawn);
      // Paper sizes its canvas from a ResizeObserver, one frame later.
      while (driver.canvas.width < ${WIDTH} * drawn * 0.9) await new Promise(requestAnimationFrame);
      const { width, height } = driver.canvas;
      const context = new OffscreenCanvas(width, height).getContext('2d', {
        willReadFrequently: true,
      });
      const frames = [1, 3.3, 20.7].map(seconds => {
        driver.render(seconds, 0.05, { x: 0.2, y: -0.1 });
        context.drawImage(driver.canvas, 0, 0);
        return context.getImageData(0, 0, width, height).data;
      });
      driver.dispose();
      host.remove();
      return { width, height, frames };
    };
    window.__compare = async (effect, id) => {
      const before = await shoot(sources[0], effect, id);
      const after = await shoot(sources[1], effect, id);
      if (before.width !== after.width || before.height !== after.height)
        return { size: [before, after].map(item => item.width + 'x' + item.height).join(' and ') };
      const counts = new Array(256).fill(0);
      before.frames.forEach((old, index) => {
        const now = after.frames[index];
        for (let i = 0; i < old.length; i += 4)
          counts[
            Math.max(
              Math.abs(old[i] - now[i]),
              Math.abs(old[i + 1] - now[i + 1]),
              Math.abs(old[i + 2] - now[i + 2]),
            )
          ]++;
      });
      return { counts };
    };
  })()`);
  let failed = 0;
  for (const [effect, id] of cases) {
    const { size, counts } = evaluate(`window.__compare('${effect}', '${id}')`);
    const name = `${effect}/${id}`.padEnd(36);
    if (size) {
      console.log(`${name} drawn at ${size}: cannot compare`);
      failed++;
      continue;
    }
    const total = counts.reduce((sum, count) => sum + count);
    const max = counts.findLastIndex(count => count);
    const mean = counts.reduce((sum, count, step) => sum + count * step, 0) / total;
    const changed = ((1 - counts[0] / total) * 100).toFixed(2);
    if (max > allow) failed++;
    console.log(
      `${name} max ${String(max).padStart(3)}  mean ${mean.toFixed(3)}  pixels changed ${changed}%${max > allow ? '  over' : ''}`,
    );
  }
  if (failed) {
    console.error(`${failed} of ${cases.length} variants differ by more than ${allow}/255`);
    process.exitCode = 1;
  }
} finally {
  close();
  await rm(fromRoot(folder), { recursive: true, force: true });
}
