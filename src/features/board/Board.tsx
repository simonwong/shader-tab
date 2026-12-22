import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import type { MessageKey } from '../../i18n/en';
import { useI18n } from '../../i18n/react';
import { GlassPanel } from '../../components/GlassPanel';
import type { BookmarkNode } from '../bookmarks/model';
import type { OpenUrl } from '../navigation/open-bookmark';
import { useOptimistic } from '../../platform/use-optimistic';
import type { UndoNote } from './BoardEditor';
import { BoardStart } from './BoardStart';
import { Group } from './Group';
import { MAX_COLUMNS, MAX_GROUP_ITEMS, type Board as BoardData } from './model';
import { changeBoard, fitColumns, resolveBoard, type BoardAction } from './operations';

/** Narrowest column, the gap between columns, and the page margin and panel padding around them. */
const COLUMN_MIN = 232;
const COLUMN_GAP = 8;
const PAGE_INSET = 2 * 32 + 2 * 12;
/** The bookmarks panel beside the board while editing, with its gap; below `PANEL_BESIDE` it lies under the board instead. */
const PANEL_WIDTH = 296;
const PANEL_BESIDE = 760;

const subscribeResize = (change: () => void) => {
  window.addEventListener('resize', change);
  return () => window.removeEventListener('resize', change);
};
/** How many columns of the narrowest width fit the window, beside the bookmarks panel when it shows. */
const useColumnsThatFit = (panel: boolean) =>
  useSyncExternalStore(subscribeResize, () => {
    const beside = panel && window.innerWidth > PANEL_BESIDE ? PANEL_WIDTH : 0;
    return Math.max(
      1,
      Math.floor(
        (window.innerWidth - PAGE_INSET - beside + COLUMN_GAP) / (COLUMN_MIN + COLUMN_GAP),
      ),
    );
  });

/** How long a change offers to be undone. */
const UNDO_MS = 8000;

const UNDO_NOTES = {
  removed: 'boardRemoved',
  unfollowed: 'boardUnfollowed',
  trimmed: 'boardTrimmed',
  started: 'boardStarted',
} as const satisfies Record<UndoNote, MessageKey>;

/** Dragging, renaming and the bookmarks panel; loaded when the user first edits. */
type Editor = typeof import('./BoardEditor');

interface Props {
  /** The board as saved. */
  board: BoardData;
  /** Chrome's bookmark tree, in the order the user chose for bookmarks. */
  tree: BookmarkNode[];
  /** The editor is open. The page owns this, so settings can open it too. */
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  /** Another layout was chosen: the page is on its way out and takes no input. */
  leaving: boolean;
  /** Saves are in flight; the button that fills an empty board waits. */
  saving: boolean;
  /** Resolves false when the save failed. */
  onChange: (action: BoardAction) => Promise<boolean>;
  onOpenUrl: OpenUrl;
}

/** A change that can be taken back: why, the boards before and after it, and the change. */
interface Undoable {
  note: UndoNote;
  board: BoardData;
  over: BoardData;
  action: BoardAction;
}

/**
 * The navigation page: bookmark groups in columns on one glass sheet. Columns
 * that do not fit the window fold under the ones before them.
 */
export function Board({
  board: saved,
  tree,
  editing,
  onEditingChange: setEditing,
  leaving,
  saving,
  onChange,
  onOpenUrl,
}: Props) {
  const { t } = useI18n();
  const fit = useColumnsThatFit(editing);
  // Columns come in one after another only as the page arrives, not when the editor hands them back.
  const [settled, setSettled] = useState(editing);
  if (editing && !settled) setSettled(true);
  const zoneState = {
    'data-settled': settled || undefined,
    'data-leaving': leaving || undefined,
    inert: leaving,
  };
  const untitled = t('untitledFolder');
  // Edits still saving, applied to whatever is saved by now: an earlier one's save, or another tab's.
  const { values: edits, begin } = useOptimistic<BoardAction>(saved);
  const board = useMemo(
    () => edits.reduce((current, action) => changeBoard(current, action, tree), saved),
    [edits, saved, tree],
  );
  // The last change that can be undone.
  const [undo, setUndo] = useState<Undoable>();
  const latestChange = useRef(0);
  const change = useCallback(
    (action: BoardAction, note?: UndoNote, onFailed?: () => void) => {
      const turn = ++latestChange.current;
      setUndo(undefined);
      const settle = begin(action);
      const over = changeBoard(board, action, tree);
      void onChange(action).then(done => {
        if (!done && turn === latestChange.current) onFailed?.();
        settle(done);
        // Said once it is saved, and only of the last change: undoing an earlier one would take back both.
        if (done && note && turn === latestChange.current) setUndo({ note, board, over, action });
      });
    },
    [board, tree, onChange, begin],
  );
  // The offer stays while the pointer or the focus is on it, so it cannot vanish under a hand.
  const [undoHeld, setUndoHeld] = useState(false);
  // The groups left out of a first board, kept here so Undo brings the same picks back.
  const [left, setLeft] = useState<ReadonlySet<string>>(() => new Set());
  // What had focus goes with the change it makes; this finds what gets it, once the change shows.
  const handover = useRef<() => HTMLElement | null | undefined>(undefined);
  useEffect(() => {
    handover.current?.()?.focus();
    handover.current = undefined;
    // `board` is not read: its change is when the edit shows.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [board]);
  useEffect(() => {
    if (!undo || undoHeld) return;
    const timer = setTimeout(() => setUndo(undefined), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo, undoHeld]);
  if (!undo && undoHeld) setUndoHeld(false);

  const resolved = useMemo(() => resolveBoard(board, tree, untitled), [board, tree, untitled]);
  const columns = useMemo(() => fitColumns(resolved, fit), [resolved, fit]);
  const stored = useMemo(() => resolved.map(column => column.map(group => group.id)), [resolved]);
  const empty = !columns.length;
  const [editor, setEditor] = useState<Editor>();
  useEffect(() => {
    if (!editing || editor) return;
    let current = true;
    import('./BoardEditor').then(
      module => current && setEditor(module),
      (error: unknown) => {
        console.warn('Could not load the board editor.', error);
        // Without the editor there is nothing to edit with: back to the page as it was.
        if (current) setEditing(false);
      },
    );
    return () => {
      current = false;
    };
  }, [editing, editor, setEditing]);
  useEffect(() => {
    if (!editing) return;
    const leave = (event: KeyboardEvent) => {
      // Escape first ends what it is closer to: a drag, or a title being typed.
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target instanceof HTMLInputElement) return;
      setEditing(false);
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [editing, setEditing]);

  // The bookmarks panel mounts in the zone, beside the board rather than inside its glass.
  const [zone, setZone] = useState<HTMLDivElement | null>(null);
  // Where the board stood as editing began. It stays there: centered, it would jump with every row and group that goes.
  const [top, setTop] = useState<number>();
  if (editing !== (top !== undefined))
    setTop(editing ? (zone?.querySelector<HTMLElement>('.board')?.offsetTop ?? 0) : undefined);
  /** After a save that failed: focus back on the control it was asked for with, unless it has moved on. */
  const askAgain = (selector: string) => {
    handover.current = () =>
      document.activeElement === document.body
        ? document.querySelector<HTMLElement>(selector)
        : undefined;
  };
  const takeBack = (last: Undoable) => {
    const { board: back, over } = last;
    handover.current = () => {
      const page = document.querySelector('.board-zone');
      // The group that is back, or else the first control of the board or of the proposal.
      const kept = new Set(over.columns.flat().map(group => group.id));
      const at = fitColumns(resolveBoard(back, tree, untitled), fit)
        .flat()
        .findIndex(group => !kept.has(group.id));
      const group = page?.querySelectorAll('.board-group-edit')[at];
      return (
        group?.querySelector<HTMLElement>('.drag-handle') ??
        page?.querySelector<HTMLElement>('.board-tools button, .board-pick')
      );
    };
    change({ type: 'restore', board: back, over, undone: last.action }, undefined, () => {
      setUndo(last);
      askAgain('.board-toast button');
    });
  };
  const undoNote = undo && t(UNDO_NOTES[undo.note], { count: MAX_GROUP_ITEMS });
  const toast = (
    <>
      {/* Screen readers announce text put into a live region that is already there, not one that arrives with it. */}
      <div className="sr-only" role="status">
        {undoNote}
      </div>
      {undo && (
        <div
          className="glass board-toast ui-surface"
          onPointerEnter={() => setUndoHeld(true)}
          onPointerLeave={() => setUndoHeld(false)}
          onFocus={() => setUndoHeld(true)}
          onBlur={() => setUndoHeld(false)}
        >
          <span aria-hidden="true">{undoNote}</span>
          <button className="text-button" onClick={() => takeBack(undo)}>
            {t('undo')}
          </button>
        </div>
      )}
    </>
  );

  if (empty && !editing) {
    return (
      <div className="board-zone" {...zoneState}>
        <BoardStart
          tree={tree}
          fit={fit}
          disabled={saving}
          left={left}
          onLeftChange={setLeft}
          // The user has seen and trimmed it already: it lands as the finished page, with a way back.
          onKeep={kept => {
            handover.current = () => document.querySelector<HTMLElement>('.board-zone .board-row');
            change({ type: 'restore', board: kept, over: board }, 'started', () =>
              askAgain('.board-proposal-actions .primary-button'),
            );
          }}
          onArrange={() => setEditing(true)}
        />
        {toast}
      </div>
    );
  }
  // While editing, one more column stands open for groups to be dragged into.
  const spare = editing && columns.length < Math.min(fit, MAX_COLUMNS);
  return (
    <div className="board-zone" ref={setZone} data-editing={editing || undefined} {...zoneState}>
      <GlassPanel
        className="board ui-surface"
        role="navigation"
        aria-label={t('pageBoard')}
        data-editing={editing || undefined}
        style={
          {
            '--board-columns': Math.max(1, columns.length + (spare ? 1 : 0)),
            '--board-top': top === undefined ? undefined : `${top}px`,
          } as CSSProperties
        }
      >
        <div className="board-tools">
          <button
            className={editing ? 'small-button primary-button' : 'text-button'}
            onClick={() => setEditing(!editing)}
          >
            {t(editing ? 'boardDone' : 'boardEdit')}
          </button>
        </div>
        {editing && editor && zone ? (
          <editor.BoardEditor
            columns={columns}
            stored={stored}
            tree={tree}
            spare={spare}
            host={zone}
            onChange={change}
          />
        ) : (
          columns.map((column, index) => (
            // Columns have no identity of their own; groups keep theirs across a refit.
            // oxlint-disable-next-line react/no-array-index-key
            <div className="board-column" key={index}>
              {column.map(group => (
                <Group key={group.id} group={group} onOpenUrl={onOpenUrl} />
              ))}
            </div>
          ))
        )}
      </GlassPanel>
      {toast}
    </div>
  );
}
