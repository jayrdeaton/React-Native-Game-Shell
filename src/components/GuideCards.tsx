import { useIsTouchPrimaryDevice } from '@tastic/core'
import { HowToPlayDialog } from '@tastic/hud/guide'
import { useCallback, useMemo } from 'react'
import { shallowEqual, useDispatch, useSelector } from 'react-redux'

import { useSeating } from '../hooks/useSeating'
import { usePack } from '../PackContext'
import type { ShellState } from '../redux/shellState'
import type { GameGuide, PackDefinition, PackGameDefinition, PackGuide, PartySeat } from '../types'

// Which How to Play cards: a game's, by its id, or the pack's own.
export const PACK_GUIDE = '__pack__'

// The cards a game opens over its board the first time it's started, or null where it opens none there:
// its own, where they open at the start (GameGuide.atStart), or, with none of its own, the pack's.
export function startSubject(pack: PackDefinition, game: PackGameDefinition): string | null {
  if (game.guide) return game.guide.atStart ? game.id : null
  return pack.guide ? PACK_GUIDE : null
}

// The cards a game's Settings replays, in its loadout and over its board: its own, wherever they open the
// first time, or, with none of its own, the pack's. Null where there are none.
export function replaySubject(pack: PackDefinition, game: PackGameDefinition): string | null {
  if (game.guide) return game.id
  return pack.guide ? PACK_GUIDE : null
}

export function guideFor(pack: PackDefinition, subject: string | null): PackGuide | GameGuide | undefined {
  return subject === PACK_GUIDE ? pack.guide : pack.games.find((g) => g.id === subject)?.guide
}

const NO_INPUT = {}

interface Props {
  // PACK_GUIDE or a game's id: cards the pack has.
  subject: string
  visible: boolean
  // After the player finished or skipped them, which counts as having seen them.
  onClose?: () => void
}

// One set of How to Play cards, in hud's dialog (or the pack's own, PackDefinition.HowToPlay): the pack's,
// or a game's, built from the live settings and seat 2 so a replay after any loadout change describes the
// next match.
export function GuideCards({ subject, visible, onClose }: Props) {
  const pack = usePack()
  const packGuide = subject === PACK_GUIDE ? pack.guide : undefined
  const game = subject === PACK_GUIDE ? undefined : pack.games.find((g) => g.id === subject)
  const gameGuide = game?.guide
  const guide = packGuide ?? gameGuide

  const touch = useIsTouchPrimaryDevice()
  const input = useSelector((state: ShellState) => (gameGuide ? gameGuide.selectInput(state) : NO_INPUT), shallowEqual)
  const seen = useSelector((state: ShellState) => !guide || guide.selectVersionSeen(state) >= guide.version)
  const dispatch = useDispatch()

  // The round the cards describe: the one seat 2's last choice makes in this game (useSeating).
  const { mode, partySeats: seats, cpuSeats } = useSeating(game)
  // A party's places on the screen, at most four (useSeating keeps a game that isn't pass and play to them). A pass
  // and play game's seats aren't places, so its cards get none (GameGuideContext.partySeats).
  const partySeats = game?.passAndPlay ? undefined : (seats as readonly PartySeat[] | undefined)
  const steps = useMemo(() => {
    if (packGuide) return packGuide.getSteps({ touch })
    return gameGuide ? gameGuide.getSteps(input, partySeats ? { touch, mode, partySeats, cpuSeats } : { touch, mode }) : []
  }, [packGuide, gameGuide, input, touch, mode, partySeats, cpuSeats])

  const close = useCallback(() => {
    if (guide && !seen) dispatch(guide.markSeen(guide.version))
    onClose?.()
  }, [guide, seen, dispatch, onClose])

  const Dialog = pack.HowToPlay ?? HowToPlayDialog
  return <Dialog visible={visible} steps={steps} onFinish={close} onSkip={close} />
}
