import { act, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import type { UnknownAction } from 'redux'

import { GUIDE_DELAY_MS, useGuideCovering } from '../components/StartGuide'
import type { ShellState } from '../redux/shellState'
import { PlayRoute } from '../screens/GameRoute'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { GameGuide, PackDefinition, PackGuide } from '../types'

// How to Play over a game's board, the first time it's started (GameGuide.atStart, or a game the pack's own
// cards teach): the real play route over the real store, with hud's dialog a stand-in that records which
// cards it holds and whether it's open, and expo-router's focus in the test's hands.

type DialogProps = { visible: boolean; steps: { title: string }[]; onFinish: () => void; onSkip: () => void }
let shown: DialogProps | null = null
jest.mock('@tastic/hud/guide', () => ({
  HowToPlayDialog: (props: DialogProps) => {
    const { useEffect } = require('react')
    useEffect(() => {
      mockShow(props.visible ? props : null)
      return () => mockShow(null)
    })
    return null
  }
}))
function mockShow(props: DialogProps | null) {
  shown = props
}
let mockFocused = true
let mockGame = 'speed'
jest.mock('expo-router', () => ({ Redirect: () => null, useIsFocused: () => mockFocused, useLocalSearchParams: () => ({ game: mockGame }) }))

const seenReducer =
  (prefix: string) =>
  (state = { versionSeen: 0 }, action: UnknownAction) =>
    action.type === `${prefix}/markSeen` ? { versionSeen: (action as unknown as { payload: number }).payload } : state
const selectSeen = (key: string) => (state: ShellState) => (state as unknown as Record<string, { versionSeen: number }>)[key].versionSeen

const PACK_GUIDE: PackGuide = { version: 1, selectVersionSeen: selectSeen('packGuide'), markSeen: (version) => ({ type: 'pack/markSeen', payload: version }), getSteps: () => [{ title: 'Tap to Play' } as never] }
const SPEED_GUIDE: GameGuide = { version: 2, selectVersionSeen: selectSeen('speedGuide'), markSeen: (version) => ({ type: 'speed/markSeen', payload: version }), selectInput: () => ({}), getSteps: () => [{ title: 'No Turns' } as never], atStart: true }

// A board that says whether it's held.
const Board = () => <Text testID='board'>{useGuideCovering() ? 'held' : 'live'}</Text>
const speed = standInGame('speed', { guide: SPEED_GUIDE, PlayScreen: Board })
const klondike = standInGame('klondike', { guide: undefined, seatTwo: undefined, PlayScreen: Board })
const trap = standInGame('trap', { guide: { ...SPEED_GUIDE, atStart: undefined }, PlayScreen: Board })

async function play(game: string, overrides: Partial<PackDefinition> = { guide: PACK_GUIDE }, guide?: boolean) {
  mockGame = game
  const pack = standInPack([speed, klondike, trap], { reducers: { packGuide: seenReducer('pack'), speedGuide: seenReducer('speed') }, ...overrides })
  const store = standInStore(pack)
  const rendered = await render(<PlayRoute guide={guide} />, { wrapper: shellWrapper(pack, store) })
  return { store, ...rendered }
}
const board = () => screen.getByTestId('board').props.children
const wait = (ms = GUIDE_DELAY_MS) => act(async () => jest.advanceTimersByTime(ms))

beforeEach(() => {
  jest.useFakeTimers()
  shown = null
  mockFocused = true
})
afterEach(() => jest.useRealTimers())

it('opens over the board a moment after it comes up, with the game held from its first frame until they close', async () => {
  const { store } = await play('speed')
  expect(board()).toBe('held')
  await wait(GUIDE_DELAY_MS - 1)
  expect(shown).toBeNull()

  await wait(1)
  expect(shown!.steps).toEqual([{ title: 'No Turns' }])
  expect(board()).toBe('held')

  await act(async () => shown!.onFinish())
  expect(shown).toBeNull()
  expect(board()).toBe('live')
  expect(selectSeen('speedGuide')(store.getState() as never)).toBe(2)
})

it('counts a skip as having seen them', async () => {
  const { store } = await play('speed')
  await wait()
  await act(async () => shown!.onSkip())

  expect(board()).toBe('live')
  expect(selectSeen('speedGuide')(store.getState() as never)).toBe(2)
})

it('never opens in a game whose cards have been seen, or one whose cards open on its tile', async () => {
  const { store, rerender } = await play('speed')
  await act(async () => void store.dispatch({ type: 'speed/markSeen', payload: 2 }))
  expect(board()).toBe('live')
  await wait()
  expect(shown).toBeNull()

  mockGame = 'trap'
  await act(async () => void store.dispatch({ type: 'speed/markSeen', payload: 0 }))
  await rerender(<PlayRoute />)
  expect(board()).toBe('live')
  await wait()
  expect(shown).toBeNull()
})

it("opens the pack's own cards over a game with none of its own, and holds nothing in a pack without them", async () => {
  const { store } = await play('klondike')
  expect(board()).toBe('held')
  await wait()
  expect(shown!.steps).toEqual([{ title: 'Tap to Play' }])
  await act(async () => shown!.onFinish())
  expect(board()).toBe('live')
  expect(selectSeen('packGuide')(store.getState() as never)).toBe(1)

  await play('klondike', {})
  await wait()
  expect(screen.getAllByTestId('board').at(-1)!.props.children).toBe('live')
  expect(shown).toBeNull()
})

it("opens nothing and holds nothing over a play the route turns them off for (a Daily Deal, on the server's clock), which stay unseen", async () => {
  const { store } = await play('klondike', undefined, false)
  expect(board()).toBe('live')
  await wait()
  expect(shown).toBeNull()
  expect(selectSeen('packGuide')(store.getState() as never)).toBe(0)
})

it('counts as nothing seen when the player leaves first, whether or not they had opened', async () => {
  const early = await play('speed')
  await early.unmount()
  await wait()
  expect(shown).toBeNull()

  const late = await play('speed')
  await wait()
  expect(shown).not.toBeNull()
  await late.unmount()
  expect(shown).toBeNull()
  expect(selectSeen('speedGuide')(late.store.getState() as never)).toBe(0)
})

it('waits while another screen covers the game, which stays held', async () => {
  mockFocused = false
  const { rerender } = await play('speed')
  await wait()
  expect(shown).toBeNull()
  expect(board()).toBe('held')

  mockFocused = true
  await rerender(<PlayRoute />)
  await wait()
  expect(shown).not.toBeNull()

  mockFocused = false
  await rerender(<PlayRoute />)
  expect(shown).toBeNull()
  expect(board()).toBe('held')
})

it('holds nothing outside a play route, so a play screen can be tested on its own', async () => {
  await render(<Board />)
  expect(board()).toBe('live')
})
