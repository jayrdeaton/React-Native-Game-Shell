import type { AchievementScope, UnlockedAchievementsState } from '@tastic/achievements'
import { useGameCenterAchievements } from '@tastic/achievements/game-center'
import { getOwner } from '@tastic/profile'

import { useOptionalPack } from '../PackContext'
import { useOptionalProfiles } from './useProfiles'

interface GameCenterOptions {
  // The game's catalog.
  achievements: readonly { id: string; scope?: AchievementScope }[]
  // Its unlock map (useAchievements' unlockedAchievements).
  unlocked: UnlockedAchievementsState
  // What every one of its ids starts with in App Store Connect, where they can't be changed once made.
  idPrefix: string
}

// Most often an achievement that isn't in App Store Connect yet, which is ours to fix: nothing for the player.
const warnInDev = (error: unknown) => {
  // eslint-disable-next-line no-console
  if (__DEV__) console.warn('Game Center did not take a report:', error)
}

// Reports what the device's owner has unlocked to Apple's Game Center, in a pack that turns it on (PackDefinition.gameCenter), or
// what the device has on one with no profiles, whose player has nobody to mark. With profiles and no owner, nobody's.
// createGameStats calls it for its game; a pack that keeps its stats another way calls it once beside its own useAchievements.
// Nothing goes until the shared roster has been read: another app may have made a profile or moved the mark since this one last
// ran, and Game Center never takes back what it was sent for the wrong person. Outside a pack (a game's own tests) it does nothing.
export function useGameCenter({ achievements, unlocked, idPrefix }: GameCenterOptions): void {
  const on = useOptionalPack()?.gameCenter === true
  const roster = useOptionalProfiles()
  const owner = roster && getOwner(roster.profiles)
  const enabled = on && roster?.loaded === true && (owner !== null || roster.profiles.length === 0)
  useGameCenterAchievements({ enabled, profileId: owner?.id ?? null, achievements, unlocked, idPrefix, onError: warnInDev })
}
