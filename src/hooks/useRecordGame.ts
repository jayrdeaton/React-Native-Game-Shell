import { broadcastDeviceUnlocks } from '@tastic/achievements'
import { useCallback } from 'react'

import type { RecordResult } from '../gameStats'
import { useProfileId } from './useProfileId'
import { useProfiles } from './useProfiles'
import { useUnlockToasts } from './useUnlockToasts'

const SEATS = [1] as const

type Update<TStats> = (prev: TStats) => TStats

/** For a game one person plays: records a finished game in the game's own stats (its `record`, from createGameStats), with a toast for each
 *  achievement it unlocks, named for the profile that played or plain for a guest. */
export function useRecordGame<TStats>(record: (update: Update<TStats>, profileIds?: { 1?: string }) => RecordResult<TStats>): (update: Update<TStats>) => void {
  const profileId = useProfileId()
  const name = useProfiles().profiles.find(({ id }) => id === profileId)?.name
  const showUnlocks = useUnlockToasts()

  return useCallback(
    (update) => {
      const seat = profileId ? { 1: profileId } : {}
      const { profiles, device } = record(update, seat)
      showUnlocks(broadcastDeviceUnlocks(SEATS, profiles, device, seat), SEATS, { 1: name })
    },
    [profileId, name, record, showUnlocks]
  )
}
