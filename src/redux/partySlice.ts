import { createSettingsSlice } from '@rific/core'

import type { PlayerCount } from '../types'

// How many people player 1 last picked and how many CPUs, for the whole pack, beside seat 2's own choice
// (opponentSlice.ts). Only in a pack with a game more than two can play (GameDefinition.maxPlayers), so any
// other saves exactly what it did before. CPUs are counted apart for one person, who plays at least one, and
// for two or more, who start with none: a person back from playing three of them still finds a 2 Player
// match without any. A round takes as many of these as its game and its window have room for (useSeating).
export interface PartyState {
  players: PlayerCount
  cpusAlone: number
  cpusTogether: number
}

export const DEFAULT_PARTY: PartyState = { players: 2, cpusAlone: 1, cpusTogether: 0 }

const { actions, reducer } = createSettingsSlice<PartyState>('party', {
  initialState: DEFAULT_PARTY
})

export const partyActions = actions
export default reducer
