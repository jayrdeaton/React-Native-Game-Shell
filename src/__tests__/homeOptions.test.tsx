import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { BackHandler, Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native'

import { HomeIntroProvider, useHomeIntro } from '../homeIntro'
import { computeHomeLayout, HOME_WIDE_PANE_GAP } from '../screens/homeLayout'
import { HomeScreen } from '../screens/HomeScreen'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { GameRulesProps, PackDefinition } from '../types'

// Home's options for a pack for one player at a time (Solitaire's) and the fixes it brought to every
// pack: a game's rules sheet on its tile (in a pack that keeps the rules buttons), seat 1's labels, the pack's own How to Play shown on a first
// launch and from Settings, a Backdrop under a transparent Home drawn in the pack's foreground, every
// profile color through previewColor; and, for every pack, the press-away overlay mounted where a press
// on a row reaches it, the menu closing on a turn, and both scrollers plain, with no fade. The real Home
// over the real store and pack; the window, insets, router, How to Play host, Settings,
// seat colors and seat 1's button are stand-ins (the button opens its menu on a press), and so are
// auto-paper's fading scroller (counted, to check Home has none) and the corner buttons, which record what
// they're handed.

let mockWindow = { width: 402, height: 874 }
let mockInsets = { top: 0, right: 0, bottom: 0, left: 0 }
const mockGuide = { openFirstTime: jest.fn((_id: string, next: () => void) => next()), openFor: jest.fn(), openPack: jest.fn() }
const mockSettings = jest.fn((_props: { onShowHowToPlay?: () => void; visible?: boolean }) => null)
const mockPicker = jest.fn()
const mockIconColors: Record<string, string> = {}

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => ({ ...mockWindow, scale: 1, fontScale: 1 }) }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => mockInsets }))
const mockFadingScrollers = jest.fn()
jest.mock('@rific/scroll-view/fading', () => {
  const { View: RNView } = require('react-native')
  // Counted, so Home can be checked for none (see "Home's scrollers").
  return {
    ...jest.requireActual('@rific/scroll-view/fading'),
    FadingScrollView: ({ children }: { children: unknown }) => {
      mockFadingScrollers()
      return <RNView>{children}</RNView>
    }
  }
})
jest.mock('@rific/feedback-press', () => {
  const { Pressable: RNPressable } = require('react-native')
  return {
    ...jest.requireActual('@rific/feedback-press'),
    IconButton: ({ accessibilityLabel, iconColor, onPress, style }: { accessibilityLabel: string; iconColor: string; onPress: () => void; style?: unknown }) => {
      mockIconColors[accessibilityLabel] = iconColor
      return <RNPressable accessibilityLabel={accessibilityLabel} onPress={onPress} style={style} />
    }
  }
})
jest.mock('expo-router', () => {
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect])
  }
})
jest.mock('../components/GuideHost', () => ({ useGameGuide: () => mockGuide }))
jest.mock('../components/SettingsDialog', () => ({ SettingsDialog: (props: { onShowHowToPlay?: () => void }) => mockSettings(props) }))
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [], lastSelected: { 1: null, 2: null }, selectProfile: jest.fn() }) }))
jest.mock('../hooks/useSeatColors', () => ({ useSeatColors: () => ({ p1Color: '#2196f3', p2Color: '#f44336', handleP1ColorChange: jest.fn() }) }))
jest.mock('@tastic/profile', () => {
  const { Pressable: RNPressable } = require('react-native')
  return {
    ...jest.requireActual('@tastic/profile'),
    ProfilePicker: (props: { idPrefix: string; host: { toggle: (id: string) => void } }) => {
      mockPicker(props)
      return <RNPressable testID='seat-1' onPress={() => props.host.toggle(`${props.idPrefix}-profile`)} />
    }
  }
})

const PHONE = { width: 402, height: 874 }
const PHONE_SIDEWAYS = { width: 874, height: 402 }

const KlondikeRules = ({ onDismiss }: GameRulesProps) => (
  <Pressable testID='klondike-rules' onPress={onDismiss}>
    <Text>Build down in alternating colors.</Text>
  </Pressable>
)
const klondike = standInGame('klondike', { Rules: KlondikeRules, guide: undefined, useLoadout: undefined, seatTwo: undefined })
const spider = standInGame('spider', { guide: undefined })
const pong = standInGame('pong')

const lastPicker = () => mockPicker.mock.lastCall![0]

async function renderHome(overrides: Partial<PackDefinition> = {}, lastActiveGameId: string | null = null) {
  const pack = standInPack([klondike, spider, pong], overrides)
  return render(<HomeScreen />, { wrapper: shellWrapper(pack, standInStore(pack, lastActiveGameId)) })
}

beforeEach(() => {
  mockWindow = PHONE
  mockInsets = { top: 0, right: 0, bottom: 0, left: 0 }
  Object.values(mockGuide).forEach((mock) => mock.mockClear())
  mockSettings.mockClear()
  mockPicker.mockClear()
})

describe("a pack's own How to Play on Home", () => {
  it('never shows by itself: it opens over the first game started (startGuide.test.tsx)', async () => {
    await renderHome({ guide: { version: 1, selectVersionSeen: () => 0, markSeen: () => ({ type: 'seen' }), getSteps: () => [] } })
    expect(mockGuide.openPack).not.toHaveBeenCalled()
  })

  it("is Home's Settings How to Play row, where the pack has one", async () => {
    await renderHome({ guide: { version: 1, selectVersionSeen: () => 0, markSeen: () => ({ type: 'seen' }), getSteps: () => [] } })
    expect(mockSettings.mock.lastCall![0].onShowHowToPlay).toBe(mockGuide.openPack)

    await renderHome()
    expect(mockSettings.mock.lastCall![0].onShowHowToPlay).toBeUndefined()
  })
})

describe("a tile's rules button", () => {
  // Jay, 2026-12-17: the blurb says what a game is, and its rules and How to Play are in its Settings.
  it('is on no row by default, whose end then has the room its other sides have', async () => {
    await renderHome()
    expect(screen.queryByLabelText('Game klondike rules')).toBeNull()
    expect(screen.queryByLabelText('Game pong rules')).toBeNull()
    expect(StyleSheet.flatten(screen.getByLabelText('Game pong').props.style)).toMatchObject({ padding: 14 })
    expect(StyleSheet.flatten(screen.getByLabelText('Game pong').props.style).paddingRight).toBeUndefined()

    await renderHome({ homeRules: true })
    expect(StyleSheet.flatten(screen.getByLabelText('Game pong').props.style).paddingRight).toBe(44)
  })

  it("opens the game's rules sheet where it has one, inside Home's frame", async () => {
    await renderHome({ homeRules: true })
    await act(async () => fireEvent.press(screen.getByLabelText('Game klondike rules')))

    expect(screen.getByTestId('klondike-rules')).toBeTruthy()
    expect(mockGuide.openFor).not.toHaveBeenCalled()
    await act(async () => fireEvent.press(screen.getByTestId('klondike-rules')))
    expect(screen.queryByTestId('klondike-rules')).toBeNull()
  })

  it("shows a game's How to Play cards where it has no rules sheet", async () => {
    await renderHome({ homeRules: true })
    await act(async () => fireEvent.press(screen.getByLabelText('Game pong rules')))

    expect(mockGuide.openFor).toHaveBeenCalledWith('pong')
  })

  it('is left off a game with neither', async () => {
    await renderHome({ homeRules: true })

    expect(screen.queryByLabelText('Game spider rules')).toBeNull()
  })
})

describe("seat 1's button", () => {
  it('opens Profiles for seat 1 from Manage, so a profile made there is picked for it', async () => {
    await renderHome()
    ;(lastPicker() as unknown as { onManage: () => void }).onManage()
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/profiles', params: { seat: '1' } })
  })

  it('is captioned PLAYER, as the stats screen names its pickers', async () => {
    await renderHome()
    expect(lastPicker()).toEqual(expect.objectContaining({ caption: 'Player' }))
  })

  it('says P1 for a guest and leaves the guest row to the picker, the same in every pack', async () => {
    await renderHome()
    expect(lastPicker().guestLabel).toBe('P1')
    expect(lastPicker().nullLabel).toBeUndefined()
  })

  it("draws seat 1's color and every swatch through the pack's previewColor", async () => {
    await renderHome({ previewColor: (hex, dark) => `${hex}/${dark ? 'dark' : 'light'}` })

    expect(lastPicker().color).toBe('#2196f3/light')
    expect(lastPicker().colorSection.value).toBe('#2196f3')
    expect(lastPicker().colorSection.previewValue('#ff0000')).toBe('#ff0000/light')
  })

  it('draws the raw color, with no preview, in a pack without one', async () => {
    await renderHome()

    expect(lastPicker().color).toBe('#2196f3')
    expect(lastPicker().colorSection.previewValue).toBeUndefined()
  })
})

describe('where a cold launch resumes', () => {
  const resumable = { resumable: true }

  it("is the game's play screen, or where the pack says", async () => {
    const pack = { games: [{ ...klondike, ...resumable }, spider, pong] }
    const pushed = () => jest.mocked(router.push).mock.lastCall![0]
    await renderHome(pack, 'klondike')
    expect(pushed()).toEqual({ pathname: '/play/[game]', params: { game: 'klondike' } })

    await renderHome({ ...pack, resumeHref: (game: string) => `/somewhere/${game}` as never }, 'klondike')
    expect(pushed()).toBe('/somewhere/klondike')

    await renderHome({ ...pack, resumeHref: () => null }, 'klondike')
    expect(pushed()).toEqual({ pathname: '/play/[game]', params: { game: 'klondike' } })
  })
})

describe('a pack that leaves the player to its loadouts', () => {
  it.each([
    ['upright', { width: 402, height: 874 }],
    ['wide', { width: 874, height: 402 }]
  ])('shows no seat 1 button on Home, %s', async (_name, window) => {
    mockWindow = window
    await renderHome({ homePlayerPicker: false })
    expect(screen.queryByTestId('seat-1')).toBeNull()
  })

  it('keeps the button for every other pack', async () => {
    await renderHome()
    expect(screen.getByTestId('seat-1')).toBeTruthy()
  })
})

describe("seat 1's menu placement", () => {
  it("is hud's own in every pack", async () => {
    await renderHome()

    expect(lastPicker().alignOverride).toBeUndefined()
  })
})

describe("closing seat 1's menu", () => {
  const dismiss = () => screen.queryByLabelText('Dismiss')
  const zIndexOf = (element: ReturnType<typeof screen.getByLabelText>) => StyleSheet.flatten(element.props.style).zIndex

  // HexFleet's pass on Android, 2027-01-01: back with a menu open left the app.
  it("closes on Android's back, which the router has again once it's closed", async () => {
    const listeners: (() => boolean | null | undefined)[] = []
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      listeners.push(handler as () => boolean)
      return { remove: () => void listeners.splice(listeners.indexOf(handler as () => boolean), 1) }
    })
    await renderHome()
    expect(listeners).toHaveLength(0)

    await act(async () => fireEvent.press(screen.getByTestId('seat-1')))
    expect(listeners).toHaveLength(1)
    await act(async () => void expect(listeners[0]()).toBe(true))
    expect(dismiss()).toBeNull()
    expect(listeners).toHaveLength(0)
    spy.mockRestore()
  })

  it('takes a press on a row: upright, the overlay is in the scroller, over the rows and under the button', async () => {
    await renderHome()
    await act(async () => fireEvent.press(screen.getByTestId('seat-1')))

    const [scroller] = screen.getAllByTestId('home-scroller')
    const overlay = within(scroller).getByLabelText('Dismiss')
    expect(zIndexOf(overlay)).toBe(5)
    await act(async () => fireEvent.press(overlay))
    expect(dismiss()).toBeNull()
  })

  it("stays the frame's child in the wide layout, outside the grid's scroller", async () => {
    mockWindow = PHONE_SIDEWAYS
    await renderHome({ games: [standInGame('klondike', { Preview: () => <View /> })] })
    await act(async () => fireEvent.press(screen.getByTestId('seat-1')))

    expect(dismiss()).toBeTruthy()
    expect(within(screen.getByTestId('home-scroller')).queryByLabelText('Dismiss')).toBeNull()
    expect(zIndexOf(dismiss()!)).toBe(5)
  })

  it('happens on every change of window, not only on a switch between layouts', async () => {
    const view = await renderHome()
    await act(async () => fireEvent.press(screen.getByTestId('seat-1')))
    expect(dismiss()).toBeTruthy()

    // A narrower portrait window keeps the upright layout, but the button moves under its menu.
    mockWindow = { width: 375, height: 812 }
    await act(async () => view.rerender(<HomeScreen />))
    expect(dismiss()).toBeNull()
  })
})

describe("Home's scrollers", () => {
  // Jay, 2026-12-15: scrolling Home was jittery on his iPhone. A fade masks the whole list, which iOS draws
  // again in a pass of its own on every frame it moves.
  it('are plain scroll views with no fade at their edges, upright and wide', async () => {
    await renderHome()
    expect(screen.getAllByTestId('home-scroller')).toHaveLength(1)

    mockWindow = PHONE_SIDEWAYS
    await renderHome({ games: [standInGame('klondike', { Preview: () => <View /> })] })
    expect(screen.getAllByTestId('home-scroller')).toHaveLength(1)
    expect(mockFadingScrollers).not.toHaveBeenCalled()
  })

  // Jay, 2026-12-14: the games scrolled under the trophy and the cog at full strength; a band kept clear
  // for them left the top of the screen empty, so they scroll away with the games instead.
  it('scroll the trophy and the cog away with the games upright, from the top of the screen', async () => {
    mockInsets = { top: 62, right: 0, bottom: 34, left: 0 }
    await renderHome()
    const content = within(screen.getByTestId('home-scroller'))
    for (const label of ['Stats & Achievements', 'Settings']) expect(StyleSheet.flatten(content.getByLabelText(label).props.style).top).toBe(8 + 62)
    expect(StyleSheet.flatten(screen.getByTestId('home-scroller').props.style).marginTop).toBeUndefined()
    // The hero rests 56pt under the safe area, under the buttons.
    expect(StyleSheet.flatten(screen.getByTestId('home-scroller').props.contentContainerStyle).paddingTop).toBe(62 + 56)
  })

  it("keep them put in the wide layout: the cog sits in the grid's gutter, beside the games", async () => {
    mockWindow = PHONE_SIDEWAYS
    mockInsets = { top: 0, right: 62, bottom: 21, left: 62 }
    await renderHome({ games: [standInGame('klondike', { Preview: () => <View /> })] })
    const content = within(screen.getByTestId('home-scroller'))
    expect(content.queryByLabelText('Settings')).toBeNull()
    expect(screen.getByLabelText('Settings')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('home-scroller').props.contentContainerStyle).paddingTop).toBe(16)
  })

  // Jay, 2026-12-17: with a few games in a tall window the tiles sat at the top, beside a hero in the
  // middle. The grid's content is at least the pane's height and centres what it holds, after a band of up
  // to 40pt over it (the corner buttons' 56 less the grid's 16), so a short grid is centred under the band,
  // where the left pane centres the hero, and a tall one still scrolls from 16pt.
  it('centres a short grid in its pane under the corner buttons, as the hero is, and scrolls a tall one from the top', async () => {
    mockWindow = PHONE_SIDEWAYS
    mockInsets = { top: 0, right: 62, bottom: 21, left: 62 }
    await renderHome({ games: [standInGame('klondike', { Preview: () => <View /> })] })
    // The previews are drawn a frame after Home first paints.
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)))
    const scroller = screen.getByTestId('home-scroller')
    expect(StyleSheet.flatten(scroller.props.contentContainerStyle)).toEqual(expect.objectContaining({ flexGrow: 1, justifyContent: 'center', paddingTop: 16, paddingBottom: 16 + 21 }))
    const band = within(scroller).getByTestId('home-grid-band')
    const bandStyle = StyleSheet.flatten(band.props.style)
    expect(bandStyle).toEqual({ flexGrow: 1, maxHeight: 40 })
    // No height of its own, so a grid taller than the pane scrolls from 16pt as it always has.
    expect(bandStyle.flexBasis).toBeUndefined()
    expect(bandStyle.height).toBeUndefined()
    // First in the content, over the tabs and the grid.
    expect(within(scroller).getAllByTestId(/.*/)[0]).toBe(band)
  })

  // A scroller clips at its own edge, so the gap between the panes is inside it, or the first column's rounded
  // corners and shadow are cut off.
  it('starts the grid clear of its own edge, so the first column is not clipped', async () => {
    mockWindow = PHONE_SIDEWAYS
    mockInsets = { top: 0, right: 0, bottom: 0, left: 0 }
    await renderHome({ games: [standInGame('klondike', { Preview: () => <View /> })] })
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)))
    const scroller = screen.getByTestId('home-scroller')
    const layout = computeHomeLayout(PHONE_SIDEWAYS.width, PHONE_SIDEWAYS.height, mockInsets)
    expect(StyleSheet.flatten(scroller.props.style).left).toBe(layout.paddingLeft + layout.leftPaneWidth)
    expect(StyleSheet.flatten(scroller.props.contentContainerStyle).paddingLeft).toBe(HOME_WIDE_PANE_GAP)
  })
})

describe("a pack's Backdrop and foreground", () => {
  const rootBackground = () => StyleSheet.flatten((screen.toJSON() as unknown as { props: { style: StyleProp<ViewStyle> } }).props.style)?.backgroundColor
  const iconColor = (label: string) => mockIconColors[label]

  it('leave Home opaque, in black or white, with a plain button, by default', async () => {
    await renderHome()

    expect(rootBackground()).toBe('#FFFFFF')
    expect(iconColor('Settings')).toBe('#000000')
    expect(lastPicker().triggerStyle).toBeUndefined()
  })

  it('draw Home transparent over the backdrop, in the foreground, with the button on a surface', async () => {
    await renderHome({ Backdrop: () => null, foreground: '#F5F1E6' })

    expect(rootBackground()).toBe('transparent')
    expect(iconColor('Settings')).toBe('#F5F1E6')
    expect(iconColor('Stats & Achievements')).toBe('#F5F1E6')
    expect(StyleSheet.flatten(lastPicker().triggerStyle)).toEqual(expect.objectContaining({ borderRadius: 999, backgroundColor: expect.any(String) }))
  })

  it('leave Home opaque over a Stage, unless the pack shows the stage behind it, its buttons plain either way', async () => {
    await renderHome({ Stage: () => null })
    expect(rootBackground()).toBe('#FFFFFF')

    await renderHome({ Stage: () => null, stageBehindHome: true })
    expect(rootBackground()).toBe('transparent')
    expect(iconColor('Settings')).toBe('#000000')
    expect(lastPicker().triggerStyle).toBeUndefined()
  })

  it('draw Home in white over a stage that is dark in light mode, and only where the stage shows', async () => {
    await renderHome({ Stage: () => null, stageBehindHome: true, stageDark: true })
    expect(iconColor('Settings')).toBe('#FFFFFF')
    expect(iconColor('Stats & Achievements')).toBe('#FFFFFF')

    await renderHome({ Stage: () => null, stageDark: true })
    expect(rootBackground()).toBe('#FFFFFF')
    expect(iconColor('Settings')).toBe('#000000')
  })

  it('leave Home opaque when it asks for a stage behind it with none', async () => {
    await renderHome({ stageBehindHome: true })

    expect(rootBackground()).toBe('#FFFFFF')
  })
})

describe("Home's own content while the app opening plays (HomeIntroProvider)", () => {
  // The layer a view sits in that sets its presses, from the view up.
  const pressLayer = (label: string) => {
    let layer = screen.getByLabelText(label, { includeHiddenElements: true }).parent
    while (layer && layer.props.pointerEvents === undefined) layer = layer.parent
    return layer
  }
  // Home in a pack whose Provider mounts the opening. Reanimated's mock animates nothing, so its hero holds it at the
  // start, neither played nor skipped, until `skip`.
  let skip = () => {}
  const renderOpening = () => {
    const HeroTitle = () => {
      skip = useHomeIntro().skip
      return null
    }
    const pack = standInPack([klondike, spider, pong], { HeroTitle })
    return render(
      <HomeIntroProvider>
        <HomeScreen />
      </HomeIntroProvider>,
      { wrapper: shellWrapper(pack, standInStore(pack)) }
    )
  }

  it("is held back at the opening's opacity, from presses and a screen reader", async () => {
    await renderOpening()

    const layer = pressLayer('Settings')
    expect(layer?.props.pointerEvents).toBe('none')
    expect(StyleSheet.flatten(layer?.props.style).opacity).toBe(0)
    expect(screen.queryByLabelText('Settings')).toBeNull()
    expect(screen.queryByText('Game klondike')).toBeNull()
    expect(screen.getByText('Game klondike', { includeHiddenElements: true })).toBeTruthy()
  })

  it('shows, taking presses, once the opening is over', async () => {
    await renderOpening()
    await act(async () => skip())

    expect(pressLayer('Settings')?.props.pointerEvents).toBe('box-none')
    expect(screen.getByText('Game klondike')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByLabelText('Settings')))
    expect(mockSettings.mock.lastCall![0]).toMatchObject({ visible: true })
  })

  it('shows from the start in a pack with no opening', async () => {
    await renderHome()
    expect(pressLayer('Settings')?.props.pointerEvents).toBe('box-none')
    expect(screen.getByText('Game klondike')).toBeTruthy()
  })
})
