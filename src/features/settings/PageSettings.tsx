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
      <div className="page-styles" role="radiogroup" aria-label={t('pageLayout')}>
        {PAGE_LAYOUTS.map(([value, label, hint]) => (
          <button
            key={value}
            className="page-style"
            role="radio"
            aria-checked={preferences.pageLayout === value}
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
          {preferences.showFavorites && (
            <Row label={t('favoritesLayout')}>
              <Segmented
                label={t('favoritesLayout')}
                value={preferences.favoritesLayout}
                options={FAVORITE_LAYOUTS.map(([value, label]) => [value, t(label)] as const)}
                disabled={disabled}
                onChange={favoritesLayout => onChange({ favoritesLayout })}
              />
            </Row>
          )}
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
