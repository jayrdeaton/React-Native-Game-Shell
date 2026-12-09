import { createSeatColorsSlice, type SeatColorsState as GenericSeatColorsState } from '@tastic/profile'

import type { Seat, TableSeat } from '../types'

type SeatColorDefaults = Record<Seat, string> & Partial<Record<TableSeat, string>>
const DEFAULT_PARTY_SEAT_COLORS = { 3: '#4caf50', 4: '#fdd835' } as const

// The loadout's per-seat color memory: a thin binding over @tastic/profile's createSeatColorsSlice
// (see its doc for each field: a guest seat's last color, the CPU seat's last color, and each
// profile's own color pick in this pack, kept by profile id). One memory for every game in the
// pack, so a player's color follows them from one game to the next.
//
// Seats 3 and 4 only in a pack with a game more than two can play (GameDefinition.maxPlayers).
export type SeatColorsState = Omit<GenericSeatColorsState<Seat>, 'lastGuestColor'> & { lastGuestColor: SeatColorDefaults }

// What a fresh install remembers: each guest seat on its own default color (the pack's seat colors,
// PackDefinition.seatColors) and the CPU on seat 2's.
export function defaultSeatColorsState(seatColors: SeatColorDefaults): SeatColorsState {
  return { lastGuestColor: { ...seatColors }, lastCpuColor: seatColors[2], profileColors: {} }
}

// 'pack' only prefixes the action types; the state is stored under seatColors. @tastic/profile's slice keeps
// whichever seats its defaults have.
function seatColorsSlice(defaults: SeatColorDefaults) {
  return createSeatColorsSlice<TableSeat>('pack', defaultSeatColorsState(defaults) as GenericSeatColorsState<TableSeat>)
}

export function createSeatColorsReducer(seatColors: Record<Seat, string>, partySeatColors?: { 3: string; 4: string }) {
  const defaults = partySeatColors ? { ...seatColors, ...partySeatColors } : seatColors
  return seatColorsSlice(defaults).reducer as unknown as (state: SeatColorsState | undefined, action: { type: string; payload?: unknown }) => SeatColorsState
}

export { DEFAULT_PARTY_SEAT_COLORS }

// The slice's actions match by type alone, so these answer any pack's reducer above. The defaults
// they're built over are never read.
export const seatColorsActions = seatColorsSlice({ 1: '', 2: '' }).actions
