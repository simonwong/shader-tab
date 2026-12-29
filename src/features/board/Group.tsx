import { useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Folder01Icon } from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import { LiquidGlassPanel } from '../../components/LiquidGlassPanel';
import { titleWhenCut } from '../../components/cut-title';
import { revealFrom } from '../../components/reveal';
import { SiteMark } from '../../components/SiteMark';
import type { MenuEntry } from '../bookmarks/model';
import { BookmarkMenuItems } from '../navigation/BookmarkMenu';
import { bookmarkClick, type OpenUrl } from '../navigation/open-bookmark';
import type { BoardGroupView } from './operations';

/** Rows a group shows before "Show more"; a group only a little longer shows in full. */
const GROUP_ROWS = 12;
const GROUP_SLACK = 2;

const nothing = () => {};

export function FolderMark() {
  return (
    <span className="board-folder-mark" aria-hidden="true">
      <HugeiconsIcon icon={Folder01Icon} size={15} strokeWidth={1.8} />
    </span>
  );
}

function FolderRow({
  entry,
  onOpenUrl,
}: {
  entry: Extract<MenuEntry, { type: 'folder' }>;
  onOpenUrl: OpenUrl;
}) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="board-row" onPointerEnter={titleWhenCut}>
        <FolderMark />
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
          <Menu.Popup
            render={<LiquidGlassPanel sheet />}
            className="bookmark-menu submenu ui-surface"
            aria-label={entry.title}
          >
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

export function Group({ group, onOpenUrl }: { group: BoardGroupView; onOpenUrl: OpenUrl }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const entries = group.entries.filter(entry => entry.type !== 'divider');
  const folded = !expanded && entries.length > GROUP_ROWS + GROUP_SLACK;
  const shown = folded ? entries.slice(0, GROUP_ROWS) : entries;
  const heading = `board-group-${group.id}`;
  return (
    <section className="board-group" aria-labelledby={heading}>
      <h2 id={heading} className="board-group-title" onPointerEnter={titleWhenCut}>
        <span className="truncate">{group.title || t('boardUntitledGroup')}</span>
      </h2>
      {entries.length === 0 && <p className="board-group-empty">{t('noBookmarks')}</p>}
      {shown.map(entry =>
        entry.type === 'link' ? (
          <a
            key={entry.id}
            className="board-row"
            href={entry.bookmark.url}
            onPointerEnter={titleWhenCut}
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
        <button
          className="board-row board-more"
          // The heading is the section's first child, so its rows count from 1.
          onClick={event =>
            revealFrom(event.currentTarget.parentElement, GROUP_ROWS + 1, () => setExpanded(true))
          }
        >
          {t('showMore', { count: entries.length - GROUP_ROWS })}
        </button>
      )}
    </section>
  );
}
