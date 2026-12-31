import { UpdateToast as SharedUpdateToast } from '@rific/updater/toast'

import { useBoardUp } from '../boardUp'

// @rific/updater's update toast ("Update Ready", a tap restarts), held while a game's board is up so a stray tap can't restart the app mid-match.
// A component of its own so a board coming or going re-renders this and not the root.
export function UpdateToast() {
  return <SharedUpdateToast hold={useBoardUp()} />
}
