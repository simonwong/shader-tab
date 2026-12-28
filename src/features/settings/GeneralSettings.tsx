import { useI18n } from '../../i18n/react';
import { isLanguage, legalPath, LOCALES, type Locale } from '../../i18n/core';
import type { PreferenceUpdate, Preferences } from '../preferences/model';
import { Row, Segmented } from './controls';

const LANGUAGE_NAMES: Record<Locale, string> = {
  en: 'English',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  ja: '日本語',
  ko: '한국어',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  'pt-BR': 'Português (Brasil)',
  ru: 'Русский',
  pl: 'Polski',
  tr: 'Türkçe',
};

interface Props {
  preferences: Preferences;
  disabled: boolean;
  preview: boolean;
  onChange: (update: PreferenceUpdate) => void;
}

export function GeneralSettings({ preferences, disabled, preview, onChange }: Props) {
  const { locale, t } = useI18n();
  return (
    <>
      <section className="settings-group">
        <Row label={t('appearance')}>
          <Segmented
            label={t('appearance')}
            value={preferences.appearance}
            options={(['system', 'day', 'night'] as const).map(value => [value, t(value)] as const)}
            disabled={disabled}
            onChange={appearance => onChange({ appearance })}
          />
        </Row>
        <Row label={t('language')} hint={t('languageHint')} htmlFor="interface-language">
          <select
            id="interface-language"
            className="setting-select"
            value={preferences.language}
            disabled={disabled}
            onChange={event => {
              if (isLanguage(event.target.value)) onChange({ language: event.target.value });
            }}
          >
            <option value="auto">{t('browserLanguage')}</option>
            {LOCALES.map(code => (
              <option key={code} value={code} lang={code}>
                {LANGUAGE_NAMES[code]}
              </option>
            ))}
          </select>
        </Row>
      </section>
      <section className="settings-group settings-about">
        <h3>{t('about')}</h3>
        <p className="setting-note">{t('restoreDefault')}</p>
        <nav className="settings-legal">
          <a href={legalPath('privacy', locale)} target="_blank" rel="noopener noreferrer">
            {t('privacy')}
          </a>
          <a href={legalPath('licenses', locale)} target="_blank" rel="noopener noreferrer">
            {t('licenses')}
          </a>
        </nav>
        {preview && <p className="preview-note">{t('previewNote')}</p>}
      </section>
    </>
  );
}
