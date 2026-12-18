import { BlurView, getRgb, useAutoPaperTheme, useBlur } from '@rific/auto-paper'
import { useCallback, useState } from 'react'
import { type LayoutChangeEvent, StyleSheet } from 'react-native'

// How far above its first row the sheet starts, and how round its top corners are.
export const SHEET_GAP = 12
const SHEET_RADIUS = 24
// How much the sheet blurs (expo-blur's intensity: a 6px blur on web) and how much of the theme's surface lies over
// it. Jay, 2026-12-18, of auto-paper's own frost (a 10px blur under about half an opaque wash): "I can't hardly see
// through". The blur keeps the text readable by softening the backdrop's lines; a strong one (20px) left only its
// average color, so a pale map read as a flat grey however thin the wash. This one leaves its shapes and colors.
const SHEET_BLUR = 30
const SHEET_SURFACE = 0.15
// A faint line along its top (Jay, 2026-12-18), the theme's text color at this strength: thin as it is, the frost
// alone left the sheet's edge soft where the backdrop is pale.
const SHEET_EDGE = 0.18

// Where a loadout's sheet starts in its column and how much of the screen it covers. The column (the list over the
// footer) runs to the bottom of the screen, and the options rest at the bottom of the list over a game's backdrop, so
// the sheet runs from just above the options to the screen's bottom. Undefined, and 0, until both are measured.
export function useLoadoutSheet(on: boolean) {
  const [column, setColumn] = useState<number>()
  const [optionsTop, setOptionsTop] = useState<number>()
  const onColumnLayout = useCallback((event: LayoutChangeEvent) => setColumn(Math.round(event.nativeEvent.layout.height)), [])
  const onOptionsLayout = useCallback((event: LayoutChangeEvent) => setOptionsTop(Math.round(event.nativeEvent.layout.y)), [])
  const top = on && optionsTop !== undefined ? Math.max(0, optionsTop - SHEET_GAP) : undefined
  const height = top !== undefined && column !== undefined ? Math.max(0, column - top) : 0
  return { top, height, onColumnLayout, onOptionsLayout }
}

// The frosted sheet a loadout's controls rest on over a game's backdrop (GameLoadout.backdrop; Jay, 2026-12-18: "one
// frosted sheet"), so they read on whatever the backdrop draws and the rest of it shows above undimmed. Following the
// player's blur setting, as the shell's other frosted surfaces do, and the theme's surface where blur is off or
// unavailable (Android without a blur target). Every touch passes through it to the list and footer over it.
export function LoadoutSheet({ top }: { top: number | undefined }) {
  const blur = useBlur()
  const { colors } = useAutoPaperTheme()
  const ink = getRgb(colors.onSurface)
  const edge = ink ? `rgba(${ink.r},${ink.g},${ink.b},${SHEET_EDGE})` : colors.outlineVariant
  if (top === undefined) return null
  return <BlurView testID='loadout-sheet' blur={blur} intensity={SHEET_BLUR} surfaceOpacity={SHEET_SURFACE} pointerEvents='none' style={[styles.sheet, { top, borderTopColor: edge }]} />
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    borderTopWidth: StyleSheet.hairlineWidth,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    right: 0
  }
})
