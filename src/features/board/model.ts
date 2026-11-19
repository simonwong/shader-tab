import type { FavoriteRef } from '../favorites/model';

/*
 * The navigation page as stored. Showing and changing it is in `operations.ts`,
 * which stays out of the entry chunk; reading it is all a page needs at startup.
 */

/** Storage key of the board: `{ columns }`, each column an ordered list of groups. */
export const BOARD_KEY = 'board:v1';
export const MAX_COLUMNS = 4;
export const MAX_GROUPS = 24;
/** Rows a list group may hold. Folder groups show whatever the folder holds. */
export const MAX_GROUP_ITEMS = 60;

interface GroupBase {
  /** Unique on the board. A folder group's id derives from its folder, so a folder is added once. */
  id: string;
  /** Title the user gave the group; without one a folder group shows the folder's name. */
  title?: string;
}

/** Follows a Chrome bookmark folder: its links and subfolders, in the folder's order. */
export interface FolderGroup extends GroupBase {
  kind: 'folder';
  folderId: string;
}

/** A folder shown as one row of a list group, which opens it as a menu. */
export interface FolderRef {
  id: string;
  folder: true;
}

export type GroupItem = FavoriteRef | FolderRef;

/** Bookmarks and folders the user picked one by one, in their own order. */
export interface ListGroup extends GroupBase {
  kind: 'list';
  items: GroupItem[];
}

export type BoardGroup = FolderGroup | ListGroup;

export interface Board {
  columns: BoardGroup[][];
}

export const EMPTY_BOARD: Board = { columns: [] };

function parseRef(value: unknown): GroupItem | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { id, url, folder } = value as { id?: unknown; url?: unknown; folder?: unknown };
  if (typeof id !== 'string' || !id) return undefined;
  if (folder === true) return { id, folder };
  return typeof url === 'string' && url ? { id, url } : { id };
}

function parseGroup(value: unknown): BoardGroup | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { id, title, kind, folderId, items } = value as Record<string, unknown>;
  if (typeof id !== 'string' || !id) return undefined;
  const base: GroupBase = typeof title === 'string' && title.trim() ? { id, title } : { id };
  if (kind === 'folder')
    return typeof folderId === 'string' && folderId ? { ...base, kind, folderId } : undefined;
  if (kind !== 'list' || !Array.isArray(items)) return undefined;
  const seen = new Set<string>();
  const refs = items.flatMap(item => {
    const ref = parseRef(item);
    if (!ref || seen.has(ref.id)) return [];
    seen.add(ref.id);
    return [ref];
  });
  return { ...base, kind, items: refs.slice(0, MAX_GROUP_ITEMS) };
}

/**
 * The stored board. Groups of an unknown kind (from a later version), malformed
 * groups and repeated ids drop out; empty columns close up. Every read is a new
 * object, an empty board included: the page tells one saved board from the next
 * by identity.
 */
export function readBoard(items: Record<string, unknown>): Board {
  const saved = (items[BOARD_KEY] as { columns?: unknown } | undefined)?.columns;
  if (!Array.isArray(saved)) return { columns: [] };
  const seen = new Set<string>();
  let left = MAX_GROUPS;
  const columns = saved.slice(0, MAX_COLUMNS).flatMap(column => {
    if (!Array.isArray(column)) return [];
    const groups = column.flatMap(value => {
      const group = parseGroup(value);
      if (!group || seen.has(group.id) || left <= 0) return [];
      seen.add(group.id);
      left -= 1;
      return [group];
    });
    return groups.length ? [groups] : [];
  });
  return { columns };
}
