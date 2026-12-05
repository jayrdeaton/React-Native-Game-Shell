import { createSettingsSlice } from '@rific/core'
import type { Action } from 'redux'

import type { SeatTwo } from '../types'

// Who sits in seat 2, for the whole pack: picked from player 1's opponent button in any game's loadout and
// kept from one game to the next. A fresh install starts on the CPU, so one person (App Review included)
// can tap a game and play. A game that doesn't offer the saved choice reads it as the CPU, or as its first
// choice in a game with no CPU, so a fresh install opens a CPU-less game on that (see types.ts' seatTwoFor).
//
// A person in seat 2 isn't kept across a launch (Jay, 2026-12-05: "Should the p2 seat be persisted? Or should
// it just default to 1 player when I open the app from being closed"; reset, yes): the app opens on the CPU
// again, one person, as a fresh install does. The CPU and Solo are kept, since they are one person's own
// picks. Only the launch's rehydrate does it, so going from game to game keeps 2 Player.
export interface OpponentState {
  seatTwo: SeatTwo
}

export const DEFAULT_OPPONENT: OpponentState = { seatTwo: 'cpu' }

const REHYDRATE = 'persist/REHYDRATE'

const { actions, reducer: settingsReducer } = createSettingsSlice<OpponentState>('opponent', {
  initialState: DEFAULT_OPPONENT
})

export const opponentActions = actions

export default function opponentReducer(state: OpponentState | undefined, action: Action): OpponentState {
  const next = settingsReducer(state, action)
  return action.type === REHYDRATE && next.seatTwo === 'person' ? { ...next, seatTwo: DEFAULT_OPPONENT.seatTwo } : next
}
