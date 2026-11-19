import { useMemo, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { Menu } from '@base-ui/react/menu';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Folder01Icon } from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import { GlassPanel } from '../../components/GlassPanel';
import { SiteMark } from '../../components/SiteMark';
import type { BookmarkNode, MenuEntry } from '../bookmarks/model';
import { BookmarkMenuItems } from '../navigation/BookmarkMenu';
import { bookmarkClick, type OpenUrl } from '../navigation/open-bookmark';
import type { Board as BoardData } from './model';
import {
  fitColumns,
  resolveBoard,
  starterFolders,
  type BoardAction,
  type BoardGroupView,
} from './operations';

/** Rows a group shows before "Show more"; a group only a little longer shows in full. */
const GROUP_ROWS = 12;
const GROUP_SLACK = 2;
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

const nothing = () => {};

function FolderRow({
  entry,
  onOpenUrl,
}: {
  entry: Extract<MenuEntry, { type: 'folder' }>;
  onOpenUrl: OpenUrl;
}) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="board-row">
        <span className="board-folder-mark" aria-hidden="true">
          <HugeiconsIcon icon={Folder01Icon} size={15} strokeWidth={1.8} />
        </span>
        <span className="truncate">{entry.title}</span>
        <span className="folder-count">{entry.count}</span>
        <HugeiconsIcon aria-hidden="true" icon={ArrowRight01Icon} size={14} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className="menu-positioner"
          side="right"
          align="start"
          sideOffset={10}
          collisionPadding={16}
        >
          <Menu.Popup className="glass bookmark-menu submenu ui-surface" aria-label={entry.title}>
            <BookmarkMenuItems
              entries={entry.children}
              onEnter={nothing}
              onLeave={nothing}
              onOpenUrl={onOpenUrl}
            />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Group({ group, onOpenUrl }: { group: BoardGroupView; onOpenUrl: OpenUrl }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const entries = group.entries.filter(entry => entry.type !== 'divider');
  const folded = !expanded && entries.length > GROUP_ROWS + GROUP_SLACK;
  const shown = folded ? entries.slice(0, GROUP_ROWS) : entries;
  const heading = `board-group-${group.id}`;
  return (
    <section className="board-group" aria-labelledby={heading}>
      <h2 id={heading} className="board-group-title">
        <span className="truncate">{group.title}</span>
        <span className="folder-count">{entries.length}</span>
      </h2>
      {entries.length === 0 && <p className="board-group-empty">{t('noBookmarks')}</p>}
      {shown.map(entry =>
        entry.type === 'link' ? (
          <a
            key={entry.id}
            className="board-row"
            href={entry.bookmark.url}
            title={entry.bookmark.title}
            {...bookmarkClick(entry.bookmark.url, onOpenUrl)}
          >
            <SiteMark bookmark={entry.bookmark} size="menu" />
            <span className="truncate">{entry.bookmark.title}</span>
          </a>
        ) : entry.type === 'folder' ? (
          <FolderRow key={entry.id} entry={entry} onOpenUrl={onOpenUrl} />
        ) : null,
      )}
      {folded && (
        <button className="board-row board-more" onClick={() => setExpanded(true)}>
          {t('showMore', { count: entries.length - GROUP_ROWS })}
        </button>
      )}
    </section>
  );
}

interface Props {
  board: BoardData;
  /** Chrome's bookmark tree, in the order the user chose for bookmarks. */
  tree: BookmarkNode[];
  /** Saves are in flight; the button that fills an empty board waits. */
  saving: boolean;
  onChange: (action: BoardAction) => void;
  onOpenUrl: OpenUrl;
}

/**
 * The navigation page: bookmark groups in columns on one glass sheet. Columns
 * that do not fit the window fold under the ones before them.
 */
export function Board({ board, tree, saving, onChange, onOpenUrl }: Props) {
  const { t } = useI18n();
  const fit = useColumnsThatFit();
  const untitled = t('untitledFolder');
  const columns = useMemo(
    () => fitColumns(resolveBoard(board, tree, untitled), fit),
    [board, tree, untitled, fit],
  );
  const starters = useMemo(() => (columns.length ? [] : starterFolders(tree)), [columns, tree]);

  if (!columns.length)
    return (
      <div className="board-zone">
        <GlassPanel className="board board-empty ui-surface">
          <h2>{t('boardEmptyTitle')}</h2>
          <p>{starters.length ? t('boardEmptyHint') : t('boardNoBookmarks')}</p>
          {starters.length > 0 && (
            <button
              className="small-button"
              disabled={saving}
              onClick={() => onChange({ type: 'addFolders', folderIds: starters })}
            >
              {t('boardFill')}
            </button>
          )}
        </GlassPanel>
      </div>
    );
  return (
    <div className="board-zone">
      <GlassPanel
        className="board ui-surface"
        role="navigation"
        aria-label={t('pageBoard')}
        style={{ '--board-columns': columns.length } as CSSProperties}
      >
        {columns.map((column, index) => (
          // Columns have no identity of their own; groups keep theirs across a refit.
          // oxlint-disable-next-line react/no-array-index-key
          <div className="board-column" key={index}>
            {column.map(group => (
              <Group key={group.id} group={group} onOpenUrl={onOpenUrl} />
            ))}
          </div>
        ))}
      </GlassPanel>
    </div>
  );
}
