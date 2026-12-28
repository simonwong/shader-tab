import type { PointerEvent } from 'react';

/**
 * As a row's `onPointerEnter`: whatever of its text is cut off shows in full in
 * the browser's own tooltip, and a row that fits shows none. Measured as the
 * pointer arrives, since the window and the names change.
 */
export function titleWhenCut({ currentTarget: row }: PointerEvent<HTMLElement>) {
  const cut = [...row.querySelectorAll<HTMLElement>('.truncate')].filter(
    text => text.scrollWidth > text.clientWidth,
  );
  if (cut.length) row.title = cut.map(text => text.textContent).join('\n');
  else row.removeAttribute('title');
}
