import { useAutoPaperTheme } from '@rific/auto-paper'
import { avoidSeatColorClash, profileSeatColor } from '@tastic/profile'
import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import type { Action, Dispatch } from 'redux'

import { seatDefaults } from '../cpuColors'
import { usePack } from '../PackContext'
import { profileSelectionActions } from '../redux/profileSelectionSlice'
import { seatColorsActions } from '../redux/seatColorsSlice'
import type { ShellState } from '../redux/shellState'
import { FIRST_SEAT_ID, initialTableState, tableActions, tableSeatNumber } from '../redux/tableSlice'
import type { TableSeatEntry, TableSource } from '../types'

// The seat a seat id is the number of (p3 is 3), for its own default color; anything else sorts last.
const numberOf = (id: string) => tableSeatNumber(id) ?? Number.MAX_SAFE_INTEGER

// The pack's pass and play table (GameDefinition.passAndPlay): its own (PackDefinition.useTable), or the shell's.
export function useTable(): TableSource {
  const pack = usePack()
  const useSource = pack.useTable ?? useShellTable
  return useSource()
}

// The shell's own table (redux/tableSlice.ts). Seat p1 is Home's player: profileSelection's seat 1, in the
// theme's color (useSeatColors, which the loadout keeps in step and which a color picked here reaches through
// the seat memory). Every other seat's color is its profile's pick in this pack (or the profile's own color), or
// its guest's, or its own default by its number. Each seat is moved off the colors of the seats numbered before
// it, so p1 never moves and a seat's color doesn't change as others come and go or move.
export function useShellTable(): TableSource {
  const pack = usePack()
  const stored = useSelector((state: ShellState) => state.table) ?? initialTableState
  // Read from the store, not ProfilesProvider, so whatever reads the table (useSeating) needs no more than the store.
  const profiles = useSelector((state: ShellState) => state.profiles)
  const firstProfileId = useSelector((state: ShellState) => state.profileSelection[1] ?? null)
  const guestColors = useSelector((state: ShellState) => state.seatColors.lastGuestColor)
  const profileColors = useSelector((state: ShellState) => state.seatColors.profileColors)
  const { colors: themeColors } = useAutoPaperTheme()
  const dispatch = useDispatch<Dispatch<Action>>()
  const defaults = useMemo(() => seatDefaults(pack), [pack])

  const seats = useMemo((): TableSeatEntry[] => {
    const profileIdOf = (seat: { id: string; profileId: string | null }) => (seat.id === FIRST_SEAT_ID ? firstProfileId : seat.profileId)
    const byNumber = [...stored.seats].sort((a, b) => numberOf(a.id) - numberOf(b.id))
    const remembered = byNumber.map((seat) => {
      const profile = profiles.find((p) => p.id === profileIdOf(seat))
      if (seat.id === FIRST_SEAT_ID && !pack.seatTheme) return themeColors.primary
      if (profile) return profileSeatColor(profile, profileColors)
      if (seat.id === FIRST_SEAT_ID) return guestColors[1]
      return seat.color ?? defaults[numberOf(seat.id) - 1] ?? defaults[0]
    })
    const colors = avoidSeatColorClash(remembered, defaults)
    const colorOf = new Map(byNumber.map((seat, index) => [seat.id, colors[index]]))
    return stored.seats.map((seat) => {
      const profileId = profileIdOf(seat)
      return { id: seat.id, profileId: profiles.some((p) => p.id === profileId) ? profileId : null, color: colorOf.get(seat.id)! }
    })
  }, [stored.seats, firstProfileId, profiles, profileColors, guestColors, themeColors.primary, pack.seatTheme, defaults])

  const add = useCallback(() => dispatch(tableActions.addSeat()), [dispatch])
  const remove = useCallback((id: string) => dispatch(tableActions.removeSeat(id)), [dispatch])
  const reorder = useCallback((ids: readonly string[]) => dispatch(tableActions.reorderSeats(ids)), [dispatch])
  // One profile sits in one seat: a profile sitting elsewhere changes nothing.
  const seatProfile = useCallback(
    (id: string, profileId: string | null) => {
      if (profileId && seats.some((seat) => seat.id !== id && seat.profileId === profileId)) return
      if (id === FIRST_SEAT_ID) dispatch(profileSelectionActions.select({ profileId, seat: 1 }))
      else dispatch(tableActions.seatProfile({ id, profileId }))
    },
    [dispatch, seats]
  )
  // A profile's pick in this pack, or the guest's color: seat p1's guest is Home's, the rest the table's.
  const setColor = useCallback(
    (id: string, color: string) => {
      const profile = profiles.find((p) => p.id === seats.find((seat) => seat.id === id)?.profileId)
      if (profile) dispatch(seatColorsActions.setProfileColor({ profile, color }))
      else if (id === FIRST_SEAT_ID) dispatch(seatColorsActions.setLastGuestColor({ seat: 1, color }))
      else dispatch(tableActions.setGuestColor({ id, color }))
    },
    [profiles, seats, dispatch]
  )

  return useMemo(() => ({ seats, focusedId: null, add, remove, reorder, focus: () => {}, seatProfile, setColor }), [seats, add, remove, reorder, seatProfile, setColor])
}
