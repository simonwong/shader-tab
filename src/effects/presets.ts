export type Theme = 'day' | 'night';
export const EFFECT_IDS = [
  'grain-gradient',
  'shader-gradient',
  'dithering',
  'fluted-glass',
  'pixel-blast',
  'data-pixel-arc',
  'mesh-gradient',
  'warp',
  'simplex-noise',
  'neuro-noise',
  'smoke-ring',
  'god-rays',
  'water',
  'gradient-ribbon',
  'glass-gradient',
  'light-gradient',
] as const;
/**
 * The families up to 0.6.0. Every version knows them, so a stored pool without
 * one was saved without it on purpose; later families can be missing because
 * the saving version predates them. Fixed: never add to this list.
 */
export const FIRST_EFFECT_IDS: readonly EffectId[] = [
  'grain-gradient',
  'shader-gradient',
  'dithering',
  'fluted-glass',
  'pixel-blast',
  'data-pixel-arc',
];
export type EffectId = (typeof EFFECT_IDS)[number];
/** A family's or variant's colours, most characteristic first. */
type Colors = readonly [string, ...string[]];
export interface EffectPreset {
  id: EffectId;
  name: string;
  source: string;
  sourceName: string;
  base: Record<Theme, string>;
  day: Colors;
  night: Colors;
}
/**
 * Colours of the Paper families that draw several shader colours over a ground,
 * per variant and theme. `back` is the ground; `colors` are the shader's colours
 * in its own order. The renderer and the static CSS background both read them.
 */
export interface VariantPalette {
  back: string;
  colors: Colors;
}
type ThemedPalette = Record<Theme, VariantPalette>;
type Listed = [back: string, ...colors: [string, ...string[]]];
const listed = ([back, ...colors]: Listed): VariantPalette => ({ back, colors });
const palette = (day: Listed, night: Listed): ThemedPalette => ({
  day: listed(day),
  night: listed(night),
});
export const PAPER_PALETTES: Partial<Record<EffectId, Record<string, ThemedPalette>>> = {
  // Mesh gradients have no ground: `back` only paints the static background.
  'mesh-gradient': {
    tide: palette(
      ['#d8e2df', '#bfe0dc', '#94b8db', '#efe6d4', '#e4c9bd'],
      ['#0b1724', '#103040', '#1e5260', '#3a2f58', '#0b1724'],
    ),
    orchard: palette(
      ['#eedfc8', '#f4d6a6', '#e7a993', '#c6d6a0', '#f3eee1'],
      ['#16130f', '#3e2b1b', '#5d3425', '#2d3b22', '#16130f'],
    ),
    mist: palette(
      ['#e2e1e9', '#e6e3ee', '#cdd5e5', '#eee6dd', '#d6e1da'],
      ['#2a2f3a', '#2c2e3d', '#39425a', '#433538', '#22322c'],
    ),
  },
  // Warp blends its colours over the whole frame; the last one is the lightest (day) or darkest (night).
  warp: {
    marble: palette(
      ['#f4f1ea', '#e9e4da', '#b8c4c6', '#d8cab6', '#f4f1ea'],
      ['#121317', '#1d1e23', '#36424c', '#2c2824', '#121317'],
    ),
    silk: palette(
      ['#f5ebe1', '#f2d8d2', '#d4a8b4', '#f5ebe1'],
      ['#181114', '#2c1922', '#5a3041', '#181114'],
    ),
    check: palette(
      ['#eee8dc', '#dfe7e1', '#c2d3d8', '#eee8dc'],
      ['#26231e', '#17201e', '#1f3036', '#26231e'],
    ),
  },
  'simplex-noise': {
    contour: palette(
      ['#f3eee4', '#f3eee4', '#dce5d3', '#b5cbbd', '#86a9a0'],
      ['#0f1614', '#0f1614', '#1b2a26', '#2a413c', '#3e5f57'],
    ),
  },
  // Mid colour, then front colour.
  'neuro-noise': {
    filament: palette(['#f1efe9', '#cfc8dd', '#8a7cb3'], ['#0b0d14', '#26365e', '#b6cbf5']),
    nebula: palette(['#eef1f0', '#c9d9d6', '#5f8f8a'], ['#0a1111', '#1d3a38', '#9fd6cc']),
  },
  'smoke-ring': {
    halo: palette(
      ['#f3efe9', '#e7ddd3', '#c6aa9c', '#8f7c9b'],
      ['#0c0b10', '#4a3a52', '#b08a72', '#e6d4be'],
    ),
  },
  // Bloom colour, then the ray colours.
  'god-rays': {
    dawn: palette(
      ['#e7e2d8', '#ffffff', '#fff7e8', '#f8e6d6'],
      ['#0b0c12', '#28304a', '#3c3858', '#5c4a3a'],
    ),
  },
  // Highlight colour of the caustics.
  water: { pool: palette(['#dce8e8', '#ffffff'], ['#0c1a22', '#5a8f9c']) },
};
/**
 * Gradient Ribbon per variant: the ground and the colour that stands for the
 * band in the static background. The band's own colours load with the driver.
 */
export const RIBBON_PALETTES: Record<string, ThemedPalette> = {
  grain: palette(['#eff2ec', '#7fc4bd'], ['#03121a', '#0e86d4']),
  thread: palette(['#f3eee6', '#c0709a'], ['#07080f', '#ff8f2b']),
  smoke: palette(['#f4eee8', '#f0a58f'], ['#10070c', '#d8443c']),
  metal: palette(['#edf0f5', '#8ea4d8'], ['#050817', '#1f4bff']),
};
/** Glass Gradient, in the same way: the ground, and the colour that stands for the rest. */
export const GLASS_PALETTES: Record<string, ThemedPalette> = {
  rain: palette(['#08081c', '#2c2fae'], ['#08081c', '#2c2fae']),
  crackle: palette(['#030409', '#1f49f5'], ['#030409', '#1f49f5']),
  hammered: palette(['#142f78', '#2f8fec'], ['#142f78', '#2f8fec']),
  wave: palette(['#1f0f50', '#fb4a6c'], ['#1f0f50', '#fb4a6c']),
  frosted: palette(['#17275c', '#2f7ae8'], ['#17275c', '#2f7ae8']),
};
/** Light Gradient, in the same way. */
export const LIGHT_PALETTES: Record<string, ThemedPalette> = {
  prism: palette(['#a9bfee', '#c8f1f4'], ['#070a1e', '#196b6c']),
  beam: palette(['#dbe8f7', '#7fb0ec'], ['#050713', '#1f62cc']),
  ridge: palette(['#e3efe9', '#93bfba'], ['#1a6a62', '#04211f']),
};
/** The name an id spells: `mesh-gradient` is Mesh Gradient. */
export function titleOf(id: string): string {
  return id.replace(
    /(^|[- ])([a-z])/g,
    (_match, prefix: string, letter: string) =>
      `${prefix === '-' ? ' ' : prefix}${letter.toUpperCase()}`,
  );
}
const paper = (id: EffectId) => ({
  id,
  name: titleOf(id),
  sourceName: 'Paper Shaders',
  source: `https://shaders.paper.design/${id}`,
});
/** The colours of a family whose variants have their own: those of the first variant. */
function firstPalette(palettes: Record<string, ThemedPalette>) {
  const { day, night } = Object.values(palettes)[0]!;
  return { base: { day: day.back, night: night.back }, day: day.colors, night: night.colors };
}
const paperFamily = (id: EffectId): EffectPreset => ({
  ...paper(id),
  ...firstPalette(PAPER_PALETTES[id]!),
});
export const EFFECTS: EffectPreset[] = [
  {
    ...paper('grain-gradient'),
    base: { day: '#f5ded3', night: '#140c20' },
    day: ['#fc7252', '#a87fea', '#ffd17c'],
    night: ['#753fc0', '#ff6545', '#18172f'],
  },
  {
    id: 'shader-gradient',
    sourceName: 'ShaderGradient',
    source: 'https://shadergradient.co/',
    name: 'Shader Gradient',
    // Dusk palette: lavender, peach, periwinkle by day; indigo at night.
    base: { day: '#d6ccd2', night: '#1d1b2c' },
    day: ['#bcaad2', '#a9b5d2'],
    night: ['#4a3f66', '#5d4f78'],
  },
  {
    ...paper('dithering'),
    base: { day: '#eee9df', night: '#121313' },
    day: ['#423e3c'],
    night: ['#cbcec2'],
  },
  {
    ...paper('fluted-glass'),
    // Paper's sample photo: orange cosmos and green stems against a pale sky.
    base: { day: '#e4ecf2', night: '#2e3340' },
    day: ['#f0a020', '#4f6a3a'],
    night: ['#6a4a1c', '#2c3a24'],
  },
  {
    id: 'pixel-blast',
    sourceName: 'Shader Tab',
    source: 'https://github.com/simonwong/shader-tab',
    name: 'Pixel Field',
    base: { day: '#efe9f6', night: '#100d18' },
    day: ['#8b64b1'],
    night: ['#b497cf'],
  },
  {
    id: 'data-pixel-arc',
    sourceName: 'ThreeUI',
    source: 'https://threeui.com/backgrounds/predictive-arc/data-pixel',
    name: 'Predictive Arc',
    base: { day: '#f3f6f1', night: '#030308' },
    day: ['#25945b'],
    night: ['#51e77d'],
  },
  paperFamily('mesh-gradient'),
  paperFamily('warp'),
  paperFamily('simplex-noise'),
  paperFamily('neuro-noise'),
  paperFamily('smoke-ring'),
  paperFamily('god-rays'),
  paperFamily('water'),
  {
    id: 'gradient-ribbon',
    // An original shader; the page whose recipe it follows.
    sourceName: 'Sujin K',
    source: 'https://www.sujin.tech/prompts/gradients',
    name: 'Gradient Ribbon',
    ...firstPalette(RIBBON_PALETTES),
  },
  {
    id: 'glass-gradient',
    // An original shader; the picture series it follows.
    sourceName: 'Areesha Fatima',
    source: 'https://x.com/areeshhaa/status/2137552043342701037',
    name: 'Glass Gradient',
    ...firstPalette(GLASS_PALETTES),
  },
  {
    id: 'light-gradient',
    // An original shader; the picture series it follows.
    sourceName: 'Lutz',
    source: 'https://x.com/lutzvis/status/2137584176488456376',
    name: 'Light Gradient',
    ...firstPalette(LIGHT_PALETTES),
  },
];
export function isEffect(value: unknown): value is EffectId {
  return typeof value === 'string' && EFFECT_IDS.includes(value as EffectId);
}
const legacyEffects: Record<string, EffectId> = {
  eclipse: 'grain-gradient',
  facet: 'dithering',
  contour: 'data-pixel-arc',
  forma: 'pixel-blast',
  ribbon: 'dithering',
  caustic: 'pixel-blast',
  paper: 'grain-gradient',
  mist: 'pixel-blast',
  ink: 'data-pixel-arc',
  tide: 'pixel-blast',
  silk: 'dithering',
  glow: 'grain-gradient',
  moss: 'data-pixel-arc',
  ripple: 'pixel-blast',
  // Retired families move to the closest one left: CRT to the other ThreeUI family,
  // the fog of Perlin Noise to soft colour, the dots of Dot Orbit to small shapes.
  'crt-terminal': 'data-pixel-arc',
  'perlin-noise': 'mesh-gradient',
  'dot-orbit': 'pixel-blast',
};
export function migrateEffect(value: unknown): EffectId | undefined {
  return isEffect(value)
    ? value
    : typeof value === 'string' && Object.hasOwn(legacyEffects, value)
      ? legacyEffects[value]
      : undefined;
}
export function getEffect(id: EffectId): EffectPreset {
  return EFFECTS.find(preset => preset.id === id) ?? EFFECTS[0]!;
}
export function effectBackground(id: EffectId, theme: Theme): string {
  const preset = getEffect(id);
  return paletteBackground({ back: preset.base[theme], colors: preset[theme] });
}
/** The static background of a family or variant: its first two colours glowing over the ground. */
export function paletteBackground({ back, colors }: VariantPalette): string {
  const [first, second = first] = colors;
  return `radial-gradient(ellipse at 75% 30%, ${first}55, transparent 65%), radial-gradient(ellipse at 20% 80%, ${second}33, transparent 60%), ${back}`;
}

/**
 * Paper's Dithering "Default" preset (a 4x4 dithered sphere, blue on black),
 * the one dithering variant with its own colours. Day swaps in a pale ground.
 */
export const DITHERING_ORB = {
  back: { day: '#e4ebf0', night: '#000000' },
  front: { day: '#0a84c0', night: '#00b2ff' },
} satisfies Record<string, Record<Theme, string>>;

/** Solid surface behind the ThreeUI Arc collection renderers (canvas clear colour and CSS fallback). */
export const ARC_SURFACE: Record<Theme, string> = { day: '#eef1f6', night: '#0a0a0a' };

/**
 * Output brightness per theme. Every renderer multiplies its final colour by
 * this factor (it replaces a CSS `filter: brightness()` on the animated layer,
 * which cost an extra full-screen compositing pass per frame).
 */
export const THEME_BRIGHTNESS: Record<Theme, number> = { day: 0.94, night: 0.8 };
