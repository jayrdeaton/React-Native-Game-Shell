# The source layout, the test suites and their mocks, code style

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

## Architecture

The source is the apps' `src/shell/` with every `@/shell/...` import made relative, plus the two
files of the apps' `src/shared/` that import the shell's own `onProfileRemoved`, `ShellState` and
types (`playerSettings.ts`, `gameStats.tsx`, now at the top of `src/`). Step 2 changed nothing else
but the sounds' path (below); a `diff` against either app's `src/shell/` shows import lines plus
step 3's additions.

| Path | |
| --- | --- |
| `index.ts` | The barrel, the only entry (see Public API). |
| `types.ts` | `PackDefinition`, `GameDefinition` and everything a game hands the shell (`GameLoadout`, `GameGuide`, `GameIconProps`, `HeroTitleProps`, `LoadoutOptionsProps`, `SeatControlLook`), plus `Seat` (1 and 2), `PartySeat` (1 to 4), `SeatTwo`, `TwoSeatRoundMode`, `RoundMode`, `roundModeFor`, `humanSeatsFor`, `partySeatsFor`. |
| `PackContext.tsx` | `PackProvider`, `usePack`, `usePackGame`: how the shell reaches the pack without importing it. |
| `RootLayout.tsx` | The root: gesture root, safe area, `PackProvider`, `Fonts`, `Providers`, `Theme`, `ProfilesProvider`, every game's `Provider`, the profiles splash gate, the toaster, `GuideHost`, the stack and `UpdateToast`. |
| `navigation.ts` | `safeBack`, `@rific/core`'s with expo-router's `router` injected at import. |
| `routes.ts` | The shell's own hrefs (`playHref`, `loadoutHref`, `STATS_HREF`, `PROFILES_HREF`), as plain `Href`s. Internal. |
| `splashGate.ts` | The shell's four splash gates: `theme`, `fonts`, `profiles`, and `screen` (the stack's first screen is mounted). Internal. |
| `components/` | `Providers` (Redux, PersistGate, Edge Guard, feedback-press with the UI sounds, Keep Awake), `Theme` (auto-paper's Provider over the `theme` key), `Fonts`, `GuideHost`/`useGameGuide` (How to Play from Home and the loadouts), `StartGuide`/`useGuideCovering` (over a board, see "How to Play over the board"), `GuideCards` (one set of cards, internal), `SettingsDialog`, `PlayersButton` (who plays: people, CPUs and their level, beside player 1 or after the last seat), `UpdateToast` (hud's, held while a board is up), `imageGameIcon`. |
| `hooks/` | `useActiveRound`, `useAppSettings`, `useOpponent`, `useParty`, `useRoomForParty`, `useSeating`, `usePartySeatColors`, `useProfiles`/`ProfilesProvider`, `useSeatColors`, `useLastActiveGame`/`LastActiveGameProvider` (the resume, internal), `useFrozenWhileHidden`. |
| `redux/` | `createPackStore`, `createShellReducers`/`ShellState`, and the shell's slices (`appSettings`, `liveplay`, `opponent`, `profileSelection`, `seatColors`, opt-in `party`, and `lastActiveGame` in a pack with a resumable game), `createGameGuideSlice`, `onProfileRemoved`/`forgetProfileAchievements`. |
| `screens/` | `HomeScreen` (and `homeLayout.ts`, its tiles' geometry), `LoadoutScreen` (with `LoadoutRoute` and `PlayRoute` in `GameRoute.tsx`), `ProfilesRoute`, `EditProfileRoute`, `StatsScreen`. |
| `playerSettings.ts` | `createPlayerSettings`, `seatPlayerKey`: a game's settings and controls, kept per player. |
| `gameStats.tsx` | `createGameStats`: a game's stats and achievements slice and context. |
| `cpuColors.ts` | The CPUs' colors in a pack with `partyCpus` (internal), and `colorDistance`. |
| `seatTheme.ts` | `createSeatTheme`: a `PackDefinition.seatTheme` from the player's color alone. |
| `homeIntro.tsx` | The app opening: `HomeIntroProvider`, `HomeIntroPicture`, `useHomeIntro` (see "The app opening"), and Home's and the root's own hooks into it (internal). |

**The UI sounds ship with the package.** `components/Providers.tsx` requires `select.wav` and
`notification.wav` for feedback-press's button sounds. In the apps they were `assets/sounds/` files
(byte-identical in both); they're in this package's `assets/sounds/` now (in `files`), required as
`../../assets/sounds/*.wav`. The apps keep their own copies for their games. tsup copies them next to
the built files (`loader: { '.wav': 'copy' }`), so `dist/` stays loadable too.

**`sideEffects` lists the two modules that do work on import**: `navigation.ts` (injects the router)
and `components/Theme.tsx` (holds the splash screen and sets its fade), plus `dist/*`, which inlines
them. Everything else is free to drop.

**The layering stays:** nothing here imports a game or a pack. A game reaches the shell only through
the `PackDefinition` an app hands `RootLayout`.

## Testing

- **Framework:** Jest through `@infinitetoken/jest-config/expo` (jest-expo, Babel), not hud's
  ts-jest and jsdom preset: the shell is an Expo app's own code, and its tests came from the apps
  unchanged but for their imports. They run the real redux-persist over AsyncStorage's official Jest
  mock (the preset maps it) and the real `ProfilesProvider` over `@tastic/profile`'s native module,
  faked through `expo-modules-core`. That preset enforces no coverage floor.
- **Location:** `src/__tests__/`. `src/testUtils/` (`appState.ts`'s `emitAppState`, and `pack.tsx`:
  `standInGame`, `standInPack`, `standInStore` and `shellWrapper`, a two-seat stand-in a test
  overrides with what it's about) is outside it because Jest's default `testMatch` takes every file
  in `__tests__/` for a suite.
- **Suites:** `appSettingsSlice`, `createPackStore` (on a stand-in pack: the prefix, `liveplay` never
  saved, a game's keys merged, the pack's own keys mounted and saved, the resume key only with a
  resumable game and read back on a relaunch, `seatColors` and `appearance` reaching the theme,
  `migrate`), `profiles` (a stand-in game's per-profile data), `playerSettings`, `statusBar` (no
  source file mounts a `StatusBar`, and `Theme` turns auto-paper's off), and step 3's:
  `seatlessGames` (`seatTwoFor`, `useActiveRound`'s solo fallback, a solo How to Play, the loadout
  with no opponent button committing a solo round, one plain CPU row), `homeScreen` (a game with no
  loadout opened straight to play and its loadout link redirected; a resume used once, kept while its
  play screen is up and cleared on back, kept when it unmounts with the app not active, a second
  Home not resuming, a stale or non-resumable id
  dropped; a preview in place of the icon a frame after Home paints, an icon kept without one, the
  wide grid and the hero's `fit`, the layout held while Home is covered; a pack without previews
  unchanged), `lastActiveGame` (Solitaire's provider tests, plus no rewrite of an unchanged value and
  a store without the key), `packSections` (Settings: a play screen's rows then the pack's sections;
  stats: the pack's section first on Stats, following both filters, off Achievements), `homeLayout`
  (Solitaire's pane math, and the hero's box) and `useFrozenWhileHidden`. And 0.2.0's: `hudImports`
  (no quoted hud specifier but `/chrome`, `/guide` and `/lobby`), `barrelImport` (the barrel loads with
  expo-router stood in by its `router` alone), `createPackStore`'s new cases (`seatTheme` seeding the
  theme, `blacklist`, `serializableIgnoredPaths`, `middleware`), `packRoot` (the real `RootLayout`
  with recording stand-ins: `Backdrop`, `useScreenOptions`, `keepStatusBar`, the pack's and a game's
  `Provider`, `Toaster` with no Paper, `previewColor`; Settings' `edgeGuard`;
  since 0.3.1 the root following the app's theme, light and dark: the status bar's style, the root
  background and the navigation theme's background, and the pack's style winning over the shell's),
  `feedbackSounds` (the real `Providers`: the shell's two wavs or the pack's), `seatTheme`
  (`useSeatColors` with and without one), `startGuide` (How to Play over a board, under the real `PlayRoute`), `packGuide` (the real `GuideHost`: shown once per session while
  unseen, marked seen on close, `openPack`, games without cards and with them), `homeOptions` (rules
  sheets, seat 1's labels and color preview, the pack's guide on Home and in Settings, the press-away
  overlay's place in both layouts, closing on a turn, the fading scrollers, a backdrop), `statsOptions`
  (`guestStats`, the pack's achievement list and tabs, `resetStats`, `statsGameTitles`, the press-away
  over the header, the frame and its cap, a backdrop, `usePickerAlign`) and `profilesRoute` (the frame,
  `newProfileColor`, the swatch's `usePickerAlign` with the column's cap, a backdrop), and 0.3.0's `loadoutOptions` (the loadout's backdrop and foreground, seat 1's
  labels, both seats' colors through `previewColor`, the seat menus' `usePickerAlign` in the one-human
  row only, the remount on a change of layout), and `homeTabs` (Home's tabs: see "Home's tabs"; it
  keeps auto-paper's real `FadingScrollView`, over React Native's mocked `ScrollView`, whose `scrollTo`
  is one `jest.fn` on the prototype every instance shares). `homeOptions`
  also has `usePickerAlign` for seat 1's menu. `testUtils/pack.tsx`'s `standInGame` gives a `GuidelessGameDefinition` when handed
  `guide: undefined`. Each pack's own `store.test.ts` (its keys and saves) and its status bar source
  scan stay in the app. `seatlessGames` also has a game with seat 2 but no CPU (see "A game without
  a CPU"). `backBlock` runs `useBackBlock` under expo-router's real router (see "Back mid-match").
- **The screens' tests** render the real screen inside the real store, pack and resume provider
  (`shellWrapper`), and replace per file, with `jest.mock`, what needs a native runtime or another
  provider: expo-router (its `router` built inside the factory, since `navigation.ts` reads it at
  import), the insets, the window (`react-native/Libraries/Utilities/useWindowDimensions`, for a wide
  screen), and heavy neighbours as recording stand-ins (the How to Play host, the Settings dialog,
  `useProfiles`, `useSeatColors`, hud's and @tastic/profile's buttons). The loadout's suite stands in
  for split-screen's `useDualZoneLayout`: the package's reanimated mock (the apps') has no
  `useAnimatedReaction`. RNTL 14 has no `UNSAFE_` queries: a component a test needs to find by type
  (auto-paper's `FadingScrollView`, feedback-press's `IconButton`, Paper's `SegmentedButtons`) is a
  recording stand-in with a test id.
- `jest.setup.cjs` (auto-detected) is the apps': `IS_REACT_ACT_ENVIRONMENT` and the process error
  handlers.
- **Mocks:** `src/__mocks__/react-native-reanimated.ts` and `react-native-worklets.ts`, the apps'
  own, picked up for the bare specifiers with no `jest.mock()` call. Without them `@tastic/profile`'s
  barrel (through hud's `StaggeredWord`) and `Theme` load real Worklets, which throws under Jest.
  Copy another of the apps' mocks over the same way when a test reaches a native module.
- **Current suite** (2026-12-22, with the app opening): 47 suites, 572 tests, all passing. (2026-12-17, after Home's grid was centered: 45 suites, 517.) (2026-12-15, after the splash fix: 43 suites, 491; earlier that day 42 suites, 489.) (2026-12-14, after 0.32.0: 487.) (2026-12-13, 0.32.0: 485; 2026-11-12, after 0.8.3: 27 suites, 216 tests; 2026-11-05, 0.4.0: 22 suites, 175 tests; 21 and
  165 at 0.3.1, 162 at 0.3.0, 20 and 151 at 0.2.1, 11 and 79 before 0.2.0).

## Code Style

Enforced by the shared `@infinitetoken/eslint-config/react-native` preset (a bare
`eslint.config.cjs`) and its Prettier config (`package.json`'s `"prettier"` field): single quotes,
no semicolons, no trailing commas, print width 1000. Comments say why, in the apps' voice; no em
dashes anywhere (Jay).

## No splash warning in a pack's tests (2026-12-15, released in 0.32.5)

Jay, on CardTastic: "There is some noise going on in the tests". Most of it was one line: `Theme.tsx` calls `SplashScreen.setOptions` as it's imported, expo-splash-screen warns "'Splashscreen.setOptions' cannot be used in Expo Go" when `isRunningInExpoGo()`, and jest-expo mocks the `ExpoGo` native module, so every pack suite that loads the shell printed it with its stack (81 times in one CardTastic run, 58 suites).

- **The fix:** `if (!isRunningInExpoGo()) SplashScreen.setOptions(...)`, with `isRunningInExpoGo` from `expo`. In Expo Go setOptions does nothing anyway, so a build is unchanged.
- **`expo` is a peer now** (`>=58.0.0`, in the README's table): the shell imported it only through other packages before. Every pack has it.
- Tests: `splashOptions.test.ts`, loading Theme under jest-expo warns about nothing (fails without the guard), and with `isRunningInExpoGo` mocked false the fade is still set to 400ms.
- **Checked in CardTastic on 0.32.5:** a full run through Jest's default reporter printed no console output (84 blocks before), and neither fingerprint moved.
