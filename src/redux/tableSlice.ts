import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { profilesActions } from '@tastic/profile'
import { REHYDRATE } from 'redux-persist'

// A pass and play game's table (GameDefinition.passAndPlay), where the pack keeps none of its own
// (PackDefinition.useTable): its seats in turn order. Each seat has an id of its own (p1, p2 and so on) for
// as long as it's at the table, whatever its place, so a seat dragged to a new place keeps who sits there and
// their color. One table for the whole pack, like the seat memory, so the same people sit down to every
// pass and play game in it.
//
// Seat p1 is Home's player (profileSelection's seat 1, and the theme's color): its entry here keeps neither.
// Every other seat keeps its profile (null for its guest) and its guest's color, once picked (null is the
// seat's own default, seatDefaults by its number).
export interface TableSeatState {
  id: string
  profileId: string | null
  color: string | null
}

export interface TableState {
  seats: TableSeatState[]
}

// The most a table seats, and the fewest.
export const MOST_TABLE_SEATS = 8
export const FEWEST_TABLE_SEATS = 1
export const FIRST_SEAT_ID = 'p1'

const SEAT_ID = /^p([1-8])$/

// A seat id's number (p3 is 3), or null for one that isn't a seat's.
export function tableSeatNumber(id: string): number | null {
  const match = SEAT_ID.exec(id)
  return match ? Number(match[1]) : null
}

export const initialTableState: TableState = { seats: [{ id: FIRST_SEAT_ID, profileId: null, color: null }] }

// The id a seat added now takes: the next number up from the highest at the table, so a seat added after one
// left is someone new, not the one that left back; the lowest free number once that runs past eight.
export function nextSeatId(seats: readonly { id: string }[]): string {
  const taken = new Set(seats.map(({ id }) => tableSeatNumber(id)))
  const highest = Math.max(0, ...[...taken].map((number) => number ?? 0))
  if (highest < MOST_TABLE_SEATS) return `p${highest + 1}`
  for (let number = 1; number <= MOST_TABLE_SEATS; number++) if (!taken.has(number)) return `p${number}`
  return `p${MOST_TABLE_SEATS}`
}

// A stored table, checked: each seat once with an id of its own, a profile id or null and a color or null,
// at least one seat and at most eight. Anything else starts over at one seat.
export function sanitizeTable(value: unknown): TableState {
  const seats = (value as Partial<TableState> | null | undefined)?.seats
  if (!Array.isArray(seats)) return initialTableState
  const seen = new Set<string>()
  const kept: TableSeatState[] = []
  for (const seat of seats as Partial<TableSeatState>[]) {
    if (!seat || typeof seat.id !== 'string' || tableSeatNumber(seat.id) === null || seen.has(seat.id)) continue
    seen.add(seat.id)
    kept.push({ id: seat.id, profileId: typeof seat.profileId === 'string' ? seat.profileId : null, color: typeof seat.color === 'string' ? seat.color : null })
  }
  return kept.length >= FEWEST_TABLE_SEATS ? { seats: kept.slice(0, MOST_TABLE_SEATS) } : initialTableState
}

const slice = createSlice({
  name: 'table',
  initialState: initialTableState,
  reducers: {
    // A seat at the end, a guest on its own default color. Nothing past eight.
    addSeat(state) {
      if (state.seats.length >= MOST_TABLE_SEATS) return
      state.seats.push({ id: nextSeatId(state.seats), profileId: null, color: null })
    },
    // Never the last one.
    removeSeat(state, { payload }: PayloadAction<string>) {
      if (state.seats.length <= FEWEST_TABLE_SEATS) return
      state.seats = state.seats.filter(({ id }) => id !== payload)
    },
    // Every seat's id in the new order. Anything that isn't the table's own seats changes nothing.
    reorderSeats(state, { payload }: PayloadAction<readonly string[]>) {
      if (payload.length !== state.seats.length) return
      const byId = new Map(state.seats.map((seat) => [seat.id, seat]))
      const seats = payload.map((id) => byId.get(id))
      if (seats.some((seat) => !seat) || new Set(payload).size !== payload.length) return
      state.seats = seats as TableSeatState[]
    },
    // Who sits in a seat: a profile, or null for the seat's guest. A profile sitting elsewhere changes nothing.
    seatProfile(state, { payload }: PayloadAction<{ id: string; profileId: string | null }>) {
      if (payload.profileId && state.seats.some((seat) => seat.id !== payload.id && seat.profileId === payload.profileId)) return
      const seat = state.seats.find(({ id }) => id === payload.id)
      if (seat) seat.profileId = payload.profileId
    },
    // A guest seat's color.
    setGuestColor(state, { payload }: PayloadAction<{ id: string; color: string }>) {
      const seat = state.seats.find(({ id }) => id === payload.id)
      if (seat) seat.color = payload.color
    }
  },
  extraReducers: (builder) => {
    // A profile deleted on the Profiles screen leaves its seats to their guests.
    builder.addCase(profilesActions.remove, (state, { payload }) => {
      for (const seat of state.seats) if (seat.profileId === payload) seat.profileId = null
    })
    builder.addMatcher(
      (action): action is { type: typeof REHYDRATE; key: string; payload?: { table?: unknown } } => action.type === REHYDRATE && (action as { key?: string }).key === 'root',
      (_state, { payload }) => (payload && 'table' in payload ? sanitizeTable(payload.table) : undefined)
    )
  }
})

export const tableActions = slice.actions
export default slice.reducer
