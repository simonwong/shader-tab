import { describe, expect, it } from 'vitest';
import { followPage, leavePage, type PageSwitch } from './page-switch';

const start = (board: boolean): PageSwitch => ({ board, ready: false, switched: false });

describe('page switch', () => {
  it('keeps the same state when nothing changed', () => {
    const page = followPage(start(true), true, true);
    expect(followPage(page, true, true)).toBe(page);
  });

  it('does not count the cached layout giving way to the saved one as a switch', () => {
    expect(followPage(start(true), false, true)).toEqual({
      board: false,
      ready: true,
      switched: false,
    });
    expect(followPage(start(false), true, true)).toEqual({
      board: true,
      ready: true,
      switched: false,
    });
  });

  it('shows the navigation page at once when it is chosen', () => {
    const page = followPage(start(false), false, true);
    expect(followPage(page, true, true)).toEqual({ board: true, ready: true, switched: true });
  });

  it('keeps the navigation page through its exit', () => {
    const page = followPage(start(true), true, true);
    const leaving = followPage(page, false, true);
    expect(leaving).toBe(page);
    expect(leavePage(leaving)).toEqual({ board: false, ready: true, switched: true });
  });

  it('takes the navigation page back when it is chosen again mid-exit', () => {
    const page = followPage(start(true), true, true);
    expect(followPage(followPage(page, false, true), true, true)).toBe(page);
  });

  it('stays switched afterwards', () => {
    const left = leavePage(followPage(start(true), true, true));
    expect(followPage(left, false, true)).toBe(left);
    expect(followPage(left, true, true).switched).toBe(true);
  });
});
