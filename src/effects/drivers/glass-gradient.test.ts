import { expect, it } from 'vitest';
import { GLASS_PALETTES } from '../presets';
import { COLORS, FLOW, PANES } from './glass-gradient';

it('has a pane, colours and speeds for every variant', () => {
  const ids = Object.keys(GLASS_PALETTES);
  for (const table of [COLORS, FLOW, PANES]) expect(Object.keys(table)).toEqual(ids);
});
