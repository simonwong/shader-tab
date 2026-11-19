import { describe, expect, it } from 'vitest';
import { BOARD_KEY, EMPTY_BOARD, MAX_GROUPS, readBoard, type BoardGroup } from './model';

const group = (folderId: string): BoardGroup => ({
  id: `folder:${folderId}`,
  kind: 'folder',
  folderId,
});

describe('reading the stored board', () => {
  it('is empty without a stored board or with a malformed one', () => {
    expect(readBoard({})).toEqual(EMPTY_BOARD);
    expect(readBoard({ [BOARD_KEY]: 'x' })).toEqual(EMPTY_BOARD);
    expect(readBoard({ [BOARD_KEY]: { columns: [[], 'x'] } })).toEqual(EMPTY_BOARD);
    // Two reads of an empty board are two boards: the page compares saved boards by identity.
    expect(readBoard({})).not.toBe(readBoard({}));
  });

  it('drops unknown kinds, malformed groups and repeated ids, and closes empty columns', () => {
    const board = readBoard({
      [BOARD_KEY]: {
        columns: [
          [group('work'), { id: 'later', kind: 'feed' }, { kind: 'folder', folderId: 'x' }],
          [{ id: 'bad', kind: 'folder' }],
          [group('work'), { id: 'mine', kind: 'list', title: ' ', items: [{ id: 'a' }, 7, 'a'] }],
        ],
      },
    });
    expect(board.columns).toEqual([
      [group('work')],
      [{ id: 'mine', kind: 'list', items: [{ id: 'a' }] }],
    ]);
  });

  it('keeps at most the group limit', () => {
    const many = Array.from({ length: MAX_GROUPS + 5 }, (_, index) => group(`f${index}`));
    const board = readBoard({ [BOARD_KEY]: { columns: [many.slice(0, 20), many.slice(20)] } });
    expect(board.columns.flat()).toHaveLength(MAX_GROUPS);
  });
});
