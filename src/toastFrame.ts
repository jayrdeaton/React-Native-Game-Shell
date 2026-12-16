// Where every toast sits: at the top of the window, in the band between the screens' corner buttons (Back and Settings
// over a match, the trophy and the cog on Home), on every pack (Jay, 2026-12-16: "Yes, default for all"). At the
// bottom, where the shell put them until then, a toast covered the controls a game keeps along its foot: CardTastic's
// Undo, AtlasTastic's tray and its Shapes game's lower choices. AlphaTastic, CardTastic, AtlasTastic and SolSeed had
// each moved theirs up with a toaster of their own. Up here a toast covers a game's title or progress line between
// the buttons for the few seconds it shows, and never the buttons themselves.

/** The stack's top edge below the window's top inset: the corner buttons' line (MatchChips' 8, a Paper IconButton's 8
 * plus its 6 margin), so a toast sits level with them. */
export const TOAST_TOP = 14
/** Each side's clearance from the window's edge (plus that side's inset), past the corner buttons: MatchChips' end at
 * 56, a Paper IconButton's at 54. */
export const TOAST_SIDE_CLEARANCE = 60
/** On a wide window (an iPad, a phone on its side, a desktop page) the stack is no wider than this, centered: the
 * dialogs' own card width. */
export const TOAST_MAX_WIDTH = 360

/** The toast stack's place in a window `width` wide with these side insets, as `@rific/toaster`'s `wrapperStyle` for a
 * `position='top'` Toaster: centered between the clearances and capped at `TOAST_MAX_WIDTH`, `TOAST_TOP` under the top
 * inset (the toaster adds the top inset itself). A pack with a toaster of its own (`PackDefinition.Toaster`) can lay
 * its stack in the same band with it. */
export function toastStackFrame(width: number, insets: { left: number; right: number }): { left: number; right: number; marginTop: number } {
  const start = TOAST_SIDE_CLEARANCE + insets.left
  const end = width - TOAST_SIDE_CLEARANCE - insets.right
  const stackWidth = Math.min(TOAST_MAX_WIDTH, Math.max(0, end - start))
  const left = start + (end - start - stackWidth) / 2
  return { left, marginTop: TOAST_TOP, right: width - left - stackWidth }
}
