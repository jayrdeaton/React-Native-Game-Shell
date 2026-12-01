import { act, renderHook } from '@testing-library/react-native'

import { useSeating } from '../hooks/useSeating'
import { opponentActions } from '../redux/opponentSlice'
import { partyActions, type PartyState } from '../redux/partySlice'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { PackGameDefinition, SeatTwo } from '../types'

// Who's in a round (useSeating): people in the first seats, CPUs in the ones after them.

let mockWindow = { width: 390, height: 844 }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockWindow }))

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 1180, height: 820 }

async function seating(window: typeof PHONE, seatTwo: SeatTwo, party: Partial<PartyState>, game: Partial<PackGameDefinition> = {}) {
  mockWindow = window
  const pack = standInPack([standInGame('ride', { maxPlayers: 4, partyCpus: true, seatTwo: ['cpu', 'person', 'nobody'], ...game })])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo(seatTwo))
  store.dispatch(partyActions.initialize({ players: 2, cpusAlone: 1, cpusTogether: 0, ...party }))
  const { result } = await renderHook(() => useSeating(pack.games[0]), { wrapper: shellWrapper(pack, store) })
  return result.current
}

describe.each([
  ['a phone', PHONE],
  ['a tablet', TABLET]
])('on %s', (_name, window) => {
  it.each([
    [1, 'vsCpu', undefined, []],
    [2, 'party', [1, 2, 3], [2, 3]],
    [3, 'party', [1, 2, 3, 4], [2, 3, 4]]
  ] as const)('plays one person against %d', async (cpusAlone, mode, partySeats, cpuSeats) => {
    expect(await seating(window, 'cpu', { cpusAlone, cpusTogether: 2 })).toMatchObject({ mode, partySeats, cpuSeats, humanSeats: [1], cpus: cpusAlone, riders: 4 })
  })

  it.each([
    [0, 'twoPlayer', undefined, []],
    [1, 'party', [1, 2, 3], [3]],
    [2, 'party', [1, 2, 3, 4], [3, 4]]
  ] as const)('plays two people beside %d', async (cpusTogether, mode, partySeats, cpuSeats) => {
    expect(await seating(window, 'person', { cpusAlone: 3, cpusTogether })).toMatchObject({ mode, partySeats, cpuSeats, humanSeats: [1, 2], cpus: cpusTogether })
  })

  it('plays solo alone', async () => {
    expect(await seating(window, 'nobody', { cpusAlone: 3, cpusTogether: 2 })).toMatchObject({ mode: 'solo', cpuSeats: [], humanSeats: [1] })
  })
})

it('needs the room for three people and four, and then fills the seats they leave', async () => {
  expect(await seating(PHONE, 'person', { players: 3, cpusTogether: 1 })).toMatchObject({ players: 2, humanSeats: [1, 2], cpuSeats: [3], playerCounts: undefined })
  expect(await seating(TABLET, 'person', { players: 3, cpusTogether: 2 })).toMatchObject({ partySeats: [1, 2, 3, 4], humanSeats: [1, 2, 3], cpuSeats: [4], cpus: 1, playerCounts: [2, 3, 4] })
  expect(await seating(TABLET, 'person', { players: 4, cpusTogether: 2 })).toMatchObject({ humanSeats: [1, 2, 3, 4], cpuSeats: [] })
})

it('keeps a game that takes none to the CPU it has', async () => {
  const none = { partyCpus: undefined }
  expect(await seating(TABLET, 'cpu', { cpusAlone: 3 }, none)).toMatchObject({ mode: 'vsCpu', cpus: 1, riders: 2 })
  expect(await seating(TABLET, 'person', { cpusTogether: 2 }, none)).toMatchObject({ mode: 'twoPlayer', cpus: 0 })
  expect(await seating(TABLET, 'person', { players: 4, cpusTogether: 2 }, { maxPlayers: undefined, ...none })).toMatchObject({ mode: 'twoPlayer', playerCounts: undefined })
})

it('keeps its seats the same arrays until something changes', async () => {
  mockWindow = PHONE
  const pack = standInPack([standInGame('ride', { maxPlayers: 4, partyCpus: true, seatTwo: ['cpu', 'person'] })])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo('person'))
  store.dispatch(partyActions.setCpusTogether(2))
  const { result, rerender } = await renderHook(() => useSeating(pack.games[0]), { wrapper: shellWrapper(pack, store) })
  const before = result.current
  await act(async () => rerender({}))
  expect(result.current).toBe(before)
})
