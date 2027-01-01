// The pack's root and its registry: an app's src/app/_layout.tsx renders RootLayout with its pack
// and store, and every screen, game and shared piece reads the pack through usePack().
export { PackProvider, usePack, usePackGame } from './PackContext'
export { RootLayout } from './RootLayout'
export { type CpuSeat, type FeedbackSounds, type GameDefinition, type GameGuide, type GameGuideContext, type GameIconProps, type GameLoadout, type GamePreviewProps, type GameRulesProps, GUEST_PLAYER_ID, type GuidelessGameDefinition, type HeroTitleProps, type HomeTab, humanSeatsFor, type LoadoutBackdropProps, type LoadoutOptionsProps, type PackDefinition, type PackGameDefinition, type PackGuide, type PackSeo, type PackStatsReset, type PackStatsSectionsProps, type PackStatsTab, type PartySeat, partySeatsFor, type PlayerCount, type RoundMode, roundModeFor, type Seat, type SeatControlLook, type SeatTwo, seatTwoChoices, seatTwoFor, type StackScreenOptions, type TableLoadout, type TableRoundSeat, type TableSeat, type TableSeatEntry, type TableSecondAction, type TableSource, type TwoSeatRoundMode } from './types'

// The screens behind an app's routes (src/app/ stays in the app: expo-router only reads routes there).
export { EditProfileRoute } from './screens/EditProfileRoute'
export { LoadoutRoute, PlayRoute } from './screens/GameRoute'
export { HomeScreen } from './screens/HomeScreen'
// The shape of the box a game's Preview draws in on Home (width / height).
export { PREVIEW_ASPECT } from './screens/homeLayout'
export { NotFoundScreen } from './screens/NotFoundScreen'
export { ProfilesRoute } from './screens/ProfilesRoute'
export { StatsScreen } from './screens/StatsScreen'
// The web pages those routes export: each one's metadata, for its generateMetadata, and its title in the tab (PackDefinition.seo).
export { gameMetadata, GamePageTitle, homeMetadata, PageTitle, screenMetadata } from './seo'

// What a game's own screens use.
export { AchievementUnlockList, type AchievementUnlockListProps, type AchievementUnlockOwner } from './components/AchievementUnlockList'
export { GuideHost, useGameGuide } from './components/GuideHost'
export { imageGameIcon } from './components/imageGameIcon'
export { MATCH_CHIPS_FADE_MS, MatchChips, type MatchChipsProps } from './components/MatchChips'
export { SettingsDialog, type SettingsDialogProps } from './components/SettingsDialog'
export { Staged } from './components/Staged'
export { useGuideCovering, useGuideReplay } from './components/StartGuide'
export { colorDistance } from './cpuColors'
export { useActiveRound } from './hooks/useActiveRound'
export { useAppSettings } from './hooks/useAppSettings'
export { useAtComputer } from './hooks/useAtComputer'
export { useBackBlock } from './hooks/useBackBlock'
export { useGameCenter } from './hooks/useGameCenter'
export { useOpponent } from './hooks/useOpponent'
export { useParty } from './hooks/useParty'
export { usePartySeatColors } from './hooks/usePartySeatColors'
export { useProfileId } from './hooks/useProfileId'
export { ProfilesProvider, useProfiles } from './hooks/useProfiles'
export { useRecordGame } from './hooks/useRecordGame'
export { PARTY_MIN_WINDOW, useRoomForParty } from './hooks/useRoomForParty'
export { useSeatColors } from './hooks/useSeatColors'
export { type Seating, useSeating } from './hooks/useSeating'
export { useTable } from './hooks/useTable'
export { SEAT_TOAST_STACKS, type SeatOwnerNames, type SeatStacks, type ShowUnlockToasts, type UnlockedAchievement, useUnlockToasts } from './hooks/useUnlockToasts'
export { safeBack } from './navigation'
// The app opening: the splash's picture rising to its place on Home (PackDefinition.Provider and HeroTitle).
export { HomeIntroPicture, type HomeIntroPictureProps, HomeIntroProvider, type HomeIntroProviderProps, type HomeIntroState, useHomeIntro } from './homeIntro'
// A pack's seatTheme from the player's color alone (PackDefinition.seatTheme).
export { createSeatTheme, type SeatThemeOptions } from './seatTheme'
// Where the toasts sit: the shell's own, at the top between the corner buttons, and the same band for a pack's own Toaster.
export { useToastHeader, useToastHeaderBottom } from './components/ToastHeader'
export { HEADER_BOTTOM, TOAST_GAP, TOAST_MAX_WIDTH, TOAST_SIDE_MARGIN, toastStackFrame } from './toastFrame'

// The store: the pack's one store, the shell's own keys, and what a game builds its keys from.
export { type AppSettings, appSettingsActions, default as appSettingsReducer, DEFAULT_APP_SETTINGS } from './redux/appSettingsSlice'
export { createPackStore, type PackStore, type PackStoreConfig, type PackStoreSource } from './redux/createPackStore'
export { createGameGuideSlice, type GameGuideState } from './redux/gameGuideSlice'
export { type ActiveRound, liveplayActions, default as liveplayReducer, type LiveplaySliceState } from './redux/liveplaySlice'
export { forgetProfileAchievements, onProfileRemoved } from './redux/onProfileRemoved'
export { DEFAULT_OPPONENT, opponentActions, default as opponentReducer, type OpponentState } from './redux/opponentSlice'
export { DEFAULT_PARTY, partyActions, default as partyReducer, type PartyState } from './redux/partySlice'
export { defaultProfileSelectionState, profileSelectionActions, default as profileSelectionReducer, type ProfileSelectionState } from './redux/profileSelectionSlice'
export { createSeatColorsReducer, DEFAULT_PARTY_SEAT_COLORS, defaultSeatColorsState, seatColorsActions, type SeatColorsState } from './redux/seatColorsSlice'
export { createShellReducers, type ShellState } from './redux/shellState'
export { MOST_TABLE_SEATS, tableActions, type TableState } from './redux/tableSlice'

// A game's per-player settings and its stats and achievements (src/shared/ in the apps until now).
export { createGameStats, type RecordResult } from './gameStats'
export { createPlayerSettings, type PlayerControlsState, type PlayerSettingsState, seatPlayerKey } from './playerSettings'
