import { expect, it } from 'vitest';
import { EFFECT_IDS, effectBackground, PAPER_PALETTES, paletteBackground } from './presets';
import { EFFECT_VARIANTS, getVariant, resolveVariant, variantIdsByEffect } from './variants';

it('registers every effect with unique, non-empty variant ids', () => {
  expect(Object.keys(EFFECT_VARIANTS).toSorted()).toEqual([...EFFECT_IDS].toSorted());
  for (const effect of EFFECT_IDS) {
    const ids = EFFECT_VARIANTS[effect].map(variant => variant.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const variant of EFFECT_VARIANTS[effect]) expect(variant.effect).toBe(effect);
  }
});

it('keeps the live variant set', () => {
  expect(variantIdsByEffect()).toMatchObject({
    'grain-gradient': ['corners', 'ripple', 'blob', 'sphere'],
    'shader-gradient': ['dusk', 'ocean', 'sage'],
    dithering: ['sphere:8x8', 'sphere:4x4'],
    'fluted-glass': ['default', 'abstract', 'waves'],
    'pixel-blast': ['square', 'circle', 'triangle', 'diamond'],
    'data-pixel-arc': [
      'data-pixel',
      'predictive',
      'signal-particles',
      'override-grid',
      'ribbon-field',
      'void-field',
      'amber-halftone',
    ],
    'mesh-gradient': ['tide', 'orchard', 'mist'],
    warp: ['marble', 'silk', 'check'],
    'simplex-noise': ['contour'],
    'neuro-noise': ['filament', 'nebula'],
    'smoke-ring': ['halo'],
    'god-rays': ['dawn'],
    water: ['pool'],
    'gradient-ribbon': ['grain', 'thread', 'smoke', 'metal'],
    'glass-gradient': ['rain', 'crackle', 'hammered', 'wave', 'frosted'],
    'light-gradient': ['prism', 'beam', 'ridge'],
  });
});

/** By family, or by `family/variant` where the surfaces differ. Soft pictures render below the full budget; pixel, dot, line and dither patterns keep all of it. */
const DENSITY: Partial<Record<string, number>> = {
  'grain-gradient': 1.25,
  'shader-gradient': 1,
  'mesh-gradient': 1,
  warp: 1,
  'smoke-ring': 1,
  'god-rays': 1,
  water: 1,
  'gradient-ribbon/grain': 1.25,
  'gradient-ribbon/smoke': 1,
};

it('describes every variant completely for both themes', () => {
  for (const effect of EFFECT_IDS)
    for (const variant of EFFECT_VARIANTS[effect]) {
      expect(variant.label).not.toBe('');
      expect(variant.source).toMatch(/^https:\/\//);
      expect(typeof variant.load).toBe('function');
      expect(variant.density, `${effect}/${variant.id}`).toBe(
        DENSITY[`${effect}/${variant.id}`] ?? DENSITY[effect],
      );
      for (const theme of ['day', 'night'] as const) {
        expect(variant.background(theme)).not.toBe('');
        expect(['light', 'dark']).toContain(variant.tone(theme));
      }
    }
});

it('marks backgrounds that stay dark in the day theme', () => {
  expect(resolveVariant('data-pixel-arc', 'void-field').tone('day')).toBe('dark');
  expect(resolveVariant('data-pixel-arc', 'ribbon-field').tone('day')).toBe('light');
  expect(resolveVariant('grain-gradient', 'blob').tone('night')).toBe('dark');
  expect(resolveVariant('glass-gradient', 'frosted').tone('day')).toBe('dark');
  expect(resolveVariant('dithering', 'sphere:8x8').tone('day')).toBe('light');
});

it('links each Arc variant to its own reference page and labels it', () => {
  const variant = resolveVariant('data-pixel-arc', 'signal-particles');
  expect(variant.source).toBe('https://threeui.com/backgrounds/predictive-arc/signal-particles');
  expect(variant.label).toBe('Signal Particles');
  expect(resolveVariant('dithering', 'sphere:8x8').label).toBe('Sphere');
  expect(resolveVariant('dithering', 'sphere:4x4').label).toBe('Orb');
  expect(resolveVariant('fluted-glass', 'abstract').source).toBe(
    'https://shaders.paper.design/fluted-glass',
  );
});

it('falls back to the first variant for unknown or missing ids', () => {
  expect(getVariant('data-pixel-arc', 'halftone-flow')).toBeUndefined();
  expect(resolveVariant('data-pixel-arc', 'halftone-flow').id).toBe('data-pixel');
  expect(resolveVariant('dithering', 'swirl:8x8').id).toBe('sphere:8x8');
  expect(resolveVariant('grain-gradient', undefined).background('day')).toBe(
    effectBackground('grain-gradient', 'day'),
  );
});

it('paints each palette variant from its own colours, not the family colours', () => {
  const orchard = resolveVariant('mesh-gradient', 'orchard');
  expect(orchard.background('night')).toBe(
    paletteBackground(PAPER_PALETTES['mesh-gradient']!.orchard!.night),
  );
  expect(orchard.background('night')).not.toBe(
    resolveVariant('mesh-gradient', 'tide').background('night'),
  );
  expect(resolveVariant('god-rays', 'dawn').source).toBe('https://shaders.paper.design/god-rays');
  expect(resolveVariant('warp', 'silk').label).toBe('Silk');
});

it('credits the page Gradient Ribbon follows and gives each surface its own ground', () => {
  const grounds = EFFECT_VARIANTS['gradient-ribbon'].map(variant => variant.background('night'));
  expect(new Set(grounds).size).toBe(4);
  expect(resolveVariant('gradient-ribbon', 'smoke').source).toBe(
    'https://www.sujin.tech/prompts/gradients',
  );
});

it.each([
  ['glass-gradient', 'https://x.com/areeshhaa/status/2137552043342701037'],
  ['light-gradient', 'https://x.com/lutzvis/status/2137584176488456376'],
] as const)(
  'credits the pictures %s follows and gives each variant its own ground',
  (id, source) => {
    const variants = EFFECT_VARIANTS[id];
    expect(new Set(variants.map(variant => variant.background('night'))).size).toBe(
      variants.length,
    );
    for (const variant of variants) expect(variant.source).toBe(source);
  },
);
