import { FeedbackPressProvider } from '@rific/feedback-press'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import * as RNPaper from 'react-native-paper'

import { useActiveRound } from '../hooks/useActiveRound'
import { liveplayActions } from '../redux/liveplaySlice'
import { opponentActions } from '../redux/opponentSlice'
import { partyActions } from '../redux/partySlice'
import { type LoadoutGame, LoadoutScreen } from '../screens/LoadoutScreen'
import { shellWrapper, STAND_IN_LOADOUT, standInGame, standInPack, standInStore } from '../testUtils/pack'
import { type GameGuide, type GameGuideContext, type RoundMode, roundModeFor, type SeatTwo, seatTwoFor } from '../types'

// A game for one player (no GameDefinition.seatTwo): no Players button in its loadout, and every round
// solo. The loadout renders for real, with its real CPU rows; what needs a native runtime or
// another provider is replaced: the insets, expo-router (its router records each push, a focus effect
// runs as an effect), the How to Play host and the Settings dialog, the profiles and seat colors, and
// hud's seat 1 panel and Ready button, and @tastic/profile's menu button, as recording stand-ins.

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }))
jest.mock('expo-router', () => {
  const { useEffect } = require('react')
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useIsFocused: () => true
  }
})
jest.mock('../components/GuideHost', () => ({ ...jest.requireActual('../components/GuideHost'), useGameGuide: () => ({ openFirstTime: jest.fn(), openFor: jest.fn(), openPack: jest.fn() }) }))
jest.mock('../components/SettingsDialog', () => ({ SettingsDialog: () => null }))
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [], lastSelected: { 1: null, 2: null }, selectProfile: jest.fn() }) }))
jest.mock('../hooks/useSeatColors', () => ({ useSeatColors: () => ({ p1Color: '#2196f3', p2Color: '#f44336', handleP1ColorChange: jest.fn(), handleP2ColorChange: jest.fn() }) }))
jest.mock('../components/PlayerSetupPanel', () => {
  const { Pressable: RNPressable, View: RNView } = require('react-native')
  return {
    // Remove stands in for the row at the end of the seat's own menu (@tastic/profile's own, tested there).
    PlayerSetupPanel: ({ onRemove, removeLabel }: { onRemove?: () => void; removeLabel?: string }) => <RNView testID='seat-1'>{onRemove ? <RNPressable accessibilityLabel={removeLabel} onPress={onRemove} /> : null}</RNView>
  }
})
jest.mock('@tastic/hud/lobby', () => {
  const { Pressable: RNPressable } = require('react-native')
  return {
    ...jest.requireActual('@tastic/hud/lobby'),
    ReadyButton: ({ onToggleReady }: { onToggleReady: () => void }) => <RNPressable testID='ready' onPress={onToggleReady} />
  }
})
jest.mock('@tastic/hud/chrome', () => ({ ...jest.requireActual('@tastic/hud/chrome'), CornerActionButtons: () => null }))
// The panels' fade runs on Reanimated, which the package's mock doesn't animate: the layout follows
// the reading at once, and 2 Player's two halves are both drawn.
jest.mock('@tastic/split-screen', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/split-screen'),
    useDualZoneLayout: (orientationMode: string, p1OnRight: boolean, _resolved: boolean, upsideDown: boolean) => ({ panelLayout: { orientationMode, p1OnRight, upsideDown }, panelFadeStyle: {} }),
    DualZoneLayout: ({ p1, p2 }: { p1: ReactNode; p2: ReactNode }) => (
      <RNView>
        {p1}
        {p2}
      </RNView>
    )
  }
})
const mockSegmentedPicker = jest.fn()
jest.mock('@tastic/profile', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/profile'),
    SegmentedPicker: (props: { id: string }) => {
      mockSegmentedPicker(props)
      return <RNView testID={props.id} />
    }
  }
})
type Segments = { heading: string; options: { value: string }[]; onChange: (value: string) => void }
const playersMenu = () => mockSegmentedPicker.mock.lastCall![0] as { label: string; segments: Segments[]; section?: { heading: string; options: { label: string }[] } }
const headings = () => playersMenu().segments.map(({ heading }) => heading)
const pickPeople = (count: number) =>
  act(async () =>
    playersMenu()
      .segments.find(({ heading }) => heading === 'People')!
      .onChange(String(count))
  )

const SEAT_TWO: SeatTwo[] = ['cpu', 'person', 'nobody']

// Paper for feedback-press's buttons, so they render as Paper's, labels and all.
function withPaper(pack: ReturnType<typeof standInPack>, store: ReturnType<typeof standInStore>) {
  const Shell = shellWrapper(pack, store) as (props: { children: ReactNode }) => ReactNode
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <Shell>
        <FeedbackPressProvider paper={RNPaper}>{children}</FeedbackPressProvider>
      </Shell>
    )
  }
}

beforeEach(() => {
  jest.mocked(router.push).mockClear()
  mockSegmentedPicker.mockClear()
})

describe('seatTwoFor', () => {
  it('reads every saved choice as nobody, so a solo round, in a game with no seat 2', () => {
    for (const saved of SEAT_TWO) {
      expect(seatTwoFor(saved, undefined)).toBe('nobody')
      expect(roundModeFor(seatTwoFor(saved, undefined))).toBe('solo')
    }
  })

  it("keeps a game's own choice, and reads one it doesn't offer as the CPU in a game with one", () => {
    expect(seatTwoFor('person', ['cpu', 'person'])).toBe('person')
    expect(seatTwoFor('nobody', ['cpu', 'person'])).toBe('cpu')
    // CardTastic's real-time games at a computer offer the CPU alone.
    expect(seatTwoFor('person', ['cpu'])).toBe('cpu')
    // The order of a game's choices doesn't matter while it has a CPU.
    expect(seatTwoFor('nobody', ['person', 'cpu'])).toBe('cpu')
  })
})

// A game with seat 2 but no CPU (Labyrinth: Solo or a person). The pack's saved seat 2 starts on the CPU
// on a fresh install (DEFAULT_OPPONENT), which such a game has to read as one of its own choices.
describe('a game with seat 2 but no CPU', () => {
  const NO_CPU: SeatTwo[] = ['nobody', 'person']

  it("reads a saved CPU as the game's first choice, and keeps a choice it offers", () => {
    expect(seatTwoFor('cpu', NO_CPU)).toBe('nobody')
    expect(roundModeFor(seatTwoFor('cpu', NO_CPU))).toBe('solo')
    expect(seatTwoFor('cpu', ['person', 'nobody'])).toBe('person')
    expect(seatTwoFor('cpu', ['person'])).toBe('person')
    expect(seatTwoFor('person', NO_CPU)).toBe('person')
    expect(seatTwoFor('nobody', NO_CPU)).toBe('nobody')
    expect(seatTwoFor('nobody', ['person'])).toBe('person')
  })

  it("plays the game's first choice when no round was committed, never the CPU", async () => {
    const maze = standInGame('maze', { seatTwo: NO_CPU })
    const trial = standInGame('trial', { seatTwo: ['person', 'nobody'] })
    const pack = standInPack([maze, trial])
    const roundFor = async (game: string) => (await renderHook(() => useActiveRound(game, {}), { wrapper: shellWrapper(pack, standInStore(pack)) })).result.current.mode

    expect(await roundFor('maze')).toBe('solo')
    expect(await roundFor('trial')).toBe('twoPlayer')
  })

  it('describes a solo round in its How to Play on a fresh install', async () => {
    const { GuideCards } = jest.requireActual('../components/GuideCards') as typeof import('../components/GuideCards')
    const getSteps = jest.fn(() => [])
    const guide: GameGuide = { version: 1, selectVersionSeen: () => 1, markSeen: () => ({ type: 'test/markSeen' }), selectInput: () => ({}), getSteps }
    const pack = standInPack([standInGame('maze', { seatTwo: NO_CPU, guide })])
    const store = standInStore(pack)
    expect(store.getState().opponent.seatTwo).toBe('cpu')
    const Wrapper = shellWrapper(pack, store)

    await render(
      <Wrapper>
        <GuideCards subject='maze' visible />
      </Wrapper>
    )

    expect(getSteps).toHaveBeenCalledWith({}, expect.objectContaining({ mode: 'solo' }))
  })

  describe('its loadout', () => {
    const useLoadout = jest.fn((_mode: RoundMode) => ({ ...STAND_IN_LOADOUT, cpuDifficulty: undefined }))
    const maze = standInGame('maze', { seatTwo: NO_CPU, useLoadout }) as LoadoutGame
    async function renderMaze() {
      const pack = standInPack([maze])
      const store = standInStore(pack)
      await render(<LoadoutScreen game={maze} />, { wrapper: withPaper(pack, store) })
      return store
    }

    beforeEach(() => useLoadout.mockClear())

    it('opens on Solo on a fresh install, with no CPU in the menu, and Ready starts a solo round', async () => {
      const store = await renderMaze()

      // No CPU to count or set a level for: only the people
      expect(headings()).toEqual(['People'])
      expect(playersMenu()).toMatchObject({ label: '1', section: undefined })
      expect(useLoadout).toHaveBeenLastCalledWith('solo', [1])

      await act(async () => fireEvent.press(screen.getByTestId('ready')))

      expect(store.getState().liveplay.activeRound).toEqual({ game: 'maze', mode: 'solo', settings: STAND_IN_LOADOUT.roundSettings })
      // The pack's saved seat 2 stays the CPU for its other games: only a pick changes it.
      expect(store.getState().opponent.seatTwo).toBe('cpu')
    })

    it('makes the round 2 Player when a player is added, and Solo again when they leave', async () => {
      const store = await renderMaze()

      await pickPeople(2)

      expect(store.getState().opponent.seatTwo).toBe('person')
      expect(useLoadout).toHaveBeenLastCalledWith('twoPlayer', [1, 2])

      await fireEvent.press(screen.getByLabelText('Remove Player 2'))

      expect(store.getState().opponent.seatTwo).toBe('nobody')
      expect(useLoadout).toHaveBeenLastCalledWith('solo', [1])
    })
  })
})

describe('useActiveRound', () => {
  const freecell = standInGame('freecell', { seatTwo: undefined })
  const pong = standInGame('pong')
  const pack = standInPack([freecell, pong])

  const roundFor = async (game: string, store = standInStore(pack)) => (await renderHook(() => useActiveRound(game, { speed: 'normal' }), { wrapper: shellWrapper(pack, store) })).result.current

  it('plays solo in a game with no seat 2 when no round was committed (Home opens it straight away)', async () => {
    expect(await roundFor('freecell')).toEqual({ mode: 'solo', settings: { speed: 'normal' } })
  })

  it('plays the CPU in a game with seats when no round was committed, as before', async () => {
    expect((await roundFor('pong')).mode).toBe('vsCpu')
  })

  it('plays the round the loadout committed', async () => {
    const store = standInStore(pack)
    store.dispatch(liveplayActions.setActiveRound({ game: 'freecell', mode: 'solo', settings: { speed: 'fast' } }))
    expect(await roundFor('freecell', store)).toEqual({ mode: 'solo', settings: { speed: 'fast' } })
  })

  it("hands a party round's seats to a game that takes one, and never to a game that doesn't", async () => {
    const partyPack = standInPack([standInGame('party', { maxPlayers: 4 })])
    const store = standInStore(partyPack)
    store.dispatch(liveplayActions.setActiveRound({ game: 'party', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4] }))

    const { result } = await renderHook(() => useActiveRound('party', { speed: 'slow' }, true), { wrapper: shellWrapper(partyPack, store) })
    expect(result.current).toEqual({ mode: 'party', seats: [1, 2, 3, 4], settings: { speed: 'normal' } })
    const narrow = await renderHook(() => useActiveRound('party', { speed: 'slow' }), { wrapper: shellWrapper(partyPack, store) })
    expect(narrow.result.current.mode).not.toBe('party')
  })
})

describe("a game's How to Play", () => {
  const { GuideCards } = jest.requireActual('../components/GuideCards') as typeof import('../components/GuideCards')

  it('describes a solo round in a game with no seat 2, whatever seat 2 was last set to', async () => {
    const getSteps = jest.fn(() => [])
    const guide: GameGuide = { version: 1, selectVersionSeen: () => 1, markSeen: () => ({ type: 'test/markSeen' }), selectInput: () => ({}), getSteps }
    const pack = standInPack([standInGame('freecell', { seatTwo: undefined, guide })])
    const store = standInStore(pack)
    store.dispatch(opponentActions.setSeatTwo('person'))
    const Wrapper = shellWrapper(pack, store)

    await render(
      <Wrapper>
        <GuideCards subject='freecell' visible />
      </Wrapper>
    )

    expect(getSteps).toHaveBeenCalledWith({}, expect.objectContaining({ mode: 'solo' }))
  })

  it("say which of a party's seats are the CPU's, and nothing of seats in any other round", async () => {
    const getSteps = jest.fn((_input: object, _context: GameGuideContext) => [])
    const guide: GameGuide = { version: 1, selectVersionSeen: () => 1, markSeen: () => ({ type: 'test/markSeen' }), selectInput: () => ({}), getSteps }
    const pack = standInPack([standInGame('party', { maxPlayers: 4, partyCpus: true, guide })])
    const store = standInStore(pack)
    store.dispatch(opponentActions.setSeatTwo('person'))
    store.dispatch(partyActions.setPlayers(2))
    store.dispatch(partyActions.setCpusTogether(1))
    const Wrapper = shellWrapper(pack, store)

    await render(
      <Wrapper>
        <GuideCards subject='party' visible />
      </Wrapper>
    )
    expect(getSteps.mock.lastCall![1]).toEqual({ touch: expect.any(Boolean), mode: 'party', partySeats: [1, 2, 3], cpuSeats: [3] })

    await act(async () => store.dispatch(partyActions.setCpusTogether(0)))
    expect(getSteps.mock.lastCall![1]).toEqual({ touch: expect.any(Boolean), mode: 'twoPlayer' })
  })
})

describe('the loadout', () => {
  async function renderLoadout(game: LoadoutGame) {
    const pack = standInPack([game])
    const store = standInStore(pack)
    await render(<LoadoutScreen game={game} />, { wrapper: withPaper(pack, store) })
    return store
  }

  it('has no Players button in a game with no seat 2, and Ready starts a solo round', async () => {
    const game = standInGame('freecell', { seatTwo: undefined, useLoadout: () => ({ ...STAND_IN_LOADOUT, cpuDifficulty: undefined }) }) as LoadoutGame
    const store = await renderLoadout(game)

    expect(screen.getByTestId('seat-1')).toBeTruthy()
    expect(screen.queryByTestId('players-button')).toBeNull()

    await act(async () => fireEvent.press(screen.getByTestId('ready')))

    expect(store.getState().liveplay.activeRound).toEqual({ game: 'freecell', mode: 'solo', settings: STAND_IN_LOADOUT.roundSettings })
    expect(router.push).toHaveBeenCalledWith({ pathname: '/play/[game]', params: { game: 'freecell' } })
  })

  it('offers people and the CPU level in a game for two with a CPU, the CPU always there for one person', async () => {
    await renderLoadout(standInGame('pong') as LoadoutGame)

    // One CPU at least, with nobody else: no count of them to pick, only the people and the level
    expect(screen.getByTestId('shell-players')).toBeTruthy()
    expect(headings()).toEqual(['People'])
    expect(playersMenu().section?.heading).toBe('Level')
  })

  it("has only the people in the Players button when the game's CPU has no levels and there's only one", async () => {
    const game = standInGame('war', { seatTwo: ['cpu', 'person'], useLoadout: () => ({ ...STAND_IN_LOADOUT, cpuDifficulty: undefined }) }) as LoadoutGame
    await renderLoadout(game)

    expect(headings()).toEqual(['People'])
    expect(playersMenu()).toMatchObject({ label: '1 + 1 CPU', section: undefined })
  })

  // The button follows the game's options in the list, so a menu of theirs opening down over it has to draw over it,
  // where it used to draw under it and lose its rows' presses to it (CardTastic's Player 3 pill, Jay 2026-12-12).
  // Only the open menu's own row is lifted by the game; zIndex orders siblings, so the button steps under them.
  it("steps under the game's options while one of their menus is open, and over them while its own is", async () => {
    const { Pressable: RNPressable } = require('react-native')
    const options = ({ host }: { host: { toggle: (id: string) => void } }) => <RNPressable testID='open-rules' onPress={() => host.toggle('rules')} />
    const game = standInGame('eights', { useLoadout: () => ({ ...STAND_IN_LOADOUT, options, optionIds: ['rules'] }) }) as LoadoutGame
    await renderLoadout(game)
    const zIndex = () => StyleSheet.flatten(screen.getByTestId('players-button').props.style).zIndex ?? 0

    expect(zIndex()).toBe(0)

    await act(async () => fireEvent.press(screen.getByTestId('open-rules')))
    expect(zIndex()).toBeLessThan(0)

    await act(async () => fireEvent.press(screen.getByTestId('open-rules')))
    expect(zIndex()).toBe(0)

    await act(async () => mockSegmentedPicker.mock.lastCall![0].host.toggle(mockSegmentedPicker.mock.lastCall![0].id))
    expect(zIndex()).toBeGreaterThan(0)
  })
})
