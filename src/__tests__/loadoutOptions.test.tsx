import { type AlignResult, usePopoverBounds } from '@tastic/hud/chrome'
import { useOptionsCompact } from '@tastic/hud/lobby'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { createRef, type ReactNode } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'

import { opponentActions } from '../redux/opponentSlice'
import { type LoadoutGame, LoadoutScreen } from '../screens/LoadoutScreen'
import { shellWrapper, STAND_IN_LOADOUT, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { GameLoadout, LoadoutOptionsProps, PackDefinition, SeatControlLook, SeatTwo } from '../types'

// The loadout's options for a pack for one player at a time on a felt (Solitaire's, adding RatSlap),
// the ones Home already honored: a Backdrop under a transparent loadout drawn in the pack's
// foreground, seat 1's guest labels, every seat color through previewColor, the seat buttons on a
// surface over the backdrop, and the seat buttons' menus placed by the pack in the one-human row. A
// pack without them keeps the loadout as it was. The real loadout over the real store and pack; the
// insets, expo-router, How to Play host, Settings, profiles and seat colors are stand-ins, and so are
// hud's seat panels, Ready button, corner buttons and shared band, @tastic/profile's menu button
// (player 1's opponent button) and split-screen's zones, which record what they're handed. Also who
// picks seat 2 (Jay, 2026-11-07): player 1, from the CPU's levels and Player, never a profile, and a
// person there gets a button of their own with the profiles and never the CPU.

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }))
jest.mock('expo-router', () => {
  const { useEffect: useReactEffect } = require('react')
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (effect: () => void) => useReactEffect(effect, [effect]),
    useIsFocused: () => true
  }
})
jest.mock('../components/GuideHost', () => ({ ...jest.requireActual('../components/GuideHost'), useGameGuide: () => ({ openFirstTime: jest.fn(), openFor: jest.fn(), openPack: jest.fn() }) }))
jest.mock('../components/SettingsDialog', () => ({ SettingsDialog: () => null }))
const ADA = { id: 'ada', name: 'Ada', color: '#00ff00', tag: 'ADA', createdAt: 0, updatedAt: 0 }
const mockSelectProfile = jest.fn()
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [ADA], lastSelected: { 1: null, 2: null }, selectProfile: mockSelectProfile }) }))
jest.mock('../hooks/useSeatColors', () => ({ useSeatColors: () => ({ p1Color: '#2196f3', p2Color: '#f44336', handleP1ColorChange: jest.fn(), handleP2ColorChange: jest.fn() }) }))

const mockPanel = jest.fn()
const mockPanelMounts = jest.fn()
const mockReady = jest.fn()
const mockCorner = jest.fn()
const mockBand = jest.fn()
const mockBandOpen = jest.fn()
jest.mock('@tastic/hud/lobby', () => {
  const { View: RNView } = require('react-native')
  const { useEffect: useReactEffect } = require('react')
  return {
    ...jest.requireActual('@tastic/hud/lobby'),
    PlayerSetupPanel: (props: Record<string, unknown>) => {
      mockPanel(props)
      useReactEffect(() => mockPanelMounts(props.idPrefix), [])
      return <RNView testID={props.idPrefix === 'p1' ? 'seat-1' : 'seat-2'} />
    },
    ReadyButton: (props: { color: string }) => {
      mockReady(props)
      return <RNView testID='ready-button' />
    },
    SharedActionBand: ({ fg, popoverOpen, children }: { fg: string; popoverOpen: boolean; children: ReactNode }) => {
      mockBand(fg)
      mockBandOpen(popoverOpen)
      return <RNView>{children}</RNView>
    }
  }
})
jest.mock('@tastic/hud/chrome', () => ({
  ...jest.requireActual('@tastic/hud/chrome'),
  CornerActionButtons: ({ fg }: { fg: string }) => {
    mockCorner(fg)
    return null
  }
}))
// The panels' fade runs on Reanimated, which the package's mock doesn't animate: the layout follows
// the reading at once, and 2 Player's two halves and the band between them are all drawn.
jest.mock('@tastic/split-screen', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/split-screen'),
    useDualZoneLayout: (orientationMode: string, p1OnRight: boolean, _resolved: boolean, upsideDown: boolean) => ({ panelLayout: { orientationMode, p1OnRight, upsideDown }, panelFadeStyle: {} }),
    DualZoneLayout: ({ p1, p2, shared }: { p1: ReactNode; p2: ReactNode; shared: ReactNode }) => (
      <RNView>
        {p1}
        {shared}
        {p2}
      </RNView>
    )
  }
})
const mockOptionPicker = jest.fn()
jest.mock('@tastic/profile', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/profile'),
    OptionPicker: (props: { id: string }) => {
      mockOptionPicker(props)
      return <RNView testID={props.id} />
    }
  }
})

// The last props each seat's panel was handed (seat 2's only exists for a person), and the opponent
// button's.
const panelFor = (idPrefix: 'p1' | 'p2') =>
  mockPanel.mock.calls
    .map(([props]) => props)
    .filter((props) => props.idPrefix === idPrefix)
    .pop()
const lastPanel = () => panelFor('p1')
const lastOpponent = () =>
  mockOptionPicker.mock.calls
    .map(([props]) => props)
    .filter((props) => props.id === 'p1-opponent')
    .pop()
const panelMounts = (idPrefix: 'p1' | 'p2') => mockPanelMounts.mock.calls.filter(([prefix]) => prefix === idPrefix).length

// A loadout that records what its options row, seat controls and CPU level are handed.
const optionsArgs = jest.fn((_args: LoadoutOptionsProps) => null)
const controlLooks = jest.fn((_seat: number, _look: SeatControlLook) => undefined)
const cpuLevel = jest.fn()
const recordingLoadout: GameLoadout = {
  ...STAND_IN_LOADOUT,
  options: optionsArgs,
  seatControl: (seat, _host, look) => controlLooks(seat, look),
  cpuDifficulty: {
    value: 'normal',
    options: [
      { value: 'easy', label: 'Easy', icon: 'speedometer-slow' },
      { value: 'normal', label: 'Normal', icon: 'speedometer-medium' }
    ],
    onChange: cpuLevel
  }
}
const ratslap = standInGame('ratslap', { seatTwo: ['cpu', 'person'], useLoadout: () => recordingLoadout }) as LoadoutGame

async function renderLoadout(overrides: Partial<PackDefinition> = {}, seatTwo: SeatTwo = 'cpu', game: LoadoutGame = ratslap) {
  const pack = standInPack([game], overrides)
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo(seatTwo))
  const view = await render(<LoadoutScreen game={game} />, { wrapper: shellWrapper(pack, store) as (props: { children: ReactNode }) => ReactNode })
  return { ...view, store }
}

beforeEach(() => {
  for (const mock of [mockPanel, mockPanelMounts, mockReady, mockCorner, mockBand, mockBandOpen, mockOptionPicker, optionsArgs, controlLooks, cpuLevel]) mock.mockClear()
})

describe('who sits in seat 2', () => {
  const CPU_LEVELS = [
    { value: 'cpu:easy', label: 'Easy', icon: 'speedometer-slow', heading: 'CPU' },
    { value: 'cpu:normal', label: 'Normal', icon: 'speedometer-medium' }
  ]
  // Player headed Players, then the profiles (Jay, 2026-12-05: "when Im playing one of my kids, I can just
  // select them myself"; it was the CPU and Player only, never a profile, since 2026-11-07).
  const PLAYER = { value: 'person', label: 'Player', icon: 'account-outline', dividerBefore: true, heading: 'Players' }
  const PEOPLE = [PLAYER, { value: 'profile:ada', label: 'Ada', profile: ADA, disabled: false, dividerBefore: false }]

  it("is player 1's to pick in every mode, from the CPU's levels, Player and the profiles, these only while no person sits there", async () => {
    await renderLoadout({}, 'cpu')
    expect(lastOpponent().options).toEqual([...CPU_LEVELS, ...PEOPLE])
    expect(lastOpponent().value).toBe('cpu:normal')
    expect(lastOpponent().host).toBe(lastPanel().host)

    // Player 2 has their own button: the menu only takes the seat back (Jay, 2026-12-05)
    await renderLoadout({}, 'person')
    expect(lastOpponent().options).toEqual([...CPU_LEVELS, PLAYER])
    expect(lastOpponent().value).toBe('person')
    expect(lastOpponent().host).toBe(lastPanel().host)
  })

  it('offers Solo there too in a game with a solo mode, each kind of choice behind a divider', async () => {
    const snake = standInGame('snake', { seatTwo: ['cpu', 'person', 'nobody'], useLoadout: () => recordingLoadout }) as LoadoutGame
    await renderLoadout({}, 'nobody', snake)

    expect(lastOpponent().options).toEqual([...CPU_LEVELS, { value: 'nobody', label: 'Solo', icon: 'account-off-outline', dividerBefore: true }, ...PEOPLE])
    expect(lastOpponent().value).toBe('nobody')
  })

  it("hands seat 2 to a person and takes it back for the CPU at a level, from player 1's button", async () => {
    const { store } = await renderLoadout({}, 'cpu')

    await act(async () => lastOpponent().onChange('person'))
    expect(store.getState().opponent.seatTwo).toBe('person')
    expect(panelFor('p2')).toBeDefined()

    await act(async () => lastOpponent().onChange('cpu:easy'))
    expect(store.getState().opponent.seatTwo).toBe('cpu')
    expect(cpuLevel).toHaveBeenLastCalledWith('easy')
  })

  it('seats a profile in seat 2 from there, and Player as the guest', async () => {
    const { store } = await renderLoadout({}, 'cpu')
    mockSelectProfile.mockClear()

    await act(async () => lastOpponent().onChange('profile:ada'))
    expect(store.getState().opponent.seatTwo).toBe('person')
    expect(mockSelectProfile).toHaveBeenLastCalledWith(2, 'ada')

    await act(async () => lastOpponent().onChange('person'))
    expect(mockSelectProfile).toHaveBeenLastCalledWith(2, null)

    // A CPU level leaves seat 2's profile alone, for the next time a person sits there
    mockSelectProfile.mockClear()
    await act(async () => lastOpponent().onChange('cpu:easy'))
    expect(mockSelectProfile).not.toHaveBeenCalled()
  })

  it('gives a person in seat 2 their own button in their half, with the profiles and never the CPU', async () => {
    await renderLoadout({}, 'person')

    expect(panelFor('p2')).toEqual(expect.objectContaining({ isHuman: true, profiles: [ADA], selectedProfileId: null, takenProfileId: null, guestLabel: 'P2', color: '#f44336', takenColor: '#2196f3' }))
    expect(panelFor('p2').cpuDifficulty).toBeUndefined()
    expect(panelFor('p2').onManageProfiles).toBeUndefined()
    expect(panelFor('p2').host).not.toBe(lastPanel().host)
  })

  it("opens Profiles for seat 1 from its button's Manage, so a profile made there is picked for it", async () => {
    await renderLoadout()
    lastPanel().onManageProfiles()
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/profiles', params: { seat: '1' } })
  })

  // Jay, 2026-11-25: each seat button names its seat, as the stats screen's pickers do
  it('captions each seat button: PLAYER and OPPONENT with one person, PLAYER 1 and PLAYER 2 in 2 Player', async () => {
    await renderLoadout({}, 'cpu')
    expect(panelFor('p1').caption).toBe('Player')
    expect(lastOpponent().caption).toBe('Opponent')

    await renderLoadout({}, 'person')
    expect(panelFor('p1').caption).toBe('Player 1')
    expect(panelFor('p2').caption).toBe('Player 2')
  })

  it('gives seat 2 no button of its own with the CPU there', async () => {
    await renderLoadout({}, 'cpu')

    expect(panelFor('p2')).toBeUndefined()
  })

  it("carries the CPU's color on player 1's button, and a person's on their own", async () => {
    await renderLoadout({}, 'cpu')
    expect(lastOpponent().colorSection).toEqual(expect.objectContaining({ value: '#f44336', takenValue: '#2196f3', allowSwapTaken: true }))

    await renderLoadout({}, 'person')
    expect(lastOpponent().colorSection).toBeUndefined()
    expect(panelFor('p2')).toEqual(expect.objectContaining({ color: '#f44336', onColorChange: expect.any(Function) }))
  })
})

describe("a pack's Backdrop and foreground", () => {
  const rootBackground = () => StyleSheet.flatten((screen.toJSON() as unknown as { props: { style: StyleProp<ViewStyle> } }).props.style).backgroundColor

  it('leave the loadout opaque, in black or white, with plain seat buttons, by default', async () => {
    await renderLoadout()

    expect(rootBackground()).toBe('#FFFFFF')
    expect(mockCorner).toHaveBeenLastCalledWith('#000000')
    expect(optionsArgs.mock.lastCall![0].mutedColor).toBe('rgba(0,0,0,0.5)')
    expect(lastPanel().triggerStyle).toBeUndefined()
    expect(lastOpponent().triggerStyle).toBeUndefined()
    expect(mockReady.mock.lastCall![0].surfaceColor).toBeUndefined()
  })

  it("keep 2 Player's Ready buttons the outline by default", async () => {
    await renderLoadout({}, 'person')

    expect(mockReady.mock.lastCall![0].surfaceColor).toBeUndefined()
    expect(panelFor('p2').readySurfaceColor).toBeUndefined()
  })

  it('draw the loadout transparent over the backdrop, in the foreground and half of it, with the seat buttons on a surface', async () => {
    await renderLoadout({ Backdrop: () => null, foreground: '#F5F1E6' })

    expect(rootBackground()).toBe('transparent')
    expect(mockCorner).toHaveBeenLastCalledWith('#F5F1E6')
    expect(optionsArgs.mock.lastCall![0].mutedColor).toBe('rgba(245,241,230,0.5)')
    expect(controlLooks.mock.lastCall![1].mutedColor).toBe('rgba(245,241,230,0.5)')
    const pill = expect.objectContaining({ borderRadius: 999, backgroundColor: expect.any(String) })
    expect(StyleSheet.flatten(lastPanel().triggerStyle)).toEqual(pill)
    expect(StyleSheet.flatten(lastOpponent().triggerStyle)).toEqual(pill)
  })

  it("draw every Ready button as a pill on the seat buttons' surface, labelled for the mode", async () => {
    await renderLoadout({ Backdrop: () => null }, 'person')

    const surface = StyleSheet.flatten(lastPanel().triggerStyle).backgroundColor
    expect(mockReady.mock.lastCall![0]).toEqual(expect.objectContaining({ surfaceColor: surface, dark: expect.any(Boolean) }))
    expect(panelFor('p2').readySurfaceColor).toBe(surface)
  })

  it("draw 2 Player's shared band in the foreground too", async () => {
    await renderLoadout({ Backdrop: () => null, foreground: '#F5F1E6' }, 'person')

    expect(mockBand).toHaveBeenLastCalledWith('#F5F1E6')
  })
})

describe('a game that places the seat buttons itself', () => {
  const placing = (seatTwo?: GameLoadout['placesSeats']) =>
    standInGame('ratslap', {
      seatTwo: ['cpu', 'person'],
      useLoadout: () => ({
        ...recordingLoadout,
        placesSeats: seatTwo,
        options: (args: LoadoutOptionsProps) => {
          optionsArgs(args)
          return <View testID='game-options'>{args.seats}</View>
        }
      })
    }) as LoadoutGame

  it('gets them in its options with one person, and they appear nowhere else', async () => {
    await renderLoadout({}, 'cpu', placing(true))
    expect(within(screen.getByTestId('game-options')).getByTestId('seat-1')).toBeTruthy()
    expect(screen.getAllByTestId('seat-1')).toHaveLength(1)
    expect(mockReady).toHaveBeenCalled()
  })

  it("leaves each person's seat in their own half with two people", async () => {
    await renderLoadout({}, 'person', placing(true))
    expect(optionsArgs.mock.lastCall![0].seats).toBeUndefined()
    expect(within(screen.getByTestId('game-options')).queryByTestId('seat-1')).toBeNull()
    expect(screen.getAllByTestId('seat-1')).toHaveLength(1)
  })

  it("is the shell's to place for any other game", async () => {
    await renderLoadout({}, 'cpu', placing(undefined))
    expect(optionsArgs.mock.lastCall![0].seats).toBeUndefined()
    expect(screen.getAllByTestId('seat-1')).toHaveLength(1)
  })
})

describe('a game that draws its own start', () => {
  const drawing = (drawsReady?: boolean) =>
    standInGame('ratslap', {
      seatTwo: ['cpu', 'person'],
      useLoadout: () => ({
        ...recordingLoadout,
        drawsReady,
        options: (args: LoadoutOptionsProps) => {
          optionsArgs(args)
          return null
        }
      })
    }) as LoadoutGame

  it('gets onReady with one person, which starts the round, and the shell draws no Ready', async () => {
    await renderLoadout({}, 'cpu', drawing(true))
    expect(screen.queryByTestId('ready-button')).toBeNull()
    await act(async () => optionsArgs.mock.lastCall![0].onReady!())
    expect(router.push).toHaveBeenCalledWith({ pathname: '/play/[game]', params: { game: 'ratslap' } })
  })

  it("keeps each person's READY? in their own half with two people", async () => {
    await renderLoadout({}, 'person', drawing(true))
    expect(optionsArgs.mock.lastCall![0].onReady).toBeUndefined()
    expect(mockReady).toHaveBeenCalled()
  })

  it("is the shell's Ready for any other game", async () => {
    await renderLoadout({}, 'cpu', drawing(undefined))
    expect(optionsArgs.mock.lastCall![0].onReady).toBeUndefined()
    expect(screen.getAllByTestId('ready-button')).toHaveLength(1)
  })
})

describe("the header: the game's name beside Back", () => {
  it('names the game in the header with one person, and tells the options so', async () => {
    await renderLoadout()
    expect(screen.getByRole('header')).toHaveTextContent('Game ratslap')
    expect(optionsArgs.mock.lastCall![0].titleShown).toBe(true)
  })

  it('has no header with two people face to face (back and settings fold into the band), so the options name the game', async () => {
    await renderLoadout({}, 'person')
    expect(screen.queryByRole('header')).toBeNull()
    expect(optionsArgs.mock.lastCall![0].titleShown).toBe(false)
  })
})

describe("seat 1's button", () => {
  it('says P1 for a guest by default, and what the pack says where it says', async () => {
    await renderLoadout()
    expect(lastPanel()).toEqual(expect.objectContaining({ guestLabel: 'P1', nullLabel: undefined }))

    await renderLoadout({ guestLabel: 'GUEST', nullLabel: 'Guest' })
    expect(lastPanel()).toEqual(expect.objectContaining({ guestLabel: 'GUEST', nullLabel: 'Guest' }))
  })
})

describe("the seats' colors", () => {
  const previewColor = (hex: string, dark: boolean) => `${hex}/${dark ? 'dark' : 'light'}`

  it("draw through the pack's previewColor on both seat buttons, the Ready button and the seat controls, keeping the saved ones", async () => {
    await renderLoadout({ previewColor })

    expect(lastPanel().color).toBe('#2196f3')
    expect(lastPanel().previewValue('#ff0000')).toBe('#ff0000/light')
    expect(lastOpponent().color).toBe('#f44336/light')
    expect(lastOpponent().colorSection.value).toBe('#f44336')
    expect(lastOpponent().colorSection.previewValue('#ff0000')).toBe('#ff0000/light')
    expect(mockReady.mock.lastCall![0].color).toBe('#2196f3/light')
    expect(controlLooks).toHaveBeenLastCalledWith(1, expect.objectContaining({ seatColor: '#2196f3/light' }))
  })

  it("draw a person's own seat 2 button through it too", async () => {
    await renderLoadout({ previewColor }, 'person')

    expect(panelFor('p2').color).toBe('#f44336')
    expect(panelFor('p2').previewValue('#ff0000')).toBe('#ff0000/light')
    expect(lastOpponent().color).toBe('#f44336/light')
  })

  it('draw raw, with no preview, in a pack without one', async () => {
    await renderLoadout()

    expect(lastPanel().previewValue).toBeUndefined()
    expect(lastOpponent().color).toBe('#f44336')
    expect(lastOpponent().colorSection.previewValue).toBeUndefined()
    expect(mockReady.mock.lastCall![0].color).toBe('#2196f3')
  })
})

describe("the seat buttons' menu placement", () => {
  // A stand-in placement that says where it was asked to place what.
  const placement = (open: boolean, width: number, height: number): AlignResult => ({ align: 'center', verticalAlign: open ? 'above' : 'below', maxHeight: width + height, measured: true, triggerRef: createRef() })

  it("is the panels' own by default", async () => {
    await renderLoadout()

    expect(lastPanel().useSeatPickerAlign).toBeUndefined()
  })

  it("is the pack's own in the one-human row, for seat 1's menu and seat 2's", async () => {
    const usePickerAlign = jest.fn(placement)
    await renderLoadout({ usePickerAlign })

    expect(lastPanel().useSeatPickerAlign).toBe(usePickerAlign)
    expect(lastOpponent().alignOverride.verticalAlign).toBe('below')
    const [open, width, height] = usePickerAlign.mock.lastCall!
    expect(open).toBe(false)
    expect(lastOpponent().alignOverride.maxHeight).toBe(width + height)
  })

  it("keeps each menu in its own player's half in 2 Player", async () => {
    const usePickerAlign = jest.fn(placement)
    await renderLoadout({ usePickerAlign }, 'person')

    expect(lastPanel().useSeatPickerAlign).toBeUndefined()
    expect(usePickerAlign).not.toHaveBeenCalled()
  })

  it("remounts seat 1's panel when the layout changes, so its placement hook never changes under it", async () => {
    const { store } = await renderLoadout({ usePickerAlign: jest.fn(placement) })
    expect(panelMounts('p1')).toBe(1)

    await act(async () => store.dispatch(opponentActions.setSeatTwo('person')))
    expect(lastPanel().useSeatPickerAlign).toBeUndefined()
    expect(panelMounts('p1')).toBe(2)
  })
})

// Jay, 2026-12-05: with one person the options are a full-width list with titles and captions, and when
// people share the screen they're the compact dials, leaving each their half.
describe('the form of the options', () => {
  // What the options were drawn inside: a component (options is called while the loadout renders, so
  // its own hooks can't run there) reading the bounds its menus keep within.
  const boundsSeen = jest.fn()
  function Probe() {
    boundsSeen(usePopoverBounds())
    return <View testID='options' />
  }
  const listed: GameLoadout = { ...recordingLoadout, optionIds: ['board'], options: (args) => (optionsArgs(args), (<Probe />)) }
  const lister = standInGame('lister', { seatTwo: ['cpu', 'person'], useLoadout: () => listed }) as LoadoutGame

  beforeEach(() => boundsSeen.mockClear())

  it('is a list with one person, inside a scroll view whose frame bounds its menus', async () => {
    const view = await renderLoadout({}, 'cpu', lister)

    expect(optionsArgs).toHaveBeenLastCalledWith(expect.objectContaining({ compact: false }))
    const scroll = view.getByTestId('loadout-list')
    expect(within(scroll).getByTestId('options')).toBeTruthy()
    const bounds = boundsSeen.mock.calls.at(-1)[0]
    expect(bounds).toBeDefined()
    expect(bounds.current).not.toBeNull()
  })

  it('keeps the seat buttons and Ready in a footer under the list, out of the scroll view', async () => {
    const view = await renderLoadout({}, 'cpu', lister)

    const scroll = view.getByTestId('loadout-list')
    expect(view.getByTestId('seat-1')).toBeTruthy()
    expect(view.getByTestId('ready-button')).toBeTruthy()
    expect(within(scroll).queryByTestId('seat-1')).toBeNull()
    expect(within(scroll).queryByTestId('ready-button')).toBeNull()
  })

  // Player 1's controls (Box Hockey's Shot style): what form they were drawn in.
  const controlCompact = jest.fn()
  function ControlProbe() {
    controlCompact(useOptionsCompact())
    return <View testID='control-1' />
  }
  const controlled: GameLoadout = { ...listed, seatControl: (seat) => (seat === 1 ? <ControlProbe /> : undefined) }
  const controller = standInGame('controller', { seatTwo: ['cpu', 'person'], useLoadout: () => controlled }) as LoadoutGame

  it("puts player 1's controls in the list with one person, as its last row", async () => {
    const view = await renderLoadout({}, 'cpu', controller)

    const scroll = view.getByTestId('loadout-list')
    expect(within(scroll).getByTestId('control-1')).toBeTruthy()
    expect(controlCompact).toHaveBeenLastCalledWith(false)
  })

  // Jay, 2026-12-07: Ready vanished at once (opacity 0) under player 1's menus ("things shouldnt be popping
  // in and out"). It keeps its look under every menu now, and a press on it closes the menu, as a press
  // outside it does.
  it('keeps Ready as it is while any menu is open, only passing presses on', async () => {
    await renderLoadout({}, 'cpu', controller)
    const { host } = optionsArgs.mock.calls.at(-1)![0]
    const readyStyle = () => mockReady.mock.calls.at(-1)[0].style
    expect(readyStyle()).toBeFalsy()

    for (const id of ['p1-profile', 'p1-opponent', 'p1-control', 'board']) {
      await act(async () => host.toggle(id))
      expect(StyleSheet.flatten(readyStyle())).toEqual({ pointerEvents: 'none' })
      await act(async () => host.close())
      expect(readyStyle()).toBeFalsy()
    }
  })

  it("closes an open menu from a press on the footer, Ready's spot included, without readying", async () => {
    const view = await renderLoadout({}, 'cpu', controller)
    const footer = view.getByTestId('loadout-footer')
    expect(within(footer).queryByLabelText('Dismiss')).toBeNull()

    const { host } = optionsArgs.mock.calls.at(-1)![0]
    await act(async () => host.toggle('p1-profile'))
    await fireEvent.press(within(footer).getByLabelText('Dismiss'))
    expect(optionsArgs.mock.calls.at(-1)![0].host.openId).toBeNull()
    expect(mockReady.mock.calls.at(-1)[0].ready).toBe(false)
  })

  // A press on Ready (passing presses on) or between the seat buttons and Ready reaches the footer's
  // press-away only if seat 1's column passes on presses on its own empty space.
  it("passes presses on through seat 1's column to the footer", async () => {
    const view = await renderLoadout({}, 'cpu', controller)
    const footer = view.getByTestId('loadout-footer')
    const passedOn: unknown[] = []
    let node = view.getByTestId('ready-button').parent
    while (node && node !== footer) {
      passedOn.push(node.props.pointerEvents)
      node = node.parent
    }
    expect(passedOn).toContain('box-none')
  })

  it("leaves 2 Player's Ready for player 1 as it was while one of their menus is open", async () => {
    await renderLoadout({}, 'person', controller)
    const { host } = optionsArgs.mock.calls.at(-1)![0]
    await act(async () => host.toggle('p1-profile'))
    expect(mockReady.mock.calls.at(-1)[0].style).toBeFalsy()
  })

  it('keeps them a dial under the seat buttons in 2 Player', async () => {
    const view = await renderLoadout({}, 'person', controller)

    expect(view.queryByTestId('loadout-list')).toBeNull()
    expect(view.getByTestId('control-1')).toBeTruthy()
    expect(controlCompact).toHaveBeenLastCalledWith(true)
  })

  it('closes an open menu from a tap on the empty part of the list', async () => {
    const view = await renderLoadout({}, 'cpu', lister)
    const { host } = optionsArgs.mock.calls.at(-1)![0]
    await act(async () => host.toggle('board'))

    const scroll = view.getByTestId('loadout-list')
    await fireEvent.press(within(scroll).getByLabelText('Dismiss'))
    expect(optionsArgs.mock.calls.at(-1)![0].host.openId).toBeNull()
  })

  it('is the dials in 2 Player, with no scroll view, and a dial\u2019s menu lifts the band', async () => {
    const view = await renderLoadout({}, 'person', lister)

    expect(optionsArgs).toHaveBeenLastCalledWith(expect.objectContaining({ compact: true }))
    expect(view.queryByTestId('loadout-list')).toBeNull()
    expect(boundsSeen.mock.calls.at(-1)[0]).toBeUndefined()

    const { host } = optionsArgs.mock.calls.at(-1)![0]
    await act(async () => host.toggle('board'))
    expect(mockBandOpen).toHaveBeenLastCalledWith(true)
    await act(async () => host.close())
    expect(mockBandOpen).toHaveBeenLastCalledWith(false)
  })
})
