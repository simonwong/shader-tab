import { flushSync } from 'react-dom';

/**
 * Shows more of `list`, then moves focus from the button that asked for it,
 * which may be gone by then, to the first new child at `index`.
 */
export function revealFrom(list: Element | null | undefined, index: number, show: () => void) {
  flushSync(show);
  const added = list?.children[index];
  const target = added?.matches('a, button')
    ? added
    : added?.querySelector('a, button:not(:disabled), summary');
  if (target instanceof HTMLElement) target.focus();
}
