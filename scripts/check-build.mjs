import assert from 'node:assert/strict';
import { readFile, access, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadVariants } from './lib/variants.mjs';

const root = new URL('../.output/chrome-mv3/', import.meta.url);
/*
 * First-screen JS is the entry plus the chunks it imports statically, which
 * newtab.html preloads. What may be in it is a list, not a size: these packages
 * and any source file outside the lazy ones. Adding to either list is a decision
 * to make every new tab load more. The size only backs this up, for growth
 * inside what is allowed; it was 265 KB when it was set.
 */
const FIRST_SCREEN_PACKAGES = [
  '@hugeicons/core-free-icons',
  '@hugeicons/react',
  'react',
  'react-dom',
  'scheduler',
];
const LAZY_SOURCES = [
  /^src\/features\/(settings|onboarding)\//,
  /^src\/features\/board\/(?!model\.ts$)/,
  /^src\/features\/navigation\/BookmarkMenu/,
  /^src\/effects\/(drivers|vendor)\//,
  /^src\/components\/(glass-motion\.ts|UndoToast\.tsx)$/,
  /^src\/i18n\/(?!(core|en)\.ts$|react\.tsx$)/,
];
const FIRST_SCREEN_LIMIT = 300_000;
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.default_locale, 'en');
assert.equal(manifest.name, '__MSG_extensionName__');
assert.equal(manifest.description, '__MSG_extensionDescription__');
const locales = ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'fr', 'de', 'es', 'pt-BR', 'ru', 'pl', 'tr'];
for (const locale of locales) {
  const catalog = JSON.parse(
    await readFile(new URL(`_locales/${locale.replace('-', '_')}/messages.json`, root), 'utf8'),
  );
  assert.equal(catalog.extensionName.message, 'Shader Tab');
  assert.ok(
    catalog.extensionDescription.message.length > 10 &&
      catalog.extensionDescription.message.length <= 132,
  );
}
for (const size of [16, 32, 48, 128]) {
  assert.equal(manifest.icons?.[size], `icon/${size}.png`);
  const png = await readFile(new URL(manifest.icons[size], root));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), size, 'Icon width must match manifest');
  assert.equal(png.readUInt32BE(20), size, 'Icon height must match manifest');
  assert.equal(png[25], 6, 'Icons must retain RGBA transparency');
}
assert.deepEqual(manifest.permissions.toSorted(), ['bookmarks', 'favicon', 'storage']);
assert.equal(manifest.chrome_url_overrides.newtab, 'newtab.html');
assert.equal(manifest.host_permissions, undefined);
assert.equal(manifest.background, undefined);
assert.equal(manifest.content_scripts, undefined);
assert.equal(
  manifest.content_security_policy.extension_pages,
  "script-src 'self'; object-src 'self'; connect-src 'self'; img-src 'self' data: blob:",
);
assert.equal(manifest.minimum_chrome_version, '111');
await access(new URL(manifest.chrome_url_overrides.newtab, root));
const newtabHtml = await readFile(new URL(manifest.chrome_url_overrides.newtab, root), 'utf8');
assert.ok(newtabHtml.includes('sizes="16x16"') && newtabHtml.includes('/icon/16.png'));
assert.ok(newtabHtml.includes('sizes="32x32"') && newtabHtml.includes('/icon/32.png'));
for (const file of await readdir(root, { recursive: true })) {
  if (!file.endsWith('.js')) continue;
  const code = await readFile(new URL(file, root), 'utf8');
  assert.ok(
    !code.includes('glass-tab-preview:'),
    'Production bundle must not contain demo storage',
  );
}
const chunks = await readdir(new URL('chunks/', root));
const entry = chunks.find(file => file.startsWith('newtab-'));
const settings = chunks.find(file => file.startsWith('SettingsDialog-'));
const bookmarkMenu = chunks.find(file => file.startsWith('BookmarkMenu-'));
const onboarding = chunks.find(file => file.startsWith('Onboarding-'));
const board = chunks.find(file => file.startsWith('Board-'));
const glassMotion = chunks.find(file => file.startsWith('glass-motion-'));
assert.ok(entry && settings, 'Settings must remain a separate lazy chunk');
assert.ok(bookmarkMenu, 'The bookmark menu must remain a separate lazy chunk');
assert.ok(onboarding, 'Onboarding must remain a separate lazy chunk');
assert.ok(board, 'The navigation page must remain a separate lazy chunk');
assert.ok(glassMotion, 'The glass motion must remain a separate lazy chunk');
const entryCode = await readFile(new URL(`chunks/${entry}`, root));
const firstScreen = [...newtabHtml.matchAll(/(?:src|href)="\/(chunks\/[^"]+\.js)"/g)].map(
  match => match[1],
);
assert.ok(firstScreen.includes(`chunks/${entry}`), 'newtab.html must load the entry chunk');
const firstScreenBytes = (
  await Promise.all(firstScreen.map(file => stat(new URL(file, root))))
).reduce((sum, file) => sum + file.size, 0);
const contents = JSON.parse(await readFile(new URL('../first-screen.json', root), 'utf8'));
assert.deepEqual(
  contents.files.toSorted(),
  firstScreen.toSorted(),
  '.output/first-screen.json is from another build; run `pnpm build`',
);
assert.deepEqual(
  contents.packages.filter(name => !FIRST_SCREEN_PACKAGES.includes(name)),
  [],
  'These packages must not load with the first screen; import what uses them dynamically',
);
assert.deepEqual(
  contents.sources.filter(file => LAZY_SOURCES.some(lazy => lazy.test(file))),
  [],
  'These source files must load through dynamic import, not with the first screen',
);
assert.ok(
  firstScreenBytes < FIRST_SCREEN_LIMIT,
  `First-screen JS (${firstScreen.length} files, ${firstScreenBytes} B) exceeds ${FIRST_SCREEN_LIMIT / 1000} KB`,
);
const lazyImport = chunk =>
  ['"', "'", '`'].some(quote =>
    entryCode.toString().includes(`import(${quote}./${chunk}${quote})`),
  );
assert.ok(lazyImport(settings), 'Settings must load through dynamic import');
assert.ok(lazyImport(bookmarkMenu), 'The bookmark menu must load through dynamic import');
assert.ok(lazyImport(onboarding), 'Onboarding must load through dynamic import');
assert.ok(lazyImport(board), 'The navigation page must load through dynamic import');
assert.ok(lazyImport(glassMotion), 'The glass motion must load through dynamic import');
console.log(
  `Manifest V3, permissions, ${firstScreenBytes} B of first-screen JS and production isolation verified.`,
);

for (const license of [
  'paper-shaders.txt',
  'paper-shaders-NOTICE.txt',
  'threeui.txt',
  'shader-gradient.txt',
  'glsl-noise.txt',
  'liquid-glass.txt',
  'liquid-glass-ui.txt',
  'glasswork.txt',
])
  await access(new URL(`licenses/${license}`, root));
for (const renderer of [
  'paper-',
  'shader-gradient-',
  'fluted-glass-',
  'pixel-blast-',
  'arc-',
  'gradient-ribbon-',
  'glass-gradient-',
  'light-gradient-',
])
  assert.ok(
    chunks.some(file => file.startsWith(renderer)),
    `Missing lazy renderer: ${renderer}`,
  );
for (const locale of locales.filter(code => code !== 'en'))
  assert.ok(
    chunks.some(file => file.startsWith(`${locale}-`)),
    `Missing lazy locale: ${locale}`,
  );
const assets = await readdir(new URL('assets/', root));
const styles = await Promise.all(
  assets
    .filter(file => file.endsWith('.css'))
    .map(file => readFile(new URL(`assets/${file}`, root), 'utf8')),
);
const controlRule = styles.join('\n').match(/\.dock\.glass,\.source-glass\{([^}]+)\}/)?.[1];
assert.ok(
  controlRule && /(?:^|;)backdrop-filter:blur\(var\(--blur-control\)\)/.test(controlRule),
  'Production controls must retain the standard backdrop-filter declaration for Chrome',
);
// Fluted Glass refracts Paper's sample photo; it is the one full-size image that ships.
const photos = assets.filter(file => /^paper-flowers-.+\.webp$/.test(file));
assert.equal(photos.length, 1, 'Fluted Glass must ship its photo as a separate asset');
const photoBytes = (await stat(new URL(`assets/${photos[0]}`, root))).size;
assert.ok(photoBytes < 80_000, 'The Fluted Glass photo exceeds its 80 KB budget');
const images = assets.filter(file => file.endsWith('.webp') && !photos.includes(file));
const familyIds = Object.keys((await loadVariants()).variantIds);
const families = familyIds.length;
assert.equal(images.length, families * 2, 'One day and one night thumbnail per background family');
for (const id of familyIds)
  for (const theme of ['day', 'night'])
    assert.ok(
      images.some(file => file.startsWith(`thumb-${id}-${theme}-`)),
      `Missing ${theme} thumbnail for ${id}`,
    );
assert.ok(
  images.every(file => file.startsWith('thumb-')),
  'Only small settings thumbnails and the Fluted Glass photo may ship',
);
const imageBytes = await Promise.all(
  images.map(async file => (await readFile(new URL(`assets/${file}`, root))).byteLength),
);
assert.ok(
  imageBytes.reduce((a, b) => a + b, 0) < 100_000,
  'Settings thumbnails exceed the 100 KB budget',
);
assert.ok(
  !assets.some(file => /^(eclipse|facet|contour|forma)-/.test(file)),
  'Retired backgrounds must not ship',
);
console.log(
  `${families} background families, small settings thumbnails, lazy drivers and license notices verified.`,
);

const dependencies = JSON.parse(
  await readFile(new URL('licenses/dependencies.json', root), 'utf8'),
);
const notices = await readFile(new URL('licenses/dependencies.txt', root), 'utf8');
for (const name of [
  'react',
  'react-dom',
  '@hugeicons/react',
  '@hugeicons/core-free-icons',
  '@base-ui/react',
  '@dnd-kit/core',
]) {
  assert.ok(
    dependencies.some(item => item.name === name),
    `Missing license inventory entry: ${name}`,
  );
}
assert.ok(
  !dependencies.some(item => item.name.includes('lucide')),
  'Retired icon package must not ship',
);
assert.ok(
  !dependencies.some(item => /^@radix-ui\/|^react-remove-scroll/.test(item.name)),
  'Retired Radix packages must not ship',
);
assert.ok(
  !dependencies.some(item =>
    /^(three|@react-three\/|@shadergradient\/|camera-controls)/.test(item.name),
  ),
  'Shader Gradient is a plain WebGL port; three.js and its packages must not ship',
);
for (const item of dependencies) {
  const section = notices
    .split(`${item.name}@${item.version}\nLicense: ${item.license}\n\n`)[1]
    ?.split('\n\n' + '='.repeat(72))[0]
    ?.trimEnd();
  assert.ok(
    section &&
      createHash('sha256')
        .update(section + '\n')
        .digest('hex') === item.sha256,
    `License integrity mismatch: ${item.name}`,
  );
}
for (const page of locales.flatMap(locale =>
  ['privacy', 'licenses'].map(name =>
    locale === 'zh-CN' ? `${name}.html` : `locales/${locale}/${name}.html`,
  ),
)) {
  const html = await readFile(new URL(page, root), 'utf8');
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    if (!/^(https:|mailto:)/.test(href)) await access(new URL(href, new URL(page, root)));
  }
  assert.equal((html.match(/hreflang=/g) ?? []).length, locales.length);
  assert.ok(!html.includes('<script'));
  if (page.endsWith('privacy.html')) assert.ok(html.includes('support@moonunder.app'));
}
console.log(`${dependencies.length} dependency notices, legal page links and Hugeicons verified.`);
