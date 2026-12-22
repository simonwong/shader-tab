import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { browserSession, fromRoot } from './lib/browser.mjs';
import { loadVariants } from './lib/variants.mjs';

/*
 * GPU time of one frame for every background variant, in milliseconds.
 *
 * Each driver is mounted on its own at the density the page gives it and draws
 * frames back to back; reading one pixel after every frame makes the CPU wait
 * until the GPU has finished it. The same loop over a canvas that only clears
 * is the cost of the wait itself and is subtracted. Variants are visited in
 * ROUNDS passes and the fastest round is reported: anything else running on the
 * machine, or a GPU still raising its clock, only ever makes a round slower.
 *
 * Usage: node scripts/measure-shaders.mjs [--theme day|night] [--save name] [--compare name]
 *   [effect or effect/variant ...]
 * Results go to artifacts/performance/shaders-<name>.json (default "latest").
 * Needs `pnpm dev` on port 4317 and a real GPU; numbers only compare on one machine.
 */
/** Drawing time before measuring, so the GPU has raised its clock, and while measuring. */
const WARMUP_MS = 80;
const SAMPLE_MS = 100;
const ROUNDS = 3;
const WIDTH = 1440,
  HEIGHT = 900;

const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? fallback : argv.splice(index, 2)[1];
};
const theme = option('theme', 'day');
const save = option('save', 'latest');
const compare = option('compare');
const file = name => fromRoot(`artifacts/performance/shaders-${name}.json`);

const { variantIds } = await loadVariants();
const cases = Object.entries(variantIds)
  .flatMap(([effect, ids]) => ids.map(variant => ({ effect, variant })))
  .filter(
    ({ effect, variant }) =>
      !argv.length || argv.includes(effect) || argv.includes(`${effect}/${variant}`),
  );

const { run, evaluate, close } = browserSession('glass-shaders', { timeout: 120_000 });
const round = value => Math.round(value * 100) / 100;

try {
  // A static page of the same origin: no other WebGL context competes for the GPU.
  // The scale factor is a launch flag: with an emulated one, Paper sees 1x device pixels.
  run('--args', '--force-device-scale-factor=2', 'open', 'http://localhost:4317/privacy.html');
  const renderer = evaluate(`(async () => {
    const { EFFECT_VARIANTS } = await import('/src/effects/variants.ts');
    const { pixelDensity } = await import('/src/effects/drivers/surface.ts');
    document.body.replaceChildren();
    const host = document.body.appendChild(document.createElement('div'));
    host.style.cssText = 'position:fixed;top:0;left:0;width:${WIDTH}px;height:${HEIGHT}px';
    const pixel = new Uint8Array(4);
    /** Mean milliseconds from submitting a frame to the GPU having finished it. */
    const time = (gl, draw) => {
      let index = 0;
      const run = ms => {
        const start = performance.now();
        let frames = 0,
          elapsed = 0;
        while (elapsed < ms) {
          draw(index++);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          frames++;
          elapsed = performance.now() - start;
        }
        return elapsed / frames;
      };
      run(${WARMUP_MS});
      return run(${SAMPLE_MS});
    };
    window.__measure = async (effect, id) => {
      const variant = EFFECT_VARIANTS[effect].find(item => item.id === id);
      const createDriver = await variant.load();
      const began = performance.now();
      const driver = await createDriver(host, { effect, theme: '${theme}', variant: id });
      const density = pixelDensity(${WIDTH}, ${HEIGHT}, variant.density);
      driver.resize(${WIDTH}, ${HEIGHT}, density);
      const { canvas } = driver;
      // Paper sizes its canvas from a ResizeObserver, one frame later.
      while (canvas.width < ${WIDTH} / 2) await new Promise(requestAnimationFrame);
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
      const still = { x: 0, y: 0 };
      driver.render(3, 0.05, still);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const firstFrame = performance.now() - began;
      const frame = time(gl, index => driver.render(3 + index * 0.05, 0.05, still));
      const wait = time(gl, () => { gl.clear(gl.COLOR_BUFFER_BIT); });
      const size = [canvas.width, canvas.height];
      driver.dispose();
      return { frame: frame - wait, firstFrame, size };
    };
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  })()`);
  console.log(renderer);
  if (/swiftshader|llvmpipe|software/i.test(renderer))
    throw new Error('This browser renders on the CPU; the numbers would mean nothing');

  const samples = new Map(cases.map(item => [item, []]));
  for (let index = 0; index < ROUNDS; index++)
    for (const item of cases)
      samples
        .get(item)
        .push(
          evaluate(
            `window.__measure(${JSON.stringify(item.effect)}, ${JSON.stringify(item.variant)})`,
          ),
        );
  const results = Object.fromEntries(
    [...samples].map(([{ effect, variant }, rounds]) => [
      `${effect}/${variant}`,
      {
        frameMs: round(Math.min(...rounds.map(sample => sample.frame))),
        firstFrameMs: round(Math.min(...rounds.map(sample => sample.firstFrame))),
        size: rounds[0].size,
      },
    ]),
  );
  const baseline = compare && JSON.parse(await readFile(file(compare), 'utf8'));
  if (baseline && (baseline.theme !== theme || baseline.renderer !== renderer))
    throw new Error(
      `"${compare}" was measured in the ${baseline.theme} theme on ${baseline.renderer}; it does not compare with this run`,
    );
  const before = baseline?.results;
  for (const [key, { frameMs, firstFrameMs, size }] of Object.entries(results)) {
    const old = before?.[key]?.frameMs;
    const change = old ? `  was ${old} (${Math.round((frameMs / old - 1) * 100)}%)` : '';
    console.log(
      `${key.padEnd(36)} ${frameMs.toFixed(2).padStart(6)} ms  first ${firstFrameMs.toFixed(0).padStart(4)} ms  ${size.join('x')}${change}`,
    );
  }
  await mkdir(fromRoot('artifacts/performance'), { recursive: true });
  await writeFile(
    file(save),
    JSON.stringify({ date: new Date().toISOString(), theme, renderer, results }, null, 2),
  );
} finally {
  close();
}
