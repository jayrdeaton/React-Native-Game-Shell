import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { ToastProvider, useToast } from '@rific/toaster'
import { ACHIEVEMENT_TIER_COLORS, type AchievementDefinition } from '@tastic/achievements'
import { type Profile, profilesReducer } from '@tastic/profile'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { Provider } from 'react-redux'

import { createGameStats } from '../gameStats'
import { useProfileId } from '../hooks/useProfileId'
import { ProfilesProvider } from '../hooks/useProfiles'
import { useRecordGame } from '../hooks/useRecordGame'
import profileSelection, { profileSelectionActions } from '../redux/profileSelectionSlice'

// Moved here from KeyTastic, MathTastic, RampantRats, SpellTastic and TurtleMaze (2026-12-29), which each had a copy. Over a real game's
// stats (createGameStats), the real toaster and the real ProfilesProvider.

interface Stats {
  played: number
  profiles: Record<string, { played: number }>
}

const achievement = (id: string, overrides: Partial<AchievementDefinition<Stats>>): AchievementDefinition<Stats> => ({ id, icon: `icon-${id}`, tier: 'gold', title: `Title ${id}`, description: id, isUnlocked: () => false, ...overrides }) as AchievementDefinition<Stats>

const ada: Profile = { id: 'ada', name: 'Ada', color: '#FF0000', tag: 'ADA', createdAt: 0, updatedAt: 0 }

const DEFAULTS: Stats = { played: 0, profiles: {} }
const games = createGameStats<Stats, { played: number }>({
  key: 'soloStats',
  defaultStats: DEFAULTS,
  catalog: [achievement('first', { isUnlocked: ({ played }) => played >= 1 }), achievement('house', { tier: 'bronze', scope: 'device', isUnlocked: ({ played }) => played >= 2 })],
  getProfileStatsView: (bucket) => ({ ...bucket, profiles: {} })
})
const playedBy =
  (profileId: string | null) =>
  (stats: Stats): Stats => ({
    played: stats.played + 1,
    profiles: profileId ? { ...stats.profiles, [profileId]: { played: (stats.profiles[profileId]?.played ?? 0) + 1 } } : stats.profiles
  })

async function mount() {
  const store = configureStore({ reducer: combineReducers({ profiles: profilesReducer, profileSelection, soloStats: games.reducer }), preloadedState: { profiles: [ada] } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <ProfilesProvider>
        <ToastProvider>
          <games.Provider>{children}</games.Provider>
        </ToastProvider>
      </ProfilesProvider>
    </Provider>
  )
  const { result } = await renderHook(() => ({ recordGame: useRecordGame(games.useStats().record), profileId: useProfileId(), stats: games.useStats().stats, toaster: useToast() }), { wrapper })
  const toasts = () => result.current.toaster.toasts.map(({ caption, color, title }) => ({ caption, color, title }))
  return { store, result, toasts, play: () => act(async () => result.current.recordGame(playedBy(result.current.profileId))) }
}

describe('useProfileId', () => {
  it("is seat 1's profile, or null for the guest", async () => {
    const { store, result } = await mount()
    expect(result.current.profileId).toBeNull()

    await act(async () => void store.dispatch(profileSelectionActions.select({ seat: 1, profileId: ada.id })))
    expect(result.current.profileId).toBe('ada')

    await act(async () => void store.dispatch(profileSelectionActions.select({ seat: 2, profileId: null })))
    expect(result.current.profileId).toBe('ada')
  })

  it("reads the store alone, for a pack's rows in Settings, which draw outside ProfilesProvider", async () => {
    const store = configureStore({ reducer: combineReducers({ profileSelection }) })
    const { result } = await renderHook(() => useProfileId(), { wrapper: ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider> })
    expect(result.current).toBeNull()
  })
})

describe('useRecordGame', () => {
  it("counts a guest's game on the device, with a plain toast for what it unlocks", async () => {
    const { result, toasts, play } = await mount()
    await play()

    expect(result.current.stats).toEqual({ played: 1, profiles: {} })
    expect(toasts()).toEqual([{ caption: 'Achievement unlocked', color: ACHIEVEMENT_TIER_COLORS.gold, title: 'Title first' }])
  })

  it("counts a profile's game on it too, and names it once for what it unlocks on both", async () => {
    const { store, result, toasts, play } = await mount()
    await act(async () => void store.dispatch(profileSelectionActions.select({ seat: 1, profileId: ada.id })))
    await play()

    expect(result.current.stats).toEqual({ played: 1, profiles: { ada: { played: 1 } } })
    expect(toasts()).toEqual([{ caption: 'Ada unlocked', color: ACHIEVEMENT_TIER_COLORS.gold, title: 'Title first' }])
  })

  it('says nothing for a game that unlocks nothing new', async () => {
    const { result, toasts, play } = await mount()
    await play()
    const shown = toasts().length
    await play()
    await play()

    expect(result.current.stats.played).toBe(3)
    // The device-wide one at the second game, and nothing at the third
    expect(toasts().length - shown).toBe(1)
  })
})
