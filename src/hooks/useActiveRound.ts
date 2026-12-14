import { useSelector } from 'react-redux'

import { usePackGame } from '../PackContext'
import { DEFAULT_OPPONENT } from '../redux/opponentSlice'
import type { ShellState } from '../redux/shellState'
import { type CpuSeat, type PartySeat, type RoundMode, roundModeFor, seatTwoChoices, seatTwoFor, type TableRoundSeat, type TableSeat, type TwoSeatRoundMode } from '../types'
import { useAtComputer } from './useAtComputer'

// The round a play screen is playing: committed by the loadout when every human player readied up
// (see liveplaySlice.ts). A play screen reached without one (a direct link, a web reload, or a game
// with no loadout, which Home opens straight away) plays its game's defaults: a fresh install's seat
// 2 as that game reads it on this device (seatTwoChoices, seatTwoFor), so against the CPU, solo in a game with no seat 2
// (GameDefinition.seatTwo), and the game's first choice in one without a CPU.
//
// `party` is for a game that sets GameDefinition.maxPlayers: its round can also be a party, with the
// seats in it and which the CPU has. A game without one is never handed a party round, so its mode stays one of the other three.
export function useActiveRound<S extends object>(game: string, defaults: S): { mode: TwoSeatRoundMode; settings: S }
export function useActiveRound<S extends object>(game: string, defaults: S, party: true): { mode: RoundMode; settings: S; seats?: readonly PartySeat[]; cpuSeats?: readonly CpuSeat[] }
// A pass and play game (GameDefinition.passAndPlay) passes 'table': its party's seats go up to 8, it has no CPUs,
// and `table` says who sat in each seat and in which color (undefined without a committed round: a play screen
// reached by a link plays its game alone).
export function useActiveRound<S extends object>(game: string, defaults: S, party: 'table'): { mode: RoundMode; settings: S; seats?: readonly TableSeat[]; table?: readonly TableRoundSeat[] }
export function useActiveRound<S extends object>(game: string, defaults: S, party?: true | 'table'): { mode: RoundMode; settings: S; seats?: readonly TableSeat[]; cpuSeats?: readonly CpuSeat[]; table?: readonly TableRoundSeat[] } {
  const round = useSelector((state: ShellState) => state.liveplay.activeRound)
  const choices = seatTwoChoices(usePackGame(game), useAtComputer())
  const fallback = { mode: roundModeFor(seatTwoFor(DEFAULT_OPPONENT.seatTwo, choices)), settings: defaults }
  if (!round || round.game !== game) return fallback
  const settings = { ...defaults, ...(round.settings as Partial<S>) }
  const table = party === 'table' && round.table ? { table: round.table } : {}
  if (round.mode !== 'party') return { mode: round.mode, settings, ...table }
  return party ? { mode: 'party', settings, seats: round.seats, cpuSeats: round.cpuSeats, ...table } : { ...fallback, settings }
}
