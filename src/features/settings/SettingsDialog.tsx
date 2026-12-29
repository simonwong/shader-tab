import { useCallback, useEffect, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Tabs } from '@base-ui/react/tabs';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Bookmark02Icon,
  BrowserIcon,
  Cancel01Icon,
  Image01Icon,
  Settings02Icon,
} from '@hugeicons/core-free-icons';
import { LiquidGlassPanel } from '../../components/LiquidGlassPanel';
import { keepFocus } from '../../components/keep-focus';
import { useI18n } from '../../i18n/react';
import type { Bookmark, BookmarkNode } from '../bookmarks/model';
import type { FavoriteAction } from '../favorites/model';
import type { PreferenceUpdate, Preferences } from '../preferences/model';
import { BackgroundSettings } from './BackgroundSettings';
import { BookmarkSettings } from './BookmarkSettings';
import { GeneralSettings } from './GeneralSettings';
import { PageSettings } from './PageSettings';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookmarks: Bookmark[];
  tree: BookmarkNode[];
  favorites: Bookmark[];
  preferences: Preferences;
  /** Saves are in flight; controls stay usable and focused, the dialog reports aria-busy. */
  saving: boolean;
  /** Data has not loaded (or failed to); edits are not possible yet. */
  unavailable: boolean;
  error?: string;
  preview: boolean;
  onFavoriteChange: (action: FavoriteAction) => Promise<boolean>;
  onPreferenceChange: (update: PreferenceUpdate) => void;
  /** Closes settings and opens the navigation page's editor. */
  onEditBoard: () => void;
  /** Element to focus once the dialog closes (the control that opened it). Keep one identity: a new function sets the dialog up again. */
  returnFocus: () => HTMLElement | null;
}

/** The sections, in the order of the questions they answer: what the page is, what is behind it, what it lists. */
const SECTIONS = [
  ['page', 'page', BrowserIcon],
  ['background', 'backgrounds', Image01Icon],
  ['bookmarks', 'bookmarks', Bookmark02Icon],
  ['general', 'general', Settings02Icon],
] as const;
type Section = (typeof SECTIONS)[number][0];

/**
 * Points the dialog's growth at the control that opened it. The dialog is
 * centred by CSS, so its box at rest is known from its size and the viewport.
 */
function growFrom(popup: HTMLElement, opener: HTMLElement | null) {
  const rect = opener?.getBoundingClientRect();
  if (!rect?.width) {
    popup.style.transformOrigin = '';
    return;
  }
  const left = (innerWidth - popup.offsetWidth) / 2;
  const top = (innerHeight - popup.offsetHeight) / 2;
  const x = rect.left + rect.width / 2 - left;
  const y = rect.top + rect.height / 2 - top;
  popup.style.transformOrigin = `${Math.round(x)}px ${Math.round(y)}px`;
}

/** Escape first ends what it is closer to than the dialog: a search, which the browser clears… */
const endsSearch = (target: EventTarget | null) =>
  target instanceof HTMLInputElement && target.type === 'search' && target.value !== '';
/** …or a drag, which dnd-kit ends from a listener on the document. */
const endsDrag = (target: EventTarget | null) =>
  target instanceof Element && target.matches('.drag-handle[aria-pressed=true]');

export function SettingsDialog(props: Props) {
  const { t } = useI18n();
  const { preferences, unavailable: disabled, onPreferenceChange: onChange } = props;
  // Kept while the page lives, so settings reopen where they were left.
  const [id, setSection] = useState<Section>('page');
  const label = SECTIONS.find(section => section[0] === id)![1];
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  const { returnFocus } = props;
  // This chunk loads on the first opening and mounts already open, which Base UI shows without its
  // opening transition. Closed for its first frame, the first opening grows like the others.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  // The popup mounts with each opening, a commit after `open`: aim it as it attaches, before its first frame.
  const popup = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      growFrom(element, returnFocus());
      return keepFocus(element);
    },
    [returnFocus],
  );
  return (
    <Dialog.Root
      open={props.open && mounted}
      onOpenChange={(open, details) => {
        const { event, reason } = details;
        if (reason === 'escape-key' && endsDrag(event.target)) {
          details.cancel();
          details.allowPropagation();
          // Used up, for the page's own Escape keys further out.
          event.preventDefault();
        } else if (reason === 'escape-key' && endsSearch(event.target)) details.cancel();
        else props.onOpenChange(open);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="settings-overlay" />
        <Dialog.Popup
          ref={popup}
          render={<LiquidGlassPanel sheet />}
          className="settings-dialog ui-surface"
          finalFocus={props.returnFocus}
          aria-busy={props.saving}
        >
          <Tabs.Root
            className="settings-frame"
            orientation="vertical"
            value={id}
            onValueChange={value => setSection(value as Section)}
          >
            <div className="settings-nav">
              <header className="settings-header">
                <Dialog.Title className="settings-title">{t('settings')}</Dialog.Title>
              </header>
              <Tabs.List className="settings-tabs">
                <Tabs.Indicator className="settings-tab-indicator" />
                {SECTIONS.map(([tab, name, icon]) => (
                  <Tabs.Tab key={tab} value={tab} className="settings-tab" data-section={tab}>
                    <HugeiconsIcon aria-hidden="true" icon={icon} size={16} strokeWidth={1.7} />
                    <span>{t(name)}</span>
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </div>
            <Dialog.Close className="icon-button close-settings" aria-label={t('closeSettings')}>
              <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} size={18} strokeWidth={2} />
            </Dialog.Close>
            <Dialog.Description className="sr-only">{t('settingsDescription')}</Dialog.Description>
            <div className="settings-body" ref={setBody}>
              {/* Over the section, not in it: seen wherever it is scrolled to, and moving no row. */}
              {props.error && (
                <p className="settings-error" role="alert">
                  {props.error}
                </p>
              )}
              {/* Keyed by section, so each one opens scrolled to its top. */}
              <div className="settings-content" key={id}>
                {/* One panel that follows the tab: a panel per section would leave the last one mounted beside the next for a moment. */}
                <Tabs.Panel value={id} className="settings-panel">
                  <h2>{t(label)}</h2>
                  {id === 'page' && (
                    <PageSettings
                      preferences={preferences}
                      disabled={disabled}
                      onChange={onChange}
                      onEditBoard={props.onEditBoard}
                    />
                  )}
                  {id === 'background' && (
                    <BackgroundSettings
                      preferences={preferences}
                      disabled={disabled}
                      onChange={onChange}
                    />
                  )}
                  {id === 'bookmarks' && (
                    <BookmarkSettings
                      tree={props.tree}
                      bookmarks={props.bookmarks}
                      favorites={props.favorites}
                      sort={preferences.bookmarkSort}
                      board={preferences.pageLayout === 'board'}
                      disabled={disabled}
                      overlay={body}
                      onChange={props.onFavoriteChange}
                      onSortChange={bookmarkSort => onChange({ bookmarkSort })}
                    />
                  )}
                  {id === 'general' && (
                    <GeneralSettings
                      preferences={preferences}
                      disabled={disabled}
                      preview={props.preview}
                      onChange={onChange}
                    />
                  )}
                </Tabs.Panel>
              </div>
            </div>
          </Tabs.Root>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
