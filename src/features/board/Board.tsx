import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { useI18n } from '../../i18n/react';
import { GlassPanel } from '../../components/GlassPanel';
import type { BookmarkNode } from '../bookmarks/model';
import type { OpenUrl } from '../navigation/open-bookmark';
import { Group } from './Group';
import { MAX_COLUMNS, MAX_GROUPS, type Board as BoardData } from './model';
import {
  boardFolders,
  changeBoard,
  fitColumns,
  resolveBoard,
  starterFolders,
  type BoardAction,
} from './operations';

/** Narrowest column, the gap between columns, and the page margin and panel padding around them. */
const COLUMN_MIN = 232;
const COLUMN_GAP = 8;
const PAGE_INSET = 2 * 32 + 2 * 12;

const subscribeResize = (change: () => void) => {
  window.addEventListener('resize', change);
  return () => window.removeEventListener('resize', change);
};
/** How many columns of the narrowest width fit the window. */
const useColumnsThatFit = () =>
  useSyncExternalStore(subscribeResize, () =>
    Math.max(
      1,
      Math.floor((window.innerWidth - PAGE_INSET + COLUMN_GAP) / (COLUMN_MIN + COLUMN_GAP)),
    ),
  );

/** Folder names an empty board lists before "+N". */
const STARTERS_SHOWN = 6;

/** A list group's id: unlike a folder group's, it stands for nothing but the group. */
const newListId = () => `list:${crypto.randomUUID()}`;

/** Dragging, renaming and the folder picker; loaded when the user first edits. */
type Editor = typeof import('./BoardEditor');

interface Props {
  /** The board as saved. */
  board: BoardData;
  /** Chrome's bookmark tree, in the order the user chose for bookmarks. */
  tree: BookmarkNode[];
  /** Saves are in flight; the button that fills an empty board waits. */
  saving: boolean;
  /** Resolves false when the save failed. */
  onChange: (action: BoardAction) => Promise<boolean>;
  onOpenUrl: OpenUrl;
}

/**
 * The navigation page: bookmark groups in columns on one glass sheet. Columns
 * that do not fit the window fold under the ones before them.
 */
export function Board({ board: saved, tree, saving, onChange, onOpenUrl }: Props) {
  const { t } = useI18n();
  const fit = useColumnsThatFit();
  const untitled = t('untitledFolder');
  // An edit shows at once; it gives way to the saved board when that changes, or when the save fails.
  const [edited, setEdited] = useState<{ from: BoardData; board: BoardData }>();
  const board = edited?.from === saved ? edited.board : saved;
  const change = useCallback(
    (action: BoardAction) => {
      setEdited(current => ({
        from: saved,
        board: changeBoard(current?.from === saved ? current.board : saved, action, tree),
      }));
      void onChange(action).then(done => {
        if (!done) setEdited(undefined);
      });
    },
    [saved, tree, onChange],
  );
  const columns = useMemo(
    () => fitColumns(resolveBoard(board, tree, untitled), fit),
    [board, tree, untitled, fit],
  );
  const empty = !columns.length;
  // What an empty board offers: the folders its button adds, by name, and whether there are any to pick.
  const { starters, anyFolder } = useMemo(() => {
    if (!empty) return { starters: [], anyFolder: false };
    const folders = boardFolders(tree, untitled);
    const titles = new Map(folders.map(folder => [folder.id, folder.title]));
    return {
      starters: starterFolders(tree).map(id => ({ id, title: titles.get(id) ?? untitled })),
      anyFolder: folders.length > 0,
    };
  }, [empty, tree, untitled]);
  const groupIds = useMemo(() => new Set(columns.flat().map(group => group.id)), [columns]);

  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [editor, setEditor] = useState<Editor>();
  if (editing && empty) setEditing(false);
  const wanted = editing || picking;
  useEffect(() => {
    if (!wanted || editor) return;
    let current = true;
    import('./BoardEditor').then(
      module => current && setEditor(module),
      (error: unknown) => console.warn('Could not load the board editor.', error),
    );
    return () => {
      current = false;
    };
  }, [wanted, editor]);

  const picker = picking && editor && (
    <editor.FolderPicker
      tree={tree}
      added={groupIds}
      room={MAX_GROUPS - groupIds.size}
      onAdd={folderIds => change({ type: 'addFolders', folderIds })}
      onClose={() => setPicking(false)}
    />
  );

  if (empty)
    return (
      <div className="board-zone">
        <GlassPanel className="board board-empty ui-surface">
          <h2>{t('boardEmptyTitle')}</h2>
          <p>{anyFolder ? t('boardEmptyHint') : t('boardNoBookmarks')}</p>
          {starters.length > 0 && (
            <>
              <ul className="board-starters">
                {starters.slice(0, STARTERS_SHOWN).map(folder => (
                  <li key={folder.id} className="truncate">
                    {folder.title}
                  </li>
                ))}
                {starters.length > STARTERS_SHOWN && <li>+{starters.length - STARTERS_SHOWN}</li>}
              </ul>
              <button
                className="small-button primary-button"
                disabled={saving}
                onClick={() =>
                  change({ type: 'addFolders', folderIds: starters.map(folder => folder.id) })
                }
              >
                {t('boardFill')}
              </button>
            </>
          )}
          {anyFolder && (
            <button className="text-button" onClick={() => setPicking(true)}>
              {t('boardAddFolders')}
            </button>
          )}
        </GlassPanel>
        {picker}
      </div>
    );
  // While editing, one more column stands open for groups to be dragged into.
  const spare = editing && columns.length < Math.min(fit, MAX_COLUMNS);
  return (
    <div className="board-zone">
      <GlassPanel
        className="board ui-surface"
        role="navigation"
        aria-label={t('pageBoard')}
        data-editing={editing || undefined}
        style={{ '--board-columns': columns.length + (spare ? 1 : 0) } as CSSProperties}
      >
        <div className="board-tools">
          <button
            className="text-button"
            disabled={groupIds.size >= MAX_GROUPS}
            onClick={() => setPicking(true)}
          >
            {t('boardAddFolders')}
          </button>
          <button
            className="text-button"
            disabled={groupIds.size >= MAX_GROUPS}
            onClick={() => {
              change({ type: 'addList', id: newListId() });
              setEditing(true);
            }}
          >
            {t('boardNewGroup')}
          </button>
          <button className="text-button" onClick={() => setEditing(!editing)}>
            {t(editing ? 'boardDone' : 'boardEdit')}
          </button>
        </div>
        {editing && editor ? (
          <editor.BoardEditor
            columns={columns}
            tree={tree}
            spare={spare}
            onArrange={arranged => change({ type: 'arrange', columns: arranged })}
            onRename={(id, title) => change({ type: 'renameGroup', id, title })}
            onRemove={id => change({ type: 'removeGroup', id })}
            onToList={id =>
              change({ type: 'toList', id, listId: newListId(), untitledFolder: untitled })
            }
            onItems={items => change({ type: 'setItems', items })}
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
      {picker}
    </div>
  );
}
