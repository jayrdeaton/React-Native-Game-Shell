import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { useStore } from 'react-redux'

import { usePack } from '../PackContext'
import type { ShellState } from '../redux/shellState'
import { GuideCards, guideFor, PACK_GUIDE, replaySubject } from './GuideCards'

interface GameGuideContextValue {
  // Home's tile tap: shows a game's cards if this player hasn't finished or skipped this version yet,
  // then runs `next` (into its loadout) once they close. Runs `next` at once otherwise, for a game with
  // no cards of its own, and for one whose cards open over its board instead (GameGuide.atStart).
  openFirstTime: (gameId: string, next: () => void) => void
  // Shows a game's cards now, seen or not (a tile's rules button). Does
  // nothing for a game with no cards of its own.
  openFor: (gameId: string) => void
  // Shows the pack's own cards now (PackDefinition.guide: Home's Settings).
  openPack: () => void
  // Shows the cards a game's loadout Settings replays, seen or not: its own, or the pack's for a game they
  // teach (replaySubject). Does nothing where there are none.
  openReplay: (gameId: string) => void
}

const GameGuideContext = createContext<GameGuideContextValue | null>(null)

interface Props {
  children: ReactNode
}

// What's open: whose cards, and where the tap that opened them was going.
interface Shown {
  subject: string
  next?: () => void
}

// The How to Play cards opened from Home and the loadouts, for the whole pack: one set at a time, the
// pack's own (PackDefinition.guide) or a game's (GameDefinition.guide). The ones a game opens over its
// board are its play route's (StartGuide). Mounted around the stack in RootLayout, inside the toast
// provider because the card renders through a Portal, and inside the profiles gate so it mounts together
// with Home.
export function GuideHost({ children }: Props) {
  const pack = usePack()
  const store = useStore<ShellState>()
  const [shown, setShown] = useState<Shown | null>(null)

  const openFor = useCallback(
    (gameId: string) => {
      if (guideFor(pack, gameId)) setShown({ subject: gameId })
    },
    [pack]
  )

  const openFirstTime = useCallback(
    (gameId: string, next: () => void) => {
      const guide = pack.games.find((g) => g.id === gameId)?.guide
      if (!guide || guide.atStart || guide.selectVersionSeen(store.getState()) >= guide.version) next()
      else setShown({ subject: gameId, next })
    },
    [pack, store]
  )

  const openPack = useCallback(() => {
    if (pack.guide) setShown({ subject: PACK_GUIDE })
  }, [pack])

  const openReplay = useCallback(
    (gameId: string) => {
      const game = pack.games.find((g) => g.id === gameId)
      const subject = game ? replaySubject(pack, game) : null
      if (subject !== null) setShown({ subject })
    },
    [pack]
  )

  // Finished or skipped: on to where the tap was going.
  const handleClose = useCallback(() => {
    setShown(null)
    shown?.next?.()
  }, [shown])

  const value = useMemo(() => ({ openFirstTime, openFor, openPack, openReplay }), [openFirstTime, openFor, openPack, openReplay])
  return (
    <GameGuideContext.Provider value={value}>
      {children}
      {shown && <GuideCards subject={shown.subject} visible onClose={handleClose} />}
    </GameGuideContext.Provider>
  )
}

export function useGameGuide(): GameGuideContextValue {
  const ctx = useContext(GameGuideContext)
  if (!ctx) throw new Error('useGameGuide must be used within a GuideHost')
  return ctx
}
