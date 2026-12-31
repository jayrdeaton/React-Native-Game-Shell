import { FeedbackPressProvider } from '@rific/feedback-press'
import { usePopoverBounds } from '@tastic/hud/chrome'
import { DIAL_ICON_SIZE, DIAL_LABEL_GAP, DIAL_SIZE } from '@tastic/hud/chrome'
import { useOptionsCompact } from '@tastic/hud/lobby'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { type ReactNode } from 'react'
import { BackHandler, Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import * as RNPaper from 'react-native-paper'

import { sheetSurface } from '../components/LoadoutSheet'
import { opponentActions } from '../redux/opponentSlice'
import { type LoadoutGame, LoadoutScreen } from '../screens/LoadoutScreen'
import { shellWrapper, STAND_IN_LOADOUT, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { GameLoadout, LoadoutBackdropProps, LoadoutOptionsProps, PackDefinition, SeatControlLook, SeatTwo } from '../types'

// The loadout's options for a pack for one player at a time on a felt (Solitaire's, adding RatSlap),
// the ones Home already honored: a Backdrop under a transparent loadout drawn in the pack's
// foreground, seat 1's guest labels, every seat color through previewColor, the seat buttons on a
// surface over the backdrop, and the seat buttons' menus placed by the pack in the one-human row. A
// pack without them keeps the loadout as it was. The real loadout over the real store and pack; the
// insets, expo-router, How to Play host, Settings, profiles and seat colors are stand-ins, and so are
// hud's seat panels, Ready button, corner buttons and shared band, @tastic/profile's menu button
// (the CPU button's menu) and split-screen's zones, which record what they're handed. Also who sits in
// seat 2 (Jay, 2026-12-11): a person added by Add player, who leaves by the glyph on their own seat
// button, with the profiles and never the CPU on it, and the CPUs and their level in the match options.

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
// The corners' Settings press, as the page hands it to them.
const mockCornerSettings: { current?: () => void } = {}
const mockBand = jest.fn()
const mockBandOpen = jest.fn()
jest.mock('../components/PlayerSetupPanel', () => {
  const { Pressable: RNPress, View: RNView } = require('react-native')
  const { useEffect: useReactEffect } = require('react')
  return {
    // Remove stands in for the row at the end of the seat's own menu (@tastic/profile's own, tested there).
    PlayerSetupPanel: (props: Record<string, unknown>) => {
      mockPanel(props)
      useReactEffect(() => mockPanelMounts(props.idPrefix), [])
      return <RNView testID={props.idPrefix === 'p1' ? 'seat-1' : 'seat-2'}>{props.onRemove ? <RNPress accessibilityLabel={props.removeLabel as string} onPress={props.onRemove as () => void} /> : null}</RNView>
    }
  }
})
jest.mock('@tastic/hud/lobby', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/hud/lobby'),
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
  CornerActionButtons: ({ fg, onSettings }: { fg: string; onSettings: () => void }) => {
    mockCorner(fg)
    mockCornerSettings.current = onSettings
    return null
  }
}))
// The panels' fade runs on Reanimated, which the package's mock doesn't animate: the layout follows
// the reading at once, and 2 Player's two halves and the band between them are all drawn.
const mockZones = jest.fn()
jest.mock('@tastic/split-screen', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/split-screen'),
    useDualZoneLayout: (orientationMode: string, p1OnRight: boolean, _resolved: boolean, upsideDown: boolean) => ({ panelLayout: { orientationMode, p1OnRight, upsideDown }, panelFadeStyle: {} }),
    DualZoneLayout: ({ p1, p2, shared, ...rest }: { p1: ReactNode; p2: ReactNode; shared: ReactNode }) => (
      <RNView>
        {mockZones(rest)}
        {p1}
        {shared}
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

// The last props each seat's panel was handed (seat 2's only exists for a person), and the Players button's menu's.
const panelFor = (idPrefix: 'p1' | 'p2') =>
  mockPanel.mock.calls
    .map(([props]) => props)
    .filter((props) => props.idPrefix === idPrefix)
    .pop()
const lastPanel = () => panelFor('p1')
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
  const Shell = shellWrapper(pack, store) as (props: { children: ReactNode }) => ReactNode
  // Paper for feedback-press's buttons, so they render as Paper's, labels and all.
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Shell>
      <FeedbackPressProvider paper={RNPaper}>{children}</FeedbackPressProvider>
    </Shell>
  )
  const view = await render(<LoadoutScreen game={game} />, { wrapper })
  return { ...view, store }
}

beforeEach(() => {
  for (const mock of [mockPanel, mockPanelMounts, mockReady, mockCorner, mockBand, mockBandOpen, mockSegmentedPicker, mockZones, optionsArgs, controlLooks, cpuLevel]) mock.mockClear()
})

describe('who sits in seat 2', () => {
  type Segments = { heading: string; options: { value: string; label: string; disabled?: boolean }[]; value: string; note?: string; onChange: (value: string) => void }
  type Menu = {
    label: string
    caption: string
    host: { openId: string | null; toggle: (id: string) => void; close: () => void }
    sizingLabels: { label: string }[]
    segments: Segments[]
    section?: { options: { value: string; label: string; detail?: string }[]; value: string; disabled?: boolean; onChange: (value: string) => void }
  }
  const menu = () => mockSegmentedPicker.mock.lastCall?.[0] as Menu | undefined
  const row = (heading: string) => menu()!.segments.find((segments) => segments.heading === heading)
  const pick = (heading: string, value: string) => act(async () => row(heading)!.onChange(value))

  // Jay, 2026-12-11: who plays as one Players button, people and CPUs, the level's plain word first, centered under
  // the game's options and never in the row of people.
  it('puts the Players button under the options in a game for two, people and the level in its menu', async () => {
    await renderLoadout({}, 'cpu')
    expect(menu()).toMatchObject({ caption: 'Players', label: '1 + 1 CPU' })
    expect(row('People')!.options.map(({ value, disabled }) => [value, !!disabled])).toEqual([
      ['1', false],
      ['2', false]
    ])
    // One CPU always, with nobody else: no count to pick
    expect(row('CPUs')).toBeUndefined()
    expect(menu()!.section!.options.map(({ value, label, detail }) => [value, label, detail])).toEqual([
      ['easy', 'Easy', undefined],
      // The game's own name is left off where it's only another word for the level
      ['normal', 'Medium', undefined]
    ])
    // With one person, the list's last row, not beside player 1 at the bottom
    expect(within(screen.getByTestId('loadout-list')).getByTestId('shell-players')).toBeTruthy()
    expect(within(screen.getByTestId('seat-one-buttons')).queryByTestId('shell-players')).toBeNull()

    // Two people: no CPU, so no level, the button just their count, still not in their row
    await renderLoadout({}, 'person')
    expect(menu()).toMatchObject({ label: '2', section: undefined })
    expect(within(screen.getByTestId('seat-one-buttons')).queryByTestId('shell-players')).toBeNull()
  })

  it('has the CPUs as segments too in a game with a solo mode, None being solo, the level off with none', async () => {
    const snake = standInGame('snake', { seatTwo: ['cpu', 'person', 'nobody'], useLoadout: () => recordingLoadout }) as LoadoutGame
    const { store } = await renderLoadout({}, 'nobody', snake)

    expect(row('CPUs')!.options.map(({ value, label }) => [value, label])).toEqual([
      ['0', 'None'],
      ['1', '1']
    ])
    expect(menu()).toMatchObject({ label: '1', section: { disabled: true } })
    expect(row('CPUs')!.value).toBe('0')
    // As wide whatever it says
    expect(menu()!.sizingLabels.map(({ label }) => label)).toEqual(['1', '1 + 1 CPU', '2'])

    const close = jest.spyOn(menu()!.host, 'close')
    await pick('CPUs', '1')
    expect(store.getState().opponent.seatTwo).toBe('cpu')
    expect(menu()).toMatchObject({ label: '1 + 1 CPU', section: { disabled: false } })
    // CPUs and the level leave the menu open
    expect(close).not.toHaveBeenCalled()
    await pick('CPUs', '0')
    expect(store.getState().opponent.seatTwo).toBe('nobody')
  })

  // Jay, 2026-12-12: "Yes, keep it open", so 1 person then 3 CPUs is one visit. The menu goes where the button does,
  // placed again there (relayoutKey).
  it("seats a person from the Players button, its menu staying open, back to the CPU from Remove in their menu, and sets the CPU's level", async () => {
    const { store } = await renderLoadout({}, 'cpu')
    const close = jest.spyOn(menu()!.host, 'close')
    expect(menu()).toMatchObject({ relayoutKey: 1 })

    await pick('People', '2')
    expect(close).not.toHaveBeenCalled()
    expect(menu()).toMatchObject({ relayoutKey: 2 })
    expect(store.getState().opponent.seatTwo).toBe('person')
    expect(panelFor('p2')).toBeDefined()

    await fireEvent.press(screen.getByLabelText('Remove Player 2'))
    expect(store.getState().opponent.seatTwo).toBe('cpu')
    await act(async () => menu()!.section!.onChange('easy'))
    expect(cpuLevel).toHaveBeenLastCalledWith('easy')

    await pick('People', '2')
    await pick('People', '1')
    expect(store.getState().opponent.seatTwo).toBe('cpu')
  })

  // Jay, 2026-12-12: "Yes, switch to that". The chip's glyph is the CPUs' level's own icon, and the ring counts the
  // game's seats, people, CPUs and empty; a screen reader hears the level after the count.
  it("shows the CPUs' level as the chip's glyph and rings it with the game's seats", async () => {
    await renderLoadout({}, 'cpu')
    const ring = () => (menu() as Menu & { ring?: { props: Record<string, unknown> } }).ring
    const spoken = () => (menu() as Menu & { accessibilityDetail?: string }).accessibilityDetail
    expect(menu()).toMatchObject({ icon: 'speedometer-medium' })
    expect(ring()?.props).toMatchObject({ filled: 2, seats: 2 })
    expect(spoken()).toBe('Medium')

    await pick('People', '2')
    expect(menu()).toMatchObject({ icon: 'account-multiple' })
    expect(ring()?.props).toMatchObject({ filled: 2, seats: 2 })
    expect(spoken()).toBeUndefined()
  })

  // Jay, 2026-12-12, "Yes, match them": under the options it takes their dials' size, its ring on their arcs' line
  it("draws the Players button's chip, glyph and ring at the dials' size", async () => {
    await renderLoadout({}, 'cpu')
    const ring = (menu() as Menu & { ring?: { props: Record<string, unknown> } }).ring
    expect(menu()).toMatchObject({ chipSize: DIAL_SIZE, iconSize: DIAL_ICON_SIZE })
    expect(ring?.props).toMatchObject({ size: DIAL_SIZE, dial: true })
    // Jay, 2026-12-12, "the padding here is not the same": as far from PLAYERS as a dial row's dial from its label
    expect(menu()).toMatchObject({ chipGap: DIAL_LABEL_GAP })
  })

  // With a new count of people no longer closing it, these are the ways left to close it, with a press away (as at
  // the table).
  it('closes the Players menu on Android back, then leaves back to the router, and for Settings', async () => {
    type Listener = Parameters<typeof BackHandler.addEventListener>[1]
    const listeners: Listener[] = []
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      listeners.push(handler)
      return { remove: () => listeners.splice(listeners.indexOf(handler), 1) }
    })
    const pressBack = async () => {
      let handled = false
      await act(async () => {
        for (let i = listeners.length - 1; i >= 0 && !handled; i--) handled = Boolean(listeners[i]({} as Parameters<Listener>[0]))
      })
      return handled
    }
    await renderLoadout({}, 'cpu')
    await act(async () => menu()!.host.toggle('shell-players'))
    expect(menu()!.host.openId).toBe('shell-players')

    expect(await pressBack()).toBe(true)
    expect(menu()!.host.openId).toBeNull()
    expect(await pressBack()).toBe(false)

    await act(async () => menu()!.host.toggle('shell-players'))
    await act(async () => mockCornerSettings.current!())
    expect(menu()!.host.openId).toBeNull()
    jest.restoreAllMocks()
  })

  // Jay, 2026-12-12: "Yes, fix it" (the Players menu stayed open after a tap in the other player's half: each person's
  // press-away closed only their own menus, and a press on a seat's column or the band between two halves stopped
  // there), then "each player should be able to have their menu open". The frame takes a press nothing else takes,
  // wherever it lands, and closes the band's menus and the menus of the player whose part it lands in, nobody else's.
  describe('a press away, with two people', () => {
    // The frame and the band as measured on a 400x800 window, face to face: player 2's half above the band, player 1's below.
    const measure = () =>
      jest.spyOn(View.prototype as unknown as { measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void }, 'measureInWindow').mockImplementation(function (this: { props: { testID?: string } }, callback) {
        if (this.props.testID === 'loadout-frame') callback(0, 0, 400, 800)
        if (this.props.testID === 'loadout-band') callback(0, 350, 400, 100)
      })
    afterEach(() => jest.restoreAllMocks())
    const pressAt = (x: number, y: number) => fireEvent(screen.getByTestId('loadout-frame'), 'responderRelease', { nativeEvent: { pageX: x, pageY: y } })
    const open = async () => {
      await act(async () => lastPanel().host.toggle('p1-profile'))
      await act(async () => panelFor('p2').host.toggle('p2-profile'))
      await act(async () => menu()!.host.toggle('shell-players'))
    }
    const openIds = () => [lastPanel().host.openId, panelFor('p2').host.openId, menu()!.host.openId]

    it("keeps each player's menu open while the others pick, the Players menu included", async () => {
      measure()
      await renderLoadout({}, 'person')
      expect(screen.getByTestId('loadout-frame').props.onStartShouldSetResponder).toBeUndefined()
      expect(screen.queryByLabelText('Dismiss')).toBeNull()
      // The band's menus are nobody's: a host of their own, so opening them closes nobody's
      expect(menu()!.host).not.toBe(lastPanel().host)
      expect(menu()!.host).not.toBe(panelFor('p2').host)

      await open()
      expect(openIds()).toEqual(['p1-profile', 'p2-profile', 'shell-players'])
      expect(screen.getByTestId('loadout-frame').props.onStartShouldSetResponder()).toBe(true)
      expect(screen.getAllByLabelText('Dismiss')).toHaveLength(1)
    })

    it("closes the Players menu from a press anywhere outside it, and a player's own only from their part", async () => {
      measure()
      await renderLoadout({}, 'person')
      await open()

      // Player 2's half: their menu and the Players menu, never player 1's
      await pressAt(200, 100)
      expect(openIds()).toEqual(['p1-profile', null, null])

      // Level with the band: the Players menu alone
      await act(async () => panelFor('p2').host.toggle('p2-profile'))
      await act(async () => menu()!.host.toggle('shell-players'))
      await pressAt(20, 400)
      expect(openIds()).toEqual(['p1-profile', 'p2-profile', null])

      // Player 1's half: theirs, never player 2's
      await pressAt(200, 700)
      expect(openIds()).toEqual([null, 'p2-profile', null])

      // A screen reader's Dismiss has no position to go by: every menu
      await open()
      await fireEvent.press(screen.getByLabelText('Dismiss'))
      expect(openIds()).toEqual([null, null, null])
    })

    // Jay, 2026-12-12: the Players menu drew under player 2's open menu, and under player 1's chevron and Ready.
    it('raises each part of the screen with a menu open, the one opened last on top', async () => {
      await renderLoadout({}, 'person')
      const zones = () => mockZones.mock.lastCall![0] as { sharedElevated: number; p1Elevated: number; p2Elevated: number }
      expect(zones()).toMatchObject({ sharedElevated: 0, p1Elevated: 0, p2Elevated: 0 })

      await act(async () => panelFor('p2').host.toggle('p2-profile'))
      await act(async () => menu()!.host.toggle('shell-players'))
      expect(zones()).toMatchObject({ sharedElevated: 2, p1Elevated: 0, p2Elevated: 1 })
      await act(async () => lastPanel().host.toggle('p1-profile'))
      expect(zones()).toMatchObject({ sharedElevated: 2, p1Elevated: 3, p2Elevated: 1 })
      // Player 2 opening another menu is on top again
      await act(async () => panelFor('p2').host.toggle('p2-control'))
      expect(zones()).toMatchObject({ sharedElevated: 1, p1Elevated: 2, p2Elevated: 3 })
    })

    it('keeps the Players menu open through a new count of people, one person or more', async () => {
      await renderLoadout({}, 'cpu')
      await act(async () => menu()!.host.toggle('shell-players'))
      await pick('People', '2')
      expect(menu()!.host).not.toBe(lastPanel().host)
      expect(menu()!.host.openId).toBe('shell-players')
      expect(lastPanel().host.openId).toBeNull()

      await pick('People', '1')
      expect(menu()!.host).toBe(lastPanel().host)
      expect(menu()!.host.openId).toBe('shell-players')
    })
  })

  // Jay, 2026-12-05: "when Im playing one of my kids, I can just select them myself". Player 2's own button picks it.
  it('gives a person in seat 2 their own button in their half, with the profiles and never the CPU', async () => {
    await renderLoadout({}, 'person')

    expect(panelFor('p2')).toEqual(expect.objectContaining({ profiles: [ADA], selectedProfileId: null, takenProfileId: null, guestLabel: 'P2', color: '#f44336', takenColor: '#2196f3', onColorChange: expect.any(Function) }))
    expect(panelFor('p2').cpuDifficulty).toBeUndefined()
    expect(panelFor('p2').onManageProfiles).toBeUndefined()
    expect(panelFor('p2').host).not.toBe(lastPanel().host)
    mockSelectProfile.mockClear()
    await act(async () => panelFor('p2').onProfileSelect(ADA))
    expect(mockSelectProfile).toHaveBeenLastCalledWith(2, 'ada')
  })

  it("opens Profiles for seat 1 from its button's Manage, so a profile made there is picked for it", async () => {
    await renderLoadout()
    lastPanel().onManageProfiles()
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/profiles', params: { seat: '1' } })
  })

  // Jay, 2026-11-25: each seat button names its seat, as the stats screen's pickers do.
  it('captions each seat button: PLAYER with one person, PLAYER 1 and PLAYER 2 in 2 Player', async () => {
    await renderLoadout({}, 'cpu')
    expect(panelFor('p1').caption).toBe('Player')

    await renderLoadout({}, 'person')
    expect(panelFor('p1').caption).toBe('Player 1')
    expect(panelFor('p2').caption).toBe('Player 2')
  })

  it('gives seat 2 no button of its own with the CPU there', async () => {
    await renderLoadout({}, 'cpu')

    expect(panelFor('p2')).toBeUndefined()
  })
})

describe("a game's backdrop", () => {
  // AtlasTastic's map behind its loadouts (2026-12-18): drawn under everything, filling the screen, touches passing
  // through it, handed the insets, how far down the header reaches, the theme and whether the loadout is covered.
  it('draws it behind the whole loadout, untouchable, and hands it the header, insets, theme and cover', async () => {
    const backdrop = jest.fn((_props: LoadoutBackdropProps) => <View testID='game-backdrop' />)
    const game = standInGame('map', { seatTwo: undefined, useLoadout: () => ({ ...recordingLoadout, backdrop }) }) as LoadoutGame
    await renderLoadout({}, 'cpu', game)

    expect(screen.getByTestId('game-backdrop')).toBeTruthy()
    const props = backdrop.mock.lastCall![0]
    expect(props).toEqual({ insets: { top: 0, right: 0, bottom: 0, left: 0 }, headerHeight: expect.any(Number), sheetHeight: 0, dark: false, covered: false, focused: true })
    expect(props.headerHeight).toBeGreaterThan(0)
    // Its wrapper fills the screen and passes every touch through, under the frame with the header and options.
    let wrapper = screen.getByTestId('game-backdrop').parent
    while (wrapper && wrapper.props.pointerEvents === undefined) wrapper = wrapper.parent
    expect(wrapper?.props.pointerEvents).toBe('none')
    expect(StyleSheet.flatten(wrapper?.props.style)).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
    expect(screen.getByTestId('loadout-frame')).toBeTruthy()
  })

  // Jay, 2026-12-22: Ready "outlined in the loadout and hardly readable as yellow on light mode".
  it("fills Ready with the seat's color, its label black or white by it", async () => {
    const game = standInGame('map', { seatTwo: undefined, useLoadout: () => ({ ...recordingLoadout, backdrop: () => <View testID='game-backdrop' /> }) }) as LoadoutGame
    for (const [drawn, dark] of [
      ['#ffeb3b', false],
      ['#ff9800', false],
      ['#2196f3', true],
      ['#1a237e', true]
    ] as const) {
      await renderLoadout({ previewColor: () => drawn }, 'cpu', game)
      expect(mockReady.mock.lastCall![0]).toEqual(expect.objectContaining({ color: drawn, surfaceColor: drawn, dark }))
    }
  })

  it("keeps each half's Ready the outline with two people, so a ready one can be told from one that isn't", async () => {
    const game = standInGame('map', { useLoadout: () => ({ ...recordingLoadout, backdrop: () => <View testID='game-backdrop' /> }) }) as LoadoutGame
    await renderLoadout({}, 'person', game)
    expect(mockReady.mock.calls.slice(-2).map(([props]) => props.surfaceColor)).toEqual([undefined, undefined])
  })

  it('draws nothing behind a loadout without one, and no sheet', async () => {
    await renderLoadout()
    expect(screen.queryByTestId('game-backdrop')).toBeNull()
    await fireEvent(screen.getByTestId('loadout-options'), 'layout', { nativeEvent: { layout: { x: 0, y: 200, width: 400, height: 300 } } })
    expect(screen.queryByTestId('loadout-sheet')).toBeNull()
  })

  // Jay, 2026-12-18: the controls on "one frosted sheet" at the bottom, the backdrop's pick framed in the room above.
  it('rests the options at the bottom on a frosted sheet, from just above them, and hands the backdrop its height', async () => {
    const backdrop = jest.fn((_props: LoadoutBackdropProps) => <View testID='game-backdrop' />)
    const game = standInGame('map', { seatTwo: undefined, useLoadout: () => ({ ...recordingLoadout, backdrop }) }) as LoadoutGame
    await renderLoadout({}, 'cpu', game)

    const content = StyleSheet.flatten(screen.getByTestId('loadout-list').props.contentContainerStyle)
    expect(content.justifyContent).toBe('flex-end')
    // Measured: the column runs 700 down to the screen's bottom, the options start 400 into it.
    expect(screen.queryByTestId('loadout-sheet')).toBeNull()
    await fireEvent(screen.getByTestId('loadout-column'), 'layout', { nativeEvent: { layout: { x: 0, y: 90, width: 400, height: 700 } } })
    await fireEvent(screen.getByTestId('loadout-options'), 'layout', { nativeEvent: { layout: { x: 0, y: 400, width: 400, height: 260 } } })
    expect(StyleSheet.flatten(screen.getByTestId('loadout-sheet').props.style)).toMatchObject({ position: 'absolute', top: 388, bottom: 0, left: 0, right: 0 })
    expect(screen.getByTestId('loadout-sheet').props.pointerEvents).toBe('none')
    expect(backdrop.mock.lastCall![0].sheetHeight).toBe(312)
  })

  // Jay, 2026-12-29, of AtlasTastic on Android: "going back from puzzle blacks for instance out part of the globe".
  it('lets the backdrop hold the controls back where the sheet is solid, on Android, and nowhere it shows through', async () => {
    const backdrop = jest.fn((_props: LoadoutBackdropProps) => <View testID='game-backdrop' />)
    const game = standInGame('map', { seatTwo: undefined, useLoadout: () => ({ ...recordingLoadout, backdrop }) }) as LoadoutGame
    const column = () => StyleSheet.flatten(screen.getByTestId('loadout-column').props.style)
    const view = await renderLoadout({}, 'cpu', game)
    expect(backdrop.mock.lastCall![0].controlsShown).toBeUndefined()
    expect(column().opacity).toBeUndefined()
    await view.unmount()

    const android = jest.replaceProperty(Platform, 'OS', 'android')
    await renderLoadout({}, 'cpu', game)
    expect(backdrop.mock.lastCall![0].controlsShown?.get()).toBe(1)
    expect(column()).toMatchObject({ flex: 1, opacity: 1 })
    android.restore()
  })

  // Jay, 2026-12-22, of light mode's sheet at 0.9 and dark's at 0.15: "somewhere in the middle", then "Use 80 and 45".
  it.each([
    ['dark mode', true, false, 0.45],
    ['dark mode over a dark stage', true, true, 0.45],
    ['light mode over a dark stage', false, true, 0.8],
    ['light mode over a light one', false, false, 0.15]
  ])("washes the sheet's blur in %s", (_name, dark, stageDark, surface) => {
    expect(sheetSurface(dark, stageDark)).toBe(surface)
  })

  // AtlasTastic's globe in space (2026-12-21), black in light mode too.
  it.each([
    ['in the theme over a Stage', {}, '#000000'],
    ['in white over a Stage dark whatever the theme', { stageDark: true }, '#FFFFFF']
  ])('draws the header %s', async (_name, pack, color) => {
    const game = standInGame('map', { seatTwo: undefined, useLoadout: () => ({ ...recordingLoadout, backdrop: () => <View testID='game-backdrop' /> }) }) as LoadoutGame
    await renderLoadout({ Stage: () => null, ...pack }, 'cpu', game)
    expect(StyleSheet.flatten(screen.getByRole('header').props.style).color).toBe(color)
  })
})

describe("a pack's Backdrop and foreground", () => {
  // The loadout's own root, inside the views Paper's provider draws around it: the first with a background
  type Node = { props: { style?: StyleProp<ViewStyle> }; children?: Node[] | null }
  const rootBackground = () => {
    let node = [screen.toJSON()].flat()[0] as unknown as Node | undefined
    while (node && !('backgroundColor' in (StyleSheet.flatten(node.props.style) ?? {}))) node = node.children?.[0]
    return node && StyleSheet.flatten(node.props.style)?.backgroundColor
  }

  it('leave the loadout opaque, in black or white, with plain seat buttons, by default', async () => {
    await renderLoadout()

    expect(rootBackground()).toBe('#FFFFFF')
    expect(mockCorner).toHaveBeenLastCalledWith('#000000')
    expect(optionsArgs.mock.lastCall![0].mutedColor).toBe('rgba(0,0,0,0.5)')
    expect(lastPanel().triggerStyle).toBeUndefined()
    expect(mockReady.mock.lastCall![0].surfaceColor).toBeUndefined()
  })

  it("keep 2 Player's Ready buttons the outline by default", async () => {
    await renderLoadout({}, 'person')

    expect(mockReady.mock.calls.slice(-2).map(([props]) => props.surfaceColor)).toEqual([undefined, undefined])
  })

  it('draw the loadout transparent over the backdrop, in the foreground and half of it, with the seat buttons on a surface', async () => {
    await renderLoadout({ Backdrop: () => null, foreground: '#F5F1E6' })

    expect(rootBackground()).toBe('transparent')
    expect(mockCorner).toHaveBeenLastCalledWith('#F5F1E6')
    expect(optionsArgs.mock.lastCall![0].mutedColor).toBe('rgba(245,241,230,0.5)')
    expect(controlLooks.mock.lastCall![1].mutedColor).toBe('rgba(245,241,230,0.5)')
    const pill = expect.objectContaining({ borderRadius: 999, backgroundColor: expect.any(String) })
    expect(StyleSheet.flatten(lastPanel().triggerStyle)).toEqual(pill)
  })

  it("draw every Ready button as a pill on the seat buttons' surface, labelled for the mode", async () => {
    await renderLoadout({ Backdrop: () => null }, 'person')

    const surface = StyleSheet.flatten(lastPanel().triggerStyle).backgroundColor
    for (const [props] of mockReady.mock.calls.slice(-2)) expect(props).toEqual(expect.objectContaining({ surfaceColor: surface, dark: expect.any(Boolean) }))
  })

  it("draw 2 Player's shared band in the foreground too", async () => {
    await renderLoadout({ Backdrop: () => null, foreground: '#F5F1E6' }, 'person')

    expect(mockBand).toHaveBeenLastCalledWith('#F5F1E6')
  })
  it("leave the loadout transparent over a pack's Stage, with its buttons as they are", async () => {
    await renderLoadout({ Stage: () => null })

    expect(rootBackground()).toBe('transparent')
    expect(mockCorner).toHaveBeenLastCalledWith('#000000')
    expect(lastPanel().triggerStyle).toBeUndefined()
    expect(mockReady.mock.lastCall![0].surfaceColor).toBeUndefined()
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
  it('says P1 for a guest and leaves the guest row to the picker, the same in every pack', async () => {
    await renderLoadout()
    expect(lastPanel().guestLabel).toBe('P1')
    expect(lastPanel().nullLabel).toBeUndefined()
  })
})

describe("the seats' colors", () => {
  const previewColor = (hex: string, dark: boolean) => `${hex}/${dark ? 'dark' : 'light'}`

  it("draw through the pack's previewColor on both seat buttons, the Ready button and the seat controls, keeping the saved ones", async () => {
    await renderLoadout({ previewColor })

    expect(lastPanel().color).toBe('#2196f3')
    expect(lastPanel().previewValue('#ff0000')).toBe('#ff0000/light')
    expect(mockReady.mock.lastCall![0].color).toBe('#2196f3/light')
    expect(controlLooks).toHaveBeenLastCalledWith(1, expect.objectContaining({ seatColor: '#2196f3/light' }))
  })

  it("draw a person's own seat 2 button through it too", async () => {
    await renderLoadout({ previewColor }, 'person')

    expect(panelFor('p2').color).toBe('#f44336')
    expect(panelFor('p2').previewValue('#ff0000')).toBe('#ff0000/light')
    expect(mockReady.mock.calls.slice(-2).map(([props]) => props.color)).toEqual(['#2196f3/light', '#f44336/light'])
  })

  it('draw raw, with no preview, in a pack without one', async () => {
    await renderLoadout()

    expect(lastPanel().previewValue).toBeUndefined()
    expect(mockReady.mock.lastCall![0].color).toBe('#2196f3')
  })
})

describe("the seat buttons' menu placement", () => {
  it("is the panels' own in every pack, with one person and in 2 Player", async () => {
    await renderLoadout()
    expect(lastPanel().useSeatPickerAlign).toBeUndefined()

    await renderLoadout({}, 'person')
    expect(lastPanel().useSeatPickerAlign).toBeUndefined()
  })

  it("remounts seat 1's panel when the layout changes", async () => {
    const { store } = await renderLoadout()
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
    await act(async () => lastPanel().host.toggle('p1-profile'))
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
