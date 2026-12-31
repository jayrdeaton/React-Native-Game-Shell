import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { FeedbackPressProvider } from '@rific/feedback-press'
import { ToastProvider } from '@rific/toaster'
import { type AchievementDefinition, unlockedKey } from '@tastic/achievements'
import { type Profile, profilesReducer } from '@tastic/profile'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as RNPaper from 'react-native-paper'
import { Provider } from 'react-redux'

import { createGameStats } from '../gameStats'
import { ProfilesProvider } from '../hooks/useProfiles'
import { PackProvider } from '../PackContext'
import profileSelection from '../redux/profileSelectionSlice'
import { EditProfileRoute } from '../screens/EditProfileRoute'
import { standInGame, standInPack } from '../testUtils/pack'

// Game Center in a pack that turns it on: a real game's stats (createGameStats), the real roster and the real Edit Profile
// screen, over a stand-in for @tastic/achievements' native module.

// The roster every Tastic app on the device shares (@tastic/profile's native module), which another app may have changed.
const mockShared: { roster: string | null } = { roster: null }
const mockParams = { id: 'bo' }

jest.mock('expo-router', () => ({ router: { back: jest.fn(), canGoBack: () => true, replace: jest.fn() }, useLocalSearchParams: () => mockParams }))
jest.mock('expo-modules-core', () => {
  const actual = jest.requireActual('expo-modules-core')
  return {
    ...actual,
    requireOptionalNativeModule: (name: string) =>
      name === 'TasticProfile'
        ? {
            getSharedJSON: async (_groupId: string, key: string) => (key === 'deletedProfiles' ? null : mockShared.roster),
            setSharedJSON: async (_groupId: string, key: string, value: string) => {
              if (key !== 'deletedProfiles') mockShared.roster = value
            }
          }
        : actual.requireOptionalNativeModule(name)
  }
})

interface Stats {
  played: number
  profiles: Record<string, { played: number }>
}

const achievement = (id: string, atPlayed: number) => ({ id, icon: 'star', tier: 'gold', title: id, description: id, isUnlocked: ({ played }) => played >= atPlayed }) as AchievementDefinition<Stats>

const games = createGameStats<Stats, { played: number }>({
  key: 'rallyAchievements',
  defaultStats: { played: 0, profiles: {} },
  catalog: [achievement('first_game', 1), achievement('regular', 2)],
  getProfileStatsView: (bucket) => ({ ...bucket, profiles: {} })
})

const ada: Profile = { id: 'ada', name: 'Ada', color: '#FF0000', tag: 'A', createdAt: 0, updatedAt: 0 }
const bo: Profile = { id: 'bo', name: 'Bo', color: '#0000FF', tag: 'B', createdAt: 0, updatedAt: 0 }

// The Owner switch's caption: its row draws nothing else of its own to find it by.
const OWNER_CAPTION = 'Earns Game Center achievements'

const modules = (globalThis as unknown as { expo: { modules: Record<string, unknown> } }).expo.modules

// A build with the native module, and a player signed in to Game Center.
function installGameCenter() {
  const listeners = new Set<(event: { playerId: string }) => void>()
  const native = {
    addListener: (_event: string, listener: (event: { playerId: string }) => void) => {
      listeners.add(listener)
      return { remove: () => listeners.delete(listener) }
    },
    signIn: jest.fn(() => listeners.forEach((listener) => listener({ playerId: 'G:1' }))),
    reportAchievements: jest.fn((_ids: string[]): Promise<unknown> => Promise.resolve()),
    showAchievements: jest.fn()
  }
  modules.TasticGameCenter = native
  return native
}

// Ada has played one game and Bo two. The unlocks are saved from before this launch.
async function launch({ gameCenter, roster }: { gameCenter?: boolean; roster: Profile[] }) {
  const store = configureStore({
    reducer: combineReducers({ profiles: profilesReducer, profileSelection, rallyAchievements: games.reducer }),
    preloadedState: {
      profiles: roster,
      rallyAchievements: {
        stats: { played: 3, profiles: { ada: { played: 1 }, bo: { played: 2 } } },
        unlocked: Object.fromEntries([unlockedKey('first_game', null), unlockedKey('regular', null), unlockedKey('first_game', 'ada'), unlockedKey('first_game', 'bo'), unlockedKey('regular', 'bo')].map((key) => [key, 1]))
      }
    }
  })
  await render(
    <Provider store={store}>
      <PackProvider pack={standInPack([standInGame('rally')], { gameCenter })}>
        {/* With Paper, as Providers.tsx has it: feedback-press's plain stand-ins drop a button's label. */}
        <FeedbackPressProvider paper={RNPaper}>
          <RNPaper.PaperProvider>
            <ProfilesProvider>
              <games.Provider>
                <ToastProvider>
                  <EditProfileRoute />
                </ToastProvider>
              </games.Provider>
            </ProfilesProvider>
          </RNPaper.PaperProvider>
        </FeedbackPressProvider>
      </PackProvider>
    </Provider>
  )
  await act(async () => {})
  return store
}

beforeEach(() => {
  mockShared.roster = null
})

afterEach(() => {
  delete modules.TasticGameCenter
})

describe('a pack with Game Center on', () => {
  it("reports the owner's unlocks alone, each id under its game's store key", async () => {
    const native = installGameCenter()
    await launch({ gameCenter: true, roster: [{ ...ada, owner: true }, bo] })
    expect(native.reportAchievements.mock.calls).toEqual([[['rallyAchievements.first_game']]])
  })

  it('asks nobody to sign in while there are profiles and no owner, which Edit Profile sets', async () => {
    const native = installGameCenter()
    const store = await launch({ gameCenter: true, roster: [ada, bo] })
    expect(native.signIn).not.toHaveBeenCalled()

    await act(async () => void fireEvent.press(screen.getByText(OWNER_CAPTION)))
    await act(async () => void fireEvent.press(screen.getByLabelText('Done')))

    expect(store.getState().profiles.map(({ id, owner }) => [id, owner === true])).toEqual([
      ['ada', false],
      ['bo', true]
    ])
    expect(native.signIn).toHaveBeenCalled()
    expect(native.reportAchievements.mock.calls).toEqual([[['rallyAchievements.first_game', 'rallyAchievements.regular']]])
  })

  it("never reports a former owner's, when another app moved the mark since this one last ran", async () => {
    mockShared.roster = JSON.stringify([ada, { ...bo, owner: true, updatedAt: 5 }])
    const native = installGameCenter()
    await launch({ gameCenter: true, roster: [{ ...ada, owner: true }, bo] })
    // Bo's, and never a report of Ada's alone from before the shared roster was read.
    expect(native.reportAchievements.mock.calls).toEqual([[['rallyAchievements.first_game', 'rallyAchievements.regular']]])
  })

  it("reports the device's own where nobody has a profile", async () => {
    const native = installGameCenter()
    await launch({ gameCenter: true, roster: [] })
    expect(native.reportAchievements.mock.calls).toEqual([[['rallyAchievements.first_game', 'rallyAchievements.regular']]])
  })

  it("never reports the device's for a profile made in another app since this one last ran", async () => {
    mockShared.roster = JSON.stringify([ada])
    const native = installGameCenter()
    await launch({ gameCenter: true, roster: [] })
    expect(native.signIn).not.toHaveBeenCalled()
    expect(native.reportAchievements).not.toHaveBeenCalled()
  })

  it('has no Owner switch in a build without the native module (Android, the web, an older build)', async () => {
    await launch({ gameCenter: true, roster: [{ ...ada, owner: true }, bo] })
    expect(screen.getByLabelText('Done')).toBeTruthy()
    expect(screen.queryByText(OWNER_CAPTION)).toBeNull()
  })
})

describe('a pack without it', () => {
  it('signs nobody in, reports nothing and has no Owner switch, even with an owner marked in another app', async () => {
    const native = installGameCenter()
    await launch({ roster: [{ ...ada, owner: true }, bo] })
    expect(screen.getByLabelText('Done')).toBeTruthy()
    expect(screen.queryByText(OWNER_CAPTION)).toBeNull()
    expect(native.signIn).not.toHaveBeenCalled()
    expect(native.reportAchievements).not.toHaveBeenCalled()
  })
})
