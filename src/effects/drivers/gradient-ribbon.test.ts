import { expect, it } from 'vitest';
import { RIBBON_PALETTES } from '../presets';
import { COLORS, FLOW, GLOW, LIVELY_FLOW, oklab, SURFACES } from './gradient-ribbon';

it('has a surface, colours, a speed and a light for every variant', () => {
  const ids = Object.keys(RIBBON_PALETTES);
  for (const table of [COLORS, FLOW, LIVELY_FLOW, GLOW, SURFACES])
    expect(Object.keys(table)).toEqual(ids);
});

it('converts sRGB to OKLab', () => {
  const close = (hex: string, expected: number[]) =>
    oklab(hex).forEach((value, index) => expect(value).toBeCloseTo(expected[index]!, 3));
  close('#ffffff', [1, 0, 0]);
  close('#000000', [0, 0, 0]);
  close('#ff0000', [0.628, 0.2249, 0.1258]);
});
