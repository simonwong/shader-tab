import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const same = (a: Box | undefined, b: Box | undefined) =>
  a === b ||
  (!!a &&
    !!b &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

/**
 * A mark that slides to the chosen option of its group. It sits inside the
 * group, which must be its offset parent (positioned), and takes the box of the
 * group's child that matches `selector`; CSS gives it its look and moves it
 * with a spring. It measures after every render, so a new choice moves it, and
 * stays hidden until first placed, so it appears in place.
 */
export function SelectionMark({
  selector,
  className,
  children,
}: {
  selector: string;
  className: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box>();

  const place = useCallback(() => {
    const chosen = ref.current?.parentElement?.querySelector<HTMLElement>(selector);
    // A hidden group (display: none) measures zero: no box, so it reappears in place.
    const next = chosen?.offsetWidth
      ? {
          left: chosen.offsetLeft,
          top: chosen.offsetTop,
          width: chosen.offsetWidth,
          height: chosen.offsetHeight,
        }
      : undefined;
    setBox(current => (same(current, next) ? current : next));
  }, [selector]);

  useLayoutEffect(place);

  // Text that wraps or a locale that changes resizes the options.
  useLayoutEffect(() => {
    const group = ref.current?.parentElement;
    if (!group) return;
    const observer = new ResizeObserver(place);
    observer.observe(group);
    return () => observer.disconnect();
  }, [place]);

  return (
    <span
      ref={ref}
      className={className}
      aria-hidden="true"
      hidden={!box}
      style={
        box && {
          translate: `${box.left}px ${box.top}px`,
          width: box.width,
          height: box.height,
        }
      }
    >
      {children}
    </span>
  );
}
