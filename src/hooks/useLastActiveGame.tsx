import { createContext, ReactNode, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useStore } from 'react-redux'

import { lastActiveGameActions } from '../redux/lastActiveGameSlice'
import type { ShellState } from '../redux/shellState'

// A cold launch on its way back into a game. 'opening' from the Home that resumes it (beginResume) until that
// game's play screen is mounted (playScreenUp): the splash is held. 'up' from then until the screen has come in
// (endResume): Home still draws no menu, which would show through the game's screen as it fades in. 'idle'
// otherwise.
export type ResumeState = 'idle' | 'opening' | 'up'

interface LastActiveGameContextValue {
  // Returns the game a cold launch should drop the player straight back onto (once), or null.
  consumeResumeGame: () => string | null
  setLastActiveGame: (gameId: string) => void
  clearLastActiveGame: () => void
  // A resume on its way (ResumeState), read outside React or through useSyncExternalStore.
  beginResume: () => void
  playScreenUp: () => void
  endResume: () => void
  resumeState: () => ResumeState
  subscribeResume: (listener: () => void) => () => void
}

const LastActiveGameContext = createContext<LastActiveGameContextValue | null>(null)

// Which play screen the player is currently on, persisted (the store's `lastActiveGame` key) so a
// cold launch/relaunch can drop them straight back onto it (see screens/HomeScreen.tsx) instead of
// Home - independent of whether that game still has a resumable board, which is the game's own.
// Mounted inside PersistGate, so the value read once at mount is already the rehydrated one. Ported
// from Solitaire's stores/lastActiveGame.tsx as it was.
//
// Deliberately NOT React state, and never read with useSelector. The only thing that ever needed the
// live value was Home's resume Redirect, and that is a one-shot cold-launch decision - so exposing it
// as state made every set/clear (each game mount, each Home tap) re-render every consumer, and made
// every Home instance in the stack swap its whole menu tree for a Redirect and back (in Solitaire,
// tearing down and rebuilding ~370 SVG preview cards on each transition). The value handed out here
// is stable for the provider's whole lifetime; `pendingResume` is consumed by the first Home to mount
// and cleared by any set/clear, so a launch straight into a game (deep link) can never later resume a
// stale one. A pack with no resumable game has no `lastActiveGame` key, and this reads null.
export function LastActiveGameProvider({ children }: { children: ReactNode }) {
  const store = useStore<ShellState>()
  const dispatch = useDispatch()
  // Read once, at mount (a lazy initializer, never a subscription).
  const [initial] = useState(() => store.getState().lastActiveGame?.gameId ?? null)
  const pendingResume = useRef<string | null>(initial)
  // What the store currently holds, so an unchanged value is never rewritten: every game mount sets it
  // and every exit clears it.
  const persisted = useRef<string | null>(initial)
  const resume = useRef<ResumeState>('idle')
  const resumeListeners = useRef(new Set<() => void>())

  const value = useMemo<LastActiveGameContextValue>(() => {
    const setResume = (next: ResumeState) => {
      if (resume.current === next) return
      resume.current = next
      resumeListeners.current.forEach((listener) => listener())
    }
    return {
      consumeResumeGame: () => {
        const game = pendingResume.current
        pendingResume.current = null
        return game
      },
      setLastActiveGame: (gameId) => {
        pendingResume.current = null
        if (persisted.current === gameId) return
        persisted.current = gameId
        dispatch(lastActiveGameActions.setGameId(gameId))
      },
      // Called from the play route's unmount cleanup (screens/GameRoute.tsx) - it fires on the play
      // screen's own back, hardware back, or a browser back, but not on mere app backgrounding, where
      // the screen stays mounted. That's exactly "explicitly back out."
      clearLastActiveGame: () => {
        pendingResume.current = null
        if (persisted.current === null) return
        persisted.current = null
        dispatch(lastActiveGameActions.setGameId(null))
      },
      beginResume: () => setResume('opening'),
      playScreenUp: () => {
        if (resume.current === 'opening') setResume('up')
      },
      endResume: () => setResume('idle'),
      resumeState: () => resume.current,
      subscribeResume: (listener) => {
        const listeners = resumeListeners.current
        listeners.add(listener)
        return () => void listeners.delete(listener)
      }
    }
  }, [dispatch])

  return <LastActiveGameContext.Provider value={value}>{children}</LastActiveGameContext.Provider>
}

export function useLastActiveGame(): LastActiveGameContextValue {
  const ctx = useContext(LastActiveGameContext)
  if (!ctx) throw new Error('useLastActiveGame must be used within a LastActiveGameProvider')
  return ctx
}

// Drops the resume where the app opens on another screen than Home (a web link straight to a game's setup screen, a deep
// link), or Back from that screen to Home went on into whichever game was left unfinished. That game stays the one a
// later launch on Home goes back to. `pathname` is the router's as the stack first renders. A layout effect, so it's
// done before any Home gone to later mounts and reads it.
export function useDropResumeOffHome(pathname: string) {
  const { consumeResumeGame } = useLastActiveGame()
  const [opensOnHome] = useState(pathname === '/')
  useLayoutEffect(() => {
    if (!opensOnHome) consumeResumeGame()
  }, [opensOnHome, consumeResumeGame])
}
