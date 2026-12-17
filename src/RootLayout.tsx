import { useAutoPaperTheme } from '@rific/auto-paper'
import { Pressable } from '@rific/feedback-press'
import { Toaster, ToastProvider } from '@rific/toaster'
import { useThemedRootBackground } from '@tastic/core'
import { edgeGuardScreenOptions } from '@tastic/edge-guard'
import { DialogHeaderStyleProvider, LetteringProvider, ScreenFrame } from '@tastic/hud/chrome'
import { ProfileColorProvider } from '@tastic/profile'
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router'
import { ReactNode, useCallback, useMemo, useRef } from 'react'
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as RNPaper from 'react-native-paper'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Persistor } from 'redux-persist'

import { Fonts } from './components/Fonts'
import { GuideHost } from './components/GuideHost'
import { Providers } from './components/Providers'
import { Theme } from './components/Theme'
import { ToastHeaderProvider, useToastHeaderBottom } from './components/ToastHeader'
import { UpdateDialog } from './components/UpdateDialog'
import { WindowControlsInsets } from './components/WindowControlsInsets'
import { useAppSettings } from './hooks/useAppSettings'
import { LastActiveGameProvider, useLastActiveGame } from './hooks/useLastActiveGame'
import { ProfilesProvider, useProfiles } from './hooks/useProfiles'
import { PackProvider, usePack } from './PackContext'
import type { PackStore } from './redux/createPackStore'
import { markSplashReady, SplashGate } from './splashGate'
import { toastStackFrame } from './toastFrame'
import type { PackDefinition, PackGameDefinition } from './types'

// The pack's root: every provider the shell needs, the pack's games' own providers, and the stack.
// src/app/_layout.tsx hands it the pack (pack.ts) and its store, so nothing in shell/ imports a
// game or the pack itself.

// Sits below Theme so it can read the live theme. useThemedRootBackground (@tastic/core) keeps both
// the screens' contentStyle and the OS root window's own background on the live theme, which is what
// stops white flashing through the display's rounded corners during a push/pop transition. Passing
// false disables iOS's swipe-back gesture: otherwise it competes with the game's own pan gestures on
// a play screen and wins (confirmed on-device in LightCycles, where it kicked the player back to the title
// screen mid-round instead of turning their cycle). Web has no such OS-level gesture.
//
// The status bar is set through screen options because that is the only way left: an app linked
// against the iOS 27 SDK can't set the status bar app-wide, which is all React Native's StatusBar (and
// expo-status-bar) does on iOS, and with UIViewControllerBasedStatusBarAppearance on (each app's
// ios.infoPlist), every mounted StatusBar logs an error. So nothing in the app mounts one (Theme passes
// auto-paper's Provider statusBar={false}). A play screen hides the bar for the whole round (a screen's
// own options win over screenOptions); index is listed first so it stays the stack's first route. A
// game with keepStatusBar (Solitaire's) keeps the stack's bar instead.
//
// Edge Guard's Android half rides on the same options: with it on, @tastic/edge-guard's
// edgeGuardScreenOptions hides both bars on a play screen in sticky immersive mode, so a swipe from
// any edge only brings them back for a moment (iOS's half is Providers' EdgeGuardBridge). For the whole
// play screen, not just a live round: hiding a bar changes the safe area, so flipping it as a round
// starts or pauses would resize anything a game lays out from the insets mid-match. On Android it
// hides the status bar of a keepStatusBar game too, since a visible one pulls the shade in one swipe.
const PLAY_OPTIONS = { statusBarHidden: true }
const KEEP_STATUS_BAR_OPTIONS = {}

// Which way a replace slides on iOS (react-native-screens: the incoming screen's replaceAnimation picks
// it; a push unless told otherwise). A replace here is nearly always a way back with nothing beneath to
// pop to: safeBack's fallback to Home, a dismissTo whose screen isn't on the stack (a game's back to its
// setup screen after a deep link), a Redirect out of a game the pack doesn't have. So every screen slides
// a replace in as a pop, from the left, except a play screen, which a replace only ever opens (a loadout
// link to a game with nothing to set up). Android's crossfade over a backdrop and the web don't animate a
// direction.
const REPLACE_AS_BACK = { animationTypeForReplace: 'pop' as const }
const REPLACE_AS_FORWARD = { animationTypeForReplace: 'push' as const }

// The navigation theme is the root background too. React Navigation paints its theme's
// `colors.background` on the layers around every screen (the ScreenStack's container on native, each
// screen's wrapper on the web), and expo-router hands its container no theme, so that was always
// DefaultTheme's light grey: on iOS it showed in a sliding screen's rounded corners during every push and
// pop, whatever the app's theme. So the stack always gets a theme whose background is the root
// background's own color, and a pack's Backdrop (PackDefinition.Backdrop), drawn once behind the whole
// stack, gets a transparent one so it shows through both layers (contentStyle alone left an opaque light
// grey slab over Solitaire's felt on the web). Nothing else reads the navigation theme (headers are
// hidden; Paper has its own). Built as the stack renders, never at import, where a pack's tests may stand
// in for expo-router without its themes.
const TRANSPARENT_CONTENT = { backgroundColor: 'transparent' }

// The pack's own screen options (PackDefinition.useScreenOptions), as a hook every pack calls: an
// empty object without them.
const noScreenOptions = () => ({})

// Holds the splash until the stack's first screen is on the glass. The other gates open in the very commit
// that starts mounting the stack, and on a slow phone React Native draws that commit a second or more later:
// the splash faded to the theme's plain background and the first screen landed on it after 1 to 1.4 s (an LG
// Stylo 6, CardTastic). The stack's layout comes with that commit, whatever screen it opens on, and by the
// second frame after it Android has mounted it (nothing under a held splash is drawn), so the splash fades
// straight to the screen.
//
// A launch going back into a game (HomeScreen's resume) holds it until that game's play screen is mounted, or
// the splash would lift on an empty table first. Mounted, not come in: Android draws nothing under a held
// splash, so a transition waited for here would never run.
function useFirstScreenGate() {
  const { resumeState, subscribeResume } = useLastActiveGame()
  const marked = useRef(false)
  return useCallback(() => {
    if (marked.current) return
    marked.current = true
    const mark = () => requestAnimationFrame(() => requestAnimationFrame(() => markSplashReady('screen')))
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (resumeState() !== 'opening') {
          markSplashReady('screen')
          return
        }
        const unsubscribe = subscribeResume(() => {
          if (resumeState() === 'opening') return
          unsubscribe()
          mark()
        })
      })
    )
  }, [resumeState, subscribeResume])
}

// Tells a resume that its game's screen has come in (the end of the play screen's transition), so Home may
// draw its menu beneath it.
function useResumeShown() {
  const { endResume } = useLastActiveGame()
  return useCallback(
    ({ route }: { route: { name: string } }) => ({
      transitionEnd: (event: { data?: { closing?: boolean } }) => {
        if (route.name === PLAY_ROUTE && !event.data?.closing) endResume()
      }
    }),
    [endResume]
  )
}

const PLAY_ROUTE = 'play/[game]'

function AppStack() {
  const pack = usePack()
  const onFirstLayout = useFirstScreenGate()
  const screenListeners = useResumeShown()
  const { Backdrop } = pack
  const { dark } = useAutoPaperTheme()
  // Over a backdrop the root stays dark whatever the mode: a backdrop is a dark table (the felt), and a
  // light root window would flash white around it during a push or pop.
  const darkRoot = Backdrop ? true : dark
  const rootBackground = useThemedRootBackground(darkRoot, false)
  // The status bar's text follows the app's theme, not the phone's appearance (react-native-screens'
  // default `auto`), which drew dark text on a dark theme's black Home with the phone set to light.
  const statusBarStyle = darkRoot ? ('light' as const) : ('dark' as const)
  const packOptions = (pack.useScreenOptions ?? noScreenOptions)()
  // Over a backdrop every screen is transparent, and Android crossfades: its default push and pop hold
  // the outgoing screen opaque for ~450ms while the new one slides over it, which would show Home
  // straight through a transparent play screen. iOS keeps its own push.
  const backdropOptions = Backdrop ? { contentStyle: TRANSPARENT_CONTENT, animation: Platform.select({ android: 'fade' as const }) } : undefined
  const { edgeGuard = true } = pack
  const { deferBottomEdgeGestures } = useAppSettings().settings
  const edgeGuardOptions = useMemo(() => edgeGuardScreenOptions(edgeGuard && deferBottomEdgeGestures), [edgeGuard, deferBottomEdgeGestures])
  const playOptions = useCallback(
    ({ route }: { route: { params?: object } }) => {
      const id = (route.params as { game?: string } | undefined)?.game
      const statusBarOptions = pack.games.some((g) => g.id === id && g.keepStatusBar) ? KEEP_STATUS_BAR_OPTIONS : PLAY_OPTIONS
      return { ...statusBarOptions, ...edgeGuardOptions, ...REPLACE_AS_FORWARD }
    },
    [pack.games, edgeGuardOptions]
  )
  const navigationBackground = Backdrop ? TRANSPARENT_CONTENT.backgroundColor : rootBackground.contentStyle.backgroundColor
  const navigationTheme = useMemo(() => {
    const base = darkRoot ? DarkTheme : DefaultTheme
    return { ...base, colors: { ...base.colors, background: navigationBackground } }
  }, [darkRoot, navigationBackground])
  return (
    <View style={styles.root} onLayout={onFirstLayout}>
      {Backdrop && <Backdrop />}
      <NavigationThemeProvider value={navigationTheme}>
        <Stack screenListeners={screenListeners} screenOptions={{ ...rootBackground, statusBarStyle, ...REPLACE_AS_BACK, ...backdropOptions, ...packOptions }}>
          <Stack.Screen name='index' />
          <Stack.Screen name={PLAY_ROUTE} options={playOptions} />
        </Stack>
      </NavigationThemeProvider>
    </View>
  )
}

// ProfilesProvider reconciles the local roster with the shared App Group one before `loaded` flips,
// so a screen mounting earlier would read (and could persist) the wrong profiles. This holds
// everything nested inside it, and the splash screen, until that's done, while ProfilesProvider sits
// above it and starts reconciling immediately. Settings and stats need no gate: they live in the
// Redux store, which Providers' PersistGate already holds until rehydrated.
function GatedApp({ children }: { children: ReactNode }) {
  const { loaded } = useProfiles()
  return (
    <SplashGate gate='profiles' ready={loaded}>
      {children}
    </SplashGate>
  )
}

// Every press the toaster draws (a toast tapped away, and its history and clear buttons, off below)
// goes through feedback-press's Pressable, so it clicks and ticks with every other button and follows
// the Sound and Vibrate settings (the toaster ignores its own `haptics` then). Must render inside
// Providers, whose FeedbackBridge provides the settings.
//
// A pack with its own Toaster gets no Paper here: with Paper the toaster draws through a Paper Portal,
// which would take its toasts out of the frame PackToaster lays them in.
function FeedbackToastProvider({ children }: { children: ReactNode }) {
  const { Toaster: PackToasterComponent } = usePack()
  return (
    <ToastProvider pressable={Pressable} paper={PackToasterComponent ? undefined : RNPaper}>
      {children}
    </ToastProvider>
  )
}

// The shell's own toaster, with Paper's cards and icons, at the top of the window below the screen's header
// (toastFrame.ts, useToastHeader), laid over the stack in hud's ScreenFrame. One toast at a time (Jay, 2026-11-20): a
// newer one takes the older one's place. historyButton/clearButton off: there's no toast history to open, and a control
// row for it beside the toast would go nowhere.
function FramedToaster() {
  const { width } = useWindowDimensions()
  const { left, right } = useSafeAreaInsets()
  const headerBottom = useToastHeaderBottom()
  const wrapperStyle = useMemo(() => toastStackFrame(width, { left, right }, headerBottom), [width, left, right, headerBottom])
  const renderFrame = useCallback((toasts: ReactNode) => <ScreenFrame passThrough>{toasts}</ScreenFrame>, [])
  return <Toaster position='top' wrapperStyle={wrapperStyle} historyButton={null} clearButton={null} limit={1} renderFrame={renderFrame} />
}

// The pack's own toaster (PackDefinition.Toaster), laid over the whole app in hud's ScreenFrame:
// passThrough, so only a toast claims a touch over the stack. The absoluteFill wrapper takes the frame
// out of the layout beside the stack.
function PackToaster({ Toaster: PackToasterComponent }: { Toaster: NonNullable<PackDefinition['Toaster']> }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents='box-none'>
      <ScreenFrame passThrough>
        <PackToasterComponent />
      </ScreenFrame>
    </View>
  )
}

// Every game's own root provider (its stats and achievements context), nested in pack order. A game
// without one adds nothing.
function GameProviders({ games, children }: { games: readonly PackGameDefinition[]; children: ReactNode }) {
  return games.reduceRight<ReactNode>((inner, game) => (game.Provider ? <game.Provider key={game.id}>{inner}</game.Provider> : inner), children)
}

// How every profile color is drawn (PackDefinition.previewColor), in the live mode: inside Theme for
// the `dark` read. A pack without it draws the colors as they are, with no provider.
function PreviewColors({ previewColor, children }: { previewColor: NonNullable<PackDefinition['previewColor']>; children: ReactNode }) {
  const { dark } = useAutoPaperTheme()
  const preview = useCallback((hex: string) => previewColor(hex, dark), [previewColor, dark])
  return <ProfileColorProvider preview={preview}>{children}</ProfileColorProvider>
}

// The pack's own root pieces that sit inside the store, Theme and every provider above:
// its color preview around everything, and its own Provider around How to Play and the stack.
function PackRoot({ pack, children }: { pack: PackDefinition; children: ReactNode }) {
  const { Provider, previewColor } = pack
  const inner = Provider ? <Provider>{children}</Provider> : children
  return previewColor ? <PreviewColors previewColor={previewColor}>{inner}</PreviewColors> : <>{inner}</>
}

interface RootLayoutProps {
  pack: PackDefinition
  store: PackStore
  persistor: Persistor
}

// The pack's own lettering (PackDefinition.titleStyle and labelStyle): every hud dialog's title, the
// fleet's big header kept, and hud's and @tastic/profile's titles and labels (LetteringProvider). Above
// Theme, so it reaches the dialogs in auto-paper's portal host.
function DialogTitles({ children }: { children: ReactNode }) {
  const { titleStyle, labelStyle } = usePack()
  const lettered = (
    <LetteringProvider title={titleStyle} label={labelStyle}>
      {children}
    </LetteringProvider>
  )
  if (!titleStyle) return lettered
  return (
    <DialogHeaderStyleProvider tone='standard' titleStyle={titleStyle}>
      {lettered}
    </DialogHeaderStyleProvider>
  )
}

export function RootLayout({ pack, store, persistor }: RootLayoutProps) {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <WindowControlsInsets>
          <PackProvider pack={pack}>
            <Fonts>
              <Providers store={store} persistor={persistor}>
                <DialogTitles>
                  <Theme>
                    <ProfilesProvider>
                      {/* Inside Providers' PersistGate, so the game a cold launch resumes (read once, as
                    it mounts) is the saved one. */}
                      <LastActiveGameProvider>
                        <GameProviders games={pack.games}>
                          <PackRoot pack={pack}>
                            <GatedApp>
                              <FeedbackToastProvider>
                                {/* Around the stack and the toaster: a screen's header (useToastHeader) sets
                              where the toasts sit. */}
                                <ToastHeaderProvider>
                                  {/* Wraps the stack (rather than sitting beside it like UpdateDialog)
                              because Home's tiles and the loadout's How to Play row reach it through
                              context (see GuideHost). Inside the toast provider because the card renders
                              through a Portal, and inside the gate so it mounts together with Home rather
                              than before it. */}
                                  <GuideHost>
                                    <AppStack />
                                  </GuideHost>
                                  {pack.Toaster ? <PackToaster Toaster={pack.Toaster} /> : <FramedToaster />}
                                </ToastHeaderProvider>
                                <UpdateDialog />
                              </FeedbackToastProvider>
                            </GatedApp>
                          </PackRoot>
                        </GameProviders>
                      </LastActiveGameProvider>
                    </ProfilesProvider>
                  </Theme>
                </DialogTitles>
              </Providers>
            </Fonts>
          </PackProvider>
        </WindowControlsInsets>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 }
})
