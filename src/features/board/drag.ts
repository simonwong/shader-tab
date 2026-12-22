import { arrayMove } from '@dnd-kit/sortable';
import { MAX_GROUP_ITEMS } from './model';

/*
 * Ids in the drag context. A group goes by its own id (`folder:…`, `list:…`).
 * A bookmark in a group goes by the group it rested in and its bookmark id, so
 * the same bookmark in two groups stays two rows, and a row keeps its id while
 * a drag carries it to another group. A row of the bookmarks panel goes by
 * `src|folder|…` or `src|link|…`; while it is dragged, a stand-in on the board
 * shows where it would land: the folder's group, the bookmark's row, or a new
 * group around that row.
 */
export const COLUMN = 'column:';
export const ITEM = 'item|';
export const ITEMS = 'items|';
export const SOURCE = 'src|';
export const NEW_GROUP = 'list:new';
export const itemKey = (groupId: string, bookmarkId: string) => `${ITEM}${groupId}|${bookmarkId}`;
export const sourceKey = (bookmarkId: string) => itemKey('src', bookmarkId);
export const bookmarkOf = (key: string) => key.slice(key.lastIndexOf('|') + 1);
export const isItem = (id: unknown) => String(id).startsWith(ITEM);

/** Row ids by group id. */
export type Lists = Record<string, string[]>;

/** Where everything stands: group ids in columns, and the rows of each group. */
export interface Layout {
  columns: string[][];
  lists: Lists;
}

/** The column holding group `id`, or the column a column id names. */
export function columnOf(columns: string[][], id: string): number {
  if (id.startsWith(COLUMN)) return Number(id.slice(COLUMN.length));
  return columns.findIndex(column => column.includes(id));
}

/** The group holding row `id`, or the group a list's own drop area names. */
export function listOf(lists: Lists, id: string): string | undefined {
  if (id.startsWith(ITEMS)) return id.slice(ITEMS.length);
  return Object.keys(lists).find(groupId => lists[groupId]!.includes(id));
}

/**
 * The layout with row or group `id` carried into the list or column `overId`
 * is in, before or below it; the same layout when it is there already, or when
 * the group cannot take the row.
 */
export function carried(layout: Layout, id: string, overId: string, below: boolean): Layout {
  const insert = (into: string[]) => {
    const overIndex = into.indexOf(overId);
    const at = overIndex < 0 ? into.length : overIndex + (below ? 1 : 0);
    return [...into.slice(0, at), id, ...into.slice(at)];
  };
  if (isItem(id)) {
    const from = listOf(layout.lists, id);
    const to = listOf(layout.lists, overId);
    const into = to === undefined ? undefined : layout.lists[to];
    if (from === undefined || to === undefined || !into || from === to) return layout;
    // A group holds a bookmark once, and only so many.
    if (into.length >= MAX_GROUP_ITEMS) return layout;
    if (into.some(key => bookmarkOf(key) === bookmarkOf(id))) return layout;
    return {
      ...layout,
      lists: {
        ...layout.lists,
        [from]: layout.lists[from]!.filter(key => key !== id),
        [to]: insert(into),
      },
    };
  }
  const from = columnOf(layout.columns, id);
  const to = columnOf(layout.columns, overId);
  if (from < 0 || !layout.columns[to] || from === to) return layout;
  const columns = layout.columns.map(column => column.filter(other => other !== id));
  columns[to] = insert(columns[to]!);
  return { ...layout, columns };
}

/**
 * `ids` once `id` is dropped on `overId`; as they are when the two are not in
 * them together. A folder can show more rows than a group of its own keeps, so
 * a row stops at the last one kept instead of being the one cut off.
 */
export function settled(ids: string[], id: string, overId: string): string[] {
  const from = ids.indexOf(id);
  const to = ids.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return ids;
  return arrayMove(ids, from, Math.min(to, MAX_GROUP_ITEMS - 1));
}

/** Where `id` stands among its neighbours once dropped on `overId`, counted from 1; nothing when it is not on the board. */
export function landing(layout: Layout, id: string, overId: string) {
  const around = (isItem(id) ? Object.values(layout.lists) : layout.columns).find(ids =>
    ids.includes(id),
  );
  if (!around) return undefined;
  const order = settled(around, id, overId);
  const count = order === around ? around.length : Math.min(around.length, MAX_GROUP_ITEMS);
  return { position: order.indexOf(id) + 1, count };
}
