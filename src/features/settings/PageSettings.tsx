import { SelectionMark } from '../../components/SelectionMark';
import { useI18n } from '../../i18n/react';
import type { PreferenceUpdate, Preferences } from '../preferences/model';
import { Row, Segmented, Switch } from './controls';

interface Props {
  preferences: Preferences;
  disabled: boolean;
  onChange: (update: PreferenceUpdate) => void;
  /** Leaves settings and opens the navigation page's editor. */
  onEditBoard: () => void;
}

const PAGE_LAYOUTS = [
  ['ambient', 'pageAmbient', 'pageAmbientHint'],
  ['board', 'pageBoard', 'pageBoardHint'],
] as const;

const RADIO_STEPS: Record<string, number | undefined> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

const FAVORITE_LAYOUTS = [
  ['dock', 'layoutDock'],
  ['tray', 'layoutTray'],
] as const;

/** What a new tab shows: the page's style first, then what only that style has. */
export function PageSettings({ preferences, disabled, onChange, onEditBoard }: Props) {
  const { t } = useI18n();
  const board = preferences.pageLayout === 'board';
  return (
    <>
      <div
        className="page-styles"
        role="radiogroup"
        aria-label={t('pageLayout')}
        // Arrow keys move the choice, as in any radio group; Tab reaches only the chosen one.
        onKeyDown={event => {
          const step = RADIO_STEPS[event.key];
          if (!step || disabled) return;
          event.preventDefault();
          const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')];
          const at = PAGE_LAYOUTS.findIndex(([value]) => value === preferences.pageLayout);
          const next = (at + step + PAGE_LAYOUTS.length) % PAGE_LAYOUTS.length;
          onChange({ pageLayout: PAGE_LAYOUTS[next]![0] });
          radios[next]?.focus();
        }}
      >
        <SelectionMark className="page-style-mark" selector="[aria-checked=true]" />
        {PAGE_LAYOUTS.map(([value, label, hint]) => (
          <button
            key={value}
            className="page-style"
            role="radio"
            aria-checked={preferences.pageLayout === value}
            tabIndex={preferences.pageLayout === value ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange({ pageLayout: value })}
          >
            <span className="page-sketch" data-kind={value} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="page-style-name">{t(label)}</span>
            <small>{t(hint)}</small>
            <span className="page-style-check" aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M2.75 6.4 5 8.6l4.25-5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
        ))}
      </div>
      {board ? (
        <section className="settings-group">
          <h3>{t('pageBoard')}</h3>
          <Row label={t('boardContent')}>
            <button className="small-button" disabled={disabled} onClick={onEditBoard}>
              {t('boardEditPage')}
            </button>
          </Row>
        </section>
      ) : (
        <section className="settings-group">
          <h3>{t('dock')}</h3>
          <Row label={t('favorites')}>
            <Switch
              label={t('favorites')}
              checked={preferences.showFavorites}
              disabled={disabled}
              onChange={() => onChange(current => ({ showFavorites: !current.showFavorites }))}
            />
          </Row>
          {/* Off, not gone, without favorites: the switch must not move the rows under the pointer. */}
          <Row label={t('favoritesLayout')} off={!preferences.showFavorites}>
            <Segmented
              label={t('favoritesLayout')}
              value={preferences.favoritesLayout}
              options={FAVORITE_LAYOUTS.map(([value, label]) => [value, t(label)] as const)}
              disabled={disabled || !preferences.showFavorites}
              onChange={favoritesLayout => onChange({ favoritesLayout })}
            />
          </Row>
          <Row label={t('allBookmarks')}>
            <Switch
              label={t('allBookmarks')}
              checked={preferences.showBookmarks}
              disabled={disabled}
              onChange={() => onChange(current => ({ showBookmarks: !current.showBookmarks }))}
            />
          </Row>
        </section>
      )}
      <section className="settings-group">
        <Row label={t('idleHide')}>
          <Segmented
            label={t('idleHide')}
            value={preferences.idleDelay}
            options={([1000, 2000, 5000] as const).map(
              value => [value, t('seconds', { count: value / 1000 })] as const,
            )}
            disabled={disabled}
            onChange={idleDelay => onChange({ idleDelay })}
          />
        </Row>
      </section>
    </>
  );
}
