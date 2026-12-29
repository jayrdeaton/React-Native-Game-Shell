import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { Text, View } from 'react-native'

import { SettingsDialog } from '../components/SettingsDialog'
import { StatsScreen } from '../screens/StatsScreen'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { PackDefinition, PackStatsSectionsProps } from '../types'

// What a pack adds to every game's screens: its own Settings sections (PackDefinition.SettingsSections,
// under the rows a play screen adds itself) and its own section on the stats screen
// (PackDefinition.StatsSections). hud's Settings sheet and stats page are stand-ins that draw what
// they're handed; @tastic/profile's filter buttons record their props so a test can pick a filter.

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }))
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true } }))
jest.mock('@rific/toaster', () => ({ ...jest.requireActual('@rific/toaster'), useUpdateErrorToast: () => () => {} }))
const mockSettingsProps = jest.fn()
jest.mock('@tastic/hud/chrome', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/hud/chrome'),
    BaseSettingsDialog: ({ children, leading, ...props }: { children: ReactNode; leading?: ReactNode }) => {
      mockSettingsProps(props)
      return (
        <RNView testID='settings'>
          {leading != null && <RNView testID='leading'>{leading}</RNView>}
          {children}
        </RNView>
      )
    },
    BaseStatsScreen: ({ children, tabs }: { children: ReactNode; tabs?: ReactNode }) => (
      <RNView testID='stats'>
        {tabs}
        {children}
      </RNView>
    )
  }
})
// Every part at once (statsOptions.test.tsx draws them as they come)
jest.mock('../components/Staged', () => ({ Staged: ({ children }: { children: ReactNode }) => children }))
// Seat 1's pick, for the Profile row
let mockSeatOne: string | null = null
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [{ id: 'ada', name: 'Ada', color: '#ff0000', tag: 'ADA', createdAt: 0, updatedAt: 0 }], lastSelected: { 1: mockSeatOne, 2: null } }) }))
const mockOptionPicker = jest.fn()
jest.mock('@tastic/profile', () => {
  const { View: RNView } = require('react-native')
  return {
    ...jest.requireActual('@tastic/profile'),
    OptionPicker: (props: { id: string }) => {
      mockOptionPicker(props)
      return <RNView testID={props.id} />
    }
  }
})

// Every test id in the tree, in the order it's drawn.
function testIds(): string[] {
  const ids: string[] = []
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) return node.forEach(walk)
    const { props, children } = node as { props?: { testID?: string }; children?: unknown }
    if (props?.testID) ids.push(props.testID)
    walk(children)
  }
  walk(screen.toJSON())
  return ids
}

async function renderIn(pack: PackDefinition, ui: ReactNode) {
  await render(<>{ui}</>, { wrapper: shellWrapper(pack, standInStore(pack)) })
}

describe("the pack's Settings sections", () => {
  const PackSections = () => <View testID='pack-sections' />

  it('follow the rows a play screen adds, in every Settings dialog', async () => {
    const pack = standInPack([standInGame('klondike')], { SettingsSections: PackSections })
    await renderIn(
      pack,
      <SettingsDialog visible onDismiss={() => {}}>
        <View testID='game-rows' />
      </SettingsDialog>
    )

    expect(testIds()).toEqual(['settings', 'game-rows', 'pack-sections'])
  })

  it('show in a Settings dialog with no rows of a play screen (Home, a loadout)', async () => {
    const pack = standInPack([standInGame('klondike')], { SettingsSections: PackSections })
    await renderIn(pack, <SettingsDialog visible onDismiss={() => {}} />)

    expect(testIds()).toEqual(['settings', 'pack-sections'])
  })

  it("go under the game's rules, which lead the dialog (PackDefinition.useSettingsRules)", async () => {
    const pack = standInPack([standInGame('klondike')], { SettingsSections: PackSections, useSettingsRules: () => <View testID='game-rules' /> })
    await renderIn(pack, <SettingsDialog visible onDismiss={() => {}} />)

    expect(testIds()).toEqual(['settings', 'leading', 'game-rules', 'pack-sections'])
  })

  it('lead with nothing where the pack has no rules to put first (Home)', async () => {
    const pack = standInPack([standInGame('klondike')], { SettingsSections: PackSections, useSettingsRules: () => null })
    await renderIn(pack, <SettingsDialog visible onDismiss={() => {}} />)

    expect(testIds()).toEqual(['settings', 'pack-sections'])
  })

  it("leave a pack without any (PuckTastic's, DuelTastic's) with the shell's rows alone", async () => {
    await renderIn(standInPack([standInGame('pong')]), <SettingsDialog visible onDismiss={() => {}} />)

    expect(testIds()).toEqual(['settings'])
  })
})

describe("the pack's stats section", () => {
  const packStats = jest.fn((_props: PackStatsSectionsProps) => <View testID='pack-stats' />)
  const gameStats = (id: string) => () => <Text testID={`stats-${id}`}>{id}</Text>
  const pack = standInPack([standInGame('klondike', { StatsSections: gameStats('klondike') }), standInGame('spider', { StatsSections: gameStats('spider') })], { StatsSections: packStats })

  // The filter's latest props: its onChange is the screen's current one.
  const pick = async (pickerId: string, value: string) => {
    const picker = mockOptionPicker.mock.calls
      .map(([props]) => props)
      .filter((props) => props.id === pickerId)
      .pop()
    await act(async () => picker.onChange(value))
  }

  beforeEach(() => {
    packStats.mockClear()
    mockOptionPicker.mockClear()
  })

  it("comes first on the Stats tab, across every game and player, above each game's own", async () => {
    await renderIn(pack, <StatsScreen />)

    expect(packStats.mock.lastCall?.[0]).toEqual({ profileId: null, gameId: null, gameIds: null })
    const ids = testIds()
    expect(ids.indexOf('pack-stats')).toBeLessThan(ids.indexOf('stats-klondike'))
    expect(ids).toContain('stats-spider')
  })

  it("follows the screen's player and game filters", async () => {
    await renderIn(pack, <StatsScreen />)

    await pick('stats-game', 'spider')
    expect(packStats.mock.lastCall?.[0]).toEqual({ profileId: null, gameId: 'spider', gameIds: ['spider'] })

    await pick('stats-player', 'ada')
    expect(packStats.mock.lastCall?.[0]).toEqual({ profileId: 'ada', gameId: 'spider', gameIds: ['spider'] })
  })

  it('stays off the Achievements tab', async () => {
    await renderIn(pack, <StatsScreen />)
    await act(async () => fireEvent.press(screen.getByText('Achievements')))

    expect(screen.queryByTestId('pack-stats')).toBeNull()
  })

  it("has a counterpart on the Achievements tab, above each game's own list, and none where the pack's list is the one list", async () => {
    const packAchievements = jest.fn((_props: PackStatsSectionsProps) => <View testID='pack-achievements' />)
    const games = [standInGame('klondike', { AchievementList: gameStats('klondike-achievements') })]
    const openAchievements = async (overrides: Partial<PackDefinition>) => {
      await renderIn(standInPack(games, { AchievementSections: packAchievements, ...overrides }), <StatsScreen />)
      expect(screen.queryByTestId('pack-achievements')).toBeNull()
      await act(async () => fireEvent.press(screen.getByText('Achievements')))
    }

    await openAchievements({})
    expect(packAchievements.mock.lastCall?.[0]).toEqual({ profileId: null, gameId: null, gameIds: null })
    const ids = testIds()
    expect(ids.indexOf('pack-achievements')).toBeLessThan(ids.indexOf('stats-klondike-achievements'))
    await screen.unmount()

    await openAchievements({ AchievementList: () => <View testID='one-list' /> })
    expect(screen.getByTestId('one-list')).toBeTruthy()
    expect(screen.queryByTestId('pack-achievements')).toBeNull()
  })
})

// Jay, 2026-11-20: Settings goes straight to your own profile, especially for someone with just the one. Home and a loadout
// show the row; a play screen leaves it off, as How to Play.
describe("Settings' Profile row", () => {
  const { router } = jest.requireMock('expo-router') as { router: { push: jest.Mock } }
  const settingsProps = () => mockSettingsProps.mock.lastCall![0] as { onShowProfiles?: () => void; profilesRow?: { label: string; caption: string; icon?: string } }

  async function renderSettings(showProfile: boolean) {
    const pack = standInPack([standInGame('pong')])
    await render(<SettingsDialog visible onDismiss={jest.fn()} showProfile={showProfile} />, { wrapper: shellWrapper(pack, standInStore(pack)) })
  }

  beforeEach(() => {
    mockSeatOne = null
    router.push.mockClear()
  })

  it("opens seat 1's own Edit Profile screen, named in the row", async () => {
    mockSeatOne = 'ada'
    await renderSettings(true)
    expect(settingsProps().profilesRow).toEqual({ label: 'Profile', caption: 'Ada', icon: 'account-outline' })
    settingsProps().onShowProfiles!()
    expect(router.push).toHaveBeenCalledWith({ pathname: '/profile/[id]', params: { id: 'ada' } })
  })

  it('opens Profiles, with its own look, while seat 1 is Guest', async () => {
    await renderSettings(true)
    expect(settingsProps().profilesRow).toBeUndefined()
    settingsProps().onShowProfiles!()
    // For seat 1, so a profile made there is picked for it (EditProfileRoute)
    expect(router.push).toHaveBeenCalledWith({ pathname: '/profiles', params: { seat: '1' } })
  })

  it("is left off a play screen's Settings", async () => {
    mockSeatOne = 'ada'
    await renderSettings(false)
    expect(settingsProps().onShowProfiles).toBeUndefined()
  })
})

// Jay, 2026-12-29: the games link to the hub, which links to every one of them, and a pack with a lot of settings can have them on a
// page of their own.
describe("Settings' links and page", () => {
  const settingsProps = () => mockSettingsProps.mock.lastCall![0] as { links?: object; presentation?: string }

  it("is a full page with the games hub's links, with nothing asked of the pack", async () => {
    await renderIn(standInPack([standInGame('pong')]), <SettingsDialog visible onDismiss={() => {}} />)

    expect(settingsProps().links).toEqual({ moreGames: 'https://games.infinitetoken.com', support: 'https://games.infinitetoken.com/support', privacy: 'https://games.infinitetoken.com/privacy' })
    expect(settingsProps().presentation).toBe('page')
  })

  it("opens a pack's own pages in their place (PackDefinition.links)", async () => {
    const links = { privacy: 'https://example.com/privacy' }
    await renderIn(standInPack([standInGame('pong')], { links }), <SettingsDialog visible onDismiss={() => {}} />)

    expect(settingsProps().links).toEqual(links)
  })
})
