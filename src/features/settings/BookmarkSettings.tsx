import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { HugeiconsIcon } from '@hugeicons/react';
import { DragDropVerticalIcon, Search01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import { titleWhenCut } from '../../components/cut-title';
import { SiteMark } from '../../components/SiteMark';
import { UndoToast } from '../../components/UndoToast';
import type { MessageKey } from '../../i18n/en';
import type { Bookmark, BookmarkNode } from '../bookmarks/model';
import { BOOKMARK_SORTS, isBookmarkSort, type BookmarkSort } from '../bookmarks/sorting';
import { MAX_FAVORITES, type FavoriteAction } from '../favorites/model';
import { BookmarkPicker } from './BookmarkPicker';
import { bookmarkPickerTree } from './bookmark-tree';
import { Row } from './controls';

interface Props {
  bookmarks: Bookmark[];
  tree: BookmarkNode[];
  /** Favorites in display order; already reflects edits that are still saving. */
  favorites: Bookmark[];
  sort: BookmarkSort;
  /** The navigation page is showing, which has no place for favorites. */
  board: boolean;
  disabled: boolean;
  /** Holds the section; what lies over it, wherever it is scrolled to, goes here. */
  overlay: HTMLElement | null;
  /** Resolves false when the save failed and the edit was rolled back. */
  onChange: (action: FavoriteAction) => Promise<boolean>;
  onSortChange: (sort: BookmarkSort) => void;
}

const SORT_LABELS: Record<BookmarkSort, MessageKey> = {
  chrome: 'sortChrome',
  'name-asc': 'sortNameAsc',
  'name-desc': 'sortNameDesc',
  newest: 'sortNewest',
  oldest: 'sortOldest',
  recent: 'sortRecent',
};

/** How long a removed row takes to fold away: `pinned-fold` in global.css. */
const FOLD_MS = 220;

/** A row that was removed, and its place among the others. */
interface Removed {
  bookmark: Bookmark;
  index: number;
}

function SortableRow({
  bookmark,
  disabled,
  state,
  onRemove,
}: {
  bookmark: Bookmark;
  disabled: boolean;
  /** Removed and folding away, with nothing left to press; or back after Undo, and unfolding. */
  state?: 'leaving' | 'returning';
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: bookmark.id, disabled: disabled || state === 'leaving' });
  if (state === 'leaving')
    return (
      <li className="pinned-leaving" aria-hidden="true">
        <span className="drag-handle">
          <HugeiconsIcon icon={DragDropVerticalIcon} size={16} strokeWidth={1.8} />
        </span>
        <SiteMark bookmark={bookmark} size="small" />
        <span className="truncate">{bookmark.title}</span>
      </li>
    );
  return (
    <li
      ref={setNodeRef}
      className={`pinned-row ${isDragging ? 'is-dragging' : ''}`}
      data-returning={state === 'returning' || undefined}
      onPointerEnter={titleWhenCut}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        className="drag-handle"
        aria-label={t('dragLabel', { title: bookmark.title })}
      >
        <HugeiconsIcon aria-hidden="true" icon={DragDropVerticalIcon} size={16} strokeWidth={1.8} />
      </button>
      <SiteMark bookmark={bookmark} size="small" />
      <span className="truncate">{bookmark.title}</span>
      <button
        className="icon-button remove-button"
        aria-label={t('removeLabel', { title: bookmark.title })}
        disabled={disabled}
        onClick={onRemove}
      >
        <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} size={14} />
      </button>
    </li>
  );
}

/** The order bookmarks are listed in, and which of them are favorites. */
export function BookmarkSettings({
  bookmarks,
  tree,
  favorites,
  sort,
  board,
  disabled,
  overlay,
  onChange,
  onSortChange,
}: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const ids = useMemo(() => favorites.map(bookmark => bookmark.id), [favorites]);
  // Local order so a drop lands immediately; it follows saved data and rolls back if the save fails.
  const [moved, setMoved] = useState<{ from: string[]; order: string[] }>();
  const order = moved?.from === ids ? moved.order : ids;
  const byId = useMemo(
    () => new Map(favorites.map(bookmark => [bookmark.id, bookmark])),
    [favorites],
  );
  const rows = order.flatMap(id => byId.get(id) ?? []);
  const titleOf = (id: unknown) => byId.get(String(id))?.title ?? '';
  const deferredQuery = useDeferredValue(query);
  const entries = useMemo(
    () => bookmarkPickerTree(tree, deferredQuery, t('untitledFolder')),
    [tree, deferredQuery, t],
  );
  const selected = useMemo(() => new Set(ids), [ids]);
  const full = favorites.length >= MAX_FAVORITES;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Of the changes made here only the last can be undone.
  const [undo, setUndo] = useState<Removed>();
  const [leaving, setLeaving] = useState<Removed>();
  const [returning, setReturning] = useState<string>();
  const latestChange = useRef(0);
  const endUndo = useCallback(() => setUndo(undefined), []);
  const change = (action: FavoriteAction, onDone?: (saved: boolean) => void) => {
    const turn = ++latestChange.current;
    setUndo(undefined);
    setReturning(undefined);
    return onChange(action).then(saved => {
      if (turn === latestChange.current) onDone?.(saved);
      return saved;
    });
  };
  const remove = (bookmark: Bookmark) => {
    const removed = { bookmark, index: order.indexOf(bookmark.id) };
    setLeaving(removed);
    // Offered once it is saved.
    void change({ type: 'remove', id: bookmark.id }, saved => saved && setUndo(removed));
  };
  const takeBack = (removed: Removed) => {
    const { bookmark, index } = removed;
    void change({ type: 'add', id: bookmark.id, toIndex: index }, saved => {
      if (!saved) setUndo(removed);
    });
    setReturning(bookmark.id);
  };
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(undefined), FOLD_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  // A removal that fails to save brings its row back before it has folded.
  const folding = leaving && !byId.has(leaving.bookmark.id) ? leaving : undefined;
  const shown = folding ? rows.toSpliced(folding.index, 0, folding.bookmark) : rows;

  const list = useRef<HTMLUListElement>(null);
  // Undo goes away as it is pressed; the row it brought back takes the focus.
  useLayoutEffect(() => {
    if (returning) list.current?.querySelector<HTMLElement>('[data-returning] button')?.focus();
  }, [returning]);

  // The list grows above the bookmarks to add. While the pointer or the focus is on those they stay
  // where they are and the section scrolls, or the next press would land on another bookmark.
  const picker = useRef<HTMLDivElement>(null);
  const pickerAt = useRef<{ ids: string[]; top: number; scroll: number }>(undefined);
  useEffect(() => {
    const scroller = picker.current?.closest('.settings-content');
    if (!scroller) return;
    const scrolled = () => {
      if (pickerAt.current) pickerAt.current.scroll = scroller.scrollTop;
    };
    scroller.addEventListener('scroll', scrolled, { passive: true });
    return () => scroller.removeEventListener('scroll', scrolled);
  }, []);
  useLayoutEffect(() => {
    const element = picker.current;
    const scroller = element?.closest('.settings-content');
    if (!element || !scroller) return;
    const before = pickerAt.current;
    const top = element.offsetTop;
    if (
      before &&
      before.ids !== ids &&
      (element.matches(':hover') || element.contains(document.activeElement))
    ) {
      // From where it was scrolled to before: by now Chrome may have moved it, by its own anchoring or as the list got shorter.
      const target = before.scroll + top - before.top;
      scroller.scrollTop = target;
      const missing = target - scroller.scrollTop;
      // A section with nothing to scroll yet gets the room to.
      if (missing > 0) {
        element.style.minHeight = `${element.offsetHeight + missing}px`;
        scroller.scrollTop = target;
      }
    }
    pickerAt.current = { ids, top, scroll: scroller.scrollTop };
  });

  function dragEnd(event: DragEndEvent) {
    const id = String(event.active.id);
    const from = order.indexOf(id);
    const to = event.over ? order.indexOf(String(event.over.id)) : -1;
    if (from < 0 || to < 0 || from === to) return;
    setMoved({ from: ids, order: arrayMove(order, from, to) });
    void change({ type: 'move', id, toIndex: to }).then(saved => {
      if (!saved) setMoved(undefined);
    });
  }

  return (
    <>
      <section className="settings-group">
        <Row label={t('bookmarkSort')} hint={t('sortNote')} htmlFor="bookmark-sort">
          <select
            id="bookmark-sort"
            className="setting-select"
            value={sort}
            disabled={disabled}
            onChange={event => {
              if (isBookmarkSort(event.target.value)) onSortChange(event.target.value);
            }}
          >
            {BOOKMARK_SORTS.map(id => (
              <option key={id} value={id}>
                {t(SORT_LABELS[id])}
              </option>
            ))}
          </select>
        </Row>
      </section>
      <section className="settings-group favorites-settings" aria-labelledby="favorites-heading">
        <header className="section-heading">
          <h3 id="favorites-heading">
            {t('favorites')}{' '}
            <span>
              {favorites.length}/{MAX_FAVORITES}
            </span>
          </h3>
          <p>{t(board ? 'favoritesBoardHint' : 'favoritesHint')}</p>
        </header>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={dragEnd}
          accessibility={{
            screenReaderInstructions: { draggable: t('dragInstructions') },
            announcements: {
              onDragStart: ({ active }) => t('dragStarted', { title: titleOf(active.id) }),
              onDragOver: ({ active, over }) =>
                over
                  ? t('dragOver', {
                      title: titleOf(active.id),
                      position: order.indexOf(String(over.id)) + 1,
                      count: order.length,
                    })
                  : undefined,
              onDragEnd: ({ active, over }) =>
                t(over ? 'dragEnded' : 'dragCancelled', {
                  title: titleOf(active.id),
                  position: order.indexOf(String(over?.id)) + 1,
                  count: order.length,
                }),
              onDragCancel: ({ active }) => t('dragCancelled', { title: titleOf(active.id) }),
            },
          }}
        >
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ul className="pinned-list" ref={list}>
              {shown.map(bookmark => (
                <SortableRow
                  key={bookmark.id}
                  bookmark={bookmark}
                  disabled={disabled}
                  state={
                    bookmark === folding?.bookmark
                      ? 'leaving'
                      : bookmark.id === returning
                        ? 'returning'
                        : undefined
                  }
                  onRemove={() => remove(bookmark)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
        {!shown.length && <p className="quiet-state">{t('favoritesEmpty')}</p>}
      </section>
      <section className="settings-group add-bookmarks" aria-labelledby="add-bookmarks-heading">
        <h3 id="add-bookmarks-heading">{t('addFromChrome')}</h3>
        <label className="search-field">
          <HugeiconsIcon aria-hidden="true" icon={Search01Icon} size={15} />
          <span className="sr-only">{t('searchBookmarks')}</span>
          <input
            type="search"
            placeholder={t('searchPlaceholder', { count: bookmarks.length })}
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </label>
        <div ref={picker} className="bookmark-picker" aria-label={t('bookmarkFolders')}>
          <BookmarkPicker
            key={deferredQuery}
            entries={entries}
            selected={selected}
            searching={Boolean(deferredQuery.trim())}
            disabled={disabled}
            full={full}
            onAdd={id => {
              void change({ type: 'add', id });
            }}
          />
        </div>
        {!entries.length && (
          <p className="quiet-state">{t(query ? 'noMatches' : 'addBookmarksHint')}</p>
        )}
        {full && (
          <p className="muted-label" role="status">
            {t('favoritesFull')}
          </p>
        )}
      </section>
      {overlay &&
        createPortal(
          <UndoToast
            className="settings-toast"
            note={undo && t('boardRemoved')}
            onUndo={() => undo && takeBack(undo)}
            onExpire={endUndo}
          />,
          overlay,
        )}
    </>
  );
}
