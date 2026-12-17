import { useIsFocused } from 'expo-router'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'

import { usePack } from '../PackContext'
import type { ShellState } from '../redux/shellState'
import type { PackGameDefinition } from '../types'
import { GuideCards, guideFor, replaySubject, startSubject } from './GuideCards'
import { useRulesSheet } from './RulesSheet'

// Long enough for the play screen to have come in and its board to show (HexFleet's delay).
export const GUIDE_DELAY_MS = 700

interface StartGuideValue {
  covering: boolean
  replay?: () => void
  rules?: () => void
}

const StartGuideContext = createContext<StartGuideValue>({ covering: false })

// Whether How to Play cards are over this game's board, or about to be: true from the play screen's first
// frame until the player closes them, the first time the game is started, and while a replay from its
// Settings is open (useGuideReplay), or its rules sheet from there (useRulesReplay). A game that opens its cards there (GameGuide.atStart, or a game the
// pack's own cards teach) holds everything while it's true, as under its Settings: its clock, its
// simulation, its input and any card of its own (a hand-off). False everywhere else, a test that renders
// the play screen on its own included.
export function useGuideCovering(): boolean {
  return useContext(StartGuideContext).covering
}

// Shows this game's How to Play cards over its board again, seen or not: its play screen's Settings' How to
// Play row (SettingsDialog reads it, so a play screen passes nothing). The game is held while they're up, as
// the first time (useGuideCovering). Undefined outside a play route, over a play the route turns its cards
// off for (a Daily Deal), for a game with no cards to show, and while the first time's cards are over the
// board or about to be.
export function useGuideReplay(): (() => void) | undefined {
  return useContext(StartGuideContext).replay
}

// Shows this game's rules sheet (GameDefinition.Rules) over its board: its play screen's Settings' Rules row
// (SettingsDialog reads it). The game is held while it's up, as under a replay of its cards. Undefined where
// useGuideReplay is, for the same reasons, and for a game without a rules sheet.
export function useRulesReplay(): (() => void) | undefined {
  return useContext(StartGuideContext).rules
}

// A play screen, with its How to Play cards over the board the first time the game is started, however the
// player got there (Ready, a link, a relaunch into the board), and again whenever its Settings asks.
// Leaving before the first time's cards are closed counts as nothing seen, so they come up again next time.
export function StartGuide({ game, enabled, children }: { game: PackGameDefinition; enabled: boolean; children: ReactNode }) {
  const pack = usePack()
  const focused = useIsFocused()
  const subject = enabled ? startSubject(pack, game) : null
  const guide = guideFor(pack, subject)
  const firstTime = useSelector((state: ShellState) => !!guide && guide.selectVersionSeen(state) < guide.version)
  const [due, setDue] = useState(false)
  const waiting = firstTime && focused && !due
  useEffect(() => {
    if (!waiting) return
    const timeout = setTimeout(() => setDue(true), GUIDE_DELAY_MS)
    return () => clearTimeout(timeout)
  }, [waiting])

  const again = enabled ? replaySubject(pack, game) : null
  const [replaying, setReplaying] = useState(false)
  const openReplay = useCallback(() => setReplaying(true), [])
  const closeReplay = useCallback(() => setReplaying(false), [])
  const replay = again !== null && !firstTime ? openReplay : undefined
  const rulesSheet = useRulesSheet(game, enabled)
  const rules = firstTime ? undefined : rulesSheet.open
  const value = useMemo(() => ({ covering: firstTime || replaying || rulesSheet.isOpen, replay, rules }), [firstTime, replaying, rulesSheet.isOpen, replay, rules])

  return (
    <StartGuideContext.Provider value={value}>
      {children}
      {subject !== null && firstTime && <GuideCards subject={subject} visible={due && focused} />}
      {again !== null && replaying && !firstTime && <GuideCards subject={again} visible={focused} onClose={closeReplay} />}
      {focused && rulesSheet.sheet}
    </StartGuideContext.Provider>
  )
}
