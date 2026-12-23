import { useToast } from '@rific/toaster'
import { ACHIEVEMENT_TIER_COLORS, type AchievementTier } from '@tastic/achievements'
import { useCallback } from 'react'

// The only fields a toast reads, so a game's own AchievementDefinition<StatsState> fits as is.
export interface UnlockedAchievement {
  id: string
  icon: string
  tier: AchievementTier
  title: string
}

export interface UnlockToast {
  caption: string
  color: string
  icon: string
  /** The @rific/toaster stack it goes to (a Toaster of the pack's own for that seat), absent for the shell's Toaster. */
  stack?: string
  title: string
}

/** Seat -> the profile name sitting there, null or absent for a guest. */
export type SeatOwnerNames<Seat extends number> = Partial<Record<Seat, string | null>>

/** Seat -> the @rific/toaster stack its unlocks go to, absent for the shell's Toaster. */
export type SeatStacks<Seat extends number> = Partial<Record<Seat, string>>

/** One toast stack per local seat, for a pack that draws a Toaster per seat, in that seat's part of the screen and turned to face them
 * (PuckTastic's and DuelTastic's SeatToasters). */
export const SEAT_TOAST_STACKS = { 1: 'seat-1', 2: 'seat-2', 3: 'seat-3', 4: 'seat-4' } as const

/** The line under an unlock toast's title: whose unlock it is, "<Name> unlocked" for a profile and the fleet's plain "Achievement unlocked" for a
 * guest (a guest's progress is the device's). */
export const unlockCaption = (profileName?: string | null): string => (profileName ? `${profileName} unlocked` : 'Achievement unlocked')

/** One toast per unlock, seat by seat in `seats` order and each seat's in the order broadcastDeviceUnlocks lists them (its own, then the
 * device's), in the achievement's tier color with its own icon, on the seat's stack in `stacks` (the shell's Toaster without one). The same
 * achievement under the same caption on the same stack is one toast, so two guest seats handed the same device-wide unlock on a draw are told
 * once on one screen-fixed stack, and each on their own seat's stack. */
export function unlockToasts<Seat extends number>(unlocks: Partial<Record<Seat, UnlockedAchievement[]>>, seats: readonly Seat[], owners: SeatOwnerNames<Seat>, stacks: SeatStacks<Seat> = {}): UnlockToast[] {
  const seen = new Set<string>()
  return seats.flatMap((seat) => {
    const caption = unlockCaption(owners[seat])
    const stack = stacks[seat]
    return (unlocks[seat] ?? []).flatMap((achievement) => {
      const key = `${achievement.id}\n${caption}\n${stack ?? ''}`
      if (seen.has(key)) return []
      seen.add(key)
      return [{ caption, color: ACHIEVEMENT_TIER_COLORS[achievement.tier], icon: achievement.icon, ...(stack ? { stack } : {}), title: achievement.title }]
    })
  })
}

export type ShowUnlockToasts = <Seat extends number>(unlocks: Partial<Record<Seat, UnlockedAchievement[]>>, seats: readonly Seat[], owners: SeatOwnerNames<Seat>, stacks?: SeatStacks<Seat>) => void

/** The fleet's achievement toast (@rific/toaster's success toast), one per unlock. A round with one person passes no `stacks`, so theirs
 * show on the shell's own Toaster. A round with several passes SEAT_TOAST_STACKS, so each seat's show in their own part of the screen, turned
 * to face them, on the Toasters the pack draws there. Stable for the toaster's life. */
export function useUnlockToasts(): ShowUnlockToasts {
  const { success } = useToast()
  return useCallback<ShowUnlockToasts>(
    (unlocks, seats, owners, stacks) => {
      for (const toast of unlockToasts(unlocks, seats, owners, stacks)) success(toast.title, toast.caption, undefined, { color: toast.color, icon: toast.icon, stack: toast.stack })
    },
    [success]
  )
}
