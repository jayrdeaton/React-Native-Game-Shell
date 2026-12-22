import { useCallback, useRef } from 'react'
import type { GestureResponderEvent } from 'react-native'

// How far a finger may move and still have tapped, in points.
export const TAP_SLOP = 10

type Point = { x: number; y: number }
const pointOf = ({ nativeEvent }: GestureResponderEvent): Point => ({ x: nativeEvent?.pageX, y: nativeEvent?.pageY })

// A press that a drag never makes: spread onto a Pressable in a scroller. A Pressable counts any finger that comes up over it,
// and leaves it to the scroller to take the finger away once it scrolls. Android's never does when all of its content is in
// view, so a drag begun and ended on one of Home's rows opened that game (Jay, 2026-12-22, AtlasTastic on the LG Stylo 6).
// A press with no finger behind it, from a keyboard or a screen reader, has nowhere it began and always counts.
export function useTapNotDrag(onTap: () => void) {
  const start = useRef<Point | null>(null)
  const onPressIn = useCallback((event: GestureResponderEvent) => {
    start.current = pointOf(event)
  }, [])
  const onPress = (event: GestureResponderEvent) => {
    const from = start.current
    start.current = null
    if (from) {
      const to = pointOf(event)
      if (Math.hypot(to.x - from.x, to.y - from.y) > TAP_SLOP) return
    }
    onTap()
  }
  return { onPressIn, onPress }
}
