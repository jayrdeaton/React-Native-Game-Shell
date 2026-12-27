import { removeProfileUnlocks, type UnlockedAchievementsState } from '@tastic/achievements'
import { profilesActions } from '@tastic/profile'
import type { Reducer, UnknownAction } from 'redux'

// Wraps one of a game's reducers so it forgets a profile once it's deleted, with no need for the shell
// to know which games keep what per profile: the shell dispatches @tastic/profile's
// profilesActions.remove when the Profiles screen deletes one, and for one deleted in another app, at
// launch or on coming back (useProfiles.tsx). That action can come again for the same id on a later
// launch, so `forget` hands back the same state when it holds nothing of the profile's. A profile only
// missing from the shared roster is never forgotten: a missing or empty roster reads as no profiles,
// which would erase real players' data for good.
export function onProfileRemoved<S>(reducer: Reducer<S>, forget: (state: S, profileId: string) => S): Reducer<S> {
  return (state: S | undefined, action: UnknownAction) => {
    const next = reducer(state, action)
    return profilesActions.remove.match(action) ? forget(next, action.payload) : next
  }
}

// For a createAchievementsSlice state: drops the profile's unlocks, and its stats through the game's
// own `dropStats` (where a game keeps a per-profile bucket).
export function forgetProfileAchievements<T, S extends { stats: T; unlocked: UnlockedAchievementsState }>(dropStats: (stats: T, profileId: string) => T) {
  return (state: S, profileId: string): S => {
    const stats = dropStats(state.stats, profileId)
    const unlocked = removeProfileUnlocks(state.unlocked, profileId)
    return stats === state.stats && unlocked === state.unlocked ? state : { ...state, stats, unlocked }
  }
}
