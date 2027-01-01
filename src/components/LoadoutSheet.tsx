import { BlurView, useAutoPaperTheme, useBlur } from '@rific/auto-paper'
import type { ViewInstance } from '@tastic/hud/chrome'
import { useCallback, useEffect, useRef, useState } from 'react'
import { type LayoutChangeEvent, Platform, StyleSheet } from 'react-native'
import { type SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'

import { useStageDark } from '../hooks/useStageDark'

// How far above its first row the sheet starts, and how round its top corners are.
export const SHEET_GAP = 12
const SHEET_RADIUS = 24
// How much the sheet blurs (expo-blur's intensity: a 6px blur on web) and how much of the theme's surface lies over
// it. Jay, 2026-12-18, of auto-paper's own frost (a 10px blur under about half an opaque wash): "I can't hardly see
// through". The blur keeps the text readable by softening the backdrop's lines; a strong one (20px) left only its
// average color, so a pale map read as a flat grey however thin the wash. This one leaves its shapes and colors.
const SHEET_BLUR = 30
const SHEET_SURFACE = 0.15
// In dark mode more of it, and in light mode over a dark stage (PackDefinition.stageDark) most: 0.15 and 0.9 until Jay
// asked why dark was so much easier to see through and wanted both "somewhere in the middle" (2026-12-22, "Use 80 and
// 45", from a set of levels on AtlasTastic's screen). Dark's small captions over a bright globe went from 3.5:1 to
// 5.4:1. Light can't go further: black behind it turns the whole sheet grey, its captions 5:1 at 0.75 and 3.2:1 at 0.6.
const SHEET_SURFACE_DARK = 0.45
const SHEET_SURFACE_OVER_DARK = 0.8

// How much of the theme's surface lies over the sheet's blur, by the theme and whether the stage behind is dark in both.
export const sheetSurface = (dark: boolean, stageDark: boolean): number => (dark ? SHEET_SURFACE_DARK : stageDark ? SHEET_SURFACE_OVER_DARK : SHEET_SURFACE)

// Where a loadout's sheet starts in its column and how much of the screen it covers. The column (the list over the
// footer) runs to the bottom of the screen, and the options rest at the bottom of the list over a game's backdrop, so
// the sheet runs from just above the options to the screen's bottom. Undefined, and 0, until both are measured.
// The web tells a view's layout only when its size changes (react-native-web watches with a ResizeObserver), so options that
// something below them pushed up, or a shorter window moved, said nothing and the sheet stayed where it was (AtlasTastic,
// 2026-12-31: a second person's seat left the options above it). `onMoved`, for whatever can move them, asks them again
// (`holdOptions` is their ref).
export function useLoadoutSheet(on: boolean) {
  const [column, setColumn] = useState<number>()
  const [optionsTop, setOptionsTop] = useState<number>()
  const options = useRef<ViewInstance>(null)
  const holdOptions = useCallback((view: ViewInstance | null) => {
    options.current = view
  }, [])
  const onMoved = useCallback(() => {
    if (Platform.OS === 'web') options.current?.measure((_x, y) => setOptionsTop(Math.round(y)))
  }, [])
  const onColumnLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setColumn(Math.round(event.nativeEvent.layout.height))
      onMoved()
    },
    [onMoved]
  )
  const onOptionsLayout = useCallback((event: LayoutChangeEvent) => setOptionsTop(Math.round(event.nativeEvent.layout.y)), [])
  const top = on && optionsTop !== undefined ? Math.max(0, optionsTop - SHEET_GAP) : undefined
  const height = top !== undefined && column !== undefined ? Math.max(0, column - top) : 0
  return { top, height, holdOptions, onColumnLayout, onMoved, onOptionsLayout }
}

// How much of the controls on the sheet shows (LoadoutBackdropProps.controlsShown), for a backdrop to hold them back until
// it's clear of them. Only over a solid sheet, which blacks out what's still behind it: come back to from a game on
// Android, AtlasTastic's globe was cut off by it until it had flown up out of its way (Jay, 2026-12-29: "going back from
// puzzle blacks for instance out part of the globe for a second"). A frosted one shows it through. `shown` is undefined
// where there's nothing to hold, and `style` nothing to draw.
export function useControlsShown(on: boolean) {
  const solid = useSheetSolid()
  const holds = on && solid
  const value = useSharedValue(1)
  // Whatever was held back is there again once the sheet can't be held (a second person sits down, Blur turned on).
  useEffect(() => {
    if (!holds) value.set(1)
  }, [holds, value])
  const fade = useAnimatedStyle(() => ({ opacity: value.value }))
  return { shown: holds ? (value as SharedValue<number>) : undefined, style: holds ? fade : undefined }
}

// Whether the sheet is the theme's surface, with no blur to see through: with the player's Blur off, and always on Android,
// where auto-paper's BlurView blurs only what's handed to it as a target.
function useSheetSolid(): boolean {
  const blur = useBlur()
  return !blur || Platform.OS === 'android'
}

// The frosted sheet a loadout's controls rest on over a game's backdrop (GameLoadout.backdrop; Jay, 2026-12-18: "one
// frosted sheet"), so they read on whatever the backdrop draws and the rest of it shows above undimmed. Following the
// player's blur setting, as the shell's other frosted surfaces do, and the theme's surface where blur is off or
// unavailable (Android without a blur target). Every touch passes through it to the list and footer over it.
export function LoadoutSheet({ top }: { top: number | undefined }) {
  const blur = useBlur()
  const { dark } = useAutoPaperTheme()
  const stageDark = useStageDark()
  if (top === undefined) return null
  return <BlurView testID='loadout-sheet' blur={blur} intensity={SHEET_BLUR} surfaceOpacity={sheetSurface(dark, stageDark)} pointerEvents='none' style={[styles.sheet, { top }]} />
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    right: 0
  }
})
