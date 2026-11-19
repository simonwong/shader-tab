import { useMemo, useRef, useState, type ReactNode } from 'react';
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
import { Cancel01Icon, DragDropVerticalIcon } from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import { SiteMark } from '../../components/SiteMark';
import type { BookmarkNode } from '../bookmarks/model';
import { FolderMark } from './Group';
import { MAX_GROUPS } from './model';
import { boardFolders, folderGroupId, type BoardGroupView } from './operations';

/** Rows of a group shown while editing, enough to tell the groups apart. */
const PREVIEW_ROWS = 4;
const COLUMN_PREFIX = 'column:';
const columnId = (index: number) => `${COLUMN_PREFIX}${index}`;

/** The column holding group `id`, or the column a column id names. */
function columnOf(columns: string[][], id: string): number {
  if (id.startsWith(COLUMN_PREFIX)) return Number(id.slice(COLUMN_PREFIX.length));
  return columns.findIndex(column => column.includes(id));
}

/** The group under the pointer, else its column; the nearest of either for the keyboard. */
const collide: CollisionDetection = args => {
  const hits = pointerWithin(args);
  if (!hits.length) return closestCorners(args);
  const group = hits.find(hit => !String(hit.id).startsWith(COLUMN_PREFIX));
  return group ? [group] : hits;
};

function GroupCard({
  group,
  handle,
  title,
  remove,
}: {
  group: BoardGroupView;
  handle: ReactNode;
  title: ReactNode;
  remove?: ReactNode;
}) {
  const entries = group.entries.filter(entry => entry.type !== 'divider');
  return (
    <>
      <div className="board-group-bar">
        {handle}
        {title}
        <span className="folder-count">{entries.length}</span>
        {remove}
      </div>
      {entries.slice(0, PREVIEW_ROWS).map(entry => (
        <div key={entry.id} className="board-row">
          {entry.type === 'link' ? (
            <SiteMark bookmark={entry.bookmark} size="menu" />
          ) : (
            <FolderMark />
          )}
          <span className="truncate">
            {entry.type === 'link' ? entry.bookmark.title : entry.type === 'folder' && entry.title}
          </span>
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
  onRename,
  onRemove,
}: {
  group: BoardGroupView;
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
      <GroupCard
        group={group}
        handle={
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className="drag-handle"
            aria-label={t('dragLabel', { title: group.title })}
          >
            <HugeiconsIcon aria-hidden="true" icon={DragDropVerticalIcon} size={16} />
          </button>
        }
        title={
          <input
            className="board-title-input"
            aria-label={t('boardGroupTitle')}
            placeholder={group.name}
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
            aria-label={t('removeLabel', { title: group.title })}
            onClick={onRemove}
          >
            <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} size={14} />
          </button>
        }
      />
    </section>
  );
}

function Column({ index, ids, children }: { index: number; ids: string[]; children: ReactNode }) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: columnId(index) });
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

interface EditorProps {
  /** The groups as shown, in the columns that fit the window. */
  columns: BoardGroupView[][];
  /** Whether one more column stands open after the last. */
  spare: boolean;
  /** The columns after a drop, as group ids, without the empty ones. */
  onArrange: (columns: string[][]) => void;
  onRename: (id: string, title: string) => void;
  onRemove: (id: string) => void;
}

/** The board's groups while editing: drag between columns, rename, remove. */
export function BoardEditor({ columns, spare, onArrange, onRename, onRemove }: EditorProps) {
  const { t } = useI18n();
  const groups = useMemo(() => new Map(columns.flat().map(group => [group.id, group])), [columns]);
  const resting = useMemo(() => {
    const ids = columns.map(column => column.map(group => group.id));
    return spare ? [...ids, []] : ids;
  }, [columns, spare]);
  // The columns as the drag has them so far; the board's own otherwise.
  const [drag, setDrag] = useState<{ id: string; columns: string[][] }>();
  const shown = drag?.columns ?? resting;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const titleOf = (id: unknown) => groups.get(String(id))?.title ?? '';
  const placeOf = (id: unknown) => {
    const column = shown.find(ids => ids.includes(String(id))) ?? [];
    return { position: column.indexOf(String(id)) + 1, count: column.length };
  };

  /** Moves the dragged group into the column it is over; within a column the sortable shifts rows itself. */
  function dragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const id = String(active.id);
    const overId = String(over.id);
    const translated = active.rect.current.translated;
    setDrag(current => {
      if (!current) return current;
      const from = columnOf(current.columns, id);
      const to = columnOf(current.columns, overId);
      if (from < 0 || !current.columns[to] || from === to) return current;
      const overIndex = current.columns[to].indexOf(overId);
      const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
      const at = overIndex < 0 ? current.columns[to].length : overIndex + (below ? 1 : 0);
      const next = current.columns.map(column => column.filter(other => other !== id));
      next[to] = [...next[to]!.slice(0, at), id, ...next[to]!.slice(at)];
      return { id, columns: next };
    });
  }

  function dragEnd({ active, over }: DragEndEvent) {
    setDrag(undefined);
    if (!drag || !over) return;
    const id = String(active.id);
    const column = columnOf(drag.columns, id);
    const from = drag.columns[column]?.indexOf(id) ?? -1;
    const to = drag.columns[column]?.indexOf(String(over.id)) ?? -1;
    const dropped =
      from >= 0 && to >= 0 && from !== to
        ? drag.columns.map((ids, index) => (index === column ? arrayMove(ids, from, to) : ids))
        : drag.columns;
    const arranged = dropped.filter(ids => ids.length);
    if (JSON.stringify(arranged) !== JSON.stringify(resting.filter(ids => ids.length)))
      onArrange(arranged);
  }

  const lifted = drag && groups.get(drag.id);
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collide}
      onDragStart={({ active }) => setDrag({ id: String(active.id), columns: resting })}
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
      {shown.map((ids, index) => (
        // Columns have no identity of their own; a drop zone is named by its place.
        // oxlint-disable-next-line react/no-array-index-key
        <Column key={index} index={index} ids={ids}>
          {ids.map(id => {
            const group = groups.get(id);
            return (
              group && (
                <EditGroup
                  key={id}
                  group={group}
                  onRename={title => onRename(id, title)}
                  onRemove={() => onRemove(id)}
                />
              )
            );
          })}
        </Column>
      ))}
      {/* The board's backdrop filter would anchor a fixed overlay to the board; the body does not. */}
      {createPortal(
        <DragOverlay>
          {lifted && (
            <div className="glass board-group board-group-edit board-group-lifted ui-surface">
              <GroupCard
                group={lifted}
                handle={
                  <span className="drag-handle">
                    <HugeiconsIcon aria-hidden="true" icon={DragDropVerticalIcon} size={16} />
                  </span>
                }
                title={<span className="board-title-input truncate">{lifted.title}</span>}
              />
            </div>
          )}
        </DragOverlay>,
        document.body,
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
