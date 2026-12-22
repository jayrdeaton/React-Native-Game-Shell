import { isRunningInExpoGo } from 'expo'
import * as SplashScreen from 'expo-splash-screen'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Platform, type StyleProp, useWindowDimensions, View, type ViewStyle } from 'react-native'
import Animated, { Easing, measure, type MeasuredDimensions, type SharedValue, useAnimatedRef, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'

// The app opening: the splash's picture is Home's hero's own, so Home's first frames show it in the same place, then it
// rises to its place on Home as the rest of Home fades in over the second half of the way. AtlasTastic's globe (Jay,
// 2026-12-19: "it could fade in to the globe in the middle of the screen in the same place, then animate upwards to its
// resting location"), which KeyTastic's logo copied ("like in atlastastic", 2026-12-22), here since that day.
//
// Once a launch: Home stays mounted under every screen it opens, and HomeIntroProvider is around the stack.

// How long the picture holds in the splash's place before it rises, unless the pack says (HomeIntroProviderProps.holdMs).
const HOLD_MS = 500
const RISE_MS = 900
// Home's content fades in from this share of the rise.
const CONTENT_AT = 0.5
const CONTENT_MS = 500
// The shell lifts the native splash two frames after the first screen is laid out (RootLayout's useFirstScreenGate), so the
// picture may set off this long after its own first layout.
const PLACED_AFTER_MS = 150
// On the web there's no native splash before it, so the picture fades in.
const FADE_IN_MS = 250

export interface HomeIntroState {
  // How much of Home's own content shows, 0 to 1: the games, the corner buttons, seat 1's button. It takes no presses
  // until `playing` is false.
  content: SharedValue<number>
  playing: boolean
  // How much of what's the splash's alone still shows, 1 to 0 while the picture holds (its colors over the player's, its
  // still picture over the live one).
  splash: SharedValue<number>
  // The picture's way from the splash's place to its own, eased: 0 there, 1 home.
  rise: SharedValue<number>
  // Plays it, or goes straight to its end. Only the first of either counts.
  play: () => void
  skip: () => void
}

const HomeIntroContext = createContext<HomeIntroState | null>(null)

export interface HomeIntroProviderProps {
  // How long the picture holds in the splash's place before it rises, `splash` fading over it. 500 when unset.
  holdMs?: number
  children: ReactNode
}

// Around the stack (PackDefinition.Provider), so the pack's hero, its Stage and the shell's Home share the one opening.
export function HomeIntroProvider({ holdMs = HOLD_MS, children }: HomeIntroProviderProps) {
  const content = useSharedValue(0)
  const splash = useSharedValue(1)
  const rise = useSharedValue(0)
  const [playing, setPlaying] = useState(true)
  const begun = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const play = useCallback(() => {
    if (begun.current) return
    begun.current = true
    splash.set(withTiming(0, { duration: holdMs, easing: Easing.inOut(Easing.quad) }))
    rise.set(withDelay(holdMs, withTiming(1, { duration: RISE_MS, easing: Easing.inOut(Easing.cubic) })))
    content.set(withDelay(holdMs + RISE_MS * CONTENT_AT, withTiming(1, { duration: CONTENT_MS, easing: Easing.out(Easing.quad) })))
    timer.current = setTimeout(() => setPlaying(false), holdMs + Math.max(RISE_MS, RISE_MS * CONTENT_AT + CONTENT_MS))
  }, [holdMs, content, splash, rise])
  const skip = useCallback(() => {
    if (begun.current) return
    begun.current = true
    content.set(1)
    splash.set(0)
    rise.set(1)
    setPlaying(false)
  }, [content, splash, rise])
  const value = useMemo(() => ({ content, splash, rise, playing, play, skip }), [content, splash, rise, playing, play, skip])
  return <HomeIntroContext.Provider value={value}>{children}</HomeIntroContext.Provider>
}

const nothing = () => {}

// The opening, for the pack's hero and its Stage. Without the provider (a test rendering the hero alone), it's over before
// it starts.
export function useHomeIntro(): HomeIntroState {
  const intro = useContext(HomeIntroContext)
  const content = useSharedValue(1)
  const splash = useSharedValue(0)
  const rise = useSharedValue(1)
  return intro ?? { content, splash, rise, playing: false, play: nothing, skip: nothing }
}

// What the shell's Home reads: the opening, or undefined in a pack without one, whose Home draws plain views.
export function useProvidedHomeIntro(): HomeIntroState | undefined {
  return useContext(HomeIntroContext) ?? undefined
}

// Skips the opening where the app opens on another screen than Home (a web link straight to a game, a deep link), so Home,
// gone to later, doesn't play it then. `pathname` is the router's as the stack first renders.
export function useSkipIntroOffHome(pathname: string) {
  const skip = useContext(HomeIntroContext)?.skip
  const [opensOnHome] = useState(pathname === '/')
  useLayoutEffect(() => {
    if (!opensOnHome) skip?.()
  }, [opensOnHome, skip])
}

// The picture `rise` of the way from the splash's place (the window's middle, `grown` times its size on Home) to its own,
// which is where it was measured.
export function introTransform(at: Pick<MeasuredDimensions, 'pageX' | 'pageY' | 'width' | 'height'>, window: { width: number; height: number }, grown: number, rise: number): [{ translateX: number }, { translateY: number }, { scale: number }] {
  'worklet'
  const left = 1 - rise
  const x = window.width / 2 - (at.pageX + at.width / 2)
  const y = window.height / 2 - (at.pageY + at.height / 2)
  return [{ translateX: x * left }, { translateY: y * left }, { scale: 1 + (grown - 1) * left }]
}

export interface HomeIntroPictureProps {
  // Home is on screen and the app in front (HeroTitleProps.active). False as Home first shows skips the opening.
  active: boolean
  // The picture's width and height on Home, in points, and how wide the native splash draws it (app.json's imageWidth).
  size: number
  splashWidth: number
  // Holds the picture in the splash's place while false, for a hero that isn't ready to take over from it (a map that
  // hasn't drawn). The pack says when to stop waiting.
  ready?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
  children: ReactNode
}

// The hero's picture, a square, which stands where the native splash drew it as the app opens and rises from there to
// where it's laid out. It decides whether the opening plays, takes over from the native splash and starts it.
export function HomeIntroPicture({ active, size, splashWidth, ready = true, style, testID, children }: HomeIntroPictureProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const reducedMotion = useReducedMotion()
  const { rise, playing, play, skip } = useHomeIntro()
  const nativeSplash = Platform.OS !== 'web'

  // Decided as Home first shows: played if Home is in front and motion is on, else over at once. Played, the native splash
  // goes at once for the same picture, in place of the shell's fade (components/Theme.tsx); skipped, it fades as ever.
  const decided = useRef(false)
  useLayoutEffect(() => {
    if (decided.current) return
    decided.current = true
    if (!playing) return
    if (!active || reducedMotion) skip()
    // Not in Expo Go (Jest too), where setOptions does nothing but warn.
    else if (nativeSplash && !isRunningInExpoGo()) SplashScreen.setOptions({ fade: false, duration: 0 })
  }, [active, reducedMotion, playing, skip, nativeSplash])

  // Then it sets off once it's laid out, the native splash has gone and the pack's hero is ready.
  const [placed, setPlaced] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const onLayout = useCallback(() => {
    timer.current ??= setTimeout(() => setPlaced(true), PLACED_AFTER_MS)
  }, [])
  useEffect(() => {
    if (placed && ready) play()
  }, [placed, ready, play])

  // Its place on Home, measured every frame till the opening ends, so it sits on the window's middle until it rises
  // wherever its place moves to meanwhile (the safe area arriving, a window resized).
  const place = useAnimatedRef<View>()
  const at = useSharedValue<MeasuredDimensions | null>(null)
  const shown = useSharedValue(nativeSplash ? 1 : 0)
  const measuring = useFrameCallback(() => {
    const measured = measure(place)
    if (!measured || measured.width === 0) return
    if (!at.get() && !nativeSplash) shown.set(withTiming(1, { duration: FADE_IN_MS }))
    at.set(measured)
  }, false)
  useEffect(() => {
    measuring.setActive(playing)
  }, [playing, measuring])

  const rising = useAnimatedStyle(() => {
    const risen = rise.get()
    if (risen === 1) return { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] }
    const measured = at.get()
    if (!measured) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] }
    return { opacity: shown.get(), transform: introTransform(measured, { width: windowWidth, height: windowHeight }, splashWidth / size, risen) }
  })

  return (
    <View ref={place} testID={testID} collapsable={false} onLayout={onLayout} style={[{ height: size, width: size }, style]}>
      <Animated.View style={rising}>{children}</Animated.View>
    </View>
  )
}
