import { FeedbackPressProvider } from '@rific/feedback-press'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import * as RNPaper from 'react-native-paper'
import type { UnknownAction } from 'redux'

import type { PlayersButtonProps } from '../components/PlayersButton'
import { opponentActions } from '../redux/opponentSlice'
import { partyActions } from '../redux/partySlice'
import { seatColorsActions } from '../redux/seatColorsSlice'
import { type LoadoutGame, LoadoutScreen } from '../screens/LoadoutScreen'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { PlayerCount, SeatTwo } from '../types'

// How the loadout seats its panels (@tastic/core 0.15's window-shape rule): 2 Player face to face in
// any window unless the game seats players side by side at a computer (sideBySideAtComputer) or in a
// wide window (sideBySideWhenWide), and one person's row following the window. The real
// LoadoutScreen; the window, the platform and core's touch-first reading are stand-ins,
// useDualZoneLayout records the window shape it's handed (and can be made to lag, as the real one does
// for a fade), and DualZoneLayout records the layout it's asked to draw.

const PORTRAIT = { width: 402, height: 874 }
const LANDSCAPE = { width: 1376, height: 1032 }
let mockWindow = PORTRAIT
let mockTouchPrimary = true
const mockDualZone = jest.fn()
const mockDualZoneLayout = jest.fn()
// Whether useDualZoneLayout keeps handing back the first layout it was given, as the real one does until its fade is
// over, and that first layout.
let mockLagging = false
let mockLaggingLayout: object | null = null
const mockFourZoneLayout = jest.fn()
const mockPlayersButton = jest.fn()
const mockSelectProfile = jest.fn()
const mockLastSelected: Record<number, string | null> = { 1: null, 2: null }
const mockPlayerPanels = jest.fn()
const mockReadyButtons = jest.fn()

type FourZoneProps = { playerCount: 3 | 4; p1: ReactNode; p2: ReactNode; p3: ReactNode; p4?: ReactNode; shared?: ReactNode; rotateFarPlayers?: boolean }

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => ({ ...mockWindow, scale: 2, fontScale: 1 }) }))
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
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [], lastSelected: mockLastSelected, selectProfile: mockSelectProfile }) }))
jest.mock('../hooks/useSeatColors', () => ({ useSeatColors: () => ({ p1Color: '#2196f3', p2Color: '#f44336', handleP1ColorChange: jest.fn(), handleP2ColorChange: jest.fn() }) }))
// Remove, standing in for the row at the end of the seat's own menu (PlayerSetupPanel hands `onRemove` and
// `removeLabel` to @tastic/profile's picker, whose tests press the row itself).
jest.mock('../components/PlayerSetupPanel', () => ({
  PlayerSetupPanel: (props: { onRemove?: () => void; removeLabel?: string }) => {
    mockPlayerPanels(props)
    const { Pressable: Press } = require('react-native')
    return props.onRemove ? <Press accessibilityLabel={props.removeLabel} onPress={props.onRemove} /> : null
  }
}))
jest.mock('@tastic/hud/lobby', () => ({
  ...jest.requireActual('@tastic/hud/lobby'),
  ReadyButton: (props: Record<string, unknown>) => {
    mockReadyButtons(props)
    return null
  }
}))
jest.mock('@tastic/hud/chrome', () => ({ ...jest.requireActual('@tastic/hud/chrome'), CornerActionButtons: () => null }))
jest.mock('@tastic/split-screen', () => ({
  ...jest.requireActual('@tastic/split-screen'),
  useDualZoneLayout: (orientationMode: string, p1OnRight: boolean, resolved: boolean, upsideDown: boolean) => {
    mockDualZone({ orientationMode, p1OnRight, resolved, upsideDown })
    const layout = { orientationMode, p1OnRight, upsideDown }
    return { panelLayout: mockLagging ? (mockLaggingLayout ??= layout) : layout, panelFadeStyle: {} }
  },
  DualZoneLayout: (props: { p1: ReactNode; p2: ReactNode; shared?: ReactNode }) => {
    mockDualZoneLayout(props)
    return (
      <>
        {props.p1}
        {props.p2}
        {props.shared}
      </>
    )
  },
  FourZoneLayout: (props: FourZoneProps) => {
    mockFourZoneLayout(props)
    return (
      <>
        {props.p1}
        {props.p2}
        {props.p3}
        {props.p4}
        {props.shared}
      </>
    )
  }
}))
jest.mock('../components/PlayersButton', () => ({
  ...jest.requireActual('../components/PlayersButton'),
  PlayersButton: (props: Record<string, unknown>) => {
    mockPlayersButton(props)
    return null
  }
}))
jest.mock('@rific/core', () => ({ ...jest.requireActual('@rific/core'), useIsTouchPrimaryDevice: () => mockTouchPrimary }))

async function renderLoadout(game: LoadoutGame, seatTwo: SeatTwo, window: typeof PORTRAIT) {
  mockWindow = window
  mockDualZone.mockClear()
  mockDualZoneLayout.mockClear()
  const pack = standInPack([game])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo(seatTwo))
  await render(<LoadoutScreen game={game} />, { wrapper: withPaper(pack, store) })
  return store
}

// The layout 2 Player's halves are drawn in, or, with one person, the window's shape their row follows.
async function seatModeFor(game: LoadoutGame, seatTwo: SeatTwo, window: typeof PORTRAIT) {
  await renderLoadout(game, seatTwo, window)
  return mockDualZoneLayout.mock.lastCall?.[0].panelLayout ?? mockDualZone.mock.lastCall![0]
}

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

const flatStyle = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)
// The Ready buttons of the last render, player 1's first: each person after player 1 has their own beside their seat button.
const readyButtons = (people: number) => mockReadyButtons.mock.calls.slice(-people).map(([props]) => props as { color: string; onToggleReady: () => void })
const players = () => mockPlayersButton.mock.lastCall![0] as PlayersButtonProps
// What the Players button counts: its people, and its CPUs where the game has them.
const seating = () => ({ people: players().people, cpus: players().cpus?.count, riders: players().cpus?.riders, onCpusChange: players().cpus!.onChange })
// A new count of people, as the Players button hands it over.
const seatPeople = (count: number) => act(async () => players().onPeopleChange(count))

// A view's layout landing, as it does once it's drawn.
async function layOut(testID: string, width: number) {
  await fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 44 } } })
}

const partyGame = standInGame('party', { maxPlayers: 4, seatTwo: ['cpu', 'person'] }) as LoadoutGame

async function partyLoadoutFor(window: typeof PORTRAIT, players: 1 | PlayerCount, cpus = 0, game: LoadoutGame = partyGame) {
  mockWindow = window
  mockFourZoneLayout.mockClear()
  mockPlayersButton.mockClear()
  mockPlayerPanels.mockClear()
  mockReadyButtons.mockClear()
  mockDualZone.mockClear()
  const pack = standInPack([game])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo(players === 1 ? 'cpu' : 'person'))
  if (players > 1) store.dispatch(partyActions.setPlayers(players as PlayerCount))
  store.dispatch(players === 1 ? partyActions.setCpusAlone(cpus) : partyActions.setCpusTogether(cpus))
  await render(<LoadoutScreen game={game} />, { wrapper: withPaper(pack, store) })
  return store
}

describe("the loadout's seats", () => {
  const faceToFaceGame = standInGame('tag') as LoadoutGame
  const sideBySideGame = standInGame('snake', { sideBySideWhenWide: true }) as LoadoutGame

  const atComputerGame = standInGame('lightcycles', { sideBySideAtComputer: true }) as LoadoutGame

  afterEach(() => {
    mockWindow = PORTRAIT
    mockTouchPrimary = true
    mockLagging = false
    mockLaggingLayout = null
    for (const seat of Object.keys(mockLastSelected)) delete mockLastSelected[Number(seat)]
    Object.assign(mockLastSelected, { 1: null, 2: null })
    jest.restoreAllMocks()
  })

  const onWeb = (touchPrimary: boolean) => {
    jest.replaceProperty(Platform, 'OS', 'web')
    mockTouchPrimary = touchPrimary
  }

  it('sits two players side by side at a computer, in a tall window too, where the game asks', async () => {
    onWeb(false)
    expect(await seatModeFor(atComputerGame, 'person', PORTRAIT)).toEqual({ orientationMode: 'sideBySide', p1OnRight: false, upsideDown: false })
    expect((await seatModeFor(atComputerGame, 'person', LANDSCAPE)).orientationMode).toBe('sideBySide')
    // A game that doesn't ask keeps its own rule at a computer.
    expect((await seatModeFor(faceToFaceGame, 'person', LANDSCAPE)).orientationMode).toBe('faceToFace')
    expect((await seatModeFor(sideBySideGame, 'person', PORTRAIT)).orientationMode).toBe('faceToFace')
  })

  it('keeps them face to face on a touch screen, in its browser or on the device, in any window', async () => {
    onWeb(true)
    expect((await seatModeFor(atComputerGame, 'person', LANDSCAPE)).orientationMode).toBe('faceToFace')

    jest.restoreAllMocks()
    mockTouchPrimary = true
    expect((await seatModeFor(atComputerGame, 'person', LANDSCAPE)).orientationMode).toBe('faceToFace')
    expect((await seatModeFor(atComputerGame, 'person', PORTRAIT)).orientationMode).toBe('faceToFace')
  })

  it('sits two players face to face in a portrait window, whichever the game', async () => {
    expect((await seatModeFor(faceToFaceGame, 'person', PORTRAIT)).orientationMode).toBe('faceToFace')
    expect((await seatModeFor(sideBySideGame, 'person', PORTRAIT)).orientationMode).toBe('faceToFace')
  })

  it('keeps two players face to face in a wide window unless the game seats them side by side there', async () => {
    expect((await seatModeFor(faceToFaceGame, 'person', LANDSCAPE)).orientationMode).toBe('faceToFace')
    expect(await seatModeFor(sideBySideGame, 'person', LANDSCAPE)).toEqual({ orientationMode: 'sideBySide', p1OnRight: false, upsideDown: false })
  })

  it("follows the window with one person, whatever the game's two-player seating", async () => {
    expect((await seatModeFor(faceToFaceGame, 'cpu', LANDSCAPE)).orientationMode).toBe('sideBySide')
    expect((await seatModeFor(faceToFaceGame, 'cpu', PORTRAIT)).orientationMode).toBe('faceToFace')
  })

  // The layout hook lags a fade behind what it's handed, for a window changing shape. Handed the seating, it
  // showed 2 Player at a computer face to face for a moment before side by side.
  it('lands on the new seating at once when someone joins or leaves, the layout hook only ever handed the window', async () => {
    onWeb(false)
    mockLagging = true
    const store = await renderLoadout(atComputerGame, 'cpu', PORTRAIT)

    await act(() => store.dispatch(opponentActions.setSeatTwo('person')))
    expect(mockDualZoneLayout.mock.calls.map(([props]) => props.panelLayout.orientationMode)).toEqual(expect.arrayContaining(['sideBySide']))
    expect(mockDualZoneLayout.mock.calls.every(([props]) => props.panelLayout.orientationMode === 'sideBySide')).toBe(true)

    await act(() => store.dispatch(opponentActions.setSeatTwo('cpu')))
    expect(mockDualZone.mock.calls.every(([args]) => args.orientationMode === 'faceToFace')).toBe(true)
  })

  it("fades 2 Player's halves across a change of window only where their seating follows the window", async () => {
    await seatModeFor(sideBySideGame, 'person', LANDSCAPE)
    expect(mockDualZoneLayout.mock.lastCall![0].panelFadeStyle).toEqual({})
    await seatModeFor(faceToFaceGame, 'person', LANDSCAPE)
    expect(mockDualZoneLayout.mock.lastCall![0].panelFadeStyle).toBeUndefined()

    onWeb(false)
    await seatModeFor(atComputerGame, 'person', LANDSCAPE)
    expect(mockDualZoneLayout.mock.lastCall![0].panelFadeStyle).toBeUndefined()
  })

  // DualZoneLayout keeps the halves a fixed 180pt apart: in a 594pt window at a computer player 1's buttons
  // and Ready ran off the left edge, player 2's off the right.
  it("lets player 1's half narrow side by side, and nowhere else", async () => {
    onWeb(false)
    await renderLoadout(atComputerGame, 'person', PORTRAIT)
    expect(flatStyle('seat-one').maxWidth).toEqual(expect.any(Number))
    expect(flatStyle('seat-one-buttons').maxWidth).toBe('100%')

    // Face to face the half is the screen's width, a few points in from each side, and doesn't narrow.
    jest.restoreAllMocks()
    mockTouchPrimary = true
    await renderLoadout(atComputerGame, 'person', PORTRAIT)
    expect(flatStyle('seat-one').flexShrink).toBeUndefined()
    expect(flatStyle('seat-one').maxWidth).toBe(PORTRAIT.width - 16)

    await renderLoadout(atComputerGame, 'cpu', LANDSCAPE)
    expect(flatStyle('seat-one').flexShrink).toBeUndefined()
    expect(flatStyle('seat-one').maxWidth).toBeUndefined()
    expect(flatStyle('seat-one-buttons').maxWidth).toBeUndefined()
  })

  // Then, in a 469pt window, a party's longer label ("P2 + 1 CPU") pushed both halves off screen again: the half
  // couldn't narrow past its widest button until it had a width of its own.
  it("gives player 1's half side by side what the window leaves it", async () => {
    const NARROW = { width: 469, height: 806 }
    onWeb(false)
    await renderLoadout(atComputerGame, 'person', NARROW)
    // Before player 2's half has been measured: half of what the 180pt gap leaves inside the loadout's padding.
    const p2Guess = (469 - 32 - 180) / 2
    expect(flatStyle('seat-one').maxWidth).toBe(469 - 32 - 180 - p2Guess)
    expect(flatStyle('seat-one-buttons').maxWidth).toBe('100%')
    await layOut('seat-two', 150)
    expect(flatStyle('seat-one').maxWidth).toBe(469 - 32 - 180 - 150)

    // One person: no cap.
    await renderLoadout(atComputerGame, 'cpu', NARROW)
    expect(flatStyle('seat-one').maxWidth).toBeUndefined()
    expect(screen.queryByTestId('seat-two')).toBeNull()
  })

  // Jay, 2026-12-11: under about 466pt wide player 1's seat button ran off the window's left edge, and a phone held
  // sideways, 568x320, ran their Ready off the bottom. The halves come closer, then out toward the window's edges,
  // and only once they're as close as they come is player 1's seat button cut short.
  it("brings the halves closer where player 1's seat button wouldn't fit", async () => {
    const gap = () => mockDualZoneLayout.mock.lastCall![0].sideBySideGap
    const measure = async () => {
      await layOut('seat-two', 139)
      await layOut('seat-one-seat', 139)
    }
    onWeb(false)

    await renderLoadout(atComputerGame, 'person', { width: 568, height: 320 })
    await measure()
    expect(gap()).toBe(180)

    await renderLoadout(atComputerGame, 'person', { width: 400, height: 760 })
    await measure()
    expect(gap()).toBe(89)
    expect(flatStyle('seat-one').maxWidth).toBe(400 - 32 - 89 - 139)
    expect(flatStyle('seat-one-seat')?.flexShrink).toBeUndefined()

    // 320 wide: out to 4pt from the window's edges
    await renderLoadout(atComputerGame, 'person', { width: 320, height: 700 })
    await measure()
    expect(gap()).toBe(33)
    expect(flatStyle('seat-one').maxWidth).toBe(320 - 8 - 33 - 139)

    // 300 wide: 24pt apart, the seat button's label cut short
    await renderLoadout(atComputerGame, 'person', { width: 300, height: 700 })
    await measure()
    expect(gap()).toBe(24)
    expect(flatStyle('seat-one-seat').flexShrink).toBe(1)
  })

  // Jay, 2026-12-12: each player's controls beside their seat button ("Yes, both"). Player 1's row is both, so the halves
  // come closer for it; past the least gap each half takes half of what's left, and both players' seat buttons give way.
  it("brings the halves closer for player 1's controls beside their seat button, then shares the room out alike", async () => {
    const withControls = standInGame('lightcycles', { sideBySideAtComputer: true, useLoadout: () => ({ roundSettings: {}, options: () => null, optionIds: [], randomize: jest.fn(), reset: jest.fn(), seatControl: (seat: number) => <View testID={`control-${seat}`} /> }) }) as LoadoutGame
    const gap = () => mockDualZoneLayout.mock.lastCall![0].sideBySideGap
    const measure = async () => {
      await layOut('seat-two', 186)
      await layOut('seat-one-seat', 130)
      await layOut('seat-one-control', 44)
    }
    onWeb(false)

    // 483 wide: player 1's row is 130 + 12 + 44, so 483 - 32 - 186 - 186, a point short
    await renderLoadout(withControls, 'person', { width: 483, height: 806 })
    await measure()
    expect(screen.getByTestId('seat-one-buttons')).toContainElement(screen.getByTestId('seat-one-control'))
    expect(gap()).toBe(78)
    expect(flatStyle('seat-one').maxWidth).toBe(483 - 32 - 78 - 186)

    // 400 wide: no room for both rows even 4pt from the edges, so each half takes half of 400 - 8 - 24
    await renderLoadout(withControls, 'person', { width: 400, height: 806 })
    await measure()
    expect(gap()).toBe(24)
    expect(flatStyle('seat-one').maxWidth).toBe(184)
    expect(flatStyle('seat-two').maxWidth).toBe(184)
    expect(flatStyle('seat-one-seat').flexShrink).toBe(1)
    expect(flatStyle('seat-2-button').flexShrink).toBe(1)
    // Player 2's half measured narrower once its row wraps changes nothing: its width on one line stands
    await layOut('seat-two', 130)
    expect(gap()).toBe(24)
    expect(flatStyle('seat-two').maxWidth).toBe(184)
  })

  it('uses the four-quarter layout for an opted-in four-player game when the window is large enough', async () => {
    await partyLoadoutFor({ width: 900, height: 900 }, 4)

    expect(mockFourZoneLayout).toHaveBeenCalledWith(expect.objectContaining({ playerCount: 4, p4: expect.anything(), rotateFarPlayers: true }))
    // People 1 to the game's most, every one there to pick
    expect(players()).toMatchObject({ people: 4, mostPeople: 4, fitPeople: 4, note: undefined })
  })

  it('seats a saved 4 Players as two where there is no room for more, 3 and 4 off in the Players button there', async () => {
    await partyLoadoutFor({ width: 699, height: 900 }, 4)

    expect(mockFourZoneLayout).not.toHaveBeenCalled()
    expect(mockPlayerPanels.mock.calls.map(([props]) => (props as { idPrefix: string }).idPrefix)).not.toContain('p3')
    expect(players()).toMatchObject({ people: 2, mostPeople: 4, fitPeople: 2, note: '3 or 4 need a bigger screen' })
  })

  it('gives three people a quarter each on the near side and seat 2 the whole far side', async () => {
    await partyLoadoutFor({ width: 900, height: 900 }, 3)

    const layout = mockFourZoneLayout.mock.lastCall![0]
    expect(layout.playerCount).toBe(3)
    expect(layout.p4).toBeUndefined()
    const captions = mockPlayerPanels.mock.calls.map(([props]) => (props as { caption: string }).caption)
    expect(new Set(captions)).toEqual(new Set(['Player 1', 'Player 2', 'Player 3']))
  })

  it('marks every other seat taken in each menu', async () => {
    await partyLoadoutFor({ width: 900, height: 900 }, 4)

    const panels = mockPlayerPanels.mock.calls.map(([props]) => props as { caption: string; color: string; takenColors: string[] })
    const colorOf = (seat: number) => panels.findLast((panel) => panel.caption === `Player ${seat}`)!.color
    for (const seat of [1, 2, 3, 4]) expect(panels.findLast((panel) => panel.caption === `Player ${seat}`)!.takenColors).toEqual([1, 2, 3, 4].filter((other) => other !== seat).map(colorOf))
    expect(new Set([1, 2, 3, 4].map(colorOf)).size).toBe(4)
  })

  // The loadout stays mounted, everyone still Ready, under the match it started. A window crossing the party size makes
  // the seating anew with the same seats, which pushed a second match over the one being played (found in Mancala, 2026-12-27).
  it('starts one match, whatever the window does under it, and another once everyone is Ready again', async () => {
    const push = jest.requireMock('expo-router').router.push as jest.Mock
    push.mockClear()
    await renderLoadout(faceToFaceGame, 'person', PORTRAIT)
    const bothPress = async () => {
      await act(async () => readyButtons(2)[0].onToggleReady())
      await act(async () => readyButtons(2)[1].onToggleReady())
    }
    await bothPress()
    expect(push).toHaveBeenCalledTimes(1)

    for (const window of [LANDSCAPE, PORTRAIT]) {
      mockWindow = window
      await screen.rerender(<LoadoutScreen game={faceToFaceGame} />)
    }
    expect(push).toHaveBeenCalledTimes(1)

    // Both take it back, as coming back from the match does for them, and press it again
    await bothPress()
    expect(push).toHaveBeenCalledTimes(1)
    await bothPress()
    expect(push).toHaveBeenCalledTimes(2)
  })

  it('does not start a round for two when the window takes the room away from a party with both of them ready', async () => {
    const store = await partyLoadoutFor({ width: 900, height: 900 }, 4)
    await act(async () => {
      const [first, second] = readyButtons(4)
      first.onToggleReady()
      second.onToggleReady()
    })
    expect(store.getState().liveplay.activeRound).toBeNull()

    mockWindow = { width: 500, height: 900 }
    await act(async () => screen.rerender(<LoadoutScreen game={partyGame} />))

    expect(mockDualZone).toHaveBeenCalled()
    expect(store.getState().liveplay.activeRound).toBeNull()
  })

  describe("with CPUs in it (a game's partyCpus)", () => {
    const useLoadout: LoadoutGame['useLoadout'] = () => ({ roundSettings: { speed: 'normal' }, options: () => null, optionIds: [], randomize: jest.fn(), reset: jest.fn(), seatControl: () => undefined, cpuDifficulty: { value: 'easy', options: [], onChange: jest.fn() } })
    const cpuGame = standInGame('party', { maxPlayers: 4, partyCpus: true, seatTwo: ['cpu', 'person'], useLoadout }) as LoadoutGame
    const seatsShown = () => [...new Set(mockPlayerPanels.mock.calls.map(([props]) => (props as { idPrefix: string }).idPrefix))]
    const ready = () =>
      act(async () => {
        for (const button of readyButtons(seatsShown().length)) button.onToggleReady()
      })

    it('gives one person the loadout against the CPU, however many there are, on a phone too', async () => {
      const store = await partyLoadoutFor(PORTRAIT, 1, 3, cpuGame)
      expect(mockFourZoneLayout).not.toHaveBeenCalled()
      expect(seatsShown()).toEqual(['p1'])
      expect(seating()).toMatchObject({ people: 1, cpus: 3, riders: 4 })
      await ready()
      expect(store.getState().liveplay.activeRound).toEqual({ game: 'party', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4], cpuSeats: [2, 3, 4] })
    })

    it('gives two people their halves beside two CPUs, on a phone too', async () => {
      const store = await partyLoadoutFor(PORTRAIT, 2, 2, cpuGame)
      expect(mockFourZoneLayout).not.toHaveBeenCalled()
      expect(seatsShown()).toEqual(['p1', 'p2'])
      expect(seating()).toMatchObject({ people: 2, cpus: 2, riders: 4 })
      await ready()
      expect(store.getState().liveplay.activeRound).toEqual({ game: 'party', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4], cpuSeats: [3, 4] })
    })

    it('gives three people their parts of a tablet, and the CPU the seat left', async () => {
      await partyLoadoutFor({ width: 900, height: 900 }, 3, 2, cpuGame)
      expect(mockFourZoneLayout.mock.lastCall![0].playerCount).toBe(3)
      expect(seatsShown()).toEqual(['p1', 'p2', 'p3'])
      expect(seating()).toMatchObject({ people: 3, cpus: 1 })
    })

    it('counts CPUs apart for one person and for more, and adds a person a press at a time', async () => {
      const store = await partyLoadoutFor({ width: 900, height: 900 }, 1, 1, cpuGame)
      await act(async () => seating().onCpusChange(2))
      expect(store.getState()).toMatchObject({ opponent: { seatTwo: 'cpu' }, party: { cpusAlone: 2, cpusTogether: 0 } })
      await seatPeople(2)
      expect(store.getState()).toMatchObject({ opponent: { seatTwo: 'person' }, party: { players: 2, cpusAlone: 2 } })
      await act(async () => seating().onCpusChange(1))
      await seatPeople(3)
      expect(store.getState()).toMatchObject({ opponent: { seatTwo: 'person' }, party: { players: 3, cpusAlone: 2, cpusTogether: 1 } })
      await act(async () => seating().onCpusChange(0))
      expect(store.getState().party).toEqual({ players: 3, cpusAlone: 2, cpusTogether: 0 })
    })

    it('gives player 1 Remove in their menu only once someone else is seated', async () => {
      await partyLoadoutFor(PORTRAIT, 1, 1, cpuGame)
      expect(screen.queryByLabelText('Remove Player 1')).toBeNull()
      await seatPeople(2)
      expect(screen.getByLabelText('Remove Player 1')).toBeTruthy()
    })

    it('moves everyone up a seat when player 1 leaves, with their profiles and colors', async () => {
      Object.assign(mockLastSelected, { 1: 'ann', 2: 'bo', 3: null })
      const store = await partyLoadoutFor({ width: 900, height: 900 }, 3, 1, cpuGame)
      await act(async () => {
        store.dispatch(seatColorsActions.setLastGuestColor({ seat: 3, color: '#00aa00' }) as unknown as UnknownAction)
      })
      mockSelectProfile.mockClear()
      await fireEvent.press(screen.getByLabelText('Remove Player 1'))
      expect(store.getState().party!.players).toBe(2)
      // Each step moves the next person up (the real select swaps, so the leaver ends up last)
      expect(mockSelectProfile.mock.calls).toEqual([
        [1, 'bo'],
        [2, null],
        [3, 'ann']
      ])
      expect(store.getState().seatColors.lastGuestColor[2]).toBe('#00aa00')
    })

    it('makes player 2 player 1 when player 1 of two leaves, and seat 2 the CPU again', async () => {
      Object.assign(mockLastSelected, { 1: null, 2: 'bo' })
      const store = await partyLoadoutFor(PORTRAIT, 2, 0, cpuGame)
      await act(async () => {
        store.dispatch(seatColorsActions.setLastGuestColor({ seat: 1, color: '#aa0000' }) as unknown as UnknownAction)
        store.dispatch(seatColorsActions.setLastGuestColor({ seat: 2, color: '#00aa00' }) as unknown as UnknownAction)
      })
      mockSelectProfile.mockClear()
      await fireEvent.press(screen.getByLabelText('Remove Player 1'))
      expect(store.getState().opponent.seatTwo).toBe('cpu')
      expect(mockSelectProfile.mock.calls).toEqual([
        [1, 'bo'],
        [2, null]
      ])
      expect(store.getState().seatColors.lastGuestColor).toMatchObject({ 1: '#00aa00', 2: '#aa0000' })
    })

    it("has no color of the CPU's to pick or keep off, where it's worked out", async () => {
      const panel = () => mockPlayerPanels.mock.lastCall![0] as { takenColor?: string }
      await partyLoadoutFor(PORTRAIT, 1, 1, cpuGame)
      expect(panel().takenColor).toBeUndefined()
      await partyLoadoutFor(PORTRAIT, 1, 1)
      expect(panel().takenColor).toBe('#f44336')
    })

    it("still keeps two people off each other's, with CPUs beside them", async () => {
      await partyLoadoutFor(PORTRAIT, 2, 2, cpuGame)
      expect(mockPlayerPanels.mock.calls.slice(-2).map(([props]) => (props as { takenColor?: string }).takenColor)).toEqual(expect.arrayContaining(['#f44336', '#2196f3']))
    })

    it('plays one for two in a game that takes none, and keeps no count of them', async () => {
      const plain = standInGame('party', { maxPlayers: 4, seatTwo: ['cpu', 'person'], useLoadout }) as LoadoutGame
      const store = await partyLoadoutFor(PORTRAIT, 2, 2, plain)
      // No CPU to count with two people in it
      expect(players().people).toBe(2)
      expect(players().cpus).toMatchObject({ count: 0 })
      expect(store.getState().party!.cpusTogether).toBe(2)
      await ready()
      expect(store.getState().liveplay.activeRound).toMatchObject({ mode: 'twoPlayer' })
    })
  })

  it('does not commit a four-player round until all four seats are ready', async () => {
    const store = await partyLoadoutFor({ width: 900, height: 900 }, 4)
    expect(store.getState().liveplay.activeRound).toBeNull()

    const [p1Ready, ...others] = readyButtons(4)
    expect(others.map(({ color }) => color)).not.toContain(p1Ready.color)
    await act(async () => {
      others[0].onToggleReady()
      others[1].onToggleReady()
    })
    expect(store.getState().liveplay.activeRound).toBeNull()
    await act(async () => {
      others[2].onToggleReady()
      p1Ready.onToggleReady()
    })

    expect(store.getState().liveplay.activeRound).toEqual({ game: 'party', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4] })
  })
})

// A game passed around (GameDefinition.passedAround: Jay, 2026-12-12, "Yes, move them", CardTastic's Crazy Eights and
// Four Crowns): people take turns with the device, so its setup page stays one person's, every person's seat button in
// player 1's row and one Ready, people and CPUs up to four on any screen.
describe('a game passed around', () => {
  const passedGame = standInGame('eights', { maxPlayers: 4, partyCpus: true, seatTwo: ['cpu', 'person'], passedAround: true }) as LoadoutGame
  const captions = () => [...new Set(mockPlayerPanels.mock.calls.map(([props]) => (props as { caption: string }).caption))]

  beforeEach(() => {
    mockDualZoneLayout.mockClear()
  })

  afterEach(() => {
    mockWindow = PORTRAIT
  })

  it('seats three people and a CPU on a phone, every seat button in one row, never in quarters or halves', async () => {
    await partyLoadoutFor(PORTRAIT, 3, 1, passedGame)

    expect(mockFourZoneLayout).not.toHaveBeenCalled()
    expect(mockDualZoneLayout).not.toHaveBeenCalled()
    expect(captions()).toEqual(['Player 1', 'Player 2', 'Player 3'])
    const row = screen.getByTestId('seat-one-buttons')
    for (const seat of [2, 3]) expect(row).toContainElement(screen.getByTestId(`seat-${seat}-button`))
    // The true count, every person on: no bigger screen needed
    expect(players()).toMatchObject({ people: 3, mostPeople: 4, fitPeople: 4, note: undefined })
    expect(seating()).toMatchObject({ people: 3, cpus: 1, riders: 4 })
  })

  it("marks every other person's color and profile taken, and each menu ends in Remove", async () => {
    mockLastSelected[3] = 'carol'
    await partyLoadoutFor(PORTRAIT, 3, 0, passedGame)

    const panels = mockPlayerPanels.mock.calls.map(([props]) => props as { caption: string; color: string; takenColors?: string[]; takenProfileIds?: string[]; removeLabel?: string })
    const last = (seat: number) => panels.findLast((panel) => panel.caption === `Player ${seat}`)!
    for (const seat of [1, 2, 3]) {
      expect(last(seat).takenColors).toEqual([1, 2, 3].filter((other) => other !== seat).map((other) => last(other).color))
      expect(last(seat).removeLabel).toBe(`Remove Player ${seat}`)
    }
    expect(last(1).takenProfileIds).toEqual(['carol'])
    expect(last(3).takenProfileIds).toEqual([])
  })

  it("starts the round from player 1's one Ready, with the people's seats and the CPU's", async () => {
    const store = await partyLoadoutFor(PORTRAIT, 3, 1, passedGame)

    // One Ready for everyone
    expect(new Set(mockReadyButtons.mock.calls.map(([props]) => (props as { color: string }).color)).size).toBe(1)
    await act(async () => readyButtons(1)[0].onToggleReady())

    expect(store.getState().liveplay.activeRound).toEqual({ game: 'eights', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4], cpuSeats: [4] })
  })

  it('keeps two people on one page too, where 2 Player would split the screen', async () => {
    await partyLoadoutFor(PORTRAIT, 2, 0, passedGame)

    expect(mockDualZoneLayout).not.toHaveBeenCalled()
    expect(captions()).toEqual(['Player 1', 'Player 2'])
    expect(screen.getByTestId('seat-one-buttons')).toContainElement(screen.getByTestId('seat-2-button'))
  })

  it('takes a person away from the end with Remove in their menu, the CPU keeping its seat', async () => {
    const store = await partyLoadoutFor(PORTRAIT, 3, 1, passedGame)

    await act(async () => fireEvent.press(screen.getByLabelText('Remove Player 3')))

    expect(store.getState().party!.players).toBe(2)
    expect(seating()).toMatchObject({ people: 2, cpus: 1 })
  })
})

// A game whose people need a touch screen (GameDefinition.peopleNeedTouch: Jay, 2026-12-12, "Yes, dim it", CardTastic's
// RatSlap, Slapjack and Speed): at a computer seat 2 is the CPU's, and PEOPLE keeps 2 faded, saying why.
describe('a game whose people need a touch screen', () => {
  const slapGame = standInGame('slap', { seatTwo: ['cpu', 'person'], peopleNeedTouch: true }) as LoadoutGame

  afterEach(() => {
    mockTouchPrimary = true
    jest.restoreAllMocks()
  })

  it('offers 2 faded at a computer, saying why, and plays a saved 2 Player against the CPU', async () => {
    jest.replaceProperty(Platform, 'OS', 'web')
    mockTouchPrimary = false
    const store = await renderLoadout(slapGame, 'person', LANDSCAPE)

    expect(players()).toMatchObject({ people: 1, mostPeople: 2, fitPeople: 1, note: '2 need a touch screen' })
    expect(players().cpus?.choices).toEqual(['cpu'])
    await act(async () => readyButtons(1)[0].onToggleReady())
    expect(store.getState().liveplay.activeRound).toMatchObject({ mode: 'vsCpu' })
  })

  it('offers 2 Player on a touch screen, in its browser or on the device', async () => {
    jest.replaceProperty(Platform, 'OS', 'web')
    mockTouchPrimary = true
    await renderLoadout(slapGame, 'person', PORTRAIT)
    expect(players()).toMatchObject({ people: 2, mostPeople: 2, fitPeople: 2, note: undefined })

    jest.replaceProperty(Platform, 'OS', 'ios')
    await renderLoadout(slapGame, 'cpu', PORTRAIT)
    expect(players()).toMatchObject({ people: 1, fitPeople: 2, note: undefined })
  })
})
