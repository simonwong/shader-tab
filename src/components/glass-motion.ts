/*
 * Glass that answers the pointer. A resting pointer swells it, a press swells
 * it more and lights it from the point pressed, and a held press pulls it after
 * the pointer through a rubber band, stretched along the pull, until it springs
 * back like gel. Only the host's `scale` and `translate` and one layer's opacity
 * change, and only while a spring moves.
 *
 * The motion and its numbers come from Liquid Glass UI (MIT, Copyright (c) 2026
 * Bilal Abdullah Gürşen, https://github.com/bilalgursen/liquid-glass), whose
 * press light and pull are those of Glass HQ's liquid-glass 0.0.2 (MIT).
 * Modified by Shader Tab: it moves the glass element itself through CSS instead
 * of a WebGL lens, it swells a little more (SWELL), the pull leaves out the
 * drift of glass that moves on the page, and every spring runs TEMPO times as
 * fast. The sliding highlight among the controls (`followLens`) is Shader Tab's.
 */

export interface Spring {
  x: number;
  v: number;
}

export interface SpringShape {
  /** Speed, rad/s. */
  omega: number;
  /** Damping ratio: below 1 bounces. */
  zeta: number;
}

/**
 * Every spring runs this many times as fast as Liquid Glass UI's: a new tab is
 * opened many times a day and left at once, so its controls answer quickly.
 */
export const TEMPO = 1.2;

const shape = (omega: number, zeta: number): SpringShape => ({ omega: omega * TEMPO, zeta });
/** A spring that settles in about `seconds`, overshooting by `bounce` (0 = none). */
const timed = (seconds: number, bounce = 0) => shape((2 * Math.PI) / seconds, 1 - bounce);

/** Hover width and height bounce out of phase, so the glass wobbles like a drop as it swells. */
export const SPRINGS = {
  press: shape(16, 0.6),
  hoverX: shape(17, 0.42),
  hoverY: shape(12, 0.34),
  lightRise: timed(0.24, 0.2),
  lightFade: timed(0.42),
  release: timed(0.5, 0.42),
};

/**
 * How much the glass grows: × its size under a hover and a press, and at most
 * `maxPx` on each side. A little more than Liquid Glass UI's 1.04, 1.08 and 6 px,
 * whose lens also swells inside the element: here the element is all there is.
 */
export const SWELL = { hover: 1.05, press: 1.1, maxPx: 8 };

/**
 * The light: its radius is `size ×` the glass's longer side, between the two
 * bounds (px). It follows the pointer at `hover` of its strength and comes to
 * full strength under a press.
 */
export const LIGHT = { size: 0.9, sizeMin: 36, sizeMax: 180, hover: 0.6 };

/**
 * The pull. Glass whose longer side is at most `smallUntil` px follows the
 * pointer from where it was pressed; larger glass only once the pointer is past
 * its edge. Reach, follow time and stretch grow with the glass's size.
 */
export const PULL = {
  smallUntil: 72,
  smallReach: 4,
  smallReachPerPx: 0.15,
  reach: 3,
  reachPerPx: 0.04,
  reachMax: 10,
  resistance: 0.55,
  follow: 0.18,
  followPerPx: 5e-4,
  stretch: 0.5,
  stretchPerSpeed: 7e-5,
  smallStretchMax: 0.2,
  stretchMax: 0.12,
};

/** Advances a damped spring towards `target` by `dt` seconds; true while it still moves. */
export function stepSpring(s: Spring, target: number, { omega, zeta }: SpringShape, dt: number) {
  const d = s.x - target;
  if (zeta > 0.9995) {
    const b = s.v + omega * d;
    const e = Math.exp(-omega * dt);
    s.x = target + (d + b * dt) * e;
    s.v = (s.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const b = (s.v + zeta * omega * d) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    s.x = target + x;
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }
  // Thresholds scale with the target, so pixel springs do not idle on an invisible tail.
  const scale = Math.max(1, Math.abs(target));
  const settled = Math.abs(s.x - target) < 5e-4 * scale && Math.abs(s.v) < 5e-3 * scale;
  if (settled) {
    s.x = target;
    s.v = 0;
  }
  return !settled;
}

/** A short pull follows almost one to one; a long one nears `limit` and never reaches it. */
export function rubberBand(offset: number, limit: number, resistance = PULL.resistance) {
  if (!(limit > 0)) return 0;
  return Math.sign(offset) * limit * (1 - 1 / ((Math.abs(offset) * resistance) / limit + 1));
}

/** The growth (× size − 1) of a hover and of a press, for glass whose longer side is `longer` px. */
export function swellOf(longer: number) {
  const most = (2 * SWELL.maxPx) / Math.max(longer, 1);
  return { hover: Math.min(SWELL.hover - 1, most), press: Math.min(SWELL.press - 1, most) };
}

export function lightRadius(longer: number) {
  return Math.min(LIGHT.sizeMax, Math.max(LIGHT.sizeMin, LIGHT.size * longer));
}

/** Glass of this size: how far a pull may move it and how fast it follows. */
export function pullOf(longer: number) {
  const small = longer <= PULL.smallUntil;
  return {
    small,
    limit: small
      ? PULL.smallReach + PULL.smallReachPerPx * longer
      : Math.min(PULL.reachMax, PULL.reach + PULL.reachPerPx * longer),
    follow: timed(PULL.follow + PULL.followPerPx * longer),
  };
}

/** The scale a pull gives the glass: stretched along it, thinned across it. */
export function stretchOf(x: Spring, y: Spring, width: number, height: number, small: boolean) {
  const most = small ? PULL.smallStretchMax : PULL.stretchMax;
  const along = (pull: Spring, length: number) =>
    Math.min(
      most,
      (PULL.stretch * Math.abs(pull.x)) / Math.max(length, 1) +
        PULL.stretchPerSpeed * Math.abs(pull.v),
    );
  const kx = along(x, width);
  const ky = along(y, height);
  return { sx: (1 + kx) / Math.sqrt(1 + ky), sy: (1 + ky) / Math.sqrt(1 + kx) };
}

const PRESS_KEYS = new Set([' ', 'Enter']);

/** The controls a lens moves among: the glass's own links and buttons. */
const controlOf = (host: HTMLElement, target: EventTarget | null) => {
  const control = target instanceof Element ? target.closest('a, button') : null;
  return control instanceof HTMLElement && control.parentElement === host ? control : undefined;
};

/**
 * Slides `lens` to the control under the pointer, else to the one whose panel
 * is open, else to the one focused from the keyboard; with none it fades where
 * it is. Coming from nowhere it appears in place. Returns the function that stops it.
 */
function followLens(host: HTMLElement, lens: HTMLElement) {
  let hovered: HTMLElement | undefined;
  let focused: HTMLElement | undefined;
  let shown = false;
  const place = () => {
    const target =
      hovered ??
      host.querySelector<HTMLElement>(':scope > [aria-expanded="true"]') ??
      (focused?.isConnected ? focused : undefined);
    if (!target) {
      delete lens.dataset.shown;
      shown = false;
      return;
    }
    if (!shown) lens.dataset.jump = '';
    lens.style.translate = `${target.offsetLeft}px ${target.offsetTop}px`;
    lens.style.width = `${target.offsetWidth}px`;
    lens.style.height = `${target.offsetHeight}px`;
    lens.dataset.shown = '';
    if (!shown) {
      // Settle the new place before the slide comes back on, so it fades in there.
      void getComputedStyle(lens).translate;
      delete lens.dataset.jump;
    }
    shown = true;
  };
  const over = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    // The gaps between controls keep the last one, so the lens does not blink between them.
    const control = controlOf(host, event.target);
    if (!control || control === hovered) return;
    hovered = control;
    place();
  };
  const leave = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    hovered = undefined;
    place();
  };
  const focusIn = (event: FocusEvent) => {
    const control = controlOf(host, event.target);
    focused = control?.matches(':focus-visible') ? control : undefined;
    place();
  };
  const focusOut = () => {
    focused = undefined;
    place();
  };
  // A panel opening or closing, and the menu's trigger taking its placeholder's place.
  const observer = new MutationObserver(place);
  observer.observe(host, { childList: true, subtree: true, attributeFilter: ['aria-expanded'] });
  host.addEventListener('pointerover', over);
  host.addEventListener('pointerleave', leave);
  host.addEventListener('focusin', focusIn);
  host.addEventListener('focusout', focusOut);
  host.dataset.lens = '';
  hovered = [...host.querySelectorAll<HTMLElement>(':hover')].find(
    element => element.parentElement === host && element.matches('a, button'),
  );
  place();
  return () => {
    observer.disconnect();
    host.removeEventListener('pointerover', over);
    host.removeEventListener('pointerleave', leave);
    host.removeEventListener('focusin', focusIn);
    host.removeEventListener('focusout', focusOut);
    delete host.dataset.lens;
    delete lens.dataset.shown;
  };
}

interface Held {
  pointer: number;
  /** Where the press landed, and where the pointer is now (client px). */
  x: number;
  y: number;
  nowX: number;
  nowY: number;
  /** The glass's box at rest when the press landed (client px). */
  box: { left: number; top: number; right: number; bottom: number };
}

/**
 * Makes `host` answer the pointer, and returns the function that stops it. A
 * direct child `.glass-light` takes the light of a press, and a `.glass-lens`
 * slides among the controls (followLens). Reduced motion keeps the light and
 * the lens and leaves the glass still.
 */
export function attachGlassMotion(host: HTMLElement): () => void {
  const light = host.querySelector<HTMLElement>(':scope > .glass-light');
  const lens = host.querySelector<HTMLElement>(':scope > .glass-lens');
  const stopLens = lens ? followLens(host, lens) : undefined;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const hoverX: Spring = { x: 0, v: 0 };
  const hoverY: Spring = { x: 0, v: 0 };
  const press: Spring = { x: 0, v: 0 };
  const glow: Spring = { x: 0, v: 0 };
  const pullX: Spring = { x: 0, v: 0 };
  const pullY: Spring = { x: 0, v: 0 };
  let hovered = host.matches(':hover');
  let held: Held | undefined;
  let keyed = false;
  let frame = 0;
  let last = 0;
  let written = { scale: '', translate: '', opacity: '' };

  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  function step(now: number) {
    frame = 0;
    const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
    last = now;
    const width = host.offsetWidth;
    const height = host.offsetHeight;
    const longer = Math.max(width, height);
    const down = held !== undefined || keyed;
    const glowTo = down ? 1 : hovered ? LIGHT.hover : 0;
    let moving = stepSpring(
      glow,
      glowTo,
      glow.x < glowTo ? SPRINGS.lightRise : SPRINGS.lightFade,
      dt,
    );
    let sx = 1;
    let sy = 1;
    if (calm.matches) {
      for (const s of [hoverX, hoverY, press, pullX, pullY]) s.x = s.v = 0;
    } else {
      const swell = swellOf(longer);
      const on = hovered || down ? 1 : 0;
      const a = stepSpring(hoverX, on, SPRINGS.hoverX, dt);
      const b = stepSpring(hoverY, on, SPRINGS.hoverY, dt);
      const c = stepSpring(press, down ? 1 : 0, SPRINGS.press, dt);
      const pull = pullOf(longer);
      let tx = 0;
      let ty = 0;
      if (held) {
        const { box } = held;
        const dx = pull.small
          ? held.nowX - held.x
          : held.nowX - Math.min(box.right, Math.max(box.left, held.nowX));
        const dy = pull.small
          ? held.nowY - held.y
          : held.nowY - Math.min(box.bottom, Math.max(box.top, held.nowY));
        tx = rubberBand(dx, pull.limit);
        ty = rubberBand(dy, pull.limit);
      }
      const follow = held ? pull.follow : SPRINGS.release;
      const d = stepSpring(pullX, tx, follow, dt);
      const e = stepSpring(pullY, ty, follow, dt);
      const stretch = stretchOf(pullX, pullY, width, height, pull.small);
      const grow = (swell.press - swell.hover) * press.x;
      sx = (1 + swell.hover * hoverX.x + grow) * stretch.sx;
      sy = (1 + swell.hover * hoverY.x + grow) * stretch.sy;
      moving = moving || a || b || c || d || e;
    }
    const moved = Math.abs(pullX.x) > 0.01 || Math.abs(pullY.x) > 0.01;
    const even = Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4;
    write({
      scale: even ? '' : `${sx.toFixed(5)} ${sy.toFixed(5)}`,
      translate: moved ? `${pullX.x.toFixed(2)}px ${pullY.x.toFixed(2)}px` : '',
      opacity: glow.x > 0.002 ? Math.min(1, glow.x).toFixed(3) : '',
    });
    if (moving || held) frame = requestAnimationFrame(step);
  }

  function write(next: typeof written) {
    if (next.scale !== written.scale) host.style.scale = next.scale;
    if (next.translate !== written.translate) host.style.translate = next.translate;
    if (light && next.opacity !== written.opacity) light.style.opacity = next.opacity;
    written = next;
  }

  /** Puts the light under the pointer or where a press landed: client px, taken back to the glass's unscaled box. */
  function aim(clientX: number, clientY: number) {
    if (!light) return;
    const rect = host.getBoundingClientRect();
    const width = host.offsetWidth;
    const height = host.offsetHeight;
    const x = ((clientX - rect.left) * width) / Math.max(rect.width, 1);
    const y = ((clientY - rect.top) * height) / Math.max(rect.height, 1);
    light.style.setProperty('--light-x', `${x.toFixed(1)}px`);
    light.style.setProperty('--light-y', `${y.toFixed(1)}px`);
    light.style.setProperty('--light-r', `${lightRadius(Math.max(width, height)).toFixed(1)}px`);
  }

  const enter = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    hovered = true;
    aim(event.clientX, event.clientY);
    wake();
  };
  // The light follows the pointer over the glass, and stays where a press landed while it is held.
  const hover = (event: PointerEvent) => {
    if (held || keyed || event.pointerType === 'touch') return;
    aim(event.clientX, event.clientY);
  };
  const leave = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    hovered = false;
    wake();
  };
  const down = (event: PointerEvent) => {
    // Ctrl + click opens the context menu on a Mac, which keeps the pointerup.
    if (held || event.button !== 0 || event.ctrlKey) return;
    const rect = host.getBoundingClientRect();
    // The box at rest: the current pull taken back out.
    const box = {
      left: rect.left - pullX.x,
      top: rect.top - pullY.x,
      right: rect.right - pullX.x,
      bottom: rect.bottom - pullY.x,
    };
    const { clientX: x, clientY: y } = event;
    held = { pointer: event.pointerId, x, y, nowX: x, nowY: y, box };
    aim(x, y);
    // Followed on the window: capturing the pointer on the glass would take the click from the button under it.
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    // A context menu or a window losing focus can keep the pointerup from ever coming.
    addEventListener('contextmenu', cancel);
    addEventListener('blur', cancel);
    wake();
  };
  const move = (event: PointerEvent) => {
    if (!held || event.pointerId !== held.pointer) return;
    held.nowX = event.clientX;
    held.nowY = event.clientY;
  };
  const up = (event: PointerEvent) => {
    if (!held || event.pointerId !== held.pointer) return;
    release();
    wake();
  };
  const cancel = () => {
    if (!held) return;
    release();
    wake();
  };
  function release() {
    held = undefined;
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    removeEventListener('contextmenu', cancel);
    removeEventListener('blur', cancel);
  }
  // Space or Enter on a button inside, or Enter on a link, lights the glass from that control's centre.
  const keyDown = (event: KeyboardEvent) => {
    if (!PRESS_KEYS.has(event.key) || event.repeat || keyed) return;
    const target = event.target as HTMLElement;
    if (!target.matches(event.key === 'Enter' ? 'button, a' : 'button')) return;
    const rect = target.getBoundingClientRect();
    aim(rect.left + rect.width / 2, rect.top + rect.height / 2);
    keyed = true;
    wake();
  };
  const keyUp = (event: KeyboardEvent) => {
    if (!PRESS_KEYS.has(event.key) || !keyed) return;
    keyed = false;
    wake();
  };
  const blur = () => {
    if (!keyed) return;
    keyed = false;
    wake();
  };

  host.addEventListener('pointerenter', enter);
  host.addEventListener('pointermove', hover);
  host.addEventListener('pointerleave', leave);
  host.addEventListener('pointerdown', down);
  host.addEventListener('keydown', keyDown);
  host.addEventListener('keyup', keyUp);
  host.addEventListener('focusout', blur);
  if (hovered) wake();

  return () => {
    stopLens?.();
    cancelAnimationFrame(frame);
    frame = 0;
    if (held) release();
    host.removeEventListener('pointerenter', enter);
    host.removeEventListener('pointermove', hover);
    host.removeEventListener('pointerleave', leave);
    host.removeEventListener('pointerdown', down);
    host.removeEventListener('keydown', keyDown);
    host.removeEventListener('keyup', keyUp);
    host.removeEventListener('focusout', blur);
    write({ scale: '', translate: '', opacity: '' });
  };
}
