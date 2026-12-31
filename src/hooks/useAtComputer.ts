import { useIsTouchPrimaryDevice } from '@tastic/core'

// Whether this is a computer: no touch-first screen (@tastic/core's useIsTouchPrimaryDevice), which is the
// web on one, or the iOS app running on a Mac. There two players
// share one upright screen at one keyboard, whatever the window's shape, so 2 Player sits side by side
// (Jay, 2026-11-07: face to face only on a phone or tablet, natively or in its browser) and the match
// chips stay up in the window's corners. The loadout (GameDefinition.sideBySideAtComputer), MatchChips,
// and a pack's own match seating all read this one test.
export function useAtComputer(): boolean {
  return !useIsTouchPrimaryDevice()
}
