import { expect, it } from 'vitest';
import { LIGHT_PALETTES } from '../presets';
import { COLORS, FLOW, SCENES } from './light-gradient';

it('has a scene, colours and speeds for every variant', () => {
  const ids = Object.keys(LIGHT_PALETTES);
  for (const table of [COLORS, FLOW, SCENES]) expect(Object.keys(table)).toEqual(ids);
});
