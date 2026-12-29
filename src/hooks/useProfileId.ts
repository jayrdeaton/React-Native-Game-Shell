import { useSelector } from 'react-redux'

import type { ShellState } from '../redux/shellState'

/** Seat 1's player: a profile's id, or null for the guest, whose games count on the device only. From the store rather than useProfiles,
 *  so it works in the pack's SettingsSections too: Settings draws at the root through a Portal, outside ProfilesProvider. */
export const useProfileId = (): string | null => useSelector((state: ShellState) => state.profileSelection[1] ?? null)
