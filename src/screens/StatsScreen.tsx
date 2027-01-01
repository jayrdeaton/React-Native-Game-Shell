import { useAutoPaperTheme } from '@rific/auto-paper'
import { useBackButton } from '@rific/core'
import { Page, ScreenFrame, useDialogAccent } from '@rific/dialogs'
import { SegmentedButtons } from '@rific/feedback-press'
import { type PopoverHost, PressAwayOverlay, usePopoverHost } from '@tastic/hud/chrome'
import { groupProfiles, OptionPicker, type OptionPickerOption, type Profile } from '@tastic/profile'
import { router, useIsFocused } from 'expo-router'
import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Text } from 'react-native-paper'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch } from 'react-redux'

import { SEGMENT_RADIUS, SEGMENT_THEME } from '../components/segmentTheme'
import { Staged } from '../components/Staged'
import { useProfiles } from '../hooks/useProfiles'
import { safeBack } from '../navigation'
import { usePack } from '../PackContext'
import { PROFILES_HREF } from '../routes'
import { GUEST_PLAYER_ID, type PackDefinition, type PackGameDefinition, type PackStatsTab } from '../types'

// Two tabs, as on Solitaire's stats screen: a page with every game's stats above the achievements
// would leave the achievements out of sight at the bottom. A pack's own tabs (PackDefinition.statsTabs)
// go between them.
const STATS = 'stats'
const ACHIEVEMENTS = 'achievements'
const TABS = [
  { value: STATS, label: 'Stats', icon: 'chart-box-outline' },
  { value: ACHIEVEMENTS, label: 'Achievements', icon: 'trophy-outline' }
]
// With a pack's own tabs, three or more don't fit a phone as equal segments with icons (Paper pads each
// label 16pt a side, and "Achievements" alone is ~109pt in Solitaire's font), so each segment is as wide
// as its label and the icons go: Solitaire's three take 309pt of a 375pt phone's 335pt row. `flex: 0`
// takes back the `flex: 1` Paper gives every segment: on iOS and Android, Yoga treats a `flexBasis` of
// 'auto' as unset and a positive `flex` then makes the basis 0, so all three came out equal and cut
// "Achievements" short on every phone (CardTastic's App Store screenshots, 2026-11-11). The web's CSS lets
// the longhands win, which is the only place this had been checked.
const LABEL_WIDE_TAB = { flex: 0, flexBasis: 'auto', flexGrow: 1, flexShrink: 1 } as const
const NO_PACK_TABS: readonly PackStatsTab[] = []

// The pickers' values for Everyone and All Games (neither is ever a profile or game id).
const EVERYONE = '__everyone__'
const ALL_GAMES = '__all__'
// A Home tab's games (PackDefinition.homeTabs) on the game picker: the group's row, and its "All" row
const tabGroup = (index: number) => `__tab-group-${index}__`
const tabGames = (index: number) => `__tab-${index}__`

const PLAYER_PICKER_ID = 'stats-player'
const GAME_PICKER_ID = 'stats-game'
// The player picker's last row: not a player, the way to the Profiles screen.
const MANAGE = '__manage__'
const MANAGE_OPTION: OptionPickerOption<string> = { value: MANAGE, label: 'Manage', icon: 'account-cog-outline', dividerBefore: true }

// Widest the column gets, on a landscape phone, a desktop window or an iPad held either way: a list of stat
// rows stretched across an 874pt-wide screen reads badly.
const STATS_MAX_WIDTH = 640

// Every game's stats and achievements on one screen, filtered by player (Everyone, or one profile, the
// picker always there with Manage at its end)
// and by game (All Games, or one), like Solitaire's. Each game keeps its own stats and its own
// achievements; this screen only shows them side by side. With two seats there's no one player to
// open on, so it opens on Everyone, and guests count only toward Everyone: two guests in one match
// can't be told apart. A pack for one player at a time (PackDefinition.guestStats) keeps a guest's
// stats under GUEST_PLAYER_ID, offers Guest in the picker and opens on whoever is in seat 1.
//
// In @rific/dialogs' ScreenFrame, which hosts the reset confirm's portal inside the frame. The page caps its own column
// (Page's maxContentWidth), leaving Back in the window's corner, where every screen's is, and no header above it: the
// tabs are beside Back (Jay, 2026-11-30).
export function StatsScreen() {
  const pickerHost = usePopoverHost()
  // Android's back closes an open menu before it leaves, as on the setup pages (HexFleet's pass, 2027-01-01).
  const isFocused = useIsFocused()
  useBackButton(pickerHost.close, { active: isFocused && pickerHost.openId !== null })
  return (
    <StatsPressAway host={pickerHost}>
      <ScreenFrame portalHost>
        <StatsContent pickerHost={pickerHost} />
      </ScreenFrame>
    </StatsPressAway>
  )
}

// Closes the pickers' open menu on a press anywhere on the screen that nothing else takes: the header
// (its title and blank space) and whatever the page leaves of the screen below a short one. The page's own
// press-away overlay only covers the scrolling content, which neither is part of. A press
// only reaches this when no control under the finger claims it, so the back button, the menu's rows and
// everything else still work.
function StatsPressAway({ host, children }: { host: PopoverHost; children: ReactNode }) {
  return (
    <View testID='stats-press-away' style={styles.screen} onStartShouldSetResponder={() => host.openId !== null} onResponderRelease={host.close}>
      {children}
    </View>
  )
}

// A pack whose Reset follows the game picker resets each game's own (GameDefinition.resetStats).
const useNoPackReset = () => null

// No player of the pack's own to open on.
const useNoStatsPlayer = (): string | null => null

function StatsContent({ pickerHost }: { pickerHost: PopoverHost }) {
  const pack = usePack()
  const { dark, colors } = useAutoPaperTheme()
  // What's filled with the player's color takes it as picked, as the dialogs' buttons do: the theme's own is a shade for text,
  // which turned a yellow player's menus mustard (AtlasTastic, 2026-12-31)
  const { fill } = useDialogAccent()
  const insets = useSafeAreaInsets()
  const { profiles, lastSelected } = useProfiles()
  const dispatch = useDispatch()
  const fg = pack.foreground ?? colors.onBackground

  const [tab, setTab] = useState<string>(STATS)
  // feedback-press types the change for a multi-select bar too; these tabs are single-select.
  const selectTab = useCallback((value: string | string[]) => {
    if (typeof value === 'string') setTab(value)
  }, [])
  const [gameId, setGameId] = useState<string>(ALL_GAMES)
  // Opens on the pack's own player where it says who is playing (PackDefinition.useStatsPlayer), else on
  // whoever is in seat 1: their profile, or for a guest Guest where the pack keeps a guest's stats and
  // Everyone where it doesn't (Jay, 2026-12-13: every game alike, as CardTastic opened).
  // Self-heals to Everyone if the selected profile is deleted while this screen is mounted, and from
  // Guest once there is no profile (Everyone is then just the guest).
  const useStatsPlayer = pack.useStatsPlayer ?? useNoStatsPlayer
  const statsPlayer = useStatsPlayer()
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(() => (pack.useStatsPlayer ? statsPlayer : (lastSelected[1] ?? (pack.guestStats ? GUEST_PLAYER_ID : null))))
  const profileId = selectedProfileId && profiles.length > 0 && ((pack.guestStats && selectedProfileId === GUEST_PLAYER_ID) || profiles.some((p) => p.id === selectedProfileId)) ? selectedProfileId : null

  // With Home's tabs, the game picker groups the games by them (Jay, 2026-11-20: Solitaire and Two Player, a shorter list), and can be
  // on a whole tab's games
  const homeTabs = pack.homeTabs && pack.homeTabs.length > 1 ? pack.homeTabs : null
  const pickedTab = homeTabs?.findIndex((_, index) => gameId === tabGames(index)) ?? -1
  const games = gameId === ALL_GAMES ? pack.games : pickedTab >= 0 ? pack.games.filter((g) => homeTabs![pickedTab].includes(g)) : pack.games.filter((g) => g.id === gameId)
  const gameIds = gameId === ALL_GAMES ? null : games.map((g) => g.id)
  const oneGameId = gameId === ALL_GAMES || pickedTab >= 0 ? null : gameId
  const packTabs = pack.statsTabs ?? NO_PACK_TABS
  const packTab = packTabs.find((t) => t.value === tab)
  // One achievement list across the pack's games doesn't narrow to a game, so the game picker goes.
  const PackSections = tab === STATS ? pack.StatsSections : tab === ACHIEVEMENTS && !pack.AchievementList ? pack.AchievementSections : undefined
  const showGamePicker = !(tab === ACHIEVEMENTS && pack.AchievementList)

  // Always there (Jay, 2026-11-19), with no profile yet too: Everyone, then each profile in the order every
  // list of them has (the favorites, then the rest under a divider), then Manage, which opens the Profiles
  // screen to make one.
  const playerOptions = useMemo<OptionPickerOption<string>[]>(() => {
    const { favorites, others } = groupProfiles(profiles)
    const option = (p: Profile) => ({ value: p.id, label: p.name, icon: 'account', color: pack.previewColor ? pack.previewColor(p.color, dark) : p.color })
    return [{ value: EVERYONE, label: 'Everyone', icon: 'account-group' }, ...(pack.guestStats && profiles.length > 0 ? [{ value: GUEST_PLAYER_ID, label: 'Guest', icon: 'account-outline' }] : []), ...favorites.map(option), ...others.map((p, index) => ({ ...option(p), dividerBefore: favorites.length > 0 && index === 0 })), MANAGE_OPTION]
  }, [profiles, pack, dark])
  const gameOptions = useMemo<OptionPickerOption<string>[]>(() => {
    const all = { value: ALL_GAMES, label: 'All Games', icon: 'view-grid-outline' }
    const option = (g: PackGameDefinition) => ({ value: g.id, label: g.title, icon: 'cards-playing-outline' })
    if (!homeTabs) return [all, ...pack.games.map(option)]
    return [all, ...homeTabs.map((tab, index) => ({ value: tabGroup(index), label: tab.label, icon: 'folder-outline', options: [{ value: tabGames(index), label: 'All', triggerLabel: tab.label, icon: 'view-grid-outline' }, ...pack.games.filter((g) => tab.includes(g)).map(option)] }))]
  }, [pack.games, homeTabs])
  // The pack's label lettering (PackDefinition.labelStyle) on each tab.
  const tabButtons = useMemo(() => {
    const buttons = packTabs.length > 0 ? [{ value: STATS, label: 'Stats' }, ...packTabs.map(({ value, label }) => ({ value, label })), { value: ACHIEVEMENTS, label: 'Achievements' }].map((button) => ({ ...button, style: LABEL_WIDE_TAB })) : TABS
    return pack.labelStyle ? buttons.map((button) => ({ ...button, labelStyle: pack.labelStyle })) : buttons
  }, [packTabs, pack.labelStyle])
  const title = tab === STATS ? 'Stats' : tab === ACHIEVEMENTS ? 'Achievements' : (packTab?.label ?? '')

  // Reset: the pack's own (PackDefinition.resetStats) follows the player picker, one player's or
  // everyone's; otherwise it clears every player's stats and achievements in the games shown (one game,
  // or all of them). The pack never changes while it runs, so the same hook is called on every render.
  const usePackReset = pack.resetStats?.useReset ?? useNoPackReset
  const packReset = usePackReset()
  const reset = resetFor(pack, packReset, profileId, profiles, games, () => games.forEach((g) => g.resetStats && dispatch(g.resetStats())))

  // Over the pack's Backdrop the page is transparent, with its tabs and pickers on the theme's surface.
  const surface = pack.Backdrop ? { backgroundColor: colors.surface } : undefined
  const triggerStyle = pack.Backdrop ? [styles.pill, surface] : undefined
  const PackTabContent = packTab?.Content

  return (
    <Page title={title} titleStyle={pack.titleStyle} onBack={safeBack} insets={insets} maxContentWidth={STATS_MAX_WIDTH} tabs={<SegmentedButtons value={tab} onValueChange={selectTab} buttons={tabButtons} theme={SEGMENT_THEME} style={[styles.tabs, surface]} />} onReset={reset.onReset} resetLabel={reset.label} resetConfirmTitle={reset.title} resetConfirmBody={reset.body} fg={pack.foreground} bg={pack.Backdrop ? 'transparent' : undefined}>
      {/* Inside the page, not before it: Page paints an opaque full-screen container that
      would hide a tap catcher placed underneath it. Over the stat sections and under the open
      filters (pressAway's zIndex sits below filtersOpen's), so a tap anywhere on the page but a
      menu closes it. Off the page (the header, below a short page) StatsPressAway closes it. */}
      <PressAwayOverlay active={pickerHost.openId !== null} onPress={pickerHost.close} style={styles.pressAway} />

      {/* Takes a press on its own blank parts (the gap, an open menu's padding) while a menu is open, so
      it never reaches StatsPressAway. */}
      <View style={[styles.filters, pickerHost.openId !== null && styles.filtersOpen]} onStartShouldSetResponder={() => pickerHost.openId !== null}>
        <OptionPicker id={PLAYER_PICKER_ID} host={pickerHost} options={playerOptions} value={profileId ?? EVERYONE} onChange={(value) => (value === MANAGE ? router.push(PROFILES_HREF) : setSelectedProfileId(value === EVERYONE ? null : value))} color={fill} dark={dark} icon={profileId ? 'account' : 'account-group'} caption='Player' triggerStyle={triggerStyle} />
        {showGamePicker && <OptionPicker id={GAME_PICKER_ID} host={pickerHost} options={gameOptions} value={gameId} onChange={setGameId} color={fill} dark={dark} icon='view-grid-outline' caption='Game' triggerStyle={triggerStyle} />}
      </View>

      {/* The pack's own section across its games (a calendar of play), first on the Stats tab, and on the
      Achievements tab: it follows both filters, so narrowed to one game it shows that game's part. */}
      {PackSections && <PackSections profileId={profileId} gameId={oneGameId} gameIds={gameIds} />}

      {PackTabContent && <PackTabContent profileId={profileId} gameId={oneGameId} gameIds={gameIds} />}

      {/* Each game's own sections: the first with the screen, unless the pack's own section is above it, and the rest a game at
      each idle moment after it's shown. Every game's at once held the screen back for seconds on a budget phone, for wells past
      its bottom edge. The parts are flat siblings on the page, as they were. */}
      {tab === ACHIEVEMENTS && pack.AchievementList ? (
        <pack.AchievementList profileId={profileId} />
      ) : (
        (tab === STATS || tab === ACHIEVEMENTS) && (
          <Staged key={`${tab} ${gameId}`} first={PackSections ? 0 : 1}>
            {games.map((game) => (
              <GameStats key={game.id} game={game} tab={tab} profileId={profileId} showTitle={games.length > 1 && pack.statsGameTitles !== false} titleColor={fg} />
            ))}
          </Staged>
        )
      )}
    </Page>
  )
}

// What the screen's Reset does and says: the pack's own, for the player picked (by name; Guest for a
// guest) or everyone, or each shown game's own.
function resetFor(pack: PackDefinition, packReset: ((profileId: string | null) => void) | null, profileId: string | null, profiles: readonly { id: string; name: string }[], games: readonly PackGameDefinition[], resetGames: () => void) {
  if (pack.resetStats && packReset) {
    const name = profileId === GUEST_PLAYER_ID ? 'Guest' : profileId ? (profiles.find((p) => p.id === profileId)?.name ?? null) : null
    return { onReset: () => packReset(profileId), ...pack.resetStats.labels(name) }
  }
  const scope = games.length === 1 ? games[0].title : 'every game'
  return { onReset: resetGames, label: games.length === 1 ? `Reset ${scope} Stats` : 'Reset All Stats', title: 'Reset Stats?', body: `Erases every player's stats and achievements in ${scope}. This cannot be undone.` }
}

// One game's part of the page: its own sections, under its name when more than one game is shown. A
// game with no achievement list of its own shows nothing on Achievements.
function GameStats({ game, tab, profileId, showTitle, titleColor }: { game: PackGameDefinition; tab: string; profileId: string | null; showTitle: boolean; titleColor: string }) {
  const { titleStyle } = usePack()
  const { StatsSections, AchievementList } = game
  const Sections = tab === STATS ? StatsSections : AchievementList
  if (!Sections) return null
  return (
    <View style={styles.game}>
      {showTitle && (
        <Text variant='titleLarge' style={[styles.gameTitle, { color: titleColor }, titleStyle]}>
          {game.title}
        </Text>
      )}
      <Sections profileId={profileId} />
    </View>
  )
}

const styles = StyleSheet.create({
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center'
  },
  filtersOpen: {
    zIndex: 100
  },
  game: {
    gap: 16
  },
  gameTitle: {
    fontWeight: 'bold',
    marginTop: 8
  },
  // A picker's button on the theme's surface (over a backdrop), the same pill as Home's.
  pill: {
    borderRadius: 999
  },
  pressAway: {
    zIndex: 50
  },
  screen: {
    flex: 1
  },
  // SegmentedButtons' own rounding (SEGMENT_THEME's), so a surface behind it is the same pill.
  tabs: {
    borderRadius: SEGMENT_RADIUS
  }
})
