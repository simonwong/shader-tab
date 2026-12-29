import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEventHandler,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Active,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type Over,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Add01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  DragDropVerticalIcon,
  Search01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import { LiquidGlassPanel } from '../../components/LiquidGlassPanel';
import { titleWhenCut } from '../../components/cut-title';
import { revealFrom } from '../../components/reveal';
import { SiteMark } from '../../components/SiteMark';
import { flattenBookmarks, type Bookmark, type BookmarkNode } from '../bookmarks/model';
import { bookmarkPickerTree, type PickerEntry } from '../settings/bookmark-tree';
import {
  bookmarkOf,
  carried,
  COLUMN,
  columnOf,
  isItem,
  ITEM,
  itemKey,
  ITEMS,
  landing,
  listOf,
  NEW_GROUP,
  settled,
  SOURCE,
  sourceKey,
  type Layout,
  type Lists,
} from './drag';
import { FolderMark } from './Group';
import { MAX_GROUP_ITEMS, MAX_GROUPS } from './model';
import {
  folderGroupId,
  newListId,
  resolveBoard,
  type BoardAction,
  type BoardGroupView,
} from './operations';

/** Rows of one branch of the bookmarks panel shown at a time. */
const BRANCH_ROWS = 40;

interface Source {
  kind: 'folder' | 'link';
  id: string;
}
function sourceOf(id: unknown): Source | undefined {
  const text = String(id);
  if (!text.startsWith(SOURCE)) return undefined;
  const rest = text.slice(SOURCE.length);
  const cut = rest.indexOf('|');
  return { kind: rest.slice(0, cut) === 'folder' ? 'folder' : 'link', id: rest.slice(cut + 1) };
}

/** Ids of the rows a group holds: bookmarks, and folders shown as one row each. */
const rowsOf = (group: BoardGroupView) =>
  group.entries.flatMap(entry => (entry.type === 'divider' ? [] : [entry.id]));

/** What a row shows: a bookmark, or a folder by its name. */
interface RowInfo {
  title: string;
  bookmark?: Bookmark;
}

/** How far inside the board a drop target is: a row, a group's list, a group, a column. */
function depth(id: unknown) {
  const text = String(id);
  if (text.startsWith(ITEM)) return 0;
  if (text.startsWith(ITEMS)) return 1;
  return text.startsWith(COLUMN) ? 3 : 2;
}

/**
 * A row lands on rows and lists, a group on groups and columns, and a bookmark
 * or folder from the panel on any of them: the innermost under the
 * pointer. The keyboard, which has no pointer, takes the nearest; a row dragged
 * from the panel lands nowhere once it leaves the board.
 */
const collide: CollisionDetection = args => {
  const source = sourceOf(args.active.id);
  const item = isItem(args.active.id);
  const droppableContainers = args.droppableContainers.filter(({ id }) => {
    if (source) return true;
    return item === depth(id) < 2;
  });
  const hits = pointerWithin({ ...args, droppableContainers });
  if (!hits.length) return source ? [] : closestCorners({ ...args, droppableContainers });
  const inner = Math.min(...hits.map(({ id }) => depth(id)));
  return hits.filter(({ id }) => depth(id) === inner);
};

/** Whether what is dragged is past the middle of what it is over. */
function isBelow(active: Active, over: Over) {
  const { translated } = active.rect.current;
  return translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
}

function ItemRow({ row, children }: { row: RowInfo; children?: ReactNode }) {
  return (
    <>
      {row.bookmark ? <SiteMark bookmark={row.bookmark} size="menu" /> : <FolderMark />}
      <span className="truncate">{row.title}</span>
      {children}
    </>
  );
}

function EditItem({
  id,
  row,
  onRemove,
}: {
  id: string;
  row: RowInfo;
  onRemove: (event: MouseEvent) => void;
}) {
  const { t } = useI18n();
  // The row holds its remove button, so it is a group to drag rather than a button in a button.
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, attributes: { role: 'group' } });
  // As the activator, the row takes only key presses of its own, not those on its button.
  const setRow = useCallback(
    (node: HTMLElement | null) => {
      setNodeRef(node);
      setActivatorNodeRef(node);
    },
    [setNodeRef, setActivatorNodeRef],
  );
  return (
    <div
      ref={setRow}
      {...attributes}
      {...listeners}
      className="board-row board-item"
      onPointerEnter={titleWhenCut}
      aria-label={t('dragLabel', { title: row.title })}
      data-dragging={isDragging || id === sourceKey(bookmarkOf(id)) || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <ItemRow row={row}>
        <button
          className="icon-button remove-button"
          aria-label={t('removeLabel', { title: row.title })}
          // The row is the drag handle; a press on the button is only a click.
          onPointerDown={event => event.stopPropagation()}
          onClick={onRemove}
        >
          <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} size={12} />
        </button>
      </ItemRow>
    </div>
  );
}

/** A group's bookmarks and folders: rows to drag, and room to drop one when it holds none. */
function EditList({
  groupId,
  keys,
  rows,
  onRemove,
}: {
  groupId: string;
  keys: string[];
  rows: ReadonlyMap<string, RowInfo>;
  onRemove: (key: string, event: MouseEvent) => void;
}) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: `${ITEMS}${groupId}` });
  return (
    <div ref={setNodeRef} className="board-list-edit" data-over={isOver || undefined}>
      <SortableContext items={keys} strategy={verticalListSortingStrategy}>
        {keys.map(key => {
          const row = rows.get(bookmarkOf(key));
          return (
            row && (
              <EditItem key={key} id={key} row={row} onRemove={event => onRemove(key, event)} />
            )
          );
        })}
      </SortableContext>
      {!keys.length && <p className="board-group-empty">{t('boardListEmpty')}</p>}
    </div>
  );
}

function EditGroup({
  group,
  standIn,
  target,
  fresh,
  children,
  onTarget,
  onRename,
  onRemove,
}: {
  group: BoardGroupView;
  /** Shows where a row dragged from the panel would land; not on the board yet. */
  standIn: boolean;
  /** The group the panel's add buttons fill. */
  target: boolean;
  /** Just made by the user: its title takes the focus. */
  fresh: boolean;
  children: ReactNode;
  onTarget: () => void;
  onRename: (title: string) => void;
  onRemove: (event: MouseEvent) => void;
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
      data-dragging={isDragging || standIn || undefined}
      data-target={target || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onPointerDownCapture={onTarget}
      onFocusCapture={onTarget}
    >
      <div className="board-group-bar">
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="drag-handle"
          aria-label={t('dragLabel', { title: shownTitle })}
        >
          <HugeiconsIcon
            aria-hidden="true"
            icon={DragDropVerticalIcon}
            size={16}
            strokeWidth={1.8}
          />
        </button>
        {group.kind === 'folder' && (
          <span
            className="board-follows"
            role="img"
            aria-label={t('boardFollows')}
            title={t('boardFollows')}
          >
            <FolderMark />
          </span>
        )}
        <input
          className="board-title-input"
          aria-label={t('boardGroupTitle')}
          placeholder={group.name || t('boardUntitledGroup')}
          value={typed ?? group.title}
          maxLength={60}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- the user just made this group; naming it is the next step
          autoFocus={fresh}
          onChange={event => setTyped(event.target.value)}
          onBlur={finish}
          onKeyDown={event => {
            // While an input method is composing, both keys belong to its candidate list.
            if (event.nativeEvent.isComposing) return;
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            reverted.current = event.key === 'Escape';
            event.currentTarget.blur();
          }}
        />
        <button
          className="icon-button remove-button"
          aria-label={t('removeLabel', { title: shownTitle })}
          onClick={onRemove}
        >
          <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} size={14} />
        </button>
      </div>
      {children}
    </section>
  );
}

function Column({
  index,
  ids,
  armed,
  full,
  onNew,
  children,
}: {
  index: number;
  ids: string[];
  /** Something is being dragged: the column shows as a place to drop it. */
  armed: boolean;
  /** The board holds all the groups it can. */
  full: boolean;
  onNew: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: `${COLUMN}${index}` });
  return (
    <div
      ref={setNodeRef}
      className="board-column board-column-edit"
      data-armed={armed || undefined}
      data-over={isOver || undefined}
      data-empty={!ids.length || undefined}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
      {!full && (
        <button className="board-slot" onClick={onNew}>
          <HugeiconsIcon aria-hidden="true" icon={Add01Icon} size={14} />
          {t(ids.length ? 'boardNewGroup' : 'boardNewColumn')}
        </button>
      )}
    </div>
  );
}

interface PanelProps {
  /** Folders that are groups already. */
  onBoard: ReadonlySet<string>;
  /** Bookmarks the group being filled holds. */
  held: ReadonlySet<string>;
  /** No room for another group, or for another bookmark in the group being filled. */
  noGroups: boolean;
  noItems: boolean;
  onAddFolder: (folderId: string) => void;
  onAddLink: (bookmarkId: string) => void;
}

/**
 * Starts a drag from a panel row by pointer only. The row holds buttons, and
 * dnd-kit would take the Enter that presses them for the start of a drag; the
 * add buttons are the keyboard's way onto the board.
 */
const pointerOnly = (listeners: ReturnType<typeof useDraggable>['listeners']) => ({
  onPointerDown: listeners?.onPointerDown as PointerEventHandler | undefined,
});

/** Stays focusable once its row is added, so the keyboard keeps its place in the panel. */
function AddButton({
  title,
  added,
  full,
  onAdd,
}: {
  title: string;
  added: boolean;
  full: boolean;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      className="picker-add"
      aria-label={t(added ? 'addedLabel' : 'addLabel', { title })}
      aria-disabled={added || full || undefined}
      // The row drags; a press on the button is only a click.
      onPointerDown={event => event.stopPropagation()}
      onClick={() => {
        if (!added && !full) onAdd();
      }}
    >
      <HugeiconsIcon aria-hidden="true" icon={added ? Tick02Icon : Add01Icon} size={14} />
    </button>
  );
}

function SourceFolder({
  entry,
  level,
  searching,
  ...props
}: PanelProps & {
  entry: Extract<PickerEntry, { type: 'folder' }>;
  level: number;
  searching: boolean;
}) {
  // Every search starts the panel over (its branches are keyed by it), with what it found open.
  const [open, setOpen] = useState(searching || level === 0);
  // A folder that is a group already still drags: into a group, it is one of its rows.
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: `${SOURCE}folder|${entry.id}` });
  return (
    <li>
      {/* Two buttons side by side, as a button cannot hold another; the row they share drags. */}
      <div
        ref={setNodeRef}
        {...pointerOnly(listeners)}
        className="picker-folder board-source-row"
        onPointerEnter={titleWhenCut}
        data-dragging={isDragging || undefined}
      >
        <button
          className="picker-toggle"
          aria-expanded={open}
          style={{ paddingLeft: Math.min(level, 5) * 12 + 6 }}
          onClick={() => setOpen(!open)}
        >
          <HugeiconsIcon
            aria-hidden="true"
            icon={ArrowRight01Icon}
            className="folder-chevron"
            size={12}
          />
          <FolderMark />
          <span className="truncate">{entry.title}</span>
          <small>{entry.count}</small>
        </button>
        <AddButton
          title={entry.title}
          added={props.onBoard.has(entry.id)}
          full={props.noGroups}
          onAdd={() => props.onAddFolder(entry.id)}
        />
      </div>
      {open && (
        <SourceBranch {...props} entries={entry.children} level={level + 1} searching={searching} />
      )}
    </li>
  );
}

function SourceLink({
  bookmark,
  level,
  held,
  noItems,
  onAddLink,
}: Pick<PanelProps, 'held' | 'noItems' | 'onAddLink'> & { bookmark: Bookmark; level: number }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: `${SOURCE}link|${bookmark.id}`,
  });
  return (
    <li
      ref={setNodeRef}
      {...pointerOnly(listeners)}
      className="picker-bookmark board-source-row"
      onPointerEnter={titleWhenCut}
      data-dragging={isDragging || undefined}
      style={{ paddingLeft: Math.min(level, 5) * 12 + 22 }}
    >
      <SiteMark bookmark={bookmark} size="menu" />
      <span className="truncate">{bookmark.title}</span>
      <AddButton
        title={bookmark.title}
        added={held.has(bookmark.id)}
        full={noItems}
        onAdd={() => onAddLink(bookmark.id)}
      />
    </li>
  );
}

function SourceBranch({
  entries,
  level,
  searching,
  ...props
}: PanelProps & { entries: PickerEntry[]; level: number; searching: boolean }) {
  const { t } = useI18n();
  const [limit, setLimit] = useState(BRANCH_ROWS);
  return (
    <ul className="picker-branch">
      {entries
        .slice(0, limit)
        .map(entry =>
          entry.type === 'folder' ? (
            <SourceFolder
              key={entry.id}
              {...props}
              entry={entry}
              level={level}
              searching={searching}
            />
          ) : (
            <SourceLink key={entry.id} {...props} bookmark={entry.bookmark} level={level} />
          ),
        )}
      {entries.length > limit && (
        <li>
          <button
            className="text-button"
            onClick={event =>
              revealFrom(event.currentTarget.closest('ul'), limit, () =>
                setLimit(limit + BRANCH_ROWS),
              )
            }
          >
            {t('showMore', { count: entries.length - limit })}
          </button>
        </li>
      )}
    </ul>
  );
}

/** The user's bookmarks beside the board: every folder and bookmark is a row to drag onto it, or to add with its button. */
function SourcePanel({ tree, ...props }: PanelProps & { tree: BookmarkNode[] }) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const untitled = t('untitledFolder');
  const total = useMemo(() => flattenBookmarks(tree).length, [tree]);
  const entries = useMemo(
    () => bookmarkPickerTree(tree, deferredQuery, untitled),
    [tree, deferredQuery, untitled],
  );
  return (
    <LiquidGlassPanel
      sheet
      className="board-source ui-surface"
      role="complementary"
      aria-label={t('allBookmarks')}
    >
      <h2>{t('allBookmarks')}</h2>
      <p className="board-source-hint">{t('boardSourceHint')}</p>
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
      <div className="board-source-list">
        <SourceBranch
          key={deferredQuery}
          {...props}
          entries={entries}
          level={0}
          searching={Boolean(deferredQuery.trim())}
        />
        {!entries.length && (
          <p className="quiet-state">{t(query ? 'noMatches' : 'addBookmarksHint')}</p>
        )}
      </div>
      {(props.noGroups || props.noItems) && (
        <p className="board-source-hint" role="status">
          {props.noGroups
            ? t('boardGroupsLimit', { count: MAX_GROUPS })
            : t('boardGroupFull', { count: MAX_GROUP_ITEMS })}
        </p>
      )}
    </LiquidGlassPanel>
  );
}

/** dnd-kit moves things in script, which the stylesheet's reduced-motion rule does not reach. */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Why a change can be undone: a group was removed, or one stopped following its
 * folder; `trimmed` when the folder held more than a group of its own can keep;
 * `started` when the first board was kept.
 */
export type UndoNote = 'removed' | 'unfollowed' | 'trimmed' | 'started';

interface EditorProps {
  /** The groups as shown, in the columns that fit the window. */
  columns: BoardGroupView[][];
  /** Group ids in the columns as saved, which are more than `columns` when the window folds them. */
  stored: string[][];
  tree: BookmarkNode[];
  /** Whether one more column stands open after the last. */
  spare: boolean;
  /** Where the bookmarks panel goes: beside the board, outside its glass. */
  host: HTMLElement;
  onChange: (action: BoardAction, undo?: UndoNote) => void;
}

interface Drag extends Layout {
  id: string;
}

/**
 * The board while editing. Groups drag between columns, are renamed and
 * removed; bookmarks drag within and between groups. The bookmarks panel beside
 * it is where new things come from: a folder becomes a group that follows it, a
 * bookmark joins a group or starts one. A group that follows a folder stops
 * following it the moment its bookmarks are changed here.
 */
export function BoardEditor({ columns, stored, tree, spare, host, onChange }: EditorProps) {
  const { t } = useI18n();
  const untitledFolder = t('untitledFolder');
  const groups = useMemo(() => new Map(columns.flat().map(group => [group.id, group])), [columns]);
  const rows = useMemo(() => {
    const found = new Map<string, RowInfo>();
    const walk = (nodes: readonly BookmarkNode[]) => {
      for (const node of nodes) {
        if (node.url !== undefined) continue;
        found.set(node.id, { title: node.title || untitledFolder });
        walk(node.children ?? []);
      }
    };
    walk(tree);
    for (const bookmark of flattenBookmarks(tree))
      found.set(bookmark.id, { title: bookmark.title, bookmark });
    return found;
  }, [tree, untitledFolder]);
  const resting = useMemo<Layout>(() => {
    const ids = columns.map(column => column.map(group => group.id));
    const lists: Lists = {};
    for (const group of groups.values())
      lists[group.id] = rowsOf(group).map(id => itemKey(group.id, id));
    return { columns: spare ? [...ids, []] : ids, lists };
  }, [columns, groups, spare]);
  const onBoard = useMemo(() => {
    const ids = new Set<string>();
    for (const group of groups.values())
      if (group.kind === 'folder') ids.add(group.id.slice(folderGroupId('').length));
    return ids;
  }, [groups]);
  const noGroups = groups.size >= MAX_GROUPS;

  // The columns and lists as the drag has them so far; the board's own otherwise.
  const [drag, setDrag] = useState<Drag>();
  const shown = drag ?? resting;
  const dragging = drag !== undefined;
  useEffect(() => {
    if (!dragging) return;
    // Escape ends the drag; marked as handled, so it does not also leave edit mode.
    const handled = (event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', handled, true);
    return () => document.removeEventListener('keydown', handled, true);
  }, [dragging]);
  const dragged = drag && sourceOf(drag.id);
  /** The group a row dragged from the panel would make, shown where it would land. */
  const standIn = useMemo((): BoardGroupView | undefined => {
    if (!dragged) return undefined;
    if (dragged.kind === 'link')
      return { id: NEW_GROUP, kind: 'list', title: '', name: '', entries: [] };
    const id = folderGroupId(dragged.id);
    return resolveBoard(
      { columns: [[{ id, kind: 'folder', folderId: dragged.id }]] },
      tree,
      untitledFolder,
    )[0]?.[0];
  }, [dragged, tree, untitledFolder]);
  const groupOf = (id: string) => groups.get(id) ?? (standIn?.id === id ? standIn : undefined);

  // The group the panel's add buttons fill: the last one the user touched or made.
  const [picked, setPicked] = useState<string>();
  const target = picked !== undefined && groups.has(picked) ? picked : undefined;
  const held = useMemo(
    () => new Set(target === undefined ? [] : resting.lists[target]!.map(bookmarkOf)),
    [target, resting],
  );
  const [fresh, setFresh] = useState<string>();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const titleOf = (id: unknown) => {
    if (sourceOf(id) || isItem(id)) return rows.get(bookmarkOf(String(id)))?.title ?? '';
    return groups.get(String(id))?.title || t('boardUntitledGroup');
  };
  /** What stands on the board for the dragged id: itself, or the stand-in of a row from the panel. */
  const standsAs = (id: string) => {
    const source = sourceOf(id);
    if (!source) return id;
    const key = sourceKey(source.id);
    if (shown.lists[NEW_GROUP]?.includes(key)) return NEW_GROUP;
    if (listOf(shown.lists, key) !== undefined) return key;
    // A folder that has its group already makes no other: it stands nowhere.
    const groupId = folderGroupId(source.id);
    return groups.has(groupId) ? id : groupId;
  };

  /**
   * What had focus went away, removed or, after a keyboard drag, under another
   * id: its place, by group and row, for what stands there now to get focus.
   */
  const vacated = useRef<{ group: number; row?: number }>(undefined);
  useEffect(() => {
    const left = vacated.current;
    if (!left) return;
    vacated.current = undefined;
    const sections = [...host.querySelectorAll('.board-group-edit')];
    const group = sections[left.group] ?? sections.at(-1);
    const items = [...(group?.querySelectorAll<HTMLElement>('.board-item') ?? [])];
    const next = left.row === undefined ? undefined : (items[left.row] ?? items.at(-1));
    (
      next ??
      group?.querySelector<HTMLElement>('.drag-handle') ??
      host.querySelector<HTMLElement>('.board-slot')
    )?.focus();
    // `columns` is not read: its change is when the removal shows.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [columns, host]);
  /** Remembers the place of what a key press is removing; a pointer needs no focus moved for it. */
  const vacate = (event: MouseEvent, groupId: string, row?: number) => {
    if (event.detail === 0) vacated.current = { group: shown.columns.flat().indexOf(groupId), row };
  };

  /**
   * Makes groups hold `wanted`: bookmark ids in order, by group id. A group that
   * follows a folder becomes a list of its own, which the user can undo. `fill`
   * is the group the panel's add buttons fill from then on.
   */
  function hold(wanted: Lists, fill = picked) {
    const items: Lists = {};
    const actions: BoardAction[] = [];
    let note: UndoNote | undefined;
    for (const [id, ids] of Object.entries(wanted)) {
      if (groups.get(id)?.kind !== 'folder') {
        items[id] = ids;
        continue;
      }
      const listId = newListId();
      actions.push({ type: 'toList', id, listId, untitledFolder, items: ids });
      if (ids.length > MAX_GROUP_ITEMS) note = 'trimmed';
      else note ??= 'unfollowed';
      if (fill === id) fill = listId;
    }
    setPicked(fill);
    if (Object.keys(items).length) actions.unshift({ type: 'setItems', items });
    if (!actions.length) return;
    onChange(actions.length === 1 ? actions[0]! : { type: 'all', actions }, note);
  }

  /**
   * The columns with group `id` at the end of shown column `index`: the shortest
   * one when none is named. While the window folds the saved columns, the group
   * goes into the saved column that ends the shown one, so a click never
   * rewrites the arrangement the way the window happens to show it.
   */
  function withGroup(id: string, index?: number) {
    const folded = stored.length > columns.length;
    const base = folded ? stored : resting.columns;
    const height = (ids: string[]) =>
      ids.reduce((sum, group) => sum + 2 + (resting.lists[group]?.length ?? 0), 0);
    let to: number;
    if (index === undefined) {
      const filled = (folded ? stored : resting.columns.slice(0, columns.length)).map(height);
      to = Math.max(0, filled.indexOf(Math.min(...filled)));
    } else {
      to = index;
      if (folded) while (to + columns.length < stored.length) to += columns.length;
    }
    return base.map((ids, at) => (at === to ? [...ids, id] : ids)).filter(ids => ids.length);
  }

  /** Adds a group of the user's own, which the panel's add buttons then fill. */
  function newGroup(index?: number, items: string[] = []) {
    const id = newListId();
    onChange({
      type: 'arrange',
      columns: withGroup(id, index),
      added: { kind: 'list', id, items },
    });
    setPicked(id);
    setFresh(id);
  }

  function addFolder(folderId: string) {
    const id = folderGroupId(folderId);
    onChange({
      type: 'arrange',
      columns: withGroup(id),
      added: { kind: 'folder', folderId },
    });
    setPicked(id);
  }

  function addLink(bookmarkId: string) {
    if (target !== undefined) hold({ [target]: [...held, bookmarkId] });
    // Nothing to fill yet: the bookmark starts a group.
    else newGroup(undefined, [bookmarkId]);
  }

  /** The layout with the row dragged from the panel standing where it would land; nothing when it stays put. */
  function place(source: Source, overId: string, below: boolean): Layout | undefined {
    const base: Layout = {
      columns: resting.columns.map(ids => [...ids]),
      lists: { ...resting.lists },
    };
    const insert = (into: string[], id: string) => {
      const index = into.indexOf(overId);
      const at = index < 0 ? into.length : index + (below ? 1 : 0);
      return [...into.slice(0, at), id, ...into.slice(at)];
    };
    const key = sourceKey(source.id);
    if (overId === key) return undefined;
    // Over a group's rows, a folder is a row like a bookmark; a bookmark is one anywhere on a group.
    const to =
      source.kind === 'link' && groups.has(overId) ? overId : listOf(resting.lists, overId);
    const into = to === undefined ? undefined : resting.lists[to];
    // A folder is not a row of the group that follows it: over its own group it lands nowhere.
    if (source.kind !== 'link' && to === folderGroupId(source.id)) return base;
    if (to !== undefined && into) {
      // A group holds a bookmark or folder once, and only so many.
      if (into.length >= MAX_GROUP_ITEMS) return base;
      if (into.some(other => bookmarkOf(other) === source.id)) return base;
      base.lists[to] = insert(into, key);
      return base;
    }
    if (source.kind === 'link') {
      if (overId === NEW_GROUP || overId === `${ITEMS}${NEW_GROUP}`) return undefined;
      const column = base.columns[columnOf(base.columns, overId)];
      if (!column || noGroups) return base;
      column.push(NEW_GROUP);
      base.lists[NEW_GROUP] = [key];
      return base;
    }
    const id = folderGroupId(source.id);
    // Over the group it would make, rows included, it stays where it is.
    if (overId === id || overId === `${ITEMS}${id}` || overId.startsWith(itemKey(id, '')))
      return undefined;
    const index = columnOf(base.columns, overId);
    if (!base.columns[index] || !standIn || groups.has(id) || noGroups) return base;
    base.columns[index] = insert(base.columns[index], id);
    base.lists[id] = rowsOf(standIn).map(row => itemKey(id, row));
    return base;
  }

  /** Carries the dragged row or group into the list or column it is over; within one, the sortable shifts rows itself. */
  function dragOver({ active, over }: DragOverEvent) {
    const id = String(active.id);
    const source = sourceOf(id);
    if (!over) {
      // Off the board, a row from the panel lands nowhere.
      if (source) setDrag({ id, ...resting });
      return;
    }
    const overId = String(over.id);
    const below = isBelow(active, over);
    if (source) {
      const placed = place(source, overId, below);
      if (placed) setDrag({ id, ...placed });
      return;
    }
    setDrag(current => {
      if (!current) return current;
      const next = carried(current, id, overId, below);
      return next === current ? current : { ...next, id };
    });
  }

  function dragEnd({ active, activatorEvent, over }: DragEndEvent) {
    setDrag(undefined);
    if (!drag || !over) return;
    const id = String(active.id);
    const overId = String(over.id);
    const source = sourceOf(id);
    const row = source && listOf(drag.lists, sourceKey(source.id));
    if (source?.kind === 'folder' && row === undefined) {
      const groupId = folderGroupId(source.id);
      if (groups.has(groupId) || !drag.columns.some(ids => ids.includes(groupId))) return;
      onChange({
        type: 'arrange',
        columns: drag.columns.filter(ids => ids.length),
        added: { kind: 'folder', folderId: source.id },
      });
      setPicked(groupId);
      return;
    }
    if (source) {
      const key = sourceKey(source.id);
      const into = listOf(drag.lists, key);
      if (into === undefined) return;
      if (into !== NEW_GROUP) {
        hold({ [into]: drag.lists[into]!.map(bookmarkOf) }, into);
        return;
      }
      const listId = newListId();
      onChange({
        type: 'arrange',
        columns: drag.columns
          .map(ids => ids.map(other => (other === NEW_GROUP ? listId : other)))
          .filter(ids => ids.length),
        added: { kind: 'list', id: listId, items: [source.id] },
      });
      setPicked(listId);
      setFresh(listId);
      return;
    }
    if (isItem(id)) {
      const changed: Lists = {};
      for (const [groupId, keys] of Object.entries(drag.lists)) {
        const next = settled(keys, id, overId);
        if (next.join() !== resting.lists[groupId]?.join()) changed[groupId] = next.map(bookmarkOf);
      }
      if (activatorEvent instanceof KeyboardEvent && Object.keys(changed).length) {
        const groupId = listOf(drag.lists, id)!;
        const group = drag.columns.flat().indexOf(groupId);
        vacated.current = { group, row: settled(drag.lists[groupId]!, id, overId).indexOf(id) };
      }
      hold(changed);
      return;
    }
    const arranged = drag.columns.map(ids => settled(ids, id, overId)).filter(ids => ids.length);
    if (JSON.stringify(arranged) !== JSON.stringify(resting.columns.filter(ids => ids.length)))
      onChange({ type: 'arrange', columns: arranged });
  }

  const liftedGroup = drag && (groups.get(drag.id) ?? (dragged?.kind === 'folder' && standIn));
  const liftedItem =
    drag && (isItem(drag.id) || dragged?.kind === 'link')
      ? rows.get(bookmarkOf(drag.id))
      : undefined;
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
          onDragOver: ({ active, over }) => {
            const id = String(active.id);
            // A row from the panel moves by pointer only, and lands as it is let go.
            if (!over || sourceOf(id)) return undefined;
            const overId = String(over.id);
            const next = carried(shown, id, overId, isBelow(active, over));
            // Carried into another list, it stands where it was put; within one, it takes the other's place.
            const spot = landing(next, id, next === shown ? overId : id);
            return spot && t('dragOver', { title: titleOf(id), ...spot });
          },
          onDragEnd: ({ active, over }) => {
            const id = String(active.id);
            const at = standsAs(id);
            // What comes from the panel is let go where its stand-in stands.
            const spot = over ? landing(shown, at, at === id ? String(over.id) : at) : undefined;
            return t(spot ? 'dragEnded' : 'dragCancelled', { title: titleOf(id), ...spot });
          },
          onDragCancel: ({ active }) => t('dragCancelled', { title: titleOf(active.id) }),
        },
      }}
    >
      {shown.columns.map((ids, index) => (
        // Columns have no identity of their own; a drop zone is named by its place.
        // oxlint-disable-next-line react/no-array-index-key
        <Column
          key={index}
          index={index}
          ids={ids}
          armed={Boolean(drag)}
          full={noGroups}
          onNew={() => newGroup(index)}
        >
          {ids.map(id => {
            const group = groupOf(id);
            if (!group) return null;
            const keys = shown.lists[id] ?? [];
            return (
              <EditGroup
                key={id}
                group={group}
                standIn={group === standIn}
                target={id === target}
                fresh={id === fresh}
                onTarget={() => setPicked(id)}
                onRename={title => onChange({ type: 'renameGroup', id, title })}
                onRemove={event => {
                  vacate(event, id);
                  onChange({ type: 'removeGroup', id }, 'removed');
                }}
              >
                <EditList
                  groupId={id}
                  keys={keys}
                  rows={rows}
                  onRemove={(key, event) => {
                    vacate(event, id, keys.indexOf(key));
                    hold({ [id]: keys.filter(other => other !== key).map(bookmarkOf) });
                  }}
                />
              </EditGroup>
            );
          })}
        </Column>
      ))}
      {/* The board's backdrop filter would anchor a fixed overlay to the board; the body does not. */}
      {createPortal(
        <DragOverlay dropAnimation={calm ? null : undefined}>
          {liftedItem ? (
            <div className="glass board-row board-item board-item-lifted ui-surface">
              <ItemRow row={liftedItem} />
            </div>
          ) : (
            liftedGroup && (
              <div className="glass board-row board-item-lifted ui-surface">
                <FolderMark />
                <span className="truncate">{liftedGroup.title || t('boardUntitledGroup')}</span>
              </div>
            )
          )}
        </DragOverlay>,
        document.body,
      )}
      {createPortal(
        <SourcePanel
          tree={tree}
          onBoard={onBoard}
          held={held}
          noGroups={noGroups}
          // With no group to fill, a bookmark's add button would start one.
          noItems={target === undefined ? noGroups : held.size >= MAX_GROUP_ITEMS}
          onAddFolder={addFolder}
          onAddLink={addLink}
        />,
        host,
      )}
    </DndContext>
  );
}
