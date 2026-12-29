import { expect, it } from 'vitest';
import { GLASS_PALETTES } from '../presets';
import { COLORS, FLOW, PANES, VIEWS } from './glass-gradient';

it('has a pane, a view, colours and speeds for every variant', () => {
  const ids = Object.keys(GLASS_PALETTES);
  for (const table of [COLORS, FLOW, PANES, VIEWS]) expect(Object.keys(table)).toEqual(ids);
});
