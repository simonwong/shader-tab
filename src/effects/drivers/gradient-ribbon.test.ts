import { expect, it } from 'vitest';
import { RIBBON_PALETTES } from '../presets';
import { COLORS, FLOW, GLOW, LIVELY_FLOW, SURFACES } from './gradient-ribbon';

it('has a surface, colours, a speed and a light for every variant', () => {
  const ids = Object.keys(RIBBON_PALETTES);
  for (const table of [COLORS, FLOW, LIVELY_FLOW, GLOW, SURFACES])
    expect(Object.keys(table)).toEqual(ids);
});
