import { useEffect, useSyncExternalStore } from 'react'

// Whether a game's board is up, for what has to wait until the match is over: the update toast (components/UpdateToast.tsx), whose tap
// restarts the app. `liveplay.activelyPlaying` can't say it: it goes false on pause, and not every game sets it. A store of its own like
// settingsPage.ts, since the toast sits beside the stack rather than in it. Counted, because a board replacing another (CardTastic's
// Daily Deal over its regular game) mounts before the old one goes.
let boards = 0
const listeners = new Set<() => void>()
const change = (by: 1 | -1) => {
  boards += by
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const isUp = () => boards > 0

export const useBoardUp = () => useSyncExternalStore(subscribe, isUp, isUp)

// Counts the play route's board as up for as long as it's mounted: a pause, the result and a rematch included.
export function useBoardShown(shown: boolean) {
  useEffect(() => {
    if (!shown) return undefined
    change(1)
    return () => change(-1)
  }, [shown])
}
