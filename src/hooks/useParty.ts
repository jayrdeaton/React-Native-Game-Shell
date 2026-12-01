import { useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { DEFAULT_PARTY, partyActions, type PartyState } from '../redux/partySlice'
import type { ShellState } from '../redux/shellState'
import type { PlayerCount } from '../types'

// How many people and CPUs player 1 last picked (see partySlice.ts). What a round is played with also depends
// on the game and the room there is: useSeating.
export function useParty(): PartyState & { setPlayers: (players: PlayerCount) => void; setCpusAlone: (cpus: number) => void; setCpusTogether: (cpus: number) => void } {
  const party = useSelector((state: ShellState) => state.party ?? DEFAULT_PARTY)
  const dispatch = useDispatch()
  const setPlayers = useCallback((next: PlayerCount) => dispatch(partyActions.setPlayers(next)), [dispatch])
  const setCpusAlone = useCallback((next: number) => dispatch(partyActions.setCpusAlone(next)), [dispatch])
  const setCpusTogether = useCallback((next: number) => dispatch(partyActions.setCpusTogether(next)), [dispatch])
  return { ...party, setPlayers, setCpusAlone, setCpusTogether }
}
