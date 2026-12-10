import { profilesActions } from '@tastic/profile'
import type { UnknownAction } from 'redux'
import { REHYDRATE } from 'redux-persist'

import reducer, { initialTableState, nextSeatId, sanitizeTable, tableActions, type TableState } from '../redux/tableSlice'

// The shell's pass and play table (redux/tableSlice.ts): seats with ids of their own, in turn order.

const ids = (state: TableState) => state.seats.map((seat) => seat.id)
const tableOf = (...seatIds: string[]): TableState => ({ seats: seatIds.map((id) => ({ id, profileId: null, color: null })) })

it("starts with one seat, Home player's", () => {
  expect(reducer(undefined, { type: 'init' })).toEqual({ seats: [{ id: 'p1', profileId: null, color: null }] })
})

it('adds seats at the end up to eight, each the next number up', () => {
  let state = initialTableState
  for (let i = 0; i < 9; i++) state = reducer(state, tableActions.addSeat())
  expect(ids(state)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'])
})

it('gives a seat added after one left a new number, and the lowest free one past eight', () => {
  expect(nextSeatId(tableOf('p1', 'p3').seats)).toBe('p4')
  expect(nextSeatId(tableOf('p2', 'p8').seats)).toBe('p1')
  expect(nextSeatId(tableOf('p1', 'p2', 'p3', 'p5', 'p6', 'p7', 'p8').seats)).toBe('p4')
})

it('removes any seat but the last one', () => {
  const state = reducer(tableOf('p1', 'p2'), tableActions.removeSeat('p1'))
  expect(ids(state)).toEqual(['p2'])
  expect(ids(reducer(state, tableActions.removeSeat('p2')))).toEqual(['p2'])
})

it('reorders by ids, keeping who sits in each seat, and ignores an order that is not the table', () => {
  const start: TableState = {
    seats: [
      { id: 'p1', profileId: null, color: null },
      { id: 'p2', profileId: 'ann', color: null },
      { id: 'p3', profileId: null, color: '#123456' }
    ]
  }
  const state = reducer(start, tableActions.reorderSeats(['p3', 'p1', 'p2']))
  expect(state.seats).toEqual([start.seats[2], start.seats[0], start.seats[1]])
  expect(reducer(start, tableActions.reorderSeats(['p3', 'p1']))).toBe(start)
  expect(reducer(start, tableActions.reorderSeats(['p3', 'p3', 'p1']))).toBe(start)
})

it('seats a profile in one seat at most, and hands it back to the guest', () => {
  let state = reducer(tableOf('p1', 'p2', 'p3'), tableActions.seatProfile({ id: 'p2', profileId: 'ann' }))
  state = reducer(state, tableActions.seatProfile({ id: 'p3', profileId: 'ann' }))
  expect(state.seats.map((seat) => seat.profileId)).toEqual([null, 'ann', null])
  state = reducer(state, tableActions.seatProfile({ id: 'p2', profileId: null }))
  expect(state.seats[1].profileId).toBeNull()
})

it("keeps a guest seat's color, and leaves a deleted profile's seats to their guests", () => {
  let state = reducer(tableOf('p1', 'p2'), tableActions.setGuestColor({ id: 'p2', color: '#00ff00' }))
  state = reducer(state, tableActions.seatProfile({ id: 'p2', profileId: 'ann' }))
  state = reducer(state, profilesActions.remove('ann') as unknown as UnknownAction)
  expect(state.seats[1]).toEqual({ id: 'p2', profileId: null, color: '#00ff00' })
})

it('checks a stored table as the store comes back', () => {
  const stored = { seats: [{ id: 'p2', profileId: 'ann', color: '#fff' }, { id: 'p2' }, { id: 'x' }, null, { id: 'p4', profileId: 4, color: 7 }] }
  const state = reducer(initialTableState, { type: REHYDRATE, key: 'root', payload: { table: stored } })
  expect(state).toEqual({
    seats: [
      { id: 'p2', profileId: 'ann', color: '#fff' },
      { id: 'p4', profileId: null, color: null }
    ]
  })
  expect(sanitizeTable({ seats: [] })).toBe(initialTableState)
  expect(sanitizeTable('nonsense')).toBe(initialTableState)
  // Another store's entry, or one saved before the table existed, changes nothing.
  expect(reducer(tableOf('p1', 'p2'), { type: REHYDRATE, key: 'round', payload: { table: stored } })).toEqual(tableOf('p1', 'p2'))
  expect(reducer(tableOf('p1', 'p2'), { type: REHYDRATE, key: 'root', payload: {} })).toEqual(tableOf('p1', 'p2'))
})
