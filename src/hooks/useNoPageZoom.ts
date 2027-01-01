import { useEffect } from 'react'
import { Platform } from 'react-native'

// The page can still scroll with a finger, for a board that's longer than the window, but two fingers don't zoom it.
const NO_ZOOM = 'pan-x pan-y'

// Counted, because a board replacing another mounts before the old one goes (boardUp.ts).
let holds = 0
let before = ''

// Keeps two fingers from zooming the page while `on`, in a phone's browser. A game's own touch layer already refuses the pinch over its
// board, and nothing else did: two players pressing Ready at once zoomed the page from the card over the match, and the board then
// refused the pinch that would zoom it back out (PuckTastic, 2026-12-31). On the page's root, since dialogs are drawn outside the screen
// that opens them, and a touch goes by what every element above it allows. Nothing on a device, where there's no page.
export function useNoPageZoom(on: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !on) return undefined
    const { style } = document.documentElement
    if (holds === 0) {
      before = style.touchAction
      style.touchAction = NO_ZOOM
    }
    holds += 1
    return () => {
      holds -= 1
      if (holds === 0) style.touchAction = before
    }
  }, [on])
}
