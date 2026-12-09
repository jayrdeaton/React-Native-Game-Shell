import { avoidSeatColorClash, type Profile, type ProfileColorPick, profileSeatColor } from '@tastic/profile'
import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import type { Action, Dispatch } from 'redux'

import { cpuSeatColors, seatDefaults } from '../cpuColors'
import { usePack } from '../PackContext'
import { seatColorsActions } from '../redux/seatColorsSlice'
import type { ShellState } from '../redux/shellState'
import type { Seat, TableSeat } from '../types'
import { useProfiles } from './useProfiles'

type BySeat<T> = Partial<Record<TableSeat, T>>

const NO_CPUS: readonly TableSeat[] = []

// Each person's color where it's remembered (their profile's pick in this pack, or their guest's), each later
// seat moved off the ones before it, and then the CPUs' from theirs (cpuSeatColors). `defaults` is every seat's
// own, in seat order. Seats 1 and 2 come out as useSeatColors has them.
export function resolvePartySeatColors(seats: readonly TableSeat[], profiles: readonly Profile[], lastSelected: BySeat<string | null>, guestColors: BySeat<string>, profileColors: Record<string, ProfileColorPick>, defaults: readonly string[], cpuSeats: readonly TableSeat[] = NO_CPUS): BySeat<string> {
  const people = seats.filter((seat) => !cpuSeats.includes(seat))
  const remembered = people.map((seat) => {
    const profile = profiles.find((p) => p.id === lastSelected[seat])
    return profile ? profileSeatColor(profile, profileColors) : (guestColors[seat] ?? defaults[seat - 1])
  })
  const colors = avoidSeatColorClash(remembered, defaults)
  const all = cpuSeats.length > 0 ? [...colors, ...cpuSeatColors(colors, defaults)] : colors
  return Object.fromEntries(seats.map((seat, index) => [seat, all[index]]))
}

// Every seat's color, for a round of up to four, or eight in pass and play: what a loadout's seat buttons and a
// board draw seats 3 and on in. The theme stays seats 1's and 2's, so those are useSeatColors' to change, and a CPU's is nobody's.
export function usePartySeatColors(seats: readonly TableSeat[], cpuSeats: readonly TableSeat[] = NO_CPUS) {
  const pack = usePack()
  const { profiles, lastSelected } = useProfiles()
  const guestColors = useSelector((state: ShellState) => state.seatColors.lastGuestColor)
  const profileColors = useSelector((state: ShellState) => state.seatColors.profileColors)
  const dispatch = useDispatch<Dispatch<Action>>()
  const colors = useMemo(() => resolvePartySeatColors(seats, profiles, lastSelected, guestColors, profileColors, seatDefaults(pack), cpuSeats), [seats, profiles, lastSelected, guestColors, profileColors, pack, cpuSeats])

  const handleColorChange = useCallback(
    (seat: Exclude<TableSeat, Seat>, color: string) => {
      const profile = profiles.find((p) => p.id === lastSelected[seat])
      dispatch(profile ? seatColorsActions.setProfileColor({ profile, color }) : seatColorsActions.setLastGuestColor({ seat, color }))
    },
    [profiles, lastSelected, dispatch]
  )

  return { colors, handleColorChange }
}
