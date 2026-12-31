import { useDialogSurface } from '@rific/dialogs'
import { type DialFace, type MenuSurface, useDialFace, useMenuLook } from '@tastic/hud/chrome'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { type ReactElement, type ReactNode, useLayoutEffect, useState } from 'react'
import { Dimensions, Platform, StyleSheet, Text, View } from 'react-native'
import * as RNPaper from 'react-native-paper'
import { Provider as ReduxProvider } from 'react-redux'
import type { Persistor } from 'redux-persist'

import { SettingsDialog } from '../components/SettingsDialog'
import { HomeIntroPicture, HomeIntroProvider, useHomeIntro } from '../homeIntro'
import { useLastActiveGame } from '../hooks/useLastActiveGame'
import { PackProvider } from '../PackContext'
import { appSettingsActions } from '../redux/appSettingsSlice'
import { RootLayout } from '../RootLayout'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import { toastStackFrame } from '../toastFrame'
import type { PackDefinition, StackScreenOptions } from '../types'

// The pack's root pieces in RootLayout (Backdrop, Provider, useScreenOptions, a game's keepStatusBar,
// Toaster, previewColor) and Settings' edgeGuard. The real RootLayout over the
// real store, with what needs a native runtime replaced: the fonts, persistence, Theme, the profiles
// gate, the safe area, the How to Play host and the update dialog pass their children through, and expo-router's
// stack, the navigation theme, the toaster, hud's frame and the profile color provider record what
// they're handed.

let mockDark = false
let mockPathname = '/'
const mockStack = jest.fn((_options: StackScreenOptions) => {})
let mockListeners: (args: { route: { name: string } }) => { transitionEnd: (event: { data: { closing: boolean } }) => void }
const mockScreen = jest.fn((_props: { name: string; options?: unknown }) => {})
type MockScreenLayout = (args: { navigation: { isFocused: () => boolean; addListener: (event: 'focus' | 'blur', callback: () => void) => () => void }; children: ReactElement }) => ReactElement
let mockScreenLayout: MockScreenLayout | undefined
const mockNavigationTheme = jest.fn((_value: { dark: boolean; colors: { background: string } }) => {})
const mockRootBackground = jest.fn((dark: boolean) => ({ contentStyle: { backgroundColor: dark ? 'black' : 'white' } }))
const mockToastProvider = jest.fn((_props: { paper?: unknown }) => {})
const mockToaster = jest.fn((_props: { position?: string; wrapperStyle?: object; limit?: number; historyButton?: unknown; clearButton?: unknown; renderFrame?: (stack: ReactNode) => ReactNode }) => {})
let mockInsets = { top: 0, right: 0, bottom: 0, left: 0 }
const mockFrame = jest.fn((_props: object) => {})
const mockColorPreview = jest.fn((_preview: (hex: string) => string) => {})
const mockBaseSettings = jest.fn((_props: object) => {})

jest.mock('expo-router', () => {
  const { View: RNView } = require('react-native')
  const Stack = ({ screenOptions, screenListeners, screenLayout, children }: { screenOptions: StackScreenOptions; screenListeners: typeof mockListeners; screenLayout?: MockScreenLayout; children: ReactNode }) => {
    mockStack(screenOptions)
    mockListeners = screenListeners
    mockScreenLayout = screenLayout
    return <RNView testID='stack'>{children}</RNView>
  }
  Stack.Screen = (props: { name: string; options?: unknown }) => {
    mockScreen(props)
    return null
  }
  return {
    Stack,
    DarkTheme: { dark: true, colors: { background: 'rgb(1, 1, 1)', card: 'rgb(2, 2, 2)' } },
    DefaultTheme: { dark: false, colors: { background: 'rgb(242, 242, 242)', card: 'rgb(255, 255, 255)' } },
    ThemeProvider: ({ value, children }: { value: { dark: boolean; colors: { background: string } }; children: ReactNode }) => {
      mockNavigationTheme(value)
      return <RNView testID='navigation-theme'>{children}</RNView>
    },
    usePathname: () => mockPathname,
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }
  }
})
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), SafeAreaProvider: ({ children }: { children: ReactNode }) => children, useSafeAreaInsets: () => mockInsets }))
jest.mock('../components/Fonts', () => ({ Fonts: ({ children }: { children: ReactNode }) => children }))
jest.mock('../components/Providers', () => {
  const { Provider: StoreProvider } = require('react-redux')
  return { Providers: ({ store, children }: { store: never; children: ReactNode }) => <StoreProvider store={store}>{children}</StoreProvider> }
})
jest.mock('../components/Theme', () => ({ Theme: ({ children }: { children: ReactNode }) => children }))
jest.mock('../components/GuideHost', () => ({ GuideHost: ({ children }: { children: ReactNode }) => children }))
jest.mock('../components/UpdateToast', () => ({ UpdateToast: () => null }))
const mockMarkSplashReady = jest.fn()
jest.mock('../splashGate', () => ({ markSplashReady: (gate: string) => mockMarkSplashReady(gate), SplashGate: ({ children }: { children: ReactNode }) => children }))
jest.mock('../hooks/useProfiles', () => ({ ProfilesProvider: ({ children }: { children: ReactNode }) => children, useProfiles: () => ({ loaded: true, profiles: [], lastSelected: { 1: null, 2: null } }) }))
jest.mock('@rific/auto-paper', () => ({ ...jest.requireActual('@rific/auto-paper'), useAutoPaperTheme: () => ({ dark: mockDark, colors: {} }) }))
jest.mock('@rific/toaster', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@rific/toaster'),
    ToastProvider: ({ children, ...props }: { children: ReactNode; paper?: unknown }) => {
      mockToastProvider(props)
      return children
    },
    Toaster: (props: Parameters<typeof mockToaster>[0]) => {
      mockToaster(props)
      return <RNView testID='shell-toaster' />
    }
  }
})
jest.mock('@rific/updater/toast', () => ({ ...jest.requireActual('@rific/updater/toast'), useUpdateErrorToast: () => () => {} }))
jest.mock('../hooks/useThemedRootBackground', () => ({
  useThemedRootBackground: (dark: boolean) => mockRootBackground(dark)
}))
jest.mock('@rific/dialogs', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@rific/dialogs'),
    ScreenFrame: ({ children, ...props }: { children: ReactNode }) => {
      mockFrame(props)
      return <RNView testID='screen-frame'>{children}</RNView>
    }
  }
})
jest.mock('@tastic/hud/chrome', () => ({
  ...jest.requireActual('@tastic/hud/chrome'),
  BaseSettingsDialog: (props: object) => {
    mockBaseSettings(props)
    return null
  }
}))
jest.mock('@tastic/profile', () => ({
  ...jest.requireActual('@tastic/profile'),
  ProfileColorProvider: ({ children, preview }: { children: ReactNode; preview: (hex: string) => string }) => {
    mockColorPreview(preview)
    return children
  }
}))

const pong = standInGame('pong')
const klondike = standInGame('klondike', { keepStatusBar: true })

async function renderRoot(overrides: Partial<PackDefinition> = {}) {
  const pack = standInPack([pong, klondike], overrides)
  await render(<RootLayout pack={pack} store={standInStore(pack) as never} persistor={{} as Persistor} />)
}

const lastScreenOptions = () => mockStack.mock.lastCall![0]
const playOptions = () => mockScreen.mock.calls.map(([props]) => props).find((props) => props.name === 'play/[game]')!.options as (args: { route: { params?: object } }) => object

beforeEach(() => {
  mockDark = false
  mockPathname = '/'
  mockInsets = { top: 0, right: 0, bottom: 0, left: 0 }
  ;[mockStack, mockScreen, mockNavigationTheme, mockRootBackground, mockToastProvider, mockToaster, mockFrame, mockColorPreview, mockBaseSettings].forEach((mock) => mock.mockClear())
})

// The splash held until the stack's first screen is drawn: the other gates open a second or more before it on
// a slow phone, and the splash faded to the theme's plain background.
describe("the splash waits for the stack's first screen", () => {
  let frames: FrameRequestCallback[] = []
  const frame = () => frames.splice(0).forEach((callback) => callback(0))

  beforeEach(() => {
    frames = []
    jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback))
    mockMarkSplashReady.mockClear()
  })
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['with a Backdrop', { Backdrop: () => null }],
    ['without one', {}]
  ])('and lifts two frames after its first layout, once, %s', async (_name, overrides) => {
    await renderRoot(overrides)
    frame()
    frame()
    expect(mockMarkSplashReady).not.toHaveBeenCalled()

    const root = screen.getByTestId('navigation-theme').parent!
    const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 874 } } }
    await fireEvent(root, 'layout', layout)
    frame()
    expect(mockMarkSplashReady).not.toHaveBeenCalled()
    frame()
    expect(mockMarkSplashReady).toHaveBeenCalledTimes(1)
    expect(mockMarkSplashReady).toHaveBeenCalledWith('screen')

    await fireEvent(root, 'layout', layout)
    frame()
    frame()
    expect(mockMarkSplashReady).toHaveBeenCalledTimes(1)
  })

  // Home opening on the splash's picture (homeIntro.tsx), loaded in the background where it came with an update.
  it("and two frames after Home's own copy of its picture is drawn, where that takes longer", async () => {
    let load = () => {}
    const Provider = ({ children }: { children: ReactNode }) => {
      const [drawn, setDrawn] = useState(false)
      load = () => setDrawn(true)
      return (
        <HomeIntroProvider>
          <HomeIntroPicture active size={200} splashWidth={150} drawn={drawn}>
            {null}
          </HomeIntroPicture>
          {children}
        </HomeIntroProvider>
      )
    }
    await renderRoot({ Provider })
    await fireEvent(screen.getByTestId('navigation-theme').parent!, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 874 } } })
    for (let i = 0; i < 6; i++) frame()
    expect(mockMarkSplashReady).not.toHaveBeenCalled()

    await act(async () => load())
    frame()
    expect(mockMarkSplashReady).not.toHaveBeenCalled()
    frame()
    expect(mockMarkSplashReady.mock.calls).toEqual([['screen']])
  })
})

// A launch going back into a game holds the splash until that game's play screen is mounted: it lifted on Home's
// menu for half a second first (a slow phone, 0.21.0). Mounted, not its transition's end: Android draws nothing
// under a held splash, so no transition runs (a launch that waited for it sat on the splash for seconds).
describe('a launch going back into a game', () => {
  let frames: FrameRequestCallback[] = []
  const frame = () => frames.splice(0).forEach((callback) => callback(0))
  // Stands in for the Home that resumes, which is on the stack.
  let resume: ReturnType<typeof useLastActiveGame>
  const Resuming = () => {
    const value = useLastActiveGame()
    useLayoutEffect(() => {
      value.beginResume()
      resume = value
    }, [value])
    return null
  }
  const ended = (name: string, closing: boolean) => act(async () => mockListeners({ route: { name } }).transitionEnd({ data: { closing } }))

  beforeEach(async () => {
    frames = []
    jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback))
    mockMarkSplashReady.mockClear()
    await renderRoot({ Backdrop: Resuming })
    await fireEvent(screen.getByTestId('navigation-theme').parent!, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 874 } } })
    for (let i = 0; i < 4; i++) frame()
  })
  afterEach(() => jest.restoreAllMocks())

  it("holds the splash past the stack's first layout, until the play screen is mounted, then two frames", async () => {
    expect(mockMarkSplashReady).not.toHaveBeenCalled()

    await act(async () => resume.playScreenUp())
    expect(resume.resumeState()).toBe('up')
    frame()
    expect(mockMarkSplashReady).not.toHaveBeenCalled()
    frame()
    expect(mockMarkSplashReady.mock.calls).toEqual([['screen']])
  })

  it('lets Home draw its menu only once the play screen has come in, whatever else comes or goes', async () => {
    await act(async () => resume.playScreenUp())
    await ended('index', false)
    await ended('loadout/[game]', false)
    await ended('play/[game]', true)
    expect(resume.resumeState()).toBe('up')

    await ended('play/[game]', false)
    expect(resume.resumeState()).toBe('idle')
  })

  it('lifts the splash, once, when Home gives up waiting', async () => {
    await act(async () => resume.endResume())
    frame()
    frame()
    await act(async () => resume.playScreenUp())
    await ended('play/[game]', false)
    frame()
    frame()
    expect(mockMarkSplashReady.mock.calls).toEqual([['screen']])
    expect(resume.resumeState()).toBe('idle')
  })
})

// The phone's own appearance never reaches these: what they follow is the app's theme (mockDark).
describe("the root follows the app's theme", () => {
  it('in a light theme: a white root, the navigation theme on the same white, and dark status bar text', async () => {
    await renderRoot()

    expect(mockRootBackground).toHaveBeenLastCalledWith(false)
    expect(lastScreenOptions().contentStyle).toEqual({ backgroundColor: 'white' })
    expect(within(screen.getByTestId('navigation-theme')).getByTestId('stack')).toBeTruthy()
    expect(mockNavigationTheme.mock.lastCall![0]).toEqual({ dark: false, colors: { background: 'white', card: 'rgb(255, 255, 255)' } })
    expect(lastScreenOptions().statusBarStyle).toBe('dark')
  })

  it("in a dark theme: a black root, the navigation theme on the same black (never DefaultTheme's light grey), and light status bar text", async () => {
    mockDark = true
    await renderRoot()

    expect(mockRootBackground).toHaveBeenLastCalledWith(true)
    expect(lastScreenOptions().contentStyle).toEqual({ backgroundColor: 'black' })
    expect(mockNavigationTheme.mock.lastCall![0]).toEqual({ dark: true, colors: { background: 'black', card: 'rgb(2, 2, 2)' } })
    expect(lastScreenOptions().statusBarStyle).toBe('light')
  })

  it("lets the pack's own screen options set the status bar's style over the shell's", async () => {
    await renderRoot({ useScreenOptions: () => ({ statusBarStyle: 'light' }) })

    expect(lastScreenOptions().statusBarStyle).toBe('light')
  })
})

// Settings as a full page is on the theme's surface and runs under the status bar, whatever the pack styles the bar for under it.
describe("the status bar over Settings' page", () => {
  const Backdrop = () => <View testID='backdrop' />
  const optionsOf = (name: string) => mockScreen.mock.calls.map(([props]) => props).findLast((props) => props.name === name)?.options as StackScreenOptions | undefined
  const settings = (visible: boolean) => <SettingsDialog visible={visible} onDismiss={() => {}} />

  // Settings beside the root, as a screen in the stack would have it
  async function renderWith(overrides: Partial<PackDefinition>, visible: boolean) {
    const pack = standInPack([pong], overrides)
    const store = standInStore(pack)
    const Settings = shellWrapper(pack, store)
    const tree = (shown: boolean) => (
      <>
        <RootLayout pack={pack} store={store as never} persistor={{} as Persistor} />
        <Settings>{settings(shown)}</Settings>
      </>
    )
    const { rerender } = await render(tree(visible))
    return (shown: boolean) => rerender(tree(shown))
  }

  afterEach(() => {
    mockDark = false
  })

  it("is dark on a light page over a pack's felt, and the pack's again once it closes", async () => {
    const show = await renderWith({ Backdrop, useScreenOptions: () => ({ statusBarStyle: 'light' }) }, true)
    expect(lastScreenOptions().statusBarStyle).toBe('dark')

    await show(false)
    expect(lastScreenOptions().statusBarStyle).toBe('light')
  })

  it('is dark on a light page over a dark Stage, on Home and the loadouts too', async () => {
    const show = await renderWith({ Stage: Backdrop, stageDark: true, stageBehindHome: true }, true)
    expect([optionsOf('index'), optionsOf('loadout/[game]')]).toEqual([{ statusBarStyle: 'dark' }, { statusBarStyle: 'dark' }])

    await show(false)
    expect([optionsOf('index'), optionsOf('loadout/[game]')]).toEqual([{ statusBarStyle: 'light' }, { statusBarStyle: 'light' }])
  })

  it('is light on a dark page', async () => {
    mockDark = true
    await renderWith({}, true)
    expect(lastScreenOptions().statusBarStyle).toBe('light')
  })
})

// iOS slides a replaced screen in by the incoming screen's animationTypeForReplace (a push by default). A
// replace is a way back everywhere but onto a play screen (safeBack's fallback, a dismissTo with nothing to
// pop to, a Redirect out of an unknown game), so it slides back; onto a play screen it only ever opens one.
describe('a replace', () => {
  it('slides in as a step back, but onto a play screen, with or without a backdrop', async () => {
    for (const overrides of [{}, { Backdrop: () => <View /> }]) {
      mockStack.mockClear()
      mockScreen.mockClear()
      await renderRoot(overrides)

      expect(lastScreenOptions().animationTypeForReplace).toBe('pop')
      expect(playOptions()({ route: { params: { game: 'klondike' } } })).toEqual(expect.objectContaining({ animationTypeForReplace: 'push' }))
    }
  })
})

describe("a pack's Backdrop", () => {
  const Backdrop = () => <View testID='backdrop' />

  it('leaves a pack without one with no backdrop and no crossfade', async () => {
    await renderRoot()

    expect(screen.queryByTestId('backdrop')).toBeNull()
    expect(lastScreenOptions()).not.toHaveProperty('animation')
  })

  it('is drawn once behind the stack, seen through its two layers, with the root window and status bar kept dark', async () => {
    await renderRoot({ Backdrop })

    expect(screen.getAllByTestId('backdrop')).toHaveLength(1)
    const ids = screen.toJSON() && JSON.stringify(screen.toJSON())
    expect(ids!.indexOf('"backdrop"')).toBeLessThan(ids!.indexOf('"navigation-theme"'))
    expect(within(screen.getByTestId('navigation-theme')).getByTestId('stack')).toBeTruthy()
    expect(mockNavigationTheme.mock.lastCall![0]).toEqual({ dark: true, colors: { background: 'transparent', card: 'rgb(2, 2, 2)' } })
    expect(lastScreenOptions().contentStyle).toEqual({ backgroundColor: 'transparent' })
    // Light mode too: the backdrop is dark, and a light root window would flash white around it, and
    // dark status bar text would vanish on it.
    expect(mockRootBackground).toHaveBeenLastCalledWith(true)
    expect(lastScreenOptions().statusBarStyle).toBe('light')
    // iOS keeps its own push (Android crossfades).
    expect(lastScreenOptions().animation).toBeUndefined()
  })
})

describe("a pack's Stage", () => {
  const Stage = () => <View testID='stage' />

  it('is drawn once behind the stack, seen through its two layers, with the root window and status bar on the theme, and every screen crossfading', async () => {
    await renderRoot({ Stage })

    expect(screen.getAllByTestId('stage')).toHaveLength(1)
    const ids = screen.toJSON() && JSON.stringify(screen.toJSON())
    expect(ids!.indexOf('"stage"')).toBeLessThan(ids!.indexOf('"navigation-theme"'))
    expect(mockNavigationTheme.mock.lastCall![0].colors.background).toBe('transparent')
    expect(lastScreenOptions().contentStyle).toEqual({ backgroundColor: 'transparent' })
    expect(mockRootBackground).toHaveBeenLastCalledWith(false)
    expect(lastScreenOptions().statusBarStyle).toBe('dark')
    expect(lastScreenOptions().animation).toBe('fade')
  })

  // AtlasTastic's globe in space (2026-12-21): dark in light mode too, so the status bar's text is light on the screens
  // that show it, and the theme's on the ones that cover it (the stats screen, Profiles).
  it("has light status bar text on the loadouts, and on Home where it shows, when it's dark whatever the theme", async () => {
    const optionsOf = (name: string) => mockScreen.mock.calls.map(([props]) => props).findLast((props) => props.name === name)?.options
    await renderRoot({ Stage, stageBehindHome: true, stageDark: true })
    expect(optionsOf('index')).toEqual({ statusBarStyle: 'light' })
    expect(optionsOf('loadout/[game]')).toEqual({ statusBarStyle: 'light' })
    expect(lastScreenOptions().statusBarStyle).toBe('dark')

    mockScreen.mockClear()
    await renderRoot({ Stage, stageDark: true })
    expect(optionsOf('index')).toBeUndefined()
    expect(optionsOf('loadout/[game]')).toEqual({ statusBarStyle: 'light' })

    mockScreen.mockClear()
    await renderRoot({ Stage, stageBehindHome: true })
    expect(optionsOf('index')).toBeUndefined()
    expect(optionsOf('loadout/[game]')).toBeUndefined()
  })

  describe('each screen over it', () => {
    const listeners: Record<string, (event: { data?: { closing?: boolean } }) => void> = {}
    const navigation = { isFocused: () => true, addListener: (event: string, callback: (event: { data?: { closing?: boolean } }) => void) => ((listeners[event] = callback), () => delete listeners[event]) }
    const opacity = () => StyleSheet.flatten(screen.getByTestId('stage-screen-content').parent!.props.style).opacity
    const fire = async (event: string, closing?: boolean) => {
      await act(async () => listeners[event](closing === undefined ? {} : { data: { closing } }))
    }
    // Rendered again after each event: the mock's animated style is read at render.
    const layout = () => {
      const Layout = mockScreenLayout!
      return <Layout navigation={navigation}>{<View testID='stage-screen-content' />}</Layout>
    }
    const platform = Platform.OS
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => {
      jest.useRealTimers()
      Platform.OS = platform
    })

    it('fades out as the transition covering it starts and in as the one showing it again starts, not before', async () => {
      await renderRoot({ Stage })
      const view = await render(layout())
      // A screen opening is shown already: the stack's own fade brings it in.
      expect(opacity()).toBe(1)
      // Covered: the navigation state has moved on, but the native push hasn't started yet.
      await fire('blur')
      await view.rerender(layout())
      expect(opacity()).toBe(1)
      await fire('transitionStart', true)
      await view.rerender(layout())
      expect(opacity()).toBe(0)
      // Shown again: nothing till the native pop starts.
      await fire('focus')
      await view.rerender(layout())
      expect(opacity()).toBe(0)
      await fire('transitionStart', false)
      await view.rerender(layout())
      expect(opacity()).toBe(1)
      // The wait for a transition, called off by the one that came.
      await act(async () => jest.advanceTimersByTime(2000))
      await view.rerender(layout())
      expect(opacity()).toBe(1)
    })

    it('fades on focus and blur alone when no transition comes, and at once on the web', async () => {
      await renderRoot({ Stage })
      const view = await render(layout())
      await fire('blur')
      await act(async () => jest.advanceTimersByTime(1400))
      await view.rerender(layout())
      expect(opacity()).toBe(1)
      await act(async () => jest.advanceTimersByTime(200))
      await view.rerender(layout())
      expect(opacity()).toBe(0)

      Platform.OS = 'web'
      await fire('focus')
      await view.rerender(layout())
      expect(opacity()).toBe(1)
    })
  })

  it('gives way to a Backdrop', async () => {
    await renderRoot({ Stage, Backdrop: () => <View testID='backdrop' /> })
    expect(mockScreenLayout).toBeUndefined()

    expect(screen.queryByTestId('stage')).toBeNull()
    expect(screen.getAllByTestId('backdrop')).toHaveLength(1)
  })
})

describe("the pack's root pieces", () => {
  it("merges the pack's screen options after the shell's", async () => {
    await renderRoot({ useScreenOptions: () => ({ statusBarStyle: 'light', animation: 'fade', contentStyle: { backgroundColor: 'red' } }) })

    expect(lastScreenOptions()).toEqual(expect.objectContaining({ statusBarStyle: 'light', animation: 'fade', contentStyle: { backgroundColor: 'red' } }))
  })

  it('hides the status bar on a play screen for the whole round, but where the game keeps it', async () => {
    await renderRoot()

    expect(playOptions()({ route: { params: { game: 'pong' } } })).toEqual({ statusBarHidden: true, animationTypeForReplace: 'push' })
    expect(playOptions()({ route: { params: { game: 'klondike' } } })).toEqual({ animationTypeForReplace: 'push' })
  })

  // Edge Guard's Android half: sticky immersive on a play screen (see RootLayout's PLAY_OPTIONS).
  describe('Edge Guard on Android', () => {
    async function renderWithEdgeGuard(on: boolean, overrides: Partial<PackDefinition> = {}) {
      const pack = standInPack([pong, klondike], overrides)
      const store = standInStore(pack)
      store.dispatch(appSettingsActions.initialize({ deferBottomEdgeGestures: on }))
      await render(<RootLayout pack={pack} store={store as never} persistor={{} as Persistor} />)
    }

    let platform: jest.ReplaceProperty<typeof Platform.OS>
    beforeEach(() => {
      platform = jest.replaceProperty(Platform, 'OS', 'android')
    })

    afterEach(() => {
      platform.restore()
    })

    it('hides both bars on every play screen while it is on, a game that keeps its status bar too', async () => {
      await renderWithEdgeGuard(true)

      expect(playOptions()({ route: { params: { game: 'pong' } } })).toEqual({ statusBarHidden: true, navigationBarHidden: true, animationTypeForReplace: 'push' })
      expect(playOptions()({ route: { params: { game: 'klondike' } } })).toEqual({ statusBarHidden: true, navigationBarHidden: true, animationTypeForReplace: 'push' })
    })

    it('keeps the navigation bar while it is off, and leaves the status bar to the game', async () => {
      await renderWithEdgeGuard(false)

      expect(playOptions()({ route: { params: { game: 'pong' } } })).toEqual({ statusBarHidden: true, navigationBarHidden: false, animationTypeForReplace: 'push' })
      expect(playOptions()({ route: { params: { game: 'klondike' } } })).toEqual({ navigationBarHidden: false, animationTypeForReplace: 'push' })
    })

    it('hides nothing for a pack with edgeGuard false, even with the setting left on', async () => {
      await renderWithEdgeGuard(true, { edgeGuard: false })

      expect(playOptions()({ route: { params: { game: 'pong' } } })).toEqual({ statusBarHidden: true, navigationBarHidden: false, animationTypeForReplace: 'push' })
    })
  })

  it('adds nothing to the play options on iOS, where Edge Guard is the swizzle', async () => {
    const pack = standInPack([pong, klondike])
    const store = standInStore(pack)
    store.dispatch(appSettingsActions.initialize({ deferBottomEdgeGestures: true }))
    await render(<RootLayout pack={pack} store={store as never} persistor={{} as Persistor} />)

    expect(playOptions()({ route: { params: { game: 'pong' } } })).toEqual({ statusBarHidden: true, animationTypeForReplace: 'push' })
  })

  it("mounts the pack's own Provider around the stack", async () => {
    const Provider = ({ children }: { children: ReactNode }) => <View testID='pack-provider'>{children}</View>
    await renderRoot({ Provider })

    expect(within(screen.getByTestId('pack-provider')).getByTestId('stack')).toBeTruthy()
  })

  it("mounts every game's Provider but a game's without one", async () => {
    const pack = standInPack([standInGame('pong', { Provider: ({ children }) => <View testID='pong-provider'>{children}</View> }), standInGame('klondike', { Provider: undefined })])
    await render(<RootLayout pack={pack} store={standInStore(pack) as never} persistor={{} as Persistor} />)

    expect(within(screen.getByTestId('pong-provider')).getByTestId('stack')).toBeTruthy()
  })

  it("draws the pack's Toaster in a pass-through frame, with no Paper to portal it out", async () => {
    const Toaster = () => <Text testID='pack-toaster'>toasts</Text>
    await renderRoot({ Toaster })

    expect(within(screen.getByTestId('screen-frame')).getByTestId('pack-toaster')).toBeTruthy()
    expect(mockFrame).toHaveBeenLastCalledWith(expect.objectContaining({ passThrough: true }))
    expect(screen.queryByTestId('shell-toaster')).toBeNull()
    expect(mockToastProvider.mock.lastCall![0].paper).toBeUndefined()
  })

  it("keeps the shell's own toaster, with Paper, for a pack without one", async () => {
    await renderRoot()

    expect(screen.getByTestId('shell-toaster')).toBeTruthy()
    expect(mockToastProvider.mock.lastCall![0].paper).toBe(RNPaper)
  })

  it("draws the shell's own toasts at the top, below the header, one at a time", async () => {
    mockInsets = { top: 47, right: 0, bottom: 34, left: 59 }
    await renderRoot()

    const props = mockToaster.mock.lastCall![0]
    expect(props.position).toBe('top')
    expect(props.wrapperStyle).toEqual(toastStackFrame(Dimensions.get('window').width, { left: 59, right: 0 }))
    expect(props).toMatchObject({ limit: 1, historyButton: null, clearButton: null })
  })

  it("lays the shell's own toasts in a pass-through frame", async () => {
    await renderRoot()

    await render(<>{mockToaster.mock.lastCall![0].renderFrame!(<Text testID='toast-stack'>toast</Text>)}</>)
    expect(within(screen.getByTestId('screen-frame')).getByTestId('toast-stack')).toBeTruthy()
    expect(mockFrame).toHaveBeenLastCalledWith(expect.objectContaining({ passThrough: true }))
  })

  it("draws every profile color through the pack's previewColor, in the live mode", async () => {
    const previewColor = jest.fn((hex: string, dark: boolean) => `${hex}-${dark ? 'dark' : 'light'}`)
    mockDark = true
    await renderRoot({ previewColor })

    expect(mockColorPreview.mock.lastCall![0]('#ff0000')).toBe('#ff0000-dark')
  })

  it('mounts no color preview for a pack without one', async () => {
    await renderRoot()

    expect(mockColorPreview).not.toHaveBeenCalled()
  })
})

describe("Settings' Edge Guard row", () => {
  async function renderSettings(overrides: Partial<PackDefinition>) {
    const pack = standInPack([pong], overrides)
    await render(
      <ReduxProvider store={standInStore(pack)}>
        <PackProvider pack={pack}>
          <SettingsDialog visible onDismiss={() => {}} />
        </PackProvider>
      </ReduxProvider>
    )
    return mockBaseSettings.mock.lastCall![0]
  }

  it('is handed to hud by default', async () => {
    expect(await renderSettings({})).toEqual(expect.objectContaining({ deferBottomEdgeGestures: false, onDeferBottomEdgeGestures: expect.any(Function) }))
  })

  it('is left out for a pack with edgeGuard false', async () => {
    const props = await renderSettings({ edgeGuard: false })

    expect(props).not.toHaveProperty('deferBottomEdgeGestures')
    expect(props).not.toHaveProperty('onDeferBottomEdgeGestures')
  })
})

describe("the app opening (the pack's Provider mounting HomeIntroProvider)", () => {
  const Provider = ({ children }: { children: ReactNode }) => (
    <HomeIntroProvider>
      {children}
      <Playing />
    </HomeIntroProvider>
  )
  const Playing = () => <Text testID='opening'>{useHomeIntro().playing ? 'playing' : 'over'}</Text>
  const opening = () => screen.getByTestId('opening').props.children

  it('waits for Home where the app opens on it', async () => {
    await renderRoot({ Provider })
    expect(opening()).toBe('playing')
  })

  it('is over at once where the app opens on another screen, so Home gone to later plays none', async () => {
    mockPathname = '/play/pong'
    await renderRoot({ Provider })
    expect(opening()).toBe('over')
  })

  it("isn't ended by leaving Home for another screen while it plays", async () => {
    await renderRoot({ Provider })
    mockPathname = '/stats'
    await act(async () => screen.rerender(<RootLayout pack={standInPack([pong, klondike], { Provider })} store={standInStore(standInPack([pong, klondike])) as never} persistor={{} as Persistor} />))
    expect(opening()).toBe('playing')
  })
})

// The resume is Home's too: a Home gone to later, from a link straight to another screen, has none to do.
describe('the game a launch would go back into', () => {
  let consume: ReturnType<typeof useLastActiveGame>['consumeResumeGame']
  const Probe = () => {
    consume = useLastActiveGame().consumeResumeGame
    return null
  }
  const openWith = async (pathname: string) => {
    mockPathname = pathname
    const pack = standInPack([pong, klondike], { Backdrop: Probe })
    await render(<RootLayout pack={pack} store={standInStore(pack, 'klondike') as never} persistor={{} as Persistor} />)
  }

  it('waits for Home where the app opens on it', async () => {
    await openWith('/')
    expect(consume()).toBe('klondike')
  })

  it('is dropped where the app opens on another screen', async () => {
    await openWith('/loadout/pong')
    expect(consume()).toBeNull()
  })
})

// PackDefinition.DialogSurface, TiltTastic's wooden frame (2026-12-23).
describe("what a pack's dialogs are made of", () => {
  const surfaceSeen = async (overrides: Partial<PackDefinition>) => {
    let seen: unknown = 'never drawn'
    const Provider = ({ children }: { children: ReactNode }) => {
      const surface = useDialogSurface()
      useLayoutEffect(() => {
        seen = surface
      })
      return children
    }
    await renderRoot({ Provider, ...overrides })
    return seen
  }

  it("is the pack's own surface where it has one", async () => {
    const DialogSurface = () => null
    expect(await surfaceSeen({ DialogSurface })).toBe(DialogSurface)
  })

  it("is the theme's without one", async () => {
    expect(await surfaceSeen({})).toBeUndefined()
  })
})

// PackDefinition.menuSurface and dialFace, TiltTastic's framed menus and turned dials (2026-12-23).
describe("what a pack's menus and dials are made of", () => {
  const seen = async (overrides: Partial<PackDefinition>) => {
    let look: { background: string; face: DialFace | undefined } | undefined
    const Provider = ({ children }: { children: ReactNode }) => {
      const { background } = useMenuLook({ color: '#123456', dark: false, borderWidth: 2 })
      const face = useDialFace()
      useLayoutEffect(() => {
        look = { background, face }
      })
      return children
    }
    await renderRoot({ Provider, ...overrides })
    return look
  }

  it("are the pack's own where it has them", async () => {
    const colors = { background: '#F4E8D3', text: '#332214', muted: '#664E38', edge: '#96693F' }
    const menuSurface: MenuSurface = { Surface: () => null, edgeWidth: 5, light: colors, dark: colors }
    const dialFace: DialFace = { Face: () => null }
    expect(await seen({ menuSurface, dialFace })).toEqual({ background: '#F4E8D3', face: dialFace })
  })

  it("are hud's without them", async () => {
    expect(await seen({})).toEqual({ background: '#FFFFFF', face: undefined })
  })
})
