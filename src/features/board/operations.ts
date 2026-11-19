import {
  bookmarkRoots,
  flattenBookmarks,
  menuEntries,
  type BookmarkNode,
  type MenuEntry,
} from '../bookmarks/model';
import { resolveFavorites } from '../favorites/model';
import {
  BOARD_KEY,
  MAX_COLUMNS,
  MAX_GROUPS,
  MAX_GROUP_ITEMS,
  type Board,
  type BoardGroup,
  type FolderGroup,
  type GroupItem,
  readBoard,
} from './model';

/** Columns a board starts with when its first groups are added. */
const STARTING_COLUMNS = 3;

export type BoardAction =
  /** Adds a group per folder that exists and is not on the board yet, up to the group limit. */
  | { type: 'addFolders'; folderIds: string[] }
  | { type: 'removeGroup'; id: string }
  /** An empty title restores a folder group's own name. */
  | { type: 'renameGroup'; id: string; title: string }
  /**
   * Lays the groups out as `columns` of group ids: the arrangement the user sees
   * after a drag. Ids not on the board are skipped; groups it leaves out (added
   * in another tab meanwhile) keep their place at the end of the last column.
   * `added` is a group the drag brought in, placed where `columns` names it.
   */
  | { type: 'arrange'; columns: string[][]; added?: NewGroup }
  /**
   * Turns a folder group into a list group `listId` holding what is directly in
   * the folder, links and subfolders, in place and under the title it showed.
   * The folder can then be added again. `items` are the ids it holds instead,
   * when the change that stopped it following the folder also changed what it
   * holds.
   */
  | { type: 'toList'; id: string; listId: string; untitledFolder: string; items?: string[] }
  /**
   * Sets what list groups hold: bookmark and folder ids in order, by group id.
   * One action covers adding, removing, reordering and moving between groups.
   * Ids that no longer exist and repeats are skipped.
   */
  | { type: 'setItems'; items: Record<string, string[]> }
  /** Several changes that one drop or click makes together. */
  | { type: 'all'; actions: BoardAction[] }
  /** Puts a whole board in place: the one before a change, which is what Undo does, or a first board the user kept. */
  | { type: 'restore'; board: Board };

/** A group dragged onto the board: a folder, or a new list with its first bookmarks. */
export type NewGroup =
  | { kind: 'folder'; folderId: string }
  | { kind: 'list'; id: string; items: string[] };

/** A list group's id: unlike a folder group's, it stands for nothing but the group. */
export const newListId = () => `list:${crypto.randomUUID()}`;

export const folderGroupId = (folderId: string) => `folder:${folderId}`;

function folderIndex(tree: readonly BookmarkNode[]) {
  const folders = new Map<string, { node: BookmarkNode; path: string[] }>();
  const walk = (nodes: readonly BookmarkNode[], path: string[]) => {
    for (const node of nodes) {
      if (node.url !== undefined) continue;
      const own = node.title ? [...path, node.title] : path;
      folders.set(node.id, { node, path: own });
      walk(node.children ?? [], own);
    }
  };
  walk(tree, []);
  return folders;
}

/** A group as the page shows it. */
export interface BoardGroupView {
  id: string;
  kind: BoardGroup['kind'];
  title: string;
  /** What the group is called without a title of its own: the folder's name. */
  name: string;
  /** Links and, in a folder group, subfolders. */
  entries: MenuEntry[];
}

/**
 * The board against the current bookmark tree. A folder group whose folder is
 * gone drops out; a list group keeps the bookmarks that still exist, matched
 * like favorites (by id, then by URL), and the folders that still exist.
 */
export function resolveBoard(
  board: Board,
  tree: BookmarkNode[],
  untitledFolder: string,
): BoardGroupView[][] {
  const folders = folderIndex(tree);
  const bookmarks = flattenBookmarks(tree);
  return board.columns.flatMap(column => {
    const groups = column.flatMap((group): BoardGroupView[] => {
      if (group.kind === 'list') {
        // Bookmarks resolve together, since one may stand in for another by URL; they come back in order.
        const found = resolveFavorites(
          group.items.filter(item => !isFolder(item)),
          bookmarks,
          MAX_GROUP_ITEMS,
        );
        const entries = group.items.flatMap((item): MenuEntry[] => {
          if (isFolder(item)) {
            const folder = folders.get(item.id);
            if (!folder) return [];
            const above = folder.node.title ? folder.path.slice(0, -1) : folder.path;
            return menuEntries([folder.node], untitledFolder, above);
          }
          const next = found[0];
          if (!next || (next.id !== item.id && next.url !== (item as { url?: string }).url))
            return [];
          found.shift();
          return [{ type: 'link', id: next.id, bookmark: next }];
        });
        return [{ id: group.id, kind: 'list', title: group.title ?? '', name: '', entries }];
      }
      const folder = folders.get(group.folderId);
      if (!folder) return [];
      const name = folder.node.title || untitledFolder;
      return [
        {
          id: group.id,
          kind: 'folder',
          title: group.title ?? name,
          name,
          entries: menuEntries(folder.node.children ?? [], untitledFolder, folder.path),
        },
      ];
    });
    return groups.length ? [groups] : [];
  });
}

const isFolder = (item: GroupItem) => 'folder' in item;

/** Height a group takes in its column, in rows, for balancing columns. */
const groupWeight = (group: BoardGroup, folders: ReturnType<typeof folderIndex>) =>
  2 +
  (group.kind === 'list'
    ? group.items.length
    : (folders.get(group.folderId)?.node.children?.length ?? 0));

/**
 * Applies `action` against the current bookmark tree. Folder groups whose
 * folder is gone are dropped from the result, so they stop counting toward the
 * group limit.
 */
export function changeBoard(board: Board, action: BoardAction, tree: BookmarkNode[]): Board {
  if (action.type === 'all')
    return action.actions.reduce((next, each) => changeBoard(next, each, tree), board);
  if (action.type === 'restore') board = readBoard({ [BOARD_KEY]: action.board });
  const folders = folderIndex(tree);
  let columns = board.columns
    .map(column => column.filter(group => group.kind !== 'folder' || folders.has(group.folderId)))
    .filter(column => column.length);
  const find = (id: string) => {
    for (const [column, groups] of columns.entries()) {
      const index = groups.findIndex(group => group.id === id);
      if (index >= 0) return { column, index, group: groups[index]! };
    }
    return undefined;
  };

  /** List items for bookmark and folder ids: those that exist, once each, up to the limit. */
  const refs = (ids: readonly string[]) => {
    const bookmarks = new Map(flattenBookmarks(tree).map(bookmark => [bookmark.id, bookmark]));
    return [...new Set(ids)]
      .flatMap((id): GroupItem[] => {
        const bookmark = bookmarks.get(id);
        if (bookmark) return [{ id, url: bookmark.url }];
        return folders.has(id) ? [{ id, folder: true }] : [];
      })
      .slice(0, MAX_GROUP_ITEMS);
  };

  if (action.type === 'restore') {
    // The board is already the one to put back.
  } else if (action.type === 'addFolders') {
    let count = columns.reduce((sum, column) => sum + column.length, 0);
    const wanted = [...new Set(action.folderIds)].filter(
      id => folders.has(id) && !find(folderGroupId(id)),
    );
    const adding = wanted.slice(0, Math.max(0, MAX_GROUPS - count));
    // A board that starts here spreads over a few columns; one already laid out keeps its columns.
    const width = Math.max(columns.length, Math.min(STARTING_COLUMNS, count + adding.length));
    columns = Array.from({ length: width }, (_, index) => [...(columns[index] ?? [])]);
    const weights = columns.map(column =>
      column.reduce((sum, group) => sum + groupWeight(group, folders), 0),
    );
    for (const folderId of adding) {
      const group: FolderGroup = { id: folderGroupId(folderId), kind: 'folder', folderId };
      const target = weights.indexOf(Math.min(...weights));
      columns[target]!.push(group);
      weights[target]! += groupWeight(group, folders);
      count += 1;
    }
  } else if (action.type === 'arrange') {
    const groups = new Map(columns.flat().map(group => [group.id, group]));
    const { added } = action;
    if (added && groups.size < MAX_GROUPS) {
      const id = added.kind === 'folder' ? folderGroupId(added.folderId) : added.id;
      if (groups.has(id)) {
        // Already here: the drop only moves it.
      } else if (added.kind === 'list') {
        groups.set(id, { id, kind: 'list', items: refs(added.items) });
      } else if (folders.has(added.folderId)) {
        groups.set(id, { id, kind: 'folder', folderId: added.folderId });
      }
    }
    const next = action.columns.slice(0, MAX_COLUMNS).map(ids =>
      ids.flatMap(id => {
        const group = groups.get(id);
        groups.delete(id);
        return group ? [group] : [];
      }),
    );
    const rest = [...groups.values()];
    if (rest.length)
      (next.findLast(column => column.length) ?? next[next.push([]) - 1]!).push(...rest);
    columns = next;
  } else if (action.type === 'setItems') {
    columns = columns.map(column =>
      column.map(group => {
        const wanted = Object.hasOwn(action.items, group.id) ? action.items[group.id] : undefined;
        return group.kind === 'list' && wanted ? { ...group, items: refs(wanted) } : group;
      }),
    );
  } else {
    const found = find(action.id);
    if (!found) return { columns };
    columns = columns.map(column => [...column]);
    if (action.type === 'removeGroup') {
      columns[found.column]!.splice(found.index, 1);
    } else if (action.type === 'renameGroup') {
      const { title: _title, ...rest } = found.group;
      const title = action.title.trim();
      columns[found.column]![found.index] = title ? { ...rest, title } : rest;
    } else if (found.group.kind === 'folder' && !find(action.listId)) {
      const folder = folders.get(found.group.folderId)!;
      columns[found.column]![found.index] = {
        id: action.listId,
        title: found.group.title ?? (folder.node.title || action.untitledFolder),
        kind: 'list',
        items: refs(action.items ?? (folder.node.children ?? []).map(node => node.id)),
      };
    }
  }
  return { columns: columns.filter(column => column.length) };
}

const holdsLinks = (node: BookmarkNode) => flattenBookmarks([node]).length > 0;

/**
 * A first board, not saved: a group that follows the bookmarks bar when links
 * sit directly in it, then a group for each of the bar's folders that holds
 * something. With neither, a group for the first root that holds links. The
 * bar's folders show twice then, as its rows and as groups of their own: the
 * bar group is the bar as the user knows it, and the groups are what they open.
 * Groups go each into the shortest of up to three columns, as added folders do.
 */
export function starterBoard(tree: BookmarkNode[]): Board {
  const { roots, bar } = bookmarkRoots(tree);
  const children = bar?.children ?? [];
  const follow = (node: BookmarkNode): FolderGroup => ({
    id: folderGroupId(node.id),
    kind: 'folder',
    folderId: node.id,
  });
  const holds = (node: BookmarkNode) => node.url === undefined && holdsLinks(node);
  const groups: BoardGroup[] = [
    ...(bar && children.some(node => node.url !== undefined) ? [follow(bar)] : []),
    ...children.filter(holds).map(follow),
  ];
  if (!groups.length) groups.push(...roots.filter(holds).slice(0, 1).map(follow));

  const kept = groups.slice(0, MAX_GROUPS);
  const folders = folderIndex(tree);
  const columns: BoardGroup[][] = Array.from(
    { length: Math.min(STARTING_COLUMNS, kept.length) },
    () => [],
  );
  const weights = columns.map(() => 0);
  for (const group of kept) {
    const target = weights.indexOf(Math.min(...weights));
    columns[target]!.push(group);
    weights[target]! += groupWeight(group, folders);
  }
  return { columns };
}

/**
 * Columns as shown when only `count` fit: each column past the last that fits
 * goes under the columns before it in turn (the 4th under the 1st when three
 * fit), so the stored arrangement returns once the window is wide again.
 */
export function fitColumns<T>(columns: readonly T[][], count: number): T[][] {
  const fit = Math.max(1, Math.trunc(count));
  if (columns.length <= fit) return columns.map(column => [...column]);
  const shown: T[][] = Array.from({ length: fit }, () => []);
  for (const [index, column] of columns.entries()) shown[index % fit]!.push(...column);
  return shown;
}

/** A folder the user can add to the board. */
export interface BoardFolder {
  id: string;
  title: string;
  /** Nesting under Chrome's top-level folders, which are 0. */
  depth: number;
  /** Links directly in the folder. */
  links: number;
}

/** Every folder that holds a link somewhere inside, in tree order. */
export function boardFolders(tree: BookmarkNode[], untitledFolder: string): BoardFolder[] {
  const walk = (nodes: readonly BookmarkNode[], depth: number): BoardFolder[] =>
    nodes.flatMap(node =>
      node.url !== undefined || !holdsLinks(node)
        ? []
        : [
            {
              id: node.id,
              title: node.title || untitledFolder,
              depth,
              links: flattenBookmarks(node.children?.filter(child => child.url !== undefined) ?? [])
                .length,
            },
            ...walk(node.children ?? [], depth + 1),
          ],
    );
  return walk(bookmarkRoots(tree).roots, 0);
}
