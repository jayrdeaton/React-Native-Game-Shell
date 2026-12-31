import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'

const DARK = '#000000'
const LIGHT = '#FFFFFF'

// Black from the moment this loads, before any theme is known. The hook corrects it as RootLayout first renders, well before a push or pop.
SystemUI.setBackgroundColorAsync(DARK)

export interface ThemedRootStackOptions {
  contentStyle: { backgroundColor: string }
  gestureEnabled: boolean
  headerShown: false
}

/**
 * The root Stack's screen options, and the window's own background kept with them. A push or pop slides two screens over the OS's root
 * window, so whatever color that window has (white, unless set) shows through at the display's rounded corners until the sliding screen
 * catches up. contentStyle is a layer of its own over the window, so both are needed. It was @tastic/core's until 2026-12-30.
 *
 * `gestureEnabled` is iOS's swipe back, handed through as given: the reason to turn it off belongs where it's called.
 */
export function useThemedRootBackground(dark: boolean, gestureEnabled: boolean): ThemedRootStackOptions {
  const backgroundColor = dark ? DARK : LIGHT
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(backgroundColor)
  }, [backgroundColor])

  return { contentStyle: { backgroundColor }, gestureEnabled, headerShown: false }
}
