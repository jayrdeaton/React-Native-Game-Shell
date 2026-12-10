import { useMemo } from 'react'
import { useSelector } from 'react-redux'

import type { ShellState } from '../redux/shellState'
import { type CpuSeat, humanSeatsFor, type PackGameDefinition, partySeatsFor, type PlayerCount, type RoundMode, roundModeFor, type SeatTwo, seatTwoFor, type TableSeat } from '../types'
import { useParty } from './useParty'
import { useRoomForParty } from './useRoomForParty'
import { useTable } from './useTable'

export interface Seating {
  // Seat 2 as this game reads it (seatTwoFor).
  seatTwo: SeatTwo
  mode: RoundMode
  // Every seat in a party round, undefined in any other.
  partySeats: readonly TableSeat[] | undefined
  // The ones the CPU has, none in any other round: the last of them, after the people's.
  cpuSeats: readonly CpuSeat[]
  // The people in the round, who each press Ready: the first seats.
  humanSeats: readonly TableSeat[]
  // What player 1's opponent menu offers in place of its Player row (OpponentPicker), or undefined
  // where that's one row: a game for two, or no room for more.
  playerCounts: readonly PlayerCount[] | undefined
  // The one of those that's picked.
  players: PlayerCount
  // How many CPUs there are, and the most riders there can be with CPUs among them (GameDefinition.partyCpus).
  cpus: number
  riders: number
}

const NO_CPUS: readonly CpuSeat[] = []
// What the opponent menu can offer, from 2 Players up.
const PLAYER_COUNTS: readonly PlayerCount[] = [2, 3, 4, 5, 6, 7, 8]
// The most who can share a screen at once: one in each corner.
const MOST_AT_ONCE = 4
const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most)

// Who's playing a game: seat 2's saved choice, how many people and how many CPUs, as this game and this
// window take them. People past the second need the room (useRoomForParty), and CPUs none, since one or two
// people play a round of four as they play one for two. Without the room, or past the most this game takes,
// a saved 3 or 4 Players reads as 2, and there are only as many CPUs as there are seats left. A pass and play
// game (GameDefinition.passAndPlay) is whoever sits at its table (useTable), up to its maxPlayers, on any screen:
// one alone, two as 2 Player, more as a party, and never a CPU.
export function useSeating(game: Pick<PackGameDefinition, 'seatTwo' | 'maxPlayers' | 'partyCpus' | 'passAndPlay'> | undefined): Seating {
  const savedSeatTwo = useSelector((state: ShellState) => state.opponent.seatTwo)
  const { players: savedPlayers, cpusAlone, cpusTogether } = useParty()
  const room = useRoomForParty()
  const atTable = useTable().seats.length
  const choices = game?.seatTwo
  const passing = !!game?.passAndPlay
  const seats = passing ? (game?.maxPlayers ?? 2) : Math.min(game?.maxPlayers ?? 2, MOST_AT_ONCE)
  const partyCpus = !passing && !!game?.partyCpus

  return useMemo(() => {
    if (passing) {
      const people = clamp(atTable, 1, seats)
      if (people > 2) {
        const partySeats = partySeatsFor(people as PlayerCount)
        return { seatTwo: 'person', mode: 'party', partySeats, cpuSeats: NO_CPUS, humanSeats: partySeats, playerCounts: undefined, players: people as PlayerCount, cpus: 0, riders: 2 }
      }
      const mode = people === 2 ? 'twoPlayer' : 'solo'
      return { seatTwo: people === 2 ? 'person' : 'nobody', mode, partySeats: undefined, cpuSeats: NO_CPUS, humanSeats: humanSeatsFor(mode), playerCounts: undefined, players: 2, cpus: 0, riders: 2 }
    }
    const seatTwo = seatTwoFor(savedSeatTwo, choices)
    const most = room ? seats : 2
    const players: PlayerCount = savedPlayers <= most ? savedPlayers : 2
    const playerCounts = most === 2 ? undefined : PLAYER_COUNTS.slice(0, most - 1)
    const alone = seatTwo === 'cpu'
    const people = seatTwo === 'person' ? players : 1
    const least = alone ? 1 : 0
    const mostCpus = seatTwo === 'nobody' ? 0 : partyCpus ? seats - people : least
    const cpus = clamp(alone ? cpusAlone : cpusTogether, least, mostCpus)
    const riders = partyCpus ? seats : 2
    if (people + cpus > 2) {
      const partySeats = partySeatsFor((people + cpus) as PlayerCount)
      return { seatTwo, mode: 'party', partySeats, cpuSeats: partySeats.slice(people) as CpuSeat[], humanSeats: partySeats.slice(0, people), playerCounts, players, cpus, riders }
    }
    const mode = roundModeFor(seatTwo)
    return { seatTwo, mode, partySeats: undefined, cpuSeats: NO_CPUS, humanSeats: humanSeatsFor(mode), playerCounts, players, cpus, riders }
  }, [savedSeatTwo, choices, savedPlayers, cpusAlone, cpusTogether, room, passing, seats, partyCpus, atTable])
}
