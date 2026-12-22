import { describe, expect, it } from 'vitest';
import type { BookmarkNode } from '../bookmarks/model';
import { EMPTY_BOARD, MAX_GROUPS, type Board, type BoardGroup } from './model';
import {
  boardFolders,
  changeBoard,
  fitColumns,
  resolveBoard,
  starterBoard,
  type BoardAction,
} from './operations';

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

  it('keeps a bookmark in its own place when a deleted one before it had the same URL', () => {
    const shown = resolveBoard(
      {
        columns: [
          [
            {
              id: 'mine',
              kind: 'list',
              items: [
                { id: 'old', url: 'https://a.example/' },
                { id: 'docs', folder: true },
                { id: 'a', url: 'https://a.example/' },
              ],
            },
          ],
        ],
      },
      tree,
      'Untitled',
    );
    expect(shown[0]![0]!.entries.map(entry => entry.id)).toEqual(['docs', 'a']);
  });

  it('shows a folder a list group holds as one row, where the list has it', () => {
    const shown = resolveBoard(
      {
        columns: [
          [
            {
              id: 'mine',
              kind: 'list',
              items: [
                { id: 'd' },
                { id: 'docs', folder: true },
                { id: 'gone', folder: true },
                { id: 'a' },
              ],
            },
          ],
        ],
      },
      tree,
      'Untitled',
    );
    const entries = shown[0]![0]!.entries;
    expect(entries.map(entry => `${entry.type}:${entry.id}`)).toEqual([
      'link:d',
      'folder:docs',
      'link:a',
    ]);
    expect(entries[1]).toMatchObject({ title: 'docs', count: 1 });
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

  it('turns a folder group into a list of what is directly in the folder, in its order', () => {
    const start: Board = { columns: [[group('read'), group('work')]] };
    const turned = changeBoard(
      start,
      { type: 'toList', id: 'folder:work', listId: 'list:1', untitledFolder: 'Untitled' },
      tree,
    );
    expect(turned.columns).toEqual([
      [
        group('read'),
        {
          id: 'list:1',
          title: 'work',
          kind: 'list',
          items: [
            { id: 'a', url: 'https://a.example/' },
            { id: 'b', url: 'https://b.example/' },
            { id: 'docs', folder: true },
          ],
        },
      ],
    ]);
    // It shows what the folder group showed.
    const entries = (board: Board) =>
      resolveBoard(board, tree, 'Untitled')[0]![1]!.entries.map(entry => entry.id);
    expect(entries(turned)).toEqual(entries(start));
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
      { type: 'restore', board: before, over: { columns: [[group('read')]] } },
      tree,
    );
    expect(undone.columns).toEqual([[group('work')], [list('list:1', 'a')]]);
  });

  it('takes back only its own change when another tab has changed the board since', () => {
    const before: Board = {
      columns: [
        [group('work'), list('list:1', 'a')],
        [group('read'), list('list:2', 'b')],
      ],
    };
    // This tab removed list:1; the other one removed read, filled list:2 and added docs.
    const over: Board = { columns: [[group('work')], [group('read'), list('list:2', 'b')]] };
    const now: Board = { columns: [[group('work')], [list('list:2', 'b', 'd')], [group('docs')]] };
    const undone = changeBoard(now, { type: 'restore', board: before, over }, tree);
    expect(undone.columns).toEqual([
      [group('work'), list('list:1', 'a')],
      [list('list:2', 'b', 'd')],
      [group('docs')],
    ]);
    // A folder this tab made a list of follows the folder again, and the list goes.
    const listed: Board = { columns: [[list('list:3', 'c')]] };
    expect(
      changeBoard(
        { columns: [[list('list:3', 'c')], [group('read')]] },
        { type: 'restore', board: { columns: [[group('work')]] }, over: listed },
        tree,
      ).columns,
    ).toEqual([[group('work')], [group('read')]]);
  });

  it('leaves a list it made of a folder as it is once another tab has changed the list', () => {
    const before: Board = { columns: [[group('work')], [group('read')]] };
    const undone: BoardAction = {
      type: 'toList',
      id: 'folder:work',
      listId: 'list:1',
      untitledFolder: 'Untitled',
    };
    const over = changeBoard(before, undone, tree);
    const undo = (elsewhere: BoardAction) =>
      ids(
        changeBoard(
          changeBoard(over, elsewhere, tree),
          { type: 'restore', board: before, over, undone },
          tree,
        ),
      );
    expect(undo({ type: 'setItems', items: { 'list:1': ['a', 'd'] } })).toEqual([
      ['list:1'],
      ['folder:read'],
    ]);
    expect(undo({ type: 'removeGroup', id: 'list:1' })).toEqual([['folder:read']]);
    // A change to another group does not stand in the way.
    expect(undo({ type: 'renameGroup', id: 'folder:read', title: 'Later' })).toEqual([
      ['folder:work'],
      ['folder:read'],
    ]);
  });

  it('gives a group that had a column to itself that column back', () => {
    const before: Board = { columns: [[group('work')], [group('docs')], [group('read')]] };
    const over: Board = { columns: [[group('work')], [group('read')]] };
    const now = changeBoard(over, { type: 'renameGroup', id: 'folder:read', title: 'x' }, tree);
    expect(ids(changeBoard(now, { type: 'restore', board: before, over }, tree))).toEqual([
      ['folder:work'],
      ['folder:docs'],
      ['folder:read'],
    ]);
  });

  it('keeps a first board beside the one another tab has started', () => {
    const kept: Board = { columns: [[group('work')], [group('read')]] };
    const now: Board = { columns: [[list('list:1', 'a')]] };
    expect(
      changeBoard(now, { type: 'restore', board: kept, over: EMPTY_BOARD }, tree).columns,
    ).toEqual([[group('work')], [group('read')], [list('list:1', 'a')]]);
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
    // A folder's id makes a row for the folder.
    const held = changeBoard(start, { type: 'setItems', items: { 'list:2': ['docs', 'b'] } }, tree);
    expect(held.columns[0]![1]).toMatchObject({
      items: [
        { id: 'docs', folder: true },
        { id: 'b', url: 'https://b.example/' },
      ],
    });
  });
});

describe('a first board', () => {
  it('follows the bookmarks bar when it holds links, then its folders that hold links', () => {
    expect(starterBoard(tree).columns).toEqual([[group('1')], [group('work')], [group('read')]]);
    // Without loose links there is no group for the bar.
    const folders = starterBoard(chrome([folder('work', [link('a')]), folder('empty', [])]));
    expect(ids(folders)).toEqual([['folder:work']]);
  });

  it('puts each group into the shortest of three columns', () => {
    const bar = ['p', 'q', 'r', 's'].map(id => folder(id, [link(`${id}1`)]));
    const board = starterBoard(chrome([folder('big', [link('a'), link('b'), link('c')]), ...bar]));
    expect(ids(board)).toEqual([
      ['folder:big'],
      ['folder:p', 'folder:r'],
      ['folder:q', 'folder:s'],
    ]);
  });

  it('falls back to another root, then to nothing', () => {
    expect(ids(starterBoard(chrome([], [link('a')])))).toEqual([['folder:2']]);
    expect(starterBoard(chrome([])).columns).toEqual([]);
  });

  it('is kept through restore, which checks it like any stored board', () => {
    const draft = starterBoard(tree);
    // What the page saves with one group left out: its column closes.
    const columns = draft.columns
      .map(column => column.filter(item => item.id !== 'folder:work'))
      .filter(column => column.length);
    const kept = changeBoard(
      EMPTY_BOARD,
      { type: 'restore', board: { columns }, over: EMPTY_BOARD },
      tree,
    );
    expect(ids(kept)).toEqual([['folder:1'], ['folder:read']]);
    // A folder deleted since the proposal was drawn is not kept.
    const stale = { columns: [[group('1')], [group('gone')]] };
    expect(
      ids(changeBoard(EMPTY_BOARD, { type: 'restore', board: stale, over: EMPTY_BOARD }, tree)),
    ).toEqual([['folder:1']]);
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
