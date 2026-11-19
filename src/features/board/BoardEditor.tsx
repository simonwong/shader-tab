import { useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Dialog } from '@base-ui/react/dialog';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, DragDropVerticalIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import { SiteMark } from '../../components/SiteMark';
import { flattenBookmarks, type Bookmark, type BookmarkNode } from '../bookmarks/model';
import { BookmarkPicker } from '../settings/BookmarkPicker';
import { bookmarkPickerTree } from '../settings/bookmark-tree';
import { FolderMark } from './Group';
import { MAX_GROUP_ITEMS, MAX_GROUPS } from './model';
import { boardFolders, folderGroupId, type BoardGroupView } from './operations';

/** Rows of a folder group shown while editing, enough to tell the groups apart. */
const PREVIEW_ROWS = 4;

/*
 * Ids in the drag context. A group goes by its own id (`folder:…`, `list:…`).
 * A bookmark in a list group goes by the group it rested in and its bookmark
 * id, so the same bookmark in two groups stays two rows, and a row keeps its id
 * while a drag carries it to another group.
 */
const COLUMN = 'column:';
const ITEM = 'item|';
const ITEMS = 'items|';
const itemKey = (groupId: string, bookmarkId: string) => `${ITEM}${groupId}|${bookmarkId}`;
const bookmarkOf = (key: string) => key.slice(key.lastIndexOf('|') + 1);
const isItem = (id: unknown) => String(id).startsWith(ITEM);
const rowCount = (group: BoardGroupView) =>
  group.entries.filter(entry => entry.type !== 'divider').length;

type Lists = Record<string, string[]>;

/** The column holding group `id`, or the column a column id names. */
function columnOf(columns: string[][], id: string): number {
  if (id.startsWith(COLUMN)) return Number(id.slice(COLUMN.length));
  return columns.findIndex(column => column.includes(id));
}

/** The list group holding row `id`, or the group a list's own drop area names. */
function listOf(lists: Lists, id: string): string | undefined {
  if (id.startsWith(ITEMS)) return id.slice(ITEMS.length);
  return Object.keys(lists).find(groupId => lists[groupId]!.includes(id));
}

/**
 * A bookmark lands on rows and lists, a group on groups and columns: the one
 * under the pointer, a row or group before the area around it; the nearest for
 * the keyboard.
 */
const collide: CollisionDetection = args => {
  const item = isItem(args.active.id);
  const droppableContainers = args.droppableContainers.filter(({ id }) => {
    const text = String(id);
    return item === (text.startsWith(ITEM) || text.startsWith(ITEMS));
  });
  const hits = pointerWithin({ ...args, droppableContainers });
  if (!hits.length) return closestCorners({ ...args, droppableContainers });
  const inner = hits.find(({ id }) => {
    const text = String(id);
    return !text.startsWith(COLUMN) && !text.startsWith(ITEMS);
  });
  return inner ? [inner] : hits;
};

function ItemRow({ bookmark, children }: { bookmark: Bookmark; children?: ReactNode }) {
  return (
    <>
      <SiteMark bookmark={bookmark} size="menu" />
      <span className="truncate">{bookmark.title}</span>
      {children}
    </>
  );
}

function EditItem({
  id,
  bookmark,
  onRemove,
}: {
  id: string;
  bookmark: Bookmark;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className="board-row board-item"
      aria-label={t('dragLabel', { title: bookmark.title })}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <ItemRow bookmark={bookmark}>
        <button
          className="icon-button remove-button"
          aria-label={t('removeLabel', { title: bookmark.title })}
          // The row is the drag handle; a press on the button is only a click.
          onPointerDown={event => event.stopPropagation()}
          onKeyDown={event => event.stopPropagation()}
          onClick={onRemove}
        >
          <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} size={12} />
        </button>
      </ItemRow>
    </div>
  );
}

/** A list group's bookmarks: rows to drag, and room to drop one when it holds none. */
function EditList({
  groupId,
  keys,
  bookmarks,
  onRemove,
}: {
  groupId: string;
  keys: string[];
  bookmarks: ReadonlyMap<string, Bookmark>;
  onRemove: (key: string) => void;
}) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: `${ITEMS}${groupId}` });
  return (
    <div ref={setNodeRef} className="board-list-edit" data-over={isOver || undefined}>
      <SortableContext items={keys} strategy={verticalListSortingStrategy}>
        {keys.map(key => {
          const bookmark = bookmarks.get(bookmarkOf(key));
          return (
            bookmark && (
              <EditItem key={key} id={key} bookmark={bookmark} onRemove={() => onRemove(key)} />
            )
          );
        })}
      </SortableContext>
      {!keys.length && <p className="board-group-empty">{t('boardListEmpty')}</p>}
    </div>
  );
}

function GroupBar({
  count,
  handle,
  title,
  remove,
}: {
  count: number;
  handle: ReactNode;
  title: ReactNode;
  remove?: ReactNode;
}) {
  return (
    <div className="board-group-bar">
      {handle}
      {title}
      <span className="folder-count">{count}</span>
      {remove}
    </div>
  );
}

/** The first rows of a group, as a reminder of what it holds. */
function Preview({ group }: { group: BoardGroupView }) {
  const entries = group.entries.filter(entry => entry.type !== 'divider');
  return (
    <>
      {entries.slice(0, PREVIEW_ROWS).map(entry => (
        <div key={entry.id} className="board-row">
          {entry.type === 'link' ? <ItemRow bookmark={entry.bookmark} /> : <FolderMark />}
          {entry.type === 'folder' && <span className="truncate">{entry.title}</span>}
        </div>
      ))}
      {entries.length > PREVIEW_ROWS && (
        <div className="board-row board-more">+{entries.length - PREVIEW_ROWS}</div>
      )}
    </>
  );
}

function EditGroup({
  group,
  count,
  children,
  onRename,
  onRemove,
}: {
  group: BoardGroupView;
  count: number;
  children: ReactNode;
  onRename: (title: string) => void;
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
  } = useSortable({ id: group.id });
  const shownTitle = group.title || t('boardUntitledGroup');
  // What is being typed; the saved title shows otherwise.
  const [typed, setTyped] = useState<string>();
  const reverted = useRef(false);
  const finish = () => {
    const title = reverted.current ? group.title : (typed ?? group.title).trim();
    reverted.current = false;
    setTyped(undefined);
    // An empty title, or the folder's own name, goes back to following the folder.
    if (title !== group.title) onRename(title === group.name ? '' : title);
  };
  return (
    <section
      ref={setNodeRef}
      className="board-group board-group-edit"
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <GroupBar
        count={count}
        handle={
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className="drag-handle"
            aria-label={t('dragLabel', { title: shownTitle })}
          >
            <HugeiconsIcon aria-hidden="true" icon={DragDropVerticalIcon} size={16} />
          </button>
        }
        title={
          <input
            className="board-title-input"
            aria-label={t('boardGroupTitle')}
            placeholder={group.name || t('boardUntitledGroup')}
            value={typed ?? group.title}
            maxLength={60}
            onChange={event => setTyped(event.target.value)}
            onBlur={finish}
            onKeyDown={event => {
              if (event.key !== 'Enter' && event.key !== 'Escape') return;
              reverted.current = event.key === 'Escape';
              event.currentTarget.blur();
            }}
          />
        }
        remove={
          <button
            className="icon-button remove-button"
            aria-label={t('removeLabel', { title: shownTitle })}
            onClick={onRemove}
          >
            <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} size={14} />
          </button>
        }
      />
      {children}
    </section>
  );
}

function Column({ index, ids, children }: { index: number; ids: string[]; children: ReactNode }) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: `${COLUMN}${index}` });
  return (
    <div
      ref={setNodeRef}
      className="board-column board-column-edit"
      data-over={isOver || undefined}
      data-empty={!ids.length || undefined}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
      {!ids.length && <p className="board-column-new">{t('boardNewColumn')}</p>}
    </div>
  );
}

/** Adds bookmarks to one list group; each lands as it is picked. */
function BookmarkAdder({
  tree,
  held,
  onAdd,
  onClose,
}: {
  tree: BookmarkNode[];
  /** Ids of the bookmarks the group holds. */
  held: Set<string>;
  onAdd: (bookmarkId: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const untitled = t('untitledFolder');
  const total = useMemo(() => flattenBookmarks(tree).length, [tree]);
  const entries = useMemo(
    () => bookmarkPickerTree(tree, deferredQuery, untitled),
    [tree, deferredQuery, untitled],
  );
  const full = held.size >= MAX_GROUP_ITEMS;
  return (
    <Dialog.Root open onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="settings-overlay" />
        <Dialog.Popup className="glass board-picker ui-surface">
          <Dialog.Title className="board-picker-title">{t('boardAddBookmarks')}</Dialog.Title>
          <label className="search-field">
            <HugeiconsIcon aria-hidden="true" icon={Search01Icon} size={15} />
            <span className="sr-only">{t('searchBookmarks')}</span>
            <input
              type="search"
              placeholder={t('searchPlaceholder', { count: total })}
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
          <div className="board-picker-list" aria-label={t('bookmarkFolders')}>
            <BookmarkPicker
              key={deferredQuery}
              entries={entries}
              selected={held}
              searching={Boolean(deferredQuery.trim())}
              disabled={false}
              full={full}
              onAdd={onAdd}
            />
            {!entries.length && (
              <p className="quiet-state">{t(query ? 'noMatches' : 'addBookmarksHint')}</p>
            )}
          </div>
          {full && (
            <p className="board-picker-hint" role="status">
              {t('boardGroupFull', { count: MAX_GROUP_ITEMS })}
            </p>
          )}
          <footer className="board-picker-actions">
            <Dialog.Close className="small-button">{t('boardDone')}</Dialog.Close>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface EditorProps {
  /** The groups as shown, in the columns that fit the window. */
  columns: BoardGroupView[][];
  tree: BookmarkNode[];
  /** Whether one more column stands open after the last. */
  spare: boolean;
  /** The columns after a drop, as group ids, without the empty ones. */
  onArrange: (columns: string[][]) => void;
  onRename: (id: string, title: string) => void;
  onRemove: (id: string) => void;
  /** Stops a folder group following its folder, so its bookmarks can be edited. */
  onToList: (id: string) => void;
  /** What the named list groups now hold: bookmark ids in order. */
  onItems: (items: Lists) => void;
}

interface Drag {
  id: string;
  columns: string[][];
  lists: Lists;
}

/**
 * The board's groups while editing: drag groups between columns, rename and
 * remove them, and in list groups add, drag and remove single bookmarks.
 */
export function BoardEditor({
  columns,
  tree,
  spare,
  onArrange,
  onRename,
  onRemove,
  onToList,
  onItems,
}: EditorProps) {
  const { t } = useI18n();
  const groups = useMemo(() => new Map(columns.flat().map(group => [group.id, group])), [columns]);
  const bookmarks = useMemo(() => {
    const held = new Map<string, Bookmark>();
    for (const group of groups.values())
      for (const entry of group.entries)
        if (entry.type === 'link') held.set(entry.id, entry.bookmark);
    return held;
  }, [groups]);
  const resting = useMemo(() => {
    const ids = columns.map(column => column.map(group => group.id));
    const lists: Lists = {};
    for (const group of groups.values())
      if (group.kind === 'list')
        lists[group.id] = group.entries.map(entry => itemKey(group.id, entry.id));
    return { columns: spare ? [...ids, []] : ids, lists };
  }, [columns, groups, spare]);
  // The columns and lists as the drag has them so far; the board's own otherwise.
  const [drag, setDrag] = useState<Drag>();
  const shown = drag ?? resting;
  const [adding, setAdding] = useState<string>();
  const addingTo = adding === undefined ? undefined : resting.lists[adding];
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const titleOf = (id: unknown) =>
    isItem(id)
      ? (bookmarks.get(bookmarkOf(String(id)))?.title ?? '')
      : groups.get(String(id))?.title || t('boardUntitledGroup');
  const placeOf = (id: unknown) => {
    const text = String(id);
    const around =
      (isItem(id) ? Object.values(shown.lists) : shown.columns).find(ids => ids.includes(text)) ??
      [];
    return { position: around.indexOf(text) + 1, count: around.length };
  };

  /** Carries the dragged row or group into the list or column it is over; within one, the sortable shifts rows itself. */
  function dragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const id = String(active.id);
    const overId = String(over.id);
    const translated = active.rect.current.translated;
    const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
    const carry = (into: string[]) => {
      const overIndex = into.indexOf(overId);
      const at = overIndex < 0 ? into.length : overIndex + (below ? 1 : 0);
      return [...into.slice(0, at), id, ...into.slice(at)];
    };
    setDrag(current => {
      if (!current) return current;
      if (isItem(id)) {
        const from = listOf(current.lists, id);
        const to = listOf(current.lists, overId);
        const into = to === undefined ? undefined : current.lists[to];
        if (from === undefined || to === undefined || !into || from === to) return current;
        // A group holds a bookmark once, and only so many.
        if (into.length >= MAX_GROUP_ITEMS) return current;
        if (into.some(key => bookmarkOf(key) === bookmarkOf(id))) return current;
        return {
          ...current,
          lists: {
            ...current.lists,
            [from]: current.lists[from]!.filter(key => key !== id),
            [to]: carry(into),
          },
        };
      }
      const from = columnOf(current.columns, id);
      const to = columnOf(current.columns, overId);
      if (from < 0 || !current.columns[to] || from === to) return current;
      const next = current.columns.map(column => column.filter(other => other !== id));
      next[to] = carry(next[to]!);
      return { ...current, columns: next };
    });
  }

  function dragEnd({ active, over }: DragEndEvent) {
    setDrag(undefined);
    if (!drag || !over) return;
    const id = String(active.id);
    const overId = String(over.id);
    const settle = (ids: string[]) => {
      const from = ids.indexOf(id);
      const to = ids.indexOf(overId);
      return from >= 0 && to >= 0 && from !== to ? arrayMove(ids, from, to) : ids;
    };
    if (isItem(id)) {
      const changed: Lists = {};
      for (const [groupId, keys] of Object.entries(drag.lists)) {
        const settled = settle(keys);
        if (settled.join() !== resting.lists[groupId]?.join())
          changed[groupId] = settled.map(bookmarkOf);
      }
      if (Object.keys(changed).length) onItems(changed);
      return;
    }
    const arranged = drag.columns.map(settle).filter(ids => ids.length);
    if (JSON.stringify(arranged) !== JSON.stringify(resting.columns.filter(ids => ids.length)))
      onArrange(arranged);
  }

  const liftedGroup = drag && groups.get(drag.id);
  const liftedItem = drag && isItem(drag.id) ? bookmarks.get(bookmarkOf(drag.id)) : undefined;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collide}
      onDragStart={({ active }) => setDrag({ id: String(active.id), ...resting })}
      onDragOver={dragOver}
      onDragEnd={dragEnd}
      onDragCancel={() => setDrag(undefined)}
      accessibility={{
        screenReaderInstructions: { draggable: t('dragInstructions') },
        announcements: {
          onDragStart: ({ active }) => t('dragStarted', { title: titleOf(active.id) }),
          onDragOver: () => undefined,
          onDragEnd: ({ active, over }) =>
            t(over ? 'dragEnded' : 'dragCancelled', {
              title: titleOf(active.id),
              ...placeOf(active.id),
            }),
          onDragCancel: ({ active }) => t('dragCancelled', { title: titleOf(active.id) }),
        },
      }}
    >
      {shown.columns.map((ids, index) => (
        // Columns have no identity of their own; a drop zone is named by its place.
        // oxlint-disable-next-line react/no-array-index-key
        <Column key={index} index={index} ids={ids}>
          {ids.map(id => {
            const group = groups.get(id);
            if (!group) return null;
            const keys = shown.lists[id];
            return (
              <EditGroup
                key={id}
                group={group}
                count={keys ? keys.length : rowCount(group)}
                onRename={title => onRename(id, title)}
                onRemove={() => onRemove(id)}
              >
                {keys ? (
                  <>
                    <EditList
                      groupId={id}
                      keys={keys}
                      bookmarks={bookmarks}
                      onRemove={key =>
                        onItems({ [id]: keys.filter(other => other !== key).map(bookmarkOf) })
                      }
                    />
                    <button
                      className="text-button board-group-action"
                      onClick={() => setAdding(id)}
                    >
                      {t('boardAddBookmarks')}
                    </button>
                  </>
                ) : (
                  <>
                    <Preview group={group} />
                    <button
                      className="text-button board-group-action"
                      title={t('boardToListHint')}
                      onClick={() => onToList(id)}
                    >
                      {t('boardToList')}
                    </button>
                  </>
                )}
              </EditGroup>
            );
          })}
        </Column>
      ))}
      {/* The board's backdrop filter would anchor a fixed overlay to the board; the body does not. */}
      {createPortal(
        <DragOverlay>
          {liftedItem ? (
            <div className="glass board-row board-item board-item-lifted ui-surface">
              <ItemRow bookmark={liftedItem} />
            </div>
          ) : (
            liftedGroup && (
              <div className="glass board-group board-group-edit board-group-lifted ui-surface">
                <GroupBar
                  count={rowCount(liftedGroup)}
                  handle={
                    <span className="drag-handle">
                      <HugeiconsIcon aria-hidden="true" icon={DragDropVerticalIcon} size={16} />
                    </span>
                  }
                  title={
                    <span className="board-title-input truncate">
                      {liftedGroup.title || t('boardUntitledGroup')}
                    </span>
                  }
                />
                <Preview group={liftedGroup} />
              </div>
            )
          )}
        </DragOverlay>,
        document.body,
      )}
      {adding !== undefined && addingTo && (
        <BookmarkAdder
          tree={tree}
          held={new Set(addingTo.map(bookmarkOf))}
          onAdd={bookmarkId => onItems({ [adding]: [...addingTo.map(bookmarkOf), bookmarkId] })}
          onClose={() => setAdding(undefined)}
        />
      )}
    </DndContext>
  );
}

interface PickerProps {
  tree: BookmarkNode[];
  /** Ids of the groups already on the board. */
  added: ReadonlySet<string>;
  /** Groups the board can still take. */
  room: number;
  onAdd: (folderIds: string[]) => void;
  onClose: () => void;
}

/** Picks bookmark folders to add as groups, several at a time. */
export function FolderPicker({ tree, added, room, onAdd, onClose }: PickerProps) {
  const { t } = useI18n();
  const untitled = t('untitledFolder');
  const folders = useMemo(() => boardFolders(tree, untitled), [tree, untitled]);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const full = picked.size >= room;
  return (
    <Dialog.Root open onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="settings-overlay" />
        <Dialog.Popup className="glass board-picker ui-surface">
          <Dialog.Title className="board-picker-title">{t('boardAddFolders')}</Dialog.Title>
          <Dialog.Description className="board-picker-hint">
            {t('boardEmptyHint')}
          </Dialog.Description>
          <ul className="board-picker-list">
            {folders.map(folder => {
              const onBoard = added.has(folderGroupId(folder.id));
              const checked = onBoard || picked.has(folder.id);
              return (
                <li key={folder.id}>
                  <label
                    className="board-picker-row"
                    style={{ paddingInlineStart: 10 + folder.depth * 18 }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={onBoard || (!checked && full)}
                      onChange={event => {
                        const next = new Set(picked);
                        if (event.target.checked) next.add(folder.id);
                        else next.delete(folder.id);
                        setPicked(next);
                      }}
                    />
                    <FolderMark />
                    <span className="truncate">{folder.title}</span>
                    <span className="folder-count">{folder.links}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {full && (
            <p className="board-picker-hint" role="status">
              {t('boardGroupsLimit', { count: MAX_GROUPS })}
            </p>
          )}
          <footer className="board-picker-actions">
            <Dialog.Close className="text-button">{t('cancel')}</Dialog.Close>
            <button
              className="small-button"
              disabled={!picked.size}
              onClick={() => {
                onAdd(folders.flatMap(folder => (picked.has(folder.id) ? [folder.id] : [])));
                onClose();
              }}
            >
              {t('boardAddCount', { count: picked.size })}
            </button>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
