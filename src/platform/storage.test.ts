import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BOARD_KEY } from '../features/board/model';
import type { BookmarkNode } from '../features/bookmarks/model';
import { FAVORITES_KEY, MAX_FAVORITES } from '../features/favorites/model';
import { EFFECT_IDS } from '../effects/presets';
import {
  PREFERENCE_PREFIX,
  REMOVED_EFFECTS_KEY,
  toggleEffect,
} from '../features/preferences/model';
import { variantShuffleKey } from '../features/preferences/variant-shuffle';
import { createStorage, type Store, type StorageOptions } from './storage';

function memoryStore(initial: Record<string, unknown> = {}) {
  const items: Record<string, unknown> = structuredClone(initial);
  const listeners = new Set<(keys: string[]) => void>();
  const notify = (keys: string[]) => listeners.forEach(listener => listener(keys));
  const store = {
    items,
    get: vi.fn<Store['get']>(async keys =>
      structuredClone(
        keys === null
          ? items
          : Object.fromEntries(keys.filter(key => key in items).map(key => [key, items[key]])),
      ),
    ),
    set: async (next: Record<string, unknown>) => {
      Object.assign(items, structuredClone(next));
      notify(Object.keys(next));
    },
    remove: async (keys: string[]) => {
      for (const key of keys) delete items[key];
      notify(keys);
    },
    watch: (matches: (key: string) => boolean, listener: () => void) => {
      const handle = (keys: string[]) => {
        if (keys.some(matches)) listener();
      };
      listeners.add(handle);
      return () => listeners.delete(handle);
    },
  } satisfies Store & { items: Record<string, unknown> };
  return store;
}

const link = (id: string): BookmarkNode => ({ id, title: id, url: `https://${id}.example/` });
let tree: BookmarkNode[];
const storage = (store: Store, options: Partial<StorageOptions> = {}) =>
  createStorage({
    store,
    getTree: async () => structuredClone(tree),
    lockPrefix: 'test:',
    ...options,
  });

beforeEach(() => {
  tree = [
    {
      id: '0',
      title: '',
      children: [{ id: '1', title: 'Bar', children: 'abcdefghijkl'.split('').map(link) }],
    },
  ];
  // Exclusive per-name locks, like the Web Locks API.
  const queues = new Map<string, Promise<unknown>>();
  vi.stubGlobal('navigator', {
    locks: {
      request: (name: string, task: () => Promise<unknown>) => {
        const run = (queues.get(name) ?? Promise.resolve()).then(task);
        queues.set(
          name,
          run.catch(() => {}),
        );
        return run;
      },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

it('returns the bag head after one read and records it in the background', async () => {
  const store = memoryStore({
    [variantShuffleKey('pixel-blast')]: { remaining: ['circle', 'diamond'], last: 'square' },
  });
  const draw = await storage(store).nextEffectVariant('pixel-blast', []);
  expect(draw.variant).toBe('circle');
  await draw.saved;
  expect(store.items[variantShuffleKey('pixel-blast')]).toEqual({
    remaining: ['diamond'],
    last: 'circle',
  });
});

it('shares one full read between favorites and preferences at startup only', async () => {
  const store = memoryStore();
  const platform = storage(store);
  await Promise.all([platform.getFavorites(), platform.getPreferences()]);
  expect(store.get).toHaveBeenCalledTimes(1);
  await Promise.all([platform.getFavorites(), platform.getPreferences()]);
  expect(store.get).toHaveBeenCalledTimes(3);
});

it('writes favorites with URLs and removes legacy keys on the first ordered write', async () => {
  const store = memoryStore({ 'favorite:v1:a': true, 'favorite:v1:gone': true });
  await storage(store).updateFavorites({ type: 'add', id: 'b' });
  expect(store.items).toEqual({
    [FAVORITES_KEY]: [
      { id: 'a', url: 'https://a.example/' },
      { id: 'b', url: 'https://b.example/' },
    ],
  });
});

it('lets only one of two concurrent adds take the last favorite slot', async () => {
  const ids = 'abcdefghi'.split('');
  const store = memoryStore({ [FAVORITES_KEY]: ids });
  const platform = storage(store);
  const results = await Promise.allSettled([
    platform.updateFavorites({ type: 'add', id: 'j' }),
    platform.updateFavorites({ type: 'add', id: 'k' }),
  ]);
  expect(results.map(result => result.status)).toEqual(['fulfilled', 'rejected']);
  expect(await platform.getFavorites()).toHaveLength(MAX_FAVORITES);
});

it('imports under the favorites lock, so a concurrent add keeps the total at the limit', async () => {
  const store = memoryStore({ [FAVORITES_KEY]: ['a', 'b'] });
  const platform = storage(store);
  await Promise.all([
    platform.updateFavorites({ type: 'add', id: 'l' }),
    platform.updateFavorites({ type: 'import', ids: 'abcdefghijk'.split('') }),
  ]);
  const saved = await platform.getFavorites();
  expect(saved.map(ref => ref.id)).toEqual('ablcdefghi'.split(''));
  expect(saved).toHaveLength(MAX_FAVORITES);
});

it('shows sample favorites until one is saved, without ending onboarding', async () => {
  const store = memoryStore();
  const platform = storage(store, { sampleFavorites: [{ id: 'a' }, { id: 'b' }] });
  expect(await platform.getFavorites()).toEqual([{ id: 'a' }, { id: 'b' }]);
  expect((await platform.getPreferences()).onboarding).toBe(true);
  await platform.updateFavorites({ type: 'remove', id: 'a' });
  expect(await platform.getFavorites()).toEqual([{ id: 'b', url: 'https://b.example/' }]);
});

it('applies functional preference updates to the latest stored value', async () => {
  const store = memoryStore({
    [PREFERENCE_PREFIX + 'effects']: ['dithering'],
    [REMOVED_EFFECTS_KEY]: EFFECT_IDS.filter(id => id !== 'dithering'),
  });
  const platform = storage(store);
  await Promise.all([
    platform.updatePreferences(current => ({ effects: [...current.effects, 'pixel-blast'] })),
    platform.updatePreferences(current => ({ effects: [...current.effects, 'data-pixel-arc'] })),
  ]);
  expect(store.items[PREFERENCE_PREFIX + 'effects']).toEqual([
    'dithering',
    'pixel-blast',
    'data-pixel-arc',
  ]);
});

it('keeps a family the user took out of an old pool out after the next read', async () => {
  const store = memoryStore({ [PREFERENCE_PREFIX + 'effects']: ['grain-gradient', 'dithering'] });
  const platform = storage(store);
  expect((await platform.getPreferences()).effects).toContain('water');
  await platform.updatePreferences(current => ({
    effects: toggleEffect(current.effects, 'water'),
  }));
  const { effects } = await platform.getPreferences();
  expect(effects).not.toContain('water');
  expect(effects).toContain('warp');
  expect(store.items[REMOVED_EFFECTS_KEY]).toEqual([
    'shader-gradient',
    'fluted-glass',
    'pixel-blast',
    'data-pixel-arc',
    'water',
  ]);
});

it('adds new families back after an old tab saves its pool over a newer one', async () => {
  const store = memoryStore();
  const platform = storage(store);
  await platform.updatePreferences(current => ({
    effects: toggleEffect(toggleEffect(current.effects, 'water'), 'dithering'),
  }));
  // A 0.6.0 tab knows only the first families and writes the pool alone.
  await store.set({ [PREFERENCE_PREFIX + 'effects']: ['grain-gradient', 'pixel-blast'] });
  const { effects } = await platform.getPreferences();
  expect(effects).toContain('warp');
  expect(effects).not.toContain('water');
  expect(effects).not.toContain('dithering');
});

it('notifies favorites and preferences watchers only of their own keys', async () => {
  const platform = storage(memoryStore());
  const favorites = vi.fn<() => void>();
  const preferences = vi.fn<() => void>();
  platform.watchFavorites(favorites);
  platform.watchPreferences(preferences);
  await (
    await platform.nextEffectVariant('dithering', [])
  ).saved;
  expect(favorites).not.toHaveBeenCalled();
  expect(preferences).not.toHaveBeenCalled();
  await platform.updateFavorites({ type: 'add', id: 'a' });
  await platform.updatePreferences({ motion: 'still' });
  expect(favorites).toHaveBeenCalledTimes(1);
  expect(preferences).toHaveBeenCalledTimes(1);
});

it('adds board groups under one lock, so concurrent tabs keep each other’s groups', async () => {
  tree[0]!.children!.push({ id: 'x', title: 'X', children: [link('m')] });
  tree[0]!.children!.push({ id: 'y', title: 'Y', children: [link('n')] });
  const store = memoryStore();
  const platform = storage(store);
  await Promise.all([
    platform.updateBoard({ type: 'addFolders', folderIds: ['x'] }),
    platform.updateBoard({ type: 'addFolders', folderIds: ['y', 'gone'] }),
  ]);
  const board = await platform.getBoard();
  expect(board.columns.flat().map(group => group.id)).toEqual(['folder:x', 'folder:y']);
  expect(store.items[BOARD_KEY]).toEqual(board);
});

it('notifies board watchers of the board key only', async () => {
  const store = memoryStore();
  const platform = storage(store);
  const listener = vi.fn<() => void>();
  platform.watchBoard(listener);
  await platform.updatePreferences({ appearance: 'night' });
  expect(listener).not.toHaveBeenCalled();
  await platform.updateBoard({ type: 'addFolders', folderIds: ['1'] });
  expect(listener).toHaveBeenCalledTimes(1);
});
