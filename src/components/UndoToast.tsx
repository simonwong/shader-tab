import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/react';

/** How long a change offers to be undone. */
const UNDO_MS = 8000;

interface OfferProps {
  note: string;
  /** Places the toast on its surface. */
  className: string;
  onUndo: () => void;
  onExpire: () => void;
}

function Offer({ note, className, onUndo, onExpire }: OfferProps) {
  const { t } = useI18n();
  // The offer stays while the pointer or the focus is on it, so it cannot vanish under a hand.
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(onExpire, UNDO_MS);
    return () => clearTimeout(timer);
  }, [held, onExpire]);
  return (
    <div
      className={`glass undo-toast ui-surface ${className}`}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span aria-hidden="true">{note}</span>
      <button className="text-button" onClick={onUndo}>
        {t('undo')}
      </button>
    </div>
  );
}

/**
 * Says what a change did and offers to take it back, for a few seconds. Keep it
 * mounted and leave out `note` while there is nothing to undo, also between two
 * changes: each offer then has its own time. `onExpire` keeps one identity, as
 * a new one starts the time again.
 */
export function UndoToast({ note, ...offer }: Omit<OfferProps, 'note'> & { note?: string }) {
  return (
    <>
      {/* Screen readers announce text put into a live region that is already there, not one that arrives with it. */}
      <div className="sr-only" role="status">
        {note}
      </div>
      {note && <Offer note={note} {...offer} />}
    </>
  );
}
