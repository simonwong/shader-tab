import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { I18nContext, useLanguage } from '../../i18n/react';
import { asError, MessageError } from '../../i18n/core';
import { GlassPanel } from '../../components/GlassPanel';
import { SettingsBoundary } from '../../components/SettingsBoundary';
import { AmbientBackground } from '../../effects/AmbientBackground';
import { SourceBadge } from '../../effects/SourceBadge';
import { resolveVariant } from '../../effects/variants';
import { flattenBookmarks, rootMenu } from '../../features/bookmarks/model';
import { sortBookmarkTree } from '../../features/bookmarks/sorting';
import type { BoardAction } from '../../features/board/operations';
import {
  changeFavorites,
  resolveFavorites,
  type FavoriteAction,
  type FavoriteRef,
} from '../../features/favorites/model';
import {
  DEFAULT_PREFERENCES,
  resolvePreferenceUpdate,
  type PreferenceUpdate,
  type Preferences,
} from '../../features/preferences/model';
import { useEffectSelection } from '../../features/preferences/use-effect-selection';
import { useTheme } from '../../features/preferences/use-theme';
import { Dock, SettingsDock } from '../../features/navigation/Dock';
import { useDockPanels } from '../../features/navigation/use-dock-panels';
import { useGlobalShortcuts } from '../../features/navigation/use-global-shortcuts';
import { useIdleControls } from '../../features/navigation/use-idle';
import type { Platform } from '../../platform/types';
import { useLiveQuery } from '../../platform/use-live-query';
import { useOptimistic } from '../../platform/use-optimistic';
import { defaultTone, writeBoot, type BootState } from './boot';
import { BOARD_EXIT_MS, followPage, leavePage } from './page-switch';
import { useSaveQueue } from './use-saves';

// A new lazy component per attempt: React caches a failed import, so a retry needs a fresh one.
const loadSettings = () =>
  lazy(() =>
    import('../../features/settings/SettingsDialog').then(module => ({
      default: module.SettingsDialog,
    })),
  );

type OnboardingComponent = typeof import('../../features/onboarding/Onboarding').Onboarding;
type BoardComponent = typeof import('../../features/board/Board').Board;

const NO_FAVORITES: FavoriteRef[] = [];

const sameOrder = (a: readonly { id: string }[], b: readonly { id: string }[]) =>
  a.length === b.length && a.every((item, index) => item.id === b[index]!.id);

interface Props {
  platform: Platform;
  /** Values cached from the previous page, used until saved preferences load. */
  boot: Partial<BootState>;
}

export function App({ platform, boot }: Props) {
  const tree = useLiveQuery(platform.getTree, platform.watchBookmarks);
  const savedFavorites = useLiveQuery(platform.getFavorites, platform.watchFavorites);
  const savedPreferences = useLiveQuery(platform.getPreferences, platform.watchPreferences);
  const savedBoard = useLiveQuery(platform.getBoard, platform.watchBoard);
  const saves = useSaveQueue();
  const { run: runSave, setError: setSaveError } = saves;
  const preferenceEdits = useOptimistic<Partial<Preferences>>(savedPreferences.data);
  const favoriteEdits = useOptimistic<FavoriteRef[]>(savedFavorites.data);

  const basePreferences = useMemo<Preferences>(
    () =>
      savedPreferences.data ?? {
        ...DEFAULT_PREFERENCES,
        appearance: boot.appearance ?? DEFAULT_PREFERENCES.appearance,
        language: boot.language ?? DEFAULT_PREFERENCES.language,
        pageLayout: boot.pageLayout ?? DEFAULT_PREFERENCES.pageLayout,
      },
    [savedPreferences.data, boot.appearance, boot.language, boot.pageLayout],
  );
  const preferences = useMemo(
    () =>
      preferenceEdits.values.reduce<Preferences>(
        (current, patch) => ({ ...current, ...patch }),
        basePreferences,
      ),
    [basePreferences, preferenceEdits.values],
  );
  const i18n = useLanguage(preferences.language);
  const { locale, t } = i18n;
  const theme = useTheme(preferences.appearance);
  const preferencesReady = savedPreferences.data !== undefined;

  const [settings, setSettings] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [SettingsDialog, setSettingsDialog] = useState(loadSettings);
  // A new key remounts the settings boundary, so reopening after a failure tries again.
  const [settingsAttempt, setSettingsAttempt] = useState(0);
  const settingsFailed = useRef(false);
  const [notice, setNotice] = useState<MessageError>();
  const [Onboarding, setOnboarding] = useState<OnboardingComponent>();
  const [Board, setBoard] = useState<BoardComponent>();
  const [boardEditing, setBoardEditing] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const favoritesButton = useRef<HTMLButtonElement>(null);
  const settingsReturnFocus = useRef<HTMLElement | null>(null);

  const pageBackground = useEffectSelection({
    platform,
    preferences,
    ready: preferencesReady,
    onPreferenceChange: update => onPreferenceChange(update),
    onDrawError: () => setSaveError(new MessageError('randomFailed')),
  });
  const { selection } = pageBackground;
  // The navigation page shows no onboarding card, so it has none to keep the controls up for.
  const onboarding =
    preferencesReady && preferences.onboarding && !settings && preferences.pageLayout !== 'board';
  const dock = useDockPanels(preferences);
  const visible = useIdleControls(
    preferences.idleDelay,
    dock.inside || dock.panel !== null || settings || onboarding,
  );
  const controlsVisible = visible && !settings;

  const bookmarks = useMemo(() => flattenBookmarks(tree.data ?? []), [tree.data]);
  const sortedTree = useMemo(
    () => sortBookmarkTree(tree.data ?? [], preferences.bookmarkSort, locale),
    [tree.data, preferences.bookmarkSort, locale],
  );
  const menu = useMemo(() => rootMenu(sortedTree, t('untitledFolder')), [sortedTree, t]);
  const favoriteRefs = favoriteEdits.values.at(-1) ?? savedFavorites.data ?? NO_FAVORITES;
  const favorites = useMemo(
    () => resolveFavorites(favoriteRefs, bookmarks),
    [favoriteRefs, bookmarks],
  );
  const readError =
    tree.error || savedFavorites.error || savedPreferences.error || savedBoard.error;
  const ready =
    tree.data !== undefined &&
    savedFavorites.data !== undefined &&
    savedBoard.data !== undefined &&
    preferencesReady;
  // Before the saved preferences load this is the cached layout, which only starts the chunk early.
  const boardPage = preferences.pageLayout === 'board';
  // What is on screen: the navigation page stays a moment after it is left, to sink away.
  const [page, setPage] = useState({ board: boardPage, ready: false, switched: false });
  const followed = followPage(page, boardPage, ready);
  if (followed !== page) setPage(followed);
  const boardLeaving = page.board && !boardPage;
  useEffect(() => {
    if (!boardLeaving) return;
    const timer = setTimeout(() => {
      setPage(leavePage);
      // Coming back later opens the page, not the editor it was left in.
      setBoardEditing(false);
    }, BOARD_EXIT_MS);
    return () => clearTimeout(timer);
  }, [boardLeaving]);
  const shownError = readError || saves.error;
  // Mounted once the data it decides from (favorites, the bookmarks bar) has loaded, until its end is
  // saved: should that save fail, the card is back at the step and the choice the user left.
  const showOnboarding = ready && basePreferences.onboarding && !boardPage;
  const tone = selection
    ? resolveVariant(selection.effect, selection.variant).tone(theme)
    : (boot.tone?.[theme] ?? defaultTone(theme));

  // Latest values for handlers that may run twice before the next render (fast double clicks).
  const latest = useRef({ preferences, favoriteRefs });
  useLayoutEffect(() => {
    latest.current = { preferences, favoriteRefs };
  });

  // The onboarding card stays out of the entry chunk; only a fresh install loads it.
  useEffect(() => {
    if (!showOnboarding || Onboarding) return;
    let current = true;
    import('../../features/onboarding/Onboarding').then(
      module => current && setOnboarding(() => module.Onboarding),
      (error: unknown) => console.warn('Could not load onboarding.', error),
    );
    return () => {
      current = false;
    };
  }, [showOnboarding, Onboarding]);

  // The navigation page stays out of the entry chunk too.
  useEffect(() => {
    if (!boardPage || Board) return;
    let current = true;
    import('../../features/board/Board').then(
      module => current && setBoard(() => module.Board),
      (error: unknown) => {
        console.warn('Could not load the navigation page.', error);
        if (current) setNotice(new MessageError('readFailed'));
      },
    );
    return () => {
      current = false;
    };
  }, [boardPage, Board]);

  useEffect(() => {
    document.title = platform.mode === 'preview' ? t('previewTitle') : t('newTab');
  }, [t, platform.mode]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dataset.theme = theme;
    root.dataset.tone = tone;
  }, [locale, theme, tone]);
  // Mirror what the next page needs for its first paint.
  useEffect(() => {
    if (!preferencesReady || !selection) return;
    const variant = resolveVariant(selection.effect, selection.variant);
    writeBoot({
      appearance: preferences.appearance,
      language: preferences.language,
      locale,
      background: { day: variant.background('day'), night: variant.background('night') },
      tone: { day: variant.tone('day'), night: variant.tone('night') },
      pageLayout: preferences.pageLayout,
    });
  }, [
    preferencesReady,
    selection,
    preferences.appearance,
    preferences.language,
    preferences.pageLayout,
    locale,
  ]);

  const { closeNow, setPanel } = dock;
  const openSettings = useCallback(() => {
    const active = document.activeElement;
    // The shortcut works in settings, too: while they are closing it opens them again.
    if (active?.closest('.settings-dialog')) return setSettings(true);
    // Back to where focus was; the favorites tray closes, so its button stands for it.
    settingsReturnFocus.current = active?.closest('.favorites-tray')
      ? favoritesButton.current
      : active instanceof HTMLElement && active.closest('main')
        ? active
        : settingsButton.current;
    closeNow();
    if (settingsFailed.current) {
      settingsFailed.current = false;
      setSettingsDialog(loadSettings());
      setSettingsAttempt(attempt => attempt + 1);
    }
    setSettingsLoaded(true);
    setSettings(true);
  }, [closeNow]);
  // The dialog and the bookmark menu handle Escape themselves; only the favorites tray needs it here.
  useGlobalShortcuts({
    onOpenSettings: openSettings,
    onEscape: () => {
      if (settings || dock.panel !== 'favorites') return;
      setPanel(null);
      favoritesButton.current?.focus();
    },
  });

  const { begin: beginPreferenceEdit } = preferenceEdits;
  const onPreferenceChange = useCallback(
    (update: PreferenceUpdate) => {
      const patch = resolvePreferenceUpdate(latest.current.preferences, update);
      if (!Object.keys(patch).length) return;
      latest.current.preferences = { ...latest.current.preferences, ...patch };
      const settle = beginPreferenceEdit(patch);
      void runSave(() => platform.updatePreferences(update)).then(settle);
    },
    [platform, beginPreferenceEdit, runSave],
  );

  const { begin: beginFavoriteEdit } = favoriteEdits;
  const onFavoriteChange = useCallback(
    async (action: FavoriteAction) => {
      const current = latest.current.favoriteRefs;
      let next: FavoriteRef[];
      try {
        next = changeFavorites(current, action, bookmarks);
      } catch (error) {
        setSaveError(asError(error, 'saveFailed'));
        return false;
      }
      // A repeated click (adding twice, removing twice) changes nothing and is not saved again.
      if (sameOrder(next, resolveFavorites(current, bookmarks))) return true;
      latest.current.favoriteRefs = next;
      const settle = beginFavoriteEdit(next);
      const saved = await runSave(() => platform.updateFavorites(action));
      settle(saved);
      return saved;
    },
    [platform, bookmarks, beginFavoriteEdit, runSave, setSaveError],
  );

  const onBoardChange = useCallback(
    (action: BoardAction) => runSave(() => platform.updateBoard(action)),
    [platform, runSave],
  );

  const onOpenUrl = useCallback(
    (url: string, background: boolean) => {
      platform.openUrl(url, background).catch((error: unknown) => {
        console.warn('Could not open bookmark.', error);
        setNotice(new MessageError('openFailed'));
      });
    },
    [platform],
  );

  const closeSettings = () => {
    setSettings(false);
    // The dialog has shown it, unless a read error stood in its place; the page need not repeat it.
    if (!readError) setSaveError(undefined);
  };
  // One function for the page's life: the dialog sets itself up again when it changes.
  const returnFocus = useCallback(
    () =>
      settingsReturnFocus.current?.isConnected
        ? settingsReturnFocus.current
        : settingsButton.current,
    [],
  );
  // Focus on a notice that goes moves to the settings button, instead of dropping to the page.
  const noticeRef = useCallback(
    (element: HTMLElement | null) => () => {
      if (element?.contains(document.activeElement)) settingsButton.current?.focus();
    },
    [],
  );
  const notices = readError ?? (settings ? undefined : (notice ?? saves.error));

  return (
    <I18nContext.Provider value={i18n}>
      <main
        inert={settings}
        className="new-tab"
        aria-label={t('newTab')}
        data-mode={platform.mode}
        data-effect={selection?.effect ?? pageBackground.effect}
        data-tone={tone}
        data-page={boardPage ? 'board' : 'ambient'}
        data-switched={page.switched || undefined}
      >
        {selection ? (
          <AmbientBackground
            effect={selection.effect}
            variant={selection.variant}
            theme={theme}
            motion={preferences.motion}
            pointerBlocked={settings}
          />
        ) : (
          <div className="ambient-background boot-background" aria-hidden="true" />
        )}
        {/* Its width depends on the layout, entries and favorites; showing defaults first would jump. */}
        {page.board && ready && Board && (
          <Board
            leaving={boardLeaving}
            board={savedBoard.data!}
            tree={sortedTree}
            editing={boardEditing}
            onEditingChange={setBoardEditing}
            saving={saves.busy}
            onChange={onBoardChange}
            onOpenUrl={onOpenUrl}
          />
        )}
        {!page.board && (ready || readError) && (
          <Dock
            showFavorites={preferences.showFavorites}
            showBookmarks={preferences.showBookmarks}
            favoritesLayout={preferences.favoritesLayout}
            suspended={settings}
            visible={controlsVisible}
            panel={dock.panel}
            onPanelChange={setPanel}
            onEnter={dock.enter}
            onLeave={dock.leave}
            favorites={favorites}
            menu={menu}
            favoritesButton={favoritesButton}
            onOpenSettings={openSettings}
            onOpenUrl={onOpenUrl}
          />
        )}
        <SettingsDock
          visible={controlsVisible}
          onEnter={dock.enter}
          onLeave={dock.leave}
          button={settingsButton}
          onOpen={openSettings}
        />
        {selection && (
          <SourceBadge
            effect={selection.effect}
            variant={selection.variant}
            visible={controlsVisible}
            onEnter={dock.enter}
            onLeave={dock.leave}
            onShuffle={pageBackground.canReshuffle ? pageBackground.reshuffle : undefined}
            pinned={pageBackground.pinned}
            onPinChange={pageBackground.pin}
            onHide={pageBackground.canHide ? pageBackground.hide : undefined}
          />
        )}
        {showOnboarding && Onboarding && tree.data && (
          <Onboarding
            tree={tree.data}
            empty={!favorites.length}
            hidden={!onboarding || dock.panel !== null}
            onPreferenceChange={onPreferenceChange}
            onFavoriteChange={onFavoriteChange}
          />
        )}
        {settingsLoaded && (
          <SettingsBoundary
            key={settingsAttempt}
            open={settings}
            onClose={closeSettings}
            onError={() => {
              settingsFailed.current = true;
            }}
          >
            <Suspense fallback={null}>
              <SettingsDialog
                open={settings}
                onOpenChange={open => (open ? setSettings(true) : closeSettings())}
                tree={sortedTree}
                bookmarks={bookmarks}
                favorites={favorites}
                preferences={preferences}
                saving={saves.busy}
                unavailable={!ready || Boolean(readError)}
                error={shownError && t(shownError.key)}
                preview={platform.mode === 'preview'}
                onFavoriteChange={onFavoriteChange}
                onPreferenceChange={onPreferenceChange}
                onEditBoard={() => {
                  closeSettings();
                  setBoardEditing(true);
                }}
                returnFocus={returnFocus}
              />
            </Suspense>
          </SettingsBoundary>
        )}
        {notices && (
          <GlassPanel ref={noticeRef} className="error-notice ui-surface" role="alert">
            {t(notices.key)}
            {readError ? (
              <button
                className="small-button"
                onClick={() => {
                  tree.retry();
                  savedFavorites.retry();
                  savedPreferences.retry();
                  savedBoard.retry();
                }}
              >
                {t('retry')}
              </button>
            ) : (
              <button
                className="small-button"
                // Only the one shown: the other has yet to be read.
                onClick={() => (notice ? setNotice(undefined) : setSaveError(undefined))}
              >
                {t('close')}
              </button>
            )}
          </GlassPanel>
        )}
      </main>
    </I18nContext.Provider>
  );
}
