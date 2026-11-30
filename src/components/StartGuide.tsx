import { useIsFocused } from 'expo-router'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'

import { usePack } from '../PackContext'
import type { ShellState } from '../redux/shellState'
import type { PackGameDefinition } from '../types'
import { GuideCards, guideFor, startSubject } from './GuideCards'

// Long enough for the play screen to have come in and its board to show (HexFleet's delay).
export const GUIDE_DELAY_MS = 700

const GuideCoveringContext = createContext(false)

// Whether How to Play cards are over this game's board, or about to be: true from the play screen's first
// frame until the player closes them, the first time the game is started. A game that opens its cards
// there (GameGuide.atStart, or a game the pack's own cards teach) holds everything while it's true, as
// under its Settings: its clock, its simulation, its input and any card of its own (a hand-off). False
// everywhere else, a test that renders the play screen on its own included.
export function useGuideCovering(): boolean {
  return useContext(GuideCoveringContext)
}

// A play screen, with its How to Play cards over the board the first time the game is started, however the
// player got there (Ready, a link, a relaunch into the board). Leaving before they're closed counts as
// nothing seen, so they come up again next time.
export function StartGuide({ game, enabled, children }: { game: PackGameDefinition; enabled: boolean; children: ReactNode }) {
  const pack = usePack()
  const focused = useIsFocused()
  const subject = enabled ? startSubject(pack, game) : null
  const guide = guideFor(pack, subject)
  const covering = useSelector((state: ShellState) => !!guide && guide.selectVersionSeen(state) < guide.version)
  const [due, setDue] = useState(false)
  const waiting = covering && focused && !due
  useEffect(() => {
    if (!waiting) return
    const timeout = setTimeout(() => setDue(true), GUIDE_DELAY_MS)
    return () => clearTimeout(timeout)
  }, [waiting])
  return (
    <GuideCoveringContext.Provider value={covering}>
      {children}
      {subject !== null && covering && <GuideCards subject={subject} visible={due && focused} />}
    </GuideCoveringContext.Provider>
  )
}
