// Where every toast sits: at the top of the window, below the screen's header, on every pack. At the bottom, where the
// shell put them until 0.32.7, a toast covered the controls a game keeps along its foot (CardTastic's Undo, AtlasTastic's
// tray and its Shapes game's lower choices). From 0.32.7 they sat in the band between the corner buttons, which put them
// over whatever a game keeps up there: AtlasTastic's Place It result, AlphaTastic's title row (Jay, 2026-12-17: "it
// should be below the header"). Now they sit under the corner buttons' line, or under a screen's own header where it
// runs lower (useToastHeader).

/** Where the corner buttons' line ends below the window's top inset: MatchChips' 8 plus its 48 (hud's
 * CornerActionButtons end at 54). A screen that says nothing of its header has its toasts under this. */
export const HEADER_BOTTOM = 56
/** The gap between a header's bottom and the toast under it. */
export const TOAST_GAP = 8
/** Each side's margin from the window's edge, past that side's inset. */
export const TOAST_SIDE_MARGIN = 12
/** On a wide window (an iPad, a phone on its side, a desktop page) the stack is no wider than this, centered: the
 * dialogs' own card width. */
export const TOAST_MAX_WIDTH = 360

/** The toast stack's place in a window `width` wide with these side insets, as `@rific/toaster`'s `wrapperStyle` for a
 * `position='top'` Toaster: `TOAST_GAP` under the header (`headerBottom` points below the top inset, the corner
 * buttons' line by default; the toaster adds the top inset itself), `TOAST_SIDE_MARGIN` in from each side, capped at
 * `TOAST_MAX_WIDTH` and centered. A pack with a toaster of its own (`PackDefinition.Toaster`) lays its stack the same
 * way, with `useToastHeaderBottom()` for the screen in front. */
export function toastStackFrame(width: number, insets: { left: number; right: number }, headerBottom: number = HEADER_BOTTOM): { left: number; right: number; marginTop: number } {
  const start = TOAST_SIDE_MARGIN + insets.left
  const end = width - TOAST_SIDE_MARGIN - insets.right
  const stackWidth = Math.min(TOAST_MAX_WIDTH, Math.max(0, end - start))
  const left = start + (end - start - stackWidth) / 2
  return { left, marginTop: Math.max(HEADER_BOTTOM, headerBottom) + TOAST_GAP, right: width - left - stackWidth }
}
