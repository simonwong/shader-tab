import { describe, expect, it } from 'vitest';
import type { BookmarkNode } from '../bookmarks/model';
import { EMPTY_BOARD, MAX_GROUPS, type Board, type BoardGroup } from './model';
import { boardFolders, changeBoard, fitColumns, resolveBoard, starterFolders } from './operations';

const link = (id: string): BookmarkNode => ({ id, title: id, url: `https://${id}.example/` });
const folder = (id: string, children: BookmarkNode[], title = id): BookmarkNode => ({
  id,
  title,
  children,
});
const chrome = (bar: BookmarkNode[], other: BookmarkNode[] = []): BookmarkNode[] => [
  folder('0', [folder('1', bar, 'Bar'), folder('2', other, 'Other')], ''),
];
const tree = chrome([
  folder('work', [link('a'), link('b'), folder('docs', [link('c')])]),
  folder('read', [link('d')]),
  folder('empty', []),
  link('e'),
]);
const group = (folderId: string): BoardGroup => ({
  id: `folder:${folderId}`,
  kind: 'folder',
  folderId,
});
const ids = (board: Board) => board.columns.map(column => column.map(item => item.id));

describe('showing the board', () => {
  it('lists a folder group with its links and subfolders under the folder name', () => {
    const [[work]] = resolveBoard({ columns: [[group('work')]] }, tree, 'Untitled') as [
      [ReturnType<typeof resolveBoard>[number][number]],
    ];
    expect(work.title).toBe('work');
    expect(work.entries.map(entry => `${entry.type}:${entry.id}`)).toEqual([
      'link:a',
      'link:b',
      'folder:docs',
    ]);
  });

  it('prefers the title the user gave and names an untitled folder', () => {
    const named = folder('n', [link('x')], '');
    const shown = resolveBoard(
      { columns: [[{ ...group('work'), title: 'Day job' }, group('n')]] },
      chrome([folder('work', [link('a')]), named]),
      'Untitled',
    );
    expect(shown[0]!.map(item => item.title)).toEqual(['Day job', 'Untitled']);
  });

  it('drops a group whose folder is gone and the column it leaves empty', () => {
    const shown = resolveBoard({ columns: [[group('gone')], [group('read')]] }, tree, 'Untitled');
    expect(shown.map(column => column.map(item => item.id))).toEqual([['folder:read']]);
  });

  it('resolves a list group like favorites: by id, then by URL', () => {
    const shown = resolveBoard(
      {
        columns: [
          [
            {
              id: 'mine',
              kind: 'list',
              title: 'Mine',
              items: [{ id: 'd' }, { id: 'old', url: 'https://a.example/' }, { id: 'missing' }],
            },
          ],
        ],
      },
      tree,
      'Untitled',
    );
    expect(shown[0]![0]!.entries.map(entry => entry.id)).toEqual(['d', 'a']);
  });
});

describe('changing the board', () => {
  it('spreads the first folders over columns, each next one into the shortest', () => {
    const board = changeBoard(
      EMPTY_BOARD,
      { type: 'addFolders', folderIds: ['work', 'read', 'empty', 'docs'] },
      tree,
    );
    expect(ids(board)).toEqual([['folder:work'], ['folder:read'], ['folder:empty', 'folder:docs']]);
  });

  it('skips folders that are missing or already on the board, and links', () => {
    const board = changeBoard(
      { columns: [[group('work')]] },
      { type: 'addFolders', folderIds: ['work', 'gone', 'a', 'read', 'read'] },
      tree,
    );
    expect(ids(board)).toEqual([['folder:work'], ['folder:read']]);
  });

  it('keeps the columns of a board that is already laid out', () => {
    const board = changeBoard(
      { columns: [[group('work'), group('read')]] },
      { type: 'addFolders', folderIds: ['docs'] },
      tree,
    );
    expect(ids(board)).toEqual([['folder:work', 'folder:read'], ['folder:docs']]);
    const one = changeBoard(
      { columns: [[group('work')], [group('read')], [group('docs')], [group('empty')]] },
      { type: 'addFolders', folderIds: ['1'] },
      tree,
    );
    expect(one.columns).toHaveLength(4);
  });

  it('stops adding at the group limit', () => {
    const folders = Array.from({ length: MAX_GROUPS + 3 }, (_, index) =>
      folder(`f${index}`, [link(`l${index}`)]),
    );
    const board = changeBoard(
      EMPTY_BOARD,
      { type: 'addFolders', folderIds: folders.map(item => item.id) },
      chrome(folders),
    );
    expect(board.columns.flat()).toHaveLength(MAX_GROUPS);
  });

  it('drops groups whose folder is gone on any change', () => {
    const board = changeBoard(
      { columns: [[group('gone')], [group('work')]] },
      { type: 'renameGroup', id: 'folder:work', title: ' Day job ' },
      tree,
    );
    expect(board.columns).toEqual([[{ ...group('work'), title: 'Day job' }]]);
  });

  it('clears a title with an empty one', () => {
    const board = changeBoard(
      { columns: [[{ ...group('work'), title: 'Day job' }]] },
      { type: 'renameGroup', id: 'folder:work', title: '  ' },
      tree,
    );
    expect(board.columns).toEqual([[group('work')]]);
  });

  it('removes a group and closes its column', () => {
    const board = changeBoard(
      { columns: [[group('work')], [group('read')]] },
      { type: 'removeGroup', id: 'folder:work' },
      tree,
    );
    expect(ids(board)).toEqual([['folder:read']]);
  });

  it('arranges groups as the columns of ids it is given', () => {
    const start: Board = { columns: [[group('work'), group('read')], [group('docs')]] };
    const arrange = (columns: string[][]) =>
      ids(changeBoard(start, { type: 'arrange', columns }, tree));
    expect(arrange([['folder:read'], [], ['folder:docs', 'folder:work']])).toEqual([
      ['folder:read'],
      ['folder:docs', 'folder:work'],
    ]);
    // Unknown and repeated ids are skipped; a group left out stays, at the end.
    expect(arrange([['folder:docs', 'nope', 'folder:docs'], ['folder:work']])).toEqual([
      ['folder:docs'],
      ['folder:work', 'folder:read'],
    ]);
    expect(arrange([])).toEqual([['folder:work', 'folder:read', 'folder:docs']]);
  });

  it('places a group a drag brought in where the columns name it', () => {
    const start: Board = { columns: [[group('work')]] };
    const dropped = changeBoard(
      start,
      {
        type: 'arrange',
        columns: [['folder:read', 'folder:work']],
        added: { kind: 'folder', folderId: 'read' },
      },
      tree,
    );
    expect(ids(dropped)).toEqual([['folder:read', 'folder:work']]);
    const list = changeBoard(
      start,
      {
        type: 'arrange',
        columns: [['folder:work'], ['list:1']],
        added: { kind: 'list', id: 'list:1', items: ['d', 'gone', 'd'] },
      },
      tree,
    );
    expect(list.columns[1]).toEqual([
      { id: 'list:1', kind: 'list', items: [{ id: 'd', url: 'https://d.example/' }] },
    ]);
    // A folder that is gone adds nothing.
    const gone = changeBoard(
      start,
      {
        type: 'arrange',
        columns: [['folder:x', 'folder:work']],
        added: { kind: 'folder', folderId: 'x' },
      },
      tree,
    );
    expect(ids(gone)).toEqual([['folder:work']]);
  });
});

describe('list groups', () => {
  const list = (id: string, ...items: string[]): BoardGroup => ({
    id,
    kind: 'list',
    items: items.map(item => ({ id: item, url: `https://${item}.example/` })),
  });

  it('turns a folder group into a list of the links directly in the folder', () => {
    const start: Board = { columns: [[group('read'), group('work')]] };
    const turned = changeBoard(
      start,
      { type: 'toList', id: 'folder:work', listId: 'list:1', untitledFolder: 'Untitled' },
      tree,
    );
    expect(turned.columns).toEqual([
      [group('read'), { ...list('list:1', 'a', 'b'), title: 'work' }],
    ]);
    // The folder is free to be added again.
    const again = changeBoard(turned, { type: 'addFolders', folderIds: ['work'] }, tree);
    expect(ids(again).flat()).toContain('folder:work');
  });

  it('turns a folder group into a list holding what the drop left in it', () => {
    const start: Board = { columns: [[list('list:1', 'd'), group('work')]] };
    const next = changeBoard(
      start,
      {
        type: 'all',
        actions: [
          { type: 'setItems', items: { 'list:1': [] } },
          {
            type: 'toList',
            id: 'folder:work',
            listId: 'list:2',
            untitledFolder: 'Untitled',
            items: ['b', 'd', 'a'],
          },
        ],
      },
      tree,
    );
    expect(next.columns).toEqual([
      [list('list:1'), { ...list('list:2', 'b', 'd', 'a'), title: 'work' }],
    ]);
  });

  it('puts back an earlier board, without what is malformed or gone', () => {
    const before: Board = { columns: [[group('work')], [group('gone'), list('list:1', 'a')]] };
    const undone = changeBoard(
      { columns: [[group('read')]] },
      { type: 'restore', board: before },
      tree,
    );
    expect(undone.columns).toEqual([[group('work')], [list('list:1', 'a')]]);
  });

  it('sets what list groups hold, skipping repeats, missing bookmarks and other groups', () => {
    const start: Board = { columns: [[list('list:1', 'a', 'b'), list('list:2'), group('read')]] };
    const next = changeBoard(
      start,
      {
        type: 'setItems',
        items: { 'list:1': ['b'], 'list:2': ['a', 'gone', 'd', 'a'], 'folder:read': ['a'] },
      },
      tree,
    );
    expect(next.columns).toEqual([[list('list:1', 'b'), list('list:2', 'a', 'd'), group('read')]]);
  });
});

describe('a first board', () => {
  it('uses the folders in the bookmarks bar that hold links', () => {
    expect(starterFolders(tree)).toEqual(['work', 'read']);
  });

  it('falls back to the bar, then to another root, then to nothing', () => {
    expect(starterFolders(chrome([link('a')]))).toEqual(['1']);
    expect(starterFolders(chrome([], [link('a')]))).toEqual(['2']);
    expect(starterFolders(chrome([]))).toEqual([]);
  });
});

describe('fitting columns to the window', () => {
  it('folds the columns that do not fit under the ones before them, in turn', () => {
    const columns = [['a'], ['b'], ['c'], ['d']];
    expect(fitColumns(columns, 4)).toEqual(columns);
    expect(fitColumns(columns, 3)).toEqual([['a', 'd'], ['b'], ['c']]);
    expect(fitColumns(columns, 2)).toEqual([
      ['a', 'c'],
      ['b', 'd'],
    ]);
    expect(fitColumns(columns, 1)).toEqual([['a', 'b', 'c', 'd']]);
    expect(fitColumns(columns, 0)).toEqual([['a', 'b', 'c', 'd']]);
  });
});

describe('folders the picker offers', () => {
  it('lists folders that hold links, nested, with their own link counts', () => {
    expect(boardFolders(tree, 'Untitled')).toEqual([
      { id: '1', title: 'Bar', depth: 0, links: 1 },
      { id: 'work', title: 'work', depth: 1, links: 2 },
      { id: 'docs', title: 'docs', depth: 2, links: 1 },
      { id: 'read', title: 'read', depth: 1, links: 1 },
    ]);
  });
});
