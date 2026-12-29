import { useId, useMemo, type CSSProperties } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import { LiquidGlassPanel } from '../../components/LiquidGlassPanel';
import { SiteMark } from '../../components/SiteMark';
import type { BookmarkNode } from '../bookmarks/model';
import { FolderMark } from './Group';
import type { Board } from './model';
import { fitColumns, resolveBoard, starterBoard } from './operations';

/** Rows a group shows of what it would hold: more when the groups are few. */
const FEW_GROUPS = 6;
const ROWS_FEW = 5;
const ROWS_MANY = 3;

interface Props {
  tree: BookmarkNode[];
  /** Columns the window has room for. */
  fit: number;
  disabled: boolean;
  /** Ids of the groups the user left out. The page holds them, so Undo of a kept board brings the same picks back. */
  left: ReadonlySet<string>;
  onLeftChange: (left: ReadonlySet<string>) => void;
  /** Keeps the board as shown, without the groups the user left out. */
  onKeep: (board: Board) => void;
  /** Starts with nothing on the board. */
  onArrange: () => void;
}

/**
 * An empty board: the board the user's bookmarks would make, at full size but
 * not saved. Every group is a checkbox, picked to begin with; one left out
 * folds to its title where it stands, so the rest do not move. The two ways on
 * sit under the groups, inside the sheet. Keeping it saves the groups still
 * picked in the columns of a wide window, which a narrow one shows folded.
 */
export function BoardStart({ tree, fit, disabled, left, onLeftChange, onKeep, onArrange }: Props) {
  const { t } = useI18n();
  const untitled = t('untitledFolder');
  const heading = useId();
  const draft = useMemo(() => starterBoard(tree), [tree]);
  const columns = useMemo(
    () => fitColumns(resolveBoard(draft, tree, untitled), fit),
    [draft, tree, untitled, fit],
  );
  const groups = columns.flat();
  const picked = groups.filter(group => !left.has(group.id)).length;
  const rows = groups.length <= FEW_GROUPS ? ROWS_FEW : ROWS_MANY;
  const toggle = (id: string) => {
    const next = new Set(left);
    if (!next.delete(id)) next.add(id);
    onLeftChange(next);
  };

  if (!groups.length)
    return (
      <LiquidGlassPanel sheet className="board board-empty ui-surface">
        <h2>{t('boardEmptyTitle')}</h2>
        <p>{t('boardNoBookmarks')}</p>
      </LiquidGlassPanel>
    );
  return (
    <LiquidGlassPanel
      sheet
      className="board board-proposal ui-surface"
      role="group"
      aria-labelledby={heading}
      style={{ '--board-columns': columns.length } as CSSProperties}
    >
      <header className="board-proposal-head">
        <h2 id={heading}>{t('boardEmptyTitle')}</h2>
        <p>{t('boardEmptyHint')}</p>
      </header>
      {columns.map((column, index) => (
        // Columns have no identity of their own; groups keep theirs across a refit.
        // oxlint-disable-next-line react/no-array-index-key
        <div className="board-column" key={index}>
          {column.map(group => {
            const title = group.title || t('boardUntitledGroup');
            const entries = group.entries.filter(entry => entry.type !== 'divider');
            const checked = !left.has(group.id);
            return (
              <button
                key={group.id}
                className="board-group board-pick"
                role="checkbox"
                aria-checked={checked}
                aria-label={title}
                onClick={() => toggle(group.id)}
              >
                <span className="board-group-title">
                  <span className="truncate">{title}</span>
                  <span className="board-pick-check" aria-hidden="true">
                    {checked && <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} />}
                  </span>
                </span>
                {/* What the group would hold, to look at: the rows open nothing yet. */}
                <span className="board-pick-rows" aria-hidden="true">
                  {entries.slice(0, rows).map(entry => (
                    <span key={entry.id} className="board-row">
                      {entry.type === 'link' ? (
                        <SiteMark bookmark={entry.bookmark} size="menu" />
                      ) : (
                        <FolderMark />
                      )}
                      <span className="truncate">
                        {entry.type === 'link' ? entry.bookmark.title : entry.title}
                      </span>
                    </span>
                  ))}
                  {entries.length > rows && (
                    <span className="board-row board-more">+{entries.length - rows}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      ))}
      <footer className="board-proposal-actions">
        <button
          className="small-button primary-button"
          disabled={disabled || !picked}
          onClick={() =>
            onKeep({
              columns: draft.columns
                .map(column => column.filter(group => !left.has(group.id)))
                .filter(column => column.length),
            })
          }
        >
          {picked === 1 ? t('boardFillOne') : t('boardFill', { count: picked })}
        </button>
        <button className="small-button" onClick={onArrange}>
          {t('boardArrange')}
        </button>
      </footer>
    </LiquidGlassPanel>
  );
}
