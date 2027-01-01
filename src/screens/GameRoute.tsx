import { useKeepAwake } from '@rific/core'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'

import { useBoardShown } from '../boardUp'
import { StartGuide } from '../components/StartGuide'
import { useLastActiveGame } from '../hooks/useLastActiveGame'
import { useNoPageZoom } from '../hooks/useNoPageZoom'
import { usePackGame } from '../PackContext'
import { playHref } from '../routes'
import type { PackGameDefinition } from '../types'
import { type LoadoutGame, LoadoutScreen } from './LoadoutScreen'
import { TableLoadoutScreen } from './TableLoadoutScreen'

// The game routes, loadout/[game] and play/[game]: a game's loadout and its play screen, by id. An id
// the pack doesn't have (a stale link, a web URL typed by hand) goes Home. The game id comes second,
// never first: expo-router strips the web build's base path off the front of an in-app link as well
// as the address bar, so a route starting with a game id the same as the base path (boxhockey/loadout
// under /boxhockey, lightcycles/loadout under /lightcycles) would lose that segment and land on
// /loadout, "Unmatched Route".
export function LoadoutRoute() {
  const { game: id } = useLocalSearchParams<{ game: string }>()
  const game = usePackGame(id)
  if (!game) return <Redirect href='/' />
  // A game with nothing to set up has no loadout (GameDefinition.useLoadout): a link to one plays it.
  if (!hasLoadout(game)) return <Redirect href={playHref(game.id)} />
  // A pass and play game's is its table.
  if (game.passAndPlay) return <TableLoadoutScreen key={game.id} game={game} />
  return <LoadoutScreen key={game.id} game={game} />
}

function hasLoadout(game: PackGameDefinition): game is LoadoutGame {
  return !!game.useLoadout
}

// `guide` false opens no How to Play over this play of the game, and holds nothing for it: a game whose
// clock can't be held (CardTastic's Daily Deals, timed by the server from the tap that starts one). The
// cards stay unseen, for the next play without it.
export function PlayRoute({ guide = true }: { guide?: boolean } = {}) {
  const { game: id } = useLocalSearchParams<{ game: string }>()
  const game = usePackGame(id)
  useResumePoint(game?.resumable ? game.id : null)
  useResumeUp()
  // Every game's board keeps the screen on, with the player's Keep Awake on: a long think touches nothing, so the
  // device would lock on it. Each game used to ask for itself, and AlphaTastic's puzzle games never did. No tag, so
  // each play has its own: a board replacing another (useResumePoint, below) isn't let go of by the one it replaced.
  useKeepAwake(undefined, { active: !!game && game.keepAwake !== false })
  // The update toast waits for the player to leave (components/UpdateToast.tsx).
  useBoardShown(!!game)
  // Two fingers over a match are two players, never a pinch (hooks/useNoPageZoom.ts).
  useNoPageZoom(!!game)
  if (!game) return <Redirect href='/' />
  const { PlayScreen } = game
  return (
    <StartGuide key={game.id} game={game} enabled={guide}>
      <PlayScreen />
    </StartGuide>
  )
}

// Tells a launch going back into a game that its play screen is mounted (by the second frame after this one
// commits), which is what the splash waits for. Nothing for any other play screen.
function useResumeUp() {
  const { playScreenUp } = useLastActiveGame()
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(playScreenUp)
    })
    return () => cancelAnimationFrame(frame)
  }, [playScreenUp])
}

// A resumable game's play screen (GameDefinition.resumable) is where a cold launch comes back to:
// remembered as it mounts, and forgotten when the player backs out of it (its own back, hardware back
// or a browser back), which unmounts it while the app is in use. Backgrounding the app leaves the
// screen mounted, so it stays remembered. An unmount with the app NOT active keeps it too: when iOS
// terminates an app it hasn't suspended yet (swiped away from the app switcher soon after leaving
// it), React Native's renderer stops every surface (RCTSurfacePresenter's will-terminate handler),
// which unmounts the whole tree, and clearing then sent every such relaunch to Home. Runs once per
// play screen: the context's functions never change. A play screen that goes while another is up
// (a pack replacing one play screen with another, CardTastic's regular game with its Daily Deal: the
// stack keeps the old one drawn until its transition ends, so it unmounts after the new one mounted)
// leaves the resume point to the one still up.
let playScreensUp = 0
function useResumePoint(gameId: string | null) {
  const { setLastActiveGame, clearLastActiveGame } = useLastActiveGame()
  useEffect(() => {
    if (!gameId) return
    playScreensUp += 1
    setLastActiveGame(gameId)
    return () => {
      playScreensUp -= 1
      if (playScreensUp === 0 && AppState.currentState === 'active') clearLastActiveGame()
    }
  }, [gameId, setLastActiveGame, clearLastActiveGame])
}
