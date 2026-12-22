const CONTROLS = 'a[href], button, input, select, textarea, summary, [tabindex="0"]';

/**
 * Keeps the keyboard's place inside `root` when the focused control goes away
 * with the thing it acted on (a removed row, a banner that is no longer true):
 * the browser would drop focus to the page. The same control of the next row
 * gets it, or of the one before; without such a list, the control that
 * followed, or else the one before. Returns the cleanup.
 */
export function keepFocus(root: HTMLElement): () => void {
  /** What to try, nearest first, once `element` is gone. */
  let place: { element: HTMLElement; next: HTMLElement[] } | undefined;

  const remember = (event: FocusEvent) => {
    const element = event.target as HTMLElement;
    const controls = [...root.querySelectorAll<HTMLElement>(CONTROLS)];
    const at = controls.indexOf(element);
    if (at < 0) return;
    const around = [...controls.slice(at + 1), ...controls.slice(0, at).toReversed()];
    const list = element.closest('ul');
    const peers = list
      ? around.filter(other => list.contains(other) && other.className === element.className)
      : [];
    place = { element, next: [...peers, ...around] };
  };
  let frame = 0;
  // Focus that moves to another control has a new place; without one (the element went, or the window lost focus) keep it.
  const forget = (event: FocusEvent) => {
    if (event.relatedTarget) place = undefined;
  };
  const observer = new MutationObserver(() => {
    if (!place || place.element.isConnected) return;
    const { next } = place;
    place = undefined;
    // A dialog takes focus back to itself first, at once and again in the next frame, before or after a
    // callback asked for here; the control goes after both.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const active = document.activeElement;
        if (active && active !== document.body && active !== root) return;
        next.find(control => control.isConnected && !control.matches(':disabled'))?.focus();
      });
    });
  });

  root.addEventListener('focusin', remember);
  root.addEventListener('focusout', forget);
  observer.observe(root, { childList: true, subtree: true });
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    root.removeEventListener('focusin', remember);
    root.removeEventListener('focusout', forget);
  };
}
