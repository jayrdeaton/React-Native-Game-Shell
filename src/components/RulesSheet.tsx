import { type ReactNode, useCallback, useState } from 'react'

import type { PackGameDefinition } from '../types'

export interface RulesSheetControl {
  // Opens the game's rules sheet: its Settings' Rules row. Undefined for a game without one.
  open?: () => void
  // Whether the sheet is up, which the screen counts as covered while it is.
  isOpen: boolean
  // The sheet itself, for the screen to render while it's up.
  sheet: ReactNode
}

// A game's rules sheet (GameDefinition.Rules), opened from the Rules row of its Settings: in its loadout and
// over a match (StartGuide). Home's rules buttons opened it until 2026-12-17 and still do in a pack that keeps
// them (PackDefinition.homeRules); without them this row is where a game's full rules are found.
export function useRulesSheet(game: PackGameDefinition, enabled = true): RulesSheetControl {
  const [isOpen, setOpen] = useState(false)
  const open = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])
  const Rules = enabled ? game.Rules : undefined
  return { open: Rules && open, isOpen: !!Rules && isOpen, sheet: Rules && isOpen ? <Rules visible onDismiss={close} /> : null }
}
