/** Which page layout is on screen while the chosen one changes. */
export interface PageSwitch {
  /** The navigation page is mounted; it stays through its exit after the choice moves on. */
  board: boolean;
  /** The page's data had loaded when this was last followed, so a layout was on screen. */
  ready: boolean;
  /** A layout has replaced another in front of the user; what arrives from then on is animated. */
  switched: boolean;
}

/** How long the navigation page stays to leave: `--duration-fast` in CSS and a frame to spare. */
export const BOARD_EXIT_MS = 180;

/**
 * Follows the chosen layout. The navigation page arrives at once; when it is
 * left it stays until `leavePage`. A choice that changes before anything was
 * on screen (the cached layout giving way to the saved one) is no switch.
 */
export function followPage(page: PageSwitch, board: boolean, ready: boolean): PageSwitch {
  const next = board || (page.board && page.ready);
  const switched = page.switched || (page.ready && next && !page.board);
  return next === page.board && ready === page.ready && switched === page.switched
    ? page
    : { board: next, ready, switched };
}

/** The navigation page has left. */
export const leavePage = (page: PageSwitch): PageSwitch => ({
  ...page,
  board: false,
  switched: true,
});
