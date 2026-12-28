import { useCallback, useEffect, useRef, useState } from 'react';

/** When a first tooltip has shown: its wait and fade in global.css, `.dock-favorite::after`. */
const SHOWN = 360;
/** How long the pointer may be off the icons before the next one waits again. */
const COOL = 400;

/**
 * Whether the pointer is going through the dock's icons reading their names.
 * The first one waits, so names do not flash up under a pointer passing by;
 * after it, each next one shows at once.
 */
export function useWarmTips() {
  const [warm, setWarm] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const turn = useCallback((next: boolean) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setWarm(next), next ? SHOWN : COOL);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { warm, turn };
}
