import { act, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { Platform } from 'react-native'

import type { OpponentPickerProps } from '../components/OpponentPicker'
import { opponentActions } from '../redux/opponentSlice'
import { partyActions } from '../redux/partySlice'
import { type LoadoutGame, LoadoutScreen } from '../screens/LoadoutScreen'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { PlayerCount, SeatTwo } from '../types'

// How the loadout seats its panels (@tastic/core 0.15's window-shape rule): 2 Player face to face in
// any window unless the game seats players side by side at a computer (sideBySideAtComputer) or in a
// wide window (sideBySideWhenWide), and one person's row following the window. The real
// LoadoutScreen; the window, the platform and core's touch-first reading are stand-ins, and
// useDualZoneLayout records the seat mode it's handed.

const PORTRAIT = { width: 402, height: 874 }
const LANDSCAPE = { width: 1376, height: 1032 }
let mockWindow = PORTRAIT
let mockTouchPrimary = true
const mockDualZone = jest.fn()
const mockFourZoneLayout = jest.fn()
const mockOpponentPicker = jest.fn()
const mockPlayerPanels = jest.fn()
const mockReadyButtons = jest.fn()

type FourZoneProps = { playerCount: 3 | 4; p1: ReactNode; p2: ReactNode; p3: ReactNode; p4?: ReactNode; shared?: ReactNode; rotateFarPlayers?: boolean }

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => ({ ...mockWindow, scale: 2, fontScale: 1 }) }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }))
jest.mock('expo-router', () => {
  const { useEffect } = require('react')
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect])
  }
})
jest.mock('../components/GuideHost', () => ({ ...jest.requireActual('../components/GuideHost'), useGameGuide: () => ({ openFirstTime: jest.fn(), openFor: jest.fn(), openPack: jest.fn() }) }))
jest.mock('../components/SettingsDialog', () => ({ SettingsDialog: () => null }))
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [], lastSelected: { 1: null, 2: null }, selectProfile: jest.fn() }) }))
jest.mock('../hooks/useSeatColors', () => ({ useSeatColors: () => ({ p1Color: '#2196f3', p2Color: '#f44336', handleP1ColorChange: jest.fn(), handleP2ColorChange: jest.fn() }) }))
jest.mock('@tastic/hud/lobby', () => ({
  ...jest.requireActual('@tastic/hud/lobby'),
  PlayerSetupPanel: (props: Record<string, unknown>) => {
    mockPlayerPanels(props)
    return null
  },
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
    return { panelLayout: { orientationMode, p1OnRight, upsideDown }, panelFadeStyle: {} }
  },
  DualZoneLayout: ({ p1, p2 }: { p1: ReactNode; p2: ReactNode }) => (
    <>
      {p1}
      {p2}
    </>
  ),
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
jest.mock('../components/OpponentPicker', () => ({
  OpponentPicker: (props: Record<string, unknown>) => {
    mockOpponentPicker(props)
    return null
  }
}))
jest.mock('@tastic/core', () => ({ ...jest.requireActual('@tastic/core'), useIsTouchPrimaryDevice: () => mockTouchPrimary }))

async function seatModeFor(game: LoadoutGame, seatTwo: SeatTwo, window: typeof PORTRAIT) {
  mockWindow = window
  mockDualZone.mockClear()
  const pack = standInPack([game])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo(seatTwo))
  await render(<LoadoutScreen game={game} />, { wrapper: shellWrapper(pack, store) as (props: { children: ReactNode }) => ReactNode })
  return mockDualZone.mock.lastCall![0]
}

const partyGame = standInGame('party', { maxPlayers: 4, seatTwo: ['cpu', 'person'] }) as LoadoutGame

async function partyLoadoutFor(window: typeof PORTRAIT, players: 1 | PlayerCount, cpus = 0, game: LoadoutGame = partyGame) {
  mockWindow = window
  mockFourZoneLayout.mockClear()
  mockOpponentPicker.mockClear()
  mockPlayerPanels.mockClear()
  mockReadyButtons.mockClear()
  mockDualZone.mockClear()
  const pack = standInPack([game])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo(players === 1 ? 'cpu' : 'person'))
  if (players > 1) store.dispatch(partyActions.setPlayers(players as PlayerCount))
  store.dispatch(players === 1 ? partyActions.setCpusAlone(cpus) : partyActions.setCpusTogether(cpus))
  await render(<LoadoutScreen game={game} />, { wrapper: shellWrapper(pack, store) as (props: { children: ReactNode }) => ReactNode })
  return store
}

describe("the loadout's seats", () => {
  const faceToFaceGame = standInGame('tag') as LoadoutGame
  const sideBySideGame = standInGame('snake', { sideBySideWhenWide: true }) as LoadoutGame

  const atComputerGame = standInGame('lightcycles', { sideBySideAtComputer: true }) as LoadoutGame

  afterEach(() => {
    mockWindow = PORTRAIT
    mockTouchPrimary = true
    jest.restoreAllMocks()
  })

  const onWeb = (touchPrimary: boolean) => {
    jest.replaceProperty(Platform, 'OS', 'web')
    mockTouchPrimary = touchPrimary
  }

  it('sits two players side by side at a computer, in a tall window too, where the game asks', async () => {
    onWeb(false)
    expect(await seatModeFor(atComputerGame, 'person', PORTRAIT)).toEqual({ orientationMode: 'sideBySide', p1OnRight: false, resolved: true, upsideDown: false })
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
    expect(await seatModeFor(sideBySideGame, 'person', LANDSCAPE)).toEqual({ orientationMode: 'sideBySide', p1OnRight: false, resolved: true, upsideDown: false })
  })

  it("follows the window with one person, whatever the game's two-player seating", async () => {
    expect((await seatModeFor(faceToFaceGame, 'cpu', LANDSCAPE)).orientationMode).toBe('sideBySide')
    expect((await seatModeFor(faceToFaceGame, 'cpu', PORTRAIT)).orientationMode).toBe('faceToFace')
  })

  it('uses the four-quarter layout for an opted-in four-player game when the window is large enough', async () => {
    await partyLoadoutFor({ width: 900, height: 900 }, 4)

    expect(mockFourZoneLayout).toHaveBeenCalledWith(expect.objectContaining({ playerCount: 4, p4: expect.anything(), rotateFarPlayers: true }))
    expect(mockOpponentPicker.mock.lastCall![0]).toEqual(expect.objectContaining({ playerCounts: [2, 3, 4], players: 4 }))
  })

  it('seats a saved 4 Players as two where there is no room for more, and offers the Player row as before', async () => {
    await partyLoadoutFor({ width: 699, height: 900 }, 4)

    expect(mockFourZoneLayout).not.toHaveBeenCalled()
    expect(mockOpponentPicker.mock.lastCall![0]).toEqual(expect.objectContaining({ playerCounts: undefined, players: 2 }))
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

  it('does not start a round for two when the window takes the room away from a party with both of them ready', async () => {
    const store = await partyLoadoutFor({ width: 900, height: 900 }, 4)
    const toggle = (seat: number) => (mockPlayerPanels.mock.calls.map(([props]) => props as { caption?: string; onToggleReady?: () => void }).findLast((props) => props.caption === `Player ${seat}`)!.onToggleReady ?? (mockReadyButtons.mock.lastCall![0] as { onToggleReady: () => void }).onToggleReady)()
    await act(async () => {
      toggle(1)
      toggle(2)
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
    const opponent = () => mockOpponentPicker.mock.lastCall![0] as Pick<OpponentPickerProps, 'cpus' | 'people' | 'riders' | 'seatTwo' | 'players' | 'onChange' | 'onColorChange'>
    const ready = () =>
      act(async () => {
        for (const [props] of mockPlayerPanels.mock.calls.slice(-seatsShown().length)) (props as { onToggleReady?: () => void }).onToggleReady?.()
        ;(mockReadyButtons.mock.lastCall![0] as { onToggleReady: () => void }).onToggleReady()
      })

    it('gives one person the loadout against the CPU, however many there are, on a phone too', async () => {
      const store = await partyLoadoutFor(PORTRAIT, 1, 3, cpuGame)
      expect(mockFourZoneLayout).not.toHaveBeenCalled()
      expect(seatsShown()).toEqual(['p1'])
      expect(opponent()).toMatchObject({ seatTwo: 'cpu', people: 1, cpus: 3, riders: 4 })
      await ready()
      expect(store.getState().liveplay.activeRound).toEqual({ game: 'party', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4], cpuSeats: [2, 3, 4] })
    })

    it('gives two people their halves beside two CPUs, on a phone too', async () => {
      const store = await partyLoadoutFor(PORTRAIT, 2, 2, cpuGame)
      expect(mockFourZoneLayout).not.toHaveBeenCalled()
      expect(seatsShown()).toEqual(['p1', 'p2'])
      expect(opponent()).toMatchObject({ seatTwo: 'person', people: 2, cpus: 2, riders: 4 })
      await ready()
      expect(store.getState().liveplay.activeRound).toEqual({ game: 'party', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4], cpuSeats: [3, 4] })
    })

    it('gives three people their parts of a tablet, and the CPU the seat left', async () => {
      await partyLoadoutFor({ width: 900, height: 900 }, 3, 2, cpuGame)
      expect(mockFourZoneLayout.mock.lastCall![0].playerCount).toBe(3)
      expect(seatsShown()).toEqual(['p1', 'p2', 'p3'])
      expect(opponent()).toMatchObject({ players: 3, people: 3, cpus: 1 })
    })

    it("sets everything a pick in player 1's menu says, counting CPUs apart for one person and for more", async () => {
      const store = await partyLoadoutFor({ width: 900, height: 900 }, 1, 1, cpuGame)
      await act(async () => opponent().onChange({ seatTwo: 'cpu', cpus: 2 }))
      expect(store.getState()).toMatchObject({ opponent: { seatTwo: 'cpu' }, party: { players: 2, cpusAlone: 2, cpusTogether: 0 } })
      await act(async () => opponent().onChange({ seatTwo: 'person', players: 3, cpus: 1 }))
      expect(store.getState()).toMatchObject({ opponent: { seatTwo: 'person' }, party: { players: 3, cpusAlone: 2, cpusTogether: 1 } })
      await act(async () => opponent().onChange({ seatTwo: 'person', cpus: 0 }))
      expect(store.getState().party).toEqual({ players: 3, cpusAlone: 2, cpusTogether: 0 })
    })

    it("has no color of the CPU's to pick or keep off, where it's worked out", async () => {
      const panel = () => mockPlayerPanels.mock.lastCall![0] as { takenColor?: string }
      await partyLoadoutFor(PORTRAIT, 1, 1, cpuGame)
      expect(opponent().onColorChange).toBeUndefined()
      expect(panel().takenColor).toBeUndefined()
      await partyLoadoutFor(PORTRAIT, 1, 1)
      expect(opponent().onColorChange).toEqual(expect.any(Function))
      expect(panel().takenColor).toBe('#f44336')
    })

    it("still keeps two people off each other's, with CPUs beside them", async () => {
      await partyLoadoutFor(PORTRAIT, 2, 2, cpuGame)
      expect(mockPlayerPanels.mock.calls.slice(-2).map(([props]) => (props as { takenColor?: string }).takenColor)).toEqual(expect.arrayContaining(['#f44336', '#2196f3']))
    })

    it('plays one for two in a game that takes none, and keeps no count of them', async () => {
      const plain = standInGame('party', { maxPlayers: 4, seatTwo: ['cpu', 'person'], useLoadout }) as LoadoutGame
      const store = await partyLoadoutFor(PORTRAIT, 2, 2, plain)
      expect(opponent()).toMatchObject({ cpus: 0, riders: 2 })
      await act(async () => opponent().onChange({ seatTwo: 'person', cpus: 0 }))
      expect(store.getState().party!.cpusTogether).toBe(2)
      await ready()
      expect(store.getState().liveplay.activeRound).toMatchObject({ mode: 'twoPlayer' })
    })
  })

  describe('in a pass and play game (passAndPlay)', () => {
    const passGame = standInGame('pass', { maxPlayers: 8, passAndPlay: true, seatTwo: ['nobody', 'person'] }) as LoadoutGame
    type Panel = { caption: string; color: string; takenColors?: string[]; showReadyButton?: boolean; onToggleReady?: () => void; host: unknown }
    const panels = () => mockPlayerPanels.mock.calls.map(([props]) => props as Panel)
    const lastPanel = (seat: number) => panels().findLast((panel) => panel.caption === `Player ${seat}`)!

    it.each([
      ['a phone', PORTRAIT],
      ['a tablet', LANDSCAPE]
    ])("keeps one person's layout for eight people on %s, a seat button each in player 1's footer", async (_name, window) => {
      await partyLoadoutFor(window, 8, 0, passGame)

      expect(mockFourZoneLayout).not.toHaveBeenCalled()
      expect(screen.getByTestId('loadout-footer')).toBeTruthy()
      // One person's header, the game's name beside Back, not a band shared between players
      expect(screen.getByText('Game pass')).toBeTruthy()
      expect(new Set(panels().map(({ caption }) => caption))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seat) => `Player ${seat}`)))
      for (const seat of [1, 2, 3, 4, 5, 6, 7, 8]) expect(lastPanel(seat)).toMatchObject({ showReadyButton: false, host: lastPanel(1).host })
      expect(mockOpponentPicker.mock.lastCall![0]).toMatchObject({ playerCounts: [2, 3, 4, 5, 6, 7, 8], players: 8 })
    })

    it("marks every other seat's color taken in each menu, eight colors apart", async () => {
      await partyLoadoutFor(PORTRAIT, 8, 0, passGame)

      const seats = [1, 2, 3, 4, 5, 6, 7, 8]
      for (const seat of seats.slice(2)) expect(lastPanel(seat).takenColors).toHaveLength(7)
      expect(new Set(seats.slice(2).map((seat) => lastPanel(seat).color)).size).toBe(6)
    })

    it("starts the round from player 1's Ready alone, with everyone's seats", async () => {
      const store = await partyLoadoutFor(PORTRAIT, 5, 0, passGame)
      expect(mockReadyButtons).toHaveBeenCalled()
      await act(async () => (mockReadyButtons.mock.lastCall![0] as { onToggleReady: () => void }).onToggleReady())

      expect(store.getState().liveplay.activeRound).toEqual({ game: 'pass', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4, 5] })
    })

    it("seats two people in one person's layout too, not face to face", async () => {
      const store = await partyLoadoutFor(PORTRAIT, 2, 0, passGame)

      expect(screen.getByTestId('loadout-footer')).toBeTruthy()
      expect(new Set(panels().map(({ caption }) => caption))).toEqual(new Set(['Player 1', 'Player 2']))
      await act(async () => (mockReadyButtons.mock.lastCall![0] as { onToggleReady: () => void }).onToggleReady())
      expect(store.getState().liveplay.activeRound).toEqual({ game: 'pass', mode: 'twoPlayer', settings: { speed: 'normal' } })
    })
  })

  it('does not commit a four-player round until all four seats are ready', async () => {
    const store = await partyLoadoutFor({ width: 900, height: 900 }, 4)
    expect(store.getState().liveplay.activeRound).toBeNull()

    const readyBySeat = new Map<number, () => void>()
    for (const props of mockPlayerPanels.mock.calls.map(([props]) => props as { caption?: string; onToggleReady?: () => void })) {
      const seat = Number(props.caption?.replace('Player ', ''))
      if (seat >= 2 && props.onToggleReady) readyBySeat.set(seat, props.onToggleReady)
    }
    const p1Ready = (mockReadyButtons.mock.calls[0]?.[0] as { onToggleReady?: () => void } | undefined)?.onToggleReady

    expect(readyBySeat.size).toBe(3)
    expect(p1Ready).toBeDefined()
    await act(async () => {
      readyBySeat.get(2)!()
      readyBySeat.get(3)!()
    })
    expect(store.getState().liveplay.activeRound).toBeNull()
    await act(async () => {
      readyBySeat.get(4)!()
      p1Ready!()
    })

    expect(store.getState().liveplay.activeRound).toEqual({ game: 'party', mode: 'party', settings: { speed: 'normal' }, seats: [1, 2, 3, 4] })
  })
})
