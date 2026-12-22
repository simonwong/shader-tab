import { describe, expect, it } from 'vitest';
import { carried, itemKey, landing, settled, type Layout } from './drag';
import { MAX_GROUP_ITEMS } from './model';

const rows = (group: string, ...ids: string[]) => ids.map(id => itemKey(group, id));
const layout: Layout = {
  columns: [['list:a', 'list:b'], ['list:c'], []],
  lists: {
    'list:a': rows('list:a', '1', '2', '3', '4'),
    'list:b': rows('list:b', '4', '5'),
    'list:c': [],
  },
};
const row = (group: string, id: string) => itemKey(`list:${group}`, id);

describe('where a drag lands', () => {
  it('counts the place a row is moved to in its own group, not the one it left', () => {
    expect(landing(layout, row('a', '1'), row('a', '3'))).toEqual({ position: 3, count: 4 });
    expect(landing(layout, row('a', '4'), row('a', '1'))).toEqual({ position: 1, count: 4 });
    expect(landing(layout, row('a', '2'), row('a', '2'))).toEqual({ position: 2, count: 4 });
  });

  it('counts the place among the rows of the group a row was carried into', () => {
    const above = carried(layout, row('a', '1'), row('b', '5'), false);
    expect(landing(above, row('a', '1'), row('a', '1'))).toEqual({ position: 2, count: 3 });
    const below = carried(layout, row('a', '1'), row('b', '5'), true);
    expect(landing(below, row('a', '1'), row('a', '1'))).toEqual({ position: 3, count: 3 });
    expect(below.lists['list:a']).toHaveLength(3);
  });

  it('counts groups in their column', () => {
    expect(landing(layout, 'list:a', 'list:b')).toEqual({ position: 2, count: 2 });
    const next = carried(layout, 'list:a', 'column:2', false);
    expect(next.columns).toEqual([['list:b'], ['list:c'], ['list:a']]);
    expect(landing(next, 'list:a', 'column:2')).toEqual({ position: 1, count: 1 });
  });

  it('has no place for what is not on the board', () => {
    expect(landing(layout, itemKey('src', '9'), row('a', '1'))).toBeUndefined();
  });

  it('agrees with the order a drop leaves', () => {
    const [from, over] = [row('a', '1'), row('a', '3')];
    const order = settled(layout.lists['list:a']!, from, over);
    expect(order.indexOf(from) + 1).toBe(landing(layout, from, over)!.position);
  });

  it('keeps the moved row when a followed folder shows more rows than a group holds', () => {
    const ids = Array.from({ length: MAX_GROUP_ITEMS + 5 }, (_, index) => row('c', `x${index}`));
    const many: Layout = { ...layout, lists: { ...layout.lists, 'list:c': ids } };
    const [moved, last] = [ids[0]!, ids.at(-1)!];
    expect(settled(ids, moved, last).slice(0, MAX_GROUP_ITEMS)).toContain(moved);
    expect(landing(many, moved, last)).toEqual({
      position: MAX_GROUP_ITEMS,
      count: MAX_GROUP_ITEMS,
    });
    // Let go where it was, a row past the limit moves nothing.
    expect(settled(ids, last, last)).toBe(ids);
    expect(landing(many, last, last)).toEqual({ position: ids.length, count: ids.length });
  });

  it('leaves a row where it is when the group holds the bookmark already or is full', () => {
    expect(carried(layout, row('a', '4'), row('b', '5'), false)).toBe(layout);
    const full: Layout = {
      ...layout,
      lists: {
        ...layout.lists,
        'list:c': Array.from({ length: MAX_GROUP_ITEMS }, (_, index) => row('c', `x${index}`)),
      },
    };
    expect(carried(full, row('a', '1'), row('c', 'x0'), false)).toBe(full);
  });
});
