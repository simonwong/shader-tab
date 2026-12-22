import { useState, useSyncExternalStore } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { useI18n } from '../../i18n/react';
import type { MessageKey } from '../../i18n/en';
import { MOTIONS, type Motion } from '../../effects/motion';
import { renderLimits } from '../../effects/render-limits';
import { EFFECT_VARIANTS, getVariant } from '../../effects/variants';
import { EFFECTS, getEffect, type EffectId } from '../../effects/presets';
import {
  parseVariantKey,
  toggleEffect,
  type PreferenceUpdate,
  type Preferences,
} from '../preferences/model';
import { radioKeys, Row, Segmented, Switch } from './controls';
import { effectThumbnail } from './effect-thumbnails';

interface Props {
  preferences: Preferences;
  disabled: boolean;
  /** Updates are functions of the latest stored preferences, so quick successive edits never drop each other. */
  onChange: (update: PreferenceUpdate) => void;
}

const MOTION_LABELS: Record<Motion, MessageKey> = {
  still: 'motionStill',
  soft: 'motionSoft',
  lively: 'motionLively',
};

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)');
function subscribeReducedMotion(listener: () => void) {
  const query = reducedMotion();
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/** Why the background shows a still frame, if it does; reduced motion covers every scene, so it comes first. */
function useStillReason(): 'reduced-motion' | 'software' | 'slow' | undefined {
  const reduced = useSyncExternalStore(subscribeReducedMotion, () => reducedMotion().matches);
  const limits = useSyncExternalStore(renderLimits.subscribe, renderLimits.get);
  if (reduced) return 'reduced-motion';
  if (limits.software) return 'software';
  return limits.slow.length ? 'slow' : undefined;
}

const STILL_NOTES = {
  'reduced-motion': 'stillReducedMotion',
  software: 'stillSoftware',
  slow: 'stillSlow',
} as const satisfies Record<string, MessageKey>;

/** "Family · Variant" for a stored variant key. */
function pinnedLabel(key: string | null): string | undefined {
  const pinned = parseVariantKey(key);
  if (!pinned) return undefined;
  return `${getEffect(pinned.effect).name} · ${getVariant(pinned.effect, pinned.variant)!.label}`;
}

function EffectGrid({ preferences, disabled, onChange }: Props) {
  const { t } = useI18n();
  const shuffle = preferences.shuffle;
  const select = (id: EffectId) =>
    onChange(current => {
      // Another tab has just changed what a card does: this click meant something else.
      if (current.shuffle !== shuffle) return {};
      if (shuffle) return { effects: toggleEffect(current.effects, id) };
      // A pin would keep another background on screen, and the choice would seem to do nothing.
      const pinned = parseVariantKey(current.pinnedVariant);
      return pinned && pinned.effect !== id
        ? { activeEffect: id, pinnedVariant: null }
        : { activeEffect: id };
    });
  return (
    <div
      className="effect-grid"
      role={shuffle ? 'group' : 'radiogroup'}
      aria-label={t('backgrounds')}
      data-mode={shuffle ? 'multiple' : 'single'}
      onKeyDown={
        shuffle
          ? undefined
          : radioKeys(
              EFFECTS.map(effect => effect.id),
              preferences.activeEffect,
              select,
            )
      }
    >
      {EFFECTS.map(effect => {
        const selected = shuffle
          ? preferences.effects.includes(effect.id)
          : preferences.activeEffect === effect.id;
        const count = EFFECT_VARIANTS[effect.id].length;
        const variants = count === 1 ? t('variantsCountOne') : t('variantsCount', { count });
        return (
          <button
            key={effect.id}
            className="effect-card"
            type="button"
            role={shuffle ? 'checkbox' : 'radio'}
            aria-checked={selected}
            aria-label={`${effect.name}, ${variants}`}
            title={t(`effect.${effect.id}`)}
            tabIndex={shuffle || selected ? 0 : -1}
            disabled={disabled}
            onClick={() => select(effect.id)}
          >
            <span
              className="effect-half"
              style={{ background: effectThumbnail(effect.id, 'day') }}
            />
            <span
              className="effect-half"
              style={{ background: effectThumbnail(effect.id, 'night') }}
            />
            <span className="effect-label">
              <span className="effect-name">{effect.name}</span>
              <span className="effect-count">{variants}</span>
            </span>
            {/* Choosing several, every card shows its box; choosing one, only the chosen card is marked. */}
            {(shuffle || selected) && (
              <span className="effect-check" aria-hidden="true">
                {selected && <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} />}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Which backgrounds a new tab draws from, and how much they move. */
export function BackgroundSettings(props: Props) {
  const { preferences, disabled, onChange } = props;
  const { t } = useI18n();
  const pin = preferences.pinnedVariant;
  // The banner outlasts the pin while the section is open: what is under it stays put, and the pin can be put back.
  const [lastPin, setLastPin] = useState(pin);
  if (pin && pin !== lastPin) setLastPin(pin);
  const pinned = pinnedLabel(lastPin);
  const still = useStillReason();
  return (
    <>
      {/* A pinned background overrides everything below, so it comes first. */}
      {pinned && (
        <div className="settings-banner">
          <Row label={t('pinnedVariant')} hint={pinned} off={!pin}>
            <button
              className="small-button"
              disabled={disabled}
              onClick={() => onChange({ pinnedVariant: pin ? null : lastPin })}
            >
              {t(pin ? 'unpinVariant' : 'undo')}
            </button>
          </Row>
        </div>
      )}
      <section className="settings-group">
        <Row
          label={t('shuffle')}
          hint={
            preferences.shuffle ? (
              <span aria-live="polite">
                {t('shuffleOn')}
                {' · '}
                {t('selectedCount', {
                  count: preferences.effects.length,
                  total: EFFECTS.length,
                })}
              </span>
            ) : (
              t('shuffleOff')
            )
          }
        >
          <Switch
            label={t('shuffle')}
            checked={preferences.shuffle}
            disabled={disabled}
            onChange={() => onChange(current => ({ shuffle: !current.shuffle }))}
          />
        </Row>
        <EffectGrid {...props} />
      </section>
      <section className="settings-group">
        <Row label={t('motion')} hint={t('motionHint')}>
          <Segmented
            label={t('motion')}
            value={preferences.motion}
            options={MOTIONS.map(value => [value, t(MOTION_LABELS[value])] as const)}
            disabled={disabled}
            onChange={motion => onChange({ motion })}
          />
        </Row>
        {still && (
          <p className="setting-note still-note">
            {t(STILL_NOTES[still])}
            {still === 'slow' && (
              <button className="small-button" onClick={renderLimits.clear}>
                {t('stillRetry')}
              </button>
            )}
          </p>
        )}
      </section>
      {/* Last, so that nothing moves up under the pointer when it goes. */}
      {preferences.hiddenVariants.length > 0 && (
        <section className="settings-group">
          <Row label={t('hiddenVariants', { count: preferences.hiddenVariants.length })}>
            <button
              className="small-button"
              disabled={disabled}
              onClick={() => onChange({ hiddenVariants: [] })}
            >
              {t('restoreHidden')}
            </button>
          </Row>
        </section>
      )}
    </>
  );
}
