import { useMemo } from 'react'
import { useSelector } from 'react-redux'

import type { ShellState } from '../redux/shellState'
import { type CpuSeat, humanSeatsFor, type PackGameDefinition, partySeatsFor, type PlayerCount, type RoundMode, roundModeFor, type SeatTwo, seatTwoChoices, seatTwoFor, type TableSeat } from '../types'
import { useAtComputer } from './useAtComputer'
import { useParty } from './useParty'
import { useRoomForParty } from './useRoomForParty'
import { useTable } from './useTable'

export interface Seating {
  // Seat 2's choices in this game on this device (seatTwoChoices), and seat 2 as this game reads it (seatTwoFor).
  choices: readonly SeatTwo[]
  seatTwo: SeatTwo
  mode: RoundMode
  // Every seat in a party round, undefined in any other.
  partySeats: readonly TableSeat[] | undefined
  // The ones the CPU has, none in any other round: the last of them, after the people's.
  cpuSeats: readonly CpuSeat[]
  // The people in the round, who each press Ready: the first seats.
  humanSeats: readonly TableSeat[]
  // The most people this game takes at once (1 in a game with no person for seat 2), and the most this window
  // has room for now (useRoomForParty): player 1's opponent menu steps its Players up to the second, and says
  // why it stops there where that's short of the first.
  gamePeople: number
  mostPeople: number
  // People past the first need a touch screen, and this is a computer (GameDefinition.peopleNeedTouch): mostPeople is 1.
  needsTouch: boolean
  // How many CPUs there are, and the most riders there can be with CPUs among them (GameDefinition.partyCpus).
  cpus: number
  riders: number
}

const NO_CPUS: readonly CpuSeat[] = []
const NO_CHOICES: readonly SeatTwo[] = []
// The most who can share a screen at once: one in each corner.
const MOST_AT_ONCE = 4
const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most)

// Who's playing a game: seat 2's saved choice, how many people and how many CPUs, as this game and this
// window take them. People past the second need the room (useRoomForParty), and CPUs none, since one or two
// people play a round of four as they play one for two. Without the room, or past the most this game takes,
// a saved 3 or 4 Players reads as 2, and there are only as many CPUs as there are seats left. A pass and play
// game (GameDefinition.passAndPlay) is whoever sits at its table (useTable), up to its maxPlayers, on any screen:
// one alone, two as 2 Player, more as a party, and never a CPU. A game passed around (GameDefinition.passedAround)
// needs no room for a party, since nobody gets a part of the screen. A game whose people need a touch screen
// (peopleNeedTouch) seats one person at a computer, its gamePeople still counting the people it takes elsewhere.
export function useSeating(game: Pick<PackGameDefinition, 'seatTwo' | 'maxPlayers' | 'partyCpus' | 'passAndPlay' | 'passedAround' | 'peopleNeedTouch'> | undefined): Seating {
  const savedSeatTwo = useSelector((state: ShellState) => state.opponent.seatTwo)
  const { players: savedPlayers, cpusAlone, cpusTogether } = useParty()
  const room = useRoomForParty()
  const atComputer = useAtComputer()
  const atTable = useTable().seats.length
  const passing = !!game?.passAndPlay
  const offered = game?.seatTwo
  const needTouch = !!game?.peopleNeedTouch
  // Kept while nothing it's made from changes: a new array each render would make the seating new each render.
  const choices = useMemo(() => (passing ? offered : seatTwoChoices({ seatTwo: offered, peopleNeedTouch: needTouch }, atComputer)) ?? NO_CHOICES, [passing, offered, needTouch, atComputer])
  const seats = passing ? (game?.maxPlayers ?? 2) : Math.min(game?.maxPlayers ?? 2, MOST_AT_ONCE)
  const partyCpus = !passing && !!game?.partyCpus
  const passedAround = !passing && !!game?.passedAround

  return useMemo(() => {
    if (passing) {
      const people = clamp(atTable, 1, seats)
      if (people > 2) {
        const partySeats = partySeatsFor(people as PlayerCount)
        return { choices, seatTwo: 'person', mode: 'party', partySeats, cpuSeats: NO_CPUS, humanSeats: partySeats, gamePeople: seats, mostPeople: seats, needsTouch: false, cpus: 0, riders: 2 }
      }
      const mode = people === 2 ? 'twoPlayer' : 'solo'
      return { choices, seatTwo: people === 2 ? 'person' : 'nobody', mode, partySeats: undefined, cpuSeats: NO_CPUS, humanSeats: humanSeatsFor(mode), gamePeople: seats, mostPeople: seats, needsTouch: false, cpus: 0, riders: 2 }
    }
    const seatTwo = seatTwoFor(savedSeatTwo, choices)
    const most = room || passedAround ? seats : 2
    const players: PlayerCount = savedPlayers <= most ? savedPlayers : 2
    const gamePeople = offered?.includes('person') ? seats : 1
    const needsTouch = gamePeople > 1 && !choices.includes('person')
    const mostPeople = needsTouch ? 1 : Math.min(most, gamePeople)
    const alone = seatTwo === 'cpu'
    const people = seatTwo === 'person' ? players : 1
    const least = alone ? 1 : 0
    const mostCpus = seatTwo === 'nobody' ? 0 : partyCpus ? seats - people : least
    const cpus = clamp(alone ? cpusAlone : cpusTogether, least, mostCpus)
    const riders = partyCpus ? seats : 2
    if (people + cpus > 2) {
      const partySeats = partySeatsFor((people + cpus) as PlayerCount)
      return { choices, seatTwo, mode: 'party', partySeats, cpuSeats: partySeats.slice(people) as CpuSeat[], humanSeats: partySeats.slice(0, people), gamePeople, mostPeople, needsTouch, cpus, riders }
    }
    const mode = roundModeFor(seatTwo)
    return { choices, seatTwo, mode, partySeats: undefined, cpuSeats: NO_CPUS, humanSeats: humanSeatsFor(mode), gamePeople, mostPeople, needsTouch, cpus, riders }
  }, [savedSeatTwo, choices, offered, savedPlayers, cpusAlone, cpusTogether, room, passing, passedAround, seats, partyCpus, atTable])
}
