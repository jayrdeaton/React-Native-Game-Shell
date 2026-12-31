import { act, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import type { UnknownAction } from 'redux'

import { SettingsDialog } from '../components/SettingsDialog'
import { GUIDE_DELAY_MS, useGuideCovering, useGuideReplay } from '../components/StartGuide'
import type { ShellState } from '../redux/shellState'
import { PlayRoute } from '../screens/GameRoute'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { GameGuide, GameRulesProps, PackDefinition, PackGuide } from '../types'

// How to Play over a game's board, the first time it's started (GameGuide.atStart, or a game the pack's own
// cards teach), and again from its Settings: the real play route over the real store, with hud's dialog a
// stand-in that records which cards it holds and whether it's open, and expo-router's focus in the test's
// hands. hud's Settings sheet is a stand-in too, recording its props.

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
type SettingsProps = { onShowHowToPlay?: () => void; onShowRules?: () => void; onDismiss: () => void }
let settingsProps: SettingsProps | null = null
jest.mock('@tastic/hud/chrome', () => ({
  ...jest.requireActual('@tastic/hud/chrome'),
  BaseSettingsDialog: (props: SettingsProps) => {
    mockSettings(props)
    return null
  }
}))
function mockSettings(props: SettingsProps) {
  settingsProps = props
}
jest.mock('@rific/updater/toast', () => ({ ...jest.requireActual('@rific/updater/toast'), useUpdateErrorToast: () => () => {} }))
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [], lastSelected: { 1: null, 2: null } }) }))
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

// A board that says whether it's held, and hands over its Settings' replay.
let replay: (() => void) | undefined
const Board = () => {
  replay = useGuideReplay()
  return <Text testID='board'>{useGuideCovering() ? 'held' : 'live'}</Text>
}
// A board with its Settings open, as a play screen draws it (no How to Play of its own).
const SettingsBoard = () => (
  <>
    <Board />
    <SettingsDialog visible onDismiss={() => {}} />
  </>
)
const speed = standInGame('speed', { guide: SPEED_GUIDE, PlayScreen: Board })
const klondike = standInGame('klondike', { guide: undefined, seatTwo: undefined, PlayScreen: Board })
const trap = standInGame('trap', { guide: { ...SPEED_GUIDE, atStart: undefined }, PlayScreen: Board })
const war = standInGame('war', { guide: { ...SPEED_GUIDE, atStart: undefined }, PlayScreen: SettingsBoard })
// A game with a rules sheet, whose cards open over its board the first time.
const GinRules = ({ onDismiss }: GameRulesProps) => <Text testID='gin-rules' onPress={onDismiss} />
const gin = standInGame('gin', { guide: SPEED_GUIDE, Rules: GinRules, PlayScreen: SettingsBoard })

async function play(game: string, overrides: Partial<PackDefinition> = { guide: PACK_GUIDE }, guide?: boolean) {
  mockGame = game
  const pack = standInPack([speed, klondike, trap, war, gin], { reducers: { packGuide: seenReducer('pack'), speedGuide: seenReducer('speed') }, ...overrides })
  const store = standInStore(pack)
  const rendered = await render(<PlayRoute guide={guide} />, { wrapper: shellWrapper(pack, store) })
  return { store, ...rendered }
}
const board = () => screen.getByTestId('board').props.children
const wait = (ms = GUIDE_DELAY_MS) => act(async () => jest.advanceTimersByTime(ms))

beforeEach(() => {
  jest.useFakeTimers()
  shown = null
  settingsProps = null
  replay = undefined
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

describe('a replay from its Settings', () => {
  it("shows the game's cards over the board again, seen or not, holding it until they close", async () => {
    const { store } = await play('speed')
    await wait()
    expect(replay).toBeUndefined()
    await act(async () => shown!.onFinish())
    expect(board()).toBe('live')

    const dispatch = jest.spyOn(store, 'dispatch')
    await act(async () => replay!())
    expect(board()).toBe('held')
    expect(shown!.steps).toEqual([{ title: 'No Turns' }])
    await act(async () => shown!.onSkip())
    expect(shown).toBeNull()
    expect(board()).toBe('live')
    expect(dispatch).not.toHaveBeenCalled()

    await act(async () => replay!())
    expect(shown).not.toBeNull()
  })

  it("shows a game's cards that open on its tile, and the pack's own over a game they teach", async () => {
    const { store } = await play('trap')
    await act(async () => replay!())
    expect(board()).toBe('held')
    expect(shown!.steps).toEqual([{ title: 'No Turns' }])
    await act(async () => shown!.onFinish())
    expect(board()).toBe('live')
    expect(selectSeen('speedGuide')(store.getState() as never)).toBe(2)

    await play('klondike')
    await wait()
    await act(async () => shown!.onFinish())
    await act(async () => replay!())
    expect(shown!.steps).toEqual([{ title: 'Tap to Play' }])
  })

  it('waits while another screen covers the game, which stays held', async () => {
    const { rerender } = await play('trap')
    await act(async () => replay!())
    mockFocused = false
    await rerender(<PlayRoute />)
    expect(shown).toBeNull()
    expect(board()).toBe('held')

    mockFocused = true
    await rerender(<PlayRoute />)
    expect(shown).not.toBeNull()
  })

  it('is offered nowhere the route turns the cards off, nor where there are none to show', async () => {
    await play('trap', undefined, false)
    expect(replay).toBeUndefined()

    await play('klondike', {})
    expect(replay).toBeUndefined()
  })

  it('is offered nowhere outside a play route', async () => {
    await render(<Board />)
    expect(replay).toBeUndefined()
  })

  it("is the How to Play row in a play screen's Settings, which needs nothing from the play screen", async () => {
    await play('war')
    expect(settingsProps!.onShowHowToPlay).toBe(replay)

    await act(async () => settingsProps!.onShowHowToPlay!())
    expect(board()).toBe('held')
    expect(shown!.steps).toEqual([{ title: 'No Turns' }])
  })
})

describe("its rules sheet, from its Settings' Rules row", () => {
  it('shows it over the board, holding the game until it closes', async () => {
    await play('gin')
    await wait()
    await act(async () => shown!.onFinish())
    expect(board()).toBe('live')

    await act(async () => settingsProps!.onShowRules!())
    expect(screen.getByTestId('gin-rules')).toBeTruthy()
    expect(board()).toBe('held')
    await act(async () => screen.getByTestId('gin-rules').props.onPress())
    expect(screen.queryByTestId('gin-rules')).toBeNull()
    expect(board()).toBe('live')
  })

  it('waits while another screen covers the game, which stays held', async () => {
    const { rerender } = await play('gin')
    await wait()
    await act(async () => shown!.onFinish())
    await act(async () => settingsProps!.onShowRules!())
    mockFocused = false
    await rerender(<PlayRoute />)
    expect(screen.queryByTestId('gin-rules')).toBeNull()
    expect(board()).toBe('held')

    mockFocused = true
    await rerender(<PlayRoute />)
    expect(screen.getByTestId('gin-rules')).toBeTruthy()
  })

  it("is offered only once the first time's cards are closed, and nowhere the route turns them off", async () => {
    await play('gin')
    expect(settingsProps!.onShowRules).toBeUndefined()

    await play('gin', undefined, false)
    expect(settingsProps!.onShowRules).toBeUndefined()
  })

  it('is left off a game without one', async () => {
    await play('war')
    expect(settingsProps!.onShowRules).toBeUndefined()
  })
})
