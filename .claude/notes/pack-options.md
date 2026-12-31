# Why the options a pack can set have the shapes they have

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs, `ScreenFrame`, the lettering and surface providers and the stats page (`BaseStatsScreen`, now `Page`) named here as hud's are `@rific/dialogs`' since 2026-12-30. `PlayerSetupPanel` and `useThemedRootBackground` are this package's own, the update toast is `@rific/updater/toast`'s and `useIsTouchPrimaryDevice` is `@rific/core`'s.

## What a pack can leave out or add (step 3, 2026-10-29)

Six options for CardTastic (Solitaire, renamed, with multiplayer card games added), each optional,
so a pack that sets none of them (PuckTastic, DuelTastic) builds the same store and draws the same
screens as before. Checked in both apps with the packed tarball and a probe (their packs fit the
widened `PackDefinition`, and `createPackStore` builds the same keys from them, no resume key among
them); nothing here has run in a browser or on a device.

1. **Games for one player** (`GameDefinition.seatTwo`, `twoPlayerSeats` and `GameLoadout.cpuDifficulty`
   optional). `seatTwoFor(saved, choices)` (now in `types.ts`, shared by the loadout, the How to
   Play host and, since 2026-11-12, `useActiveRound`; see "A game without a CPU") reads a game
   without `seatTwo` as `'nobody'`, so its loadout has no seat 2 button and
   commits a `'solo'` round, its How to Play describes a solo round, and `useActiveRound` falls back to
   `'solo'` for it (`'vsCpu'` for every other game, as before). A game with seat 2 but no
   `cpuDifficulty` gets one plain CPU row in seat 2's menu.
2. **Games with no loadout** (`GameDefinition.useLoadout` optional). Home opens such a game straight
   to `play/[game]`, after its How to Play the first time (the same `openFirstTime`); a link to its
   `loadout/[game]` redirects to its play screen. No round is committed, so its play screen gets
   `useActiveRound`'s fallback. Its rule variants go in its play screen's own Settings rows:
   `SettingsDialog` takes `children` (Solitaire's `GameChrome` hands its `settingsContent` the same
   way). `LoadoutScreen` takes a `LoadoutGame` (a game with `useLoadout`), which `LoadoutRoute`
   narrows to.
3. **Settings for the whole pack** (`PackDefinition.SettingsSections`, `useSettingsRules` and
   `reducers`). Every `SettingsDialog` hands `BaseSettingsDialog` the pack's `useSettingsRules()`
   as `leading` (drawn first, above hud's own rows; null where there's nothing to put first), then a
   play screen's `children` and the pack's `SettingsSections` under hud's rows. `createPackStore`
   mounts the pack's `reducers` between the shell's keys and the games' (never a key either uses:
   a collision silently replaces it, as between games).
4. **Stats across games** (`PackDefinition.StatsSections`, `PackStatsSectionsProps`). Drawn first on
   the stats screen's Stats tab, above each game's sections and not on Achievements, handed both
   filters (`profileId`, null for Everyone; `gameId`, null for All Games), as Solitaire's
   `PlayCalendar` reads its days narrowed by both. Of the two sets of filters, **the shell's stats
   screen keeps its own** (Everyone or a profile; All Games or a game) over Solitaire's
   `StatsFilters`: Solitaire's is built on Solitaire's store and frame (its guest bucket's
   `GUEST_PLAYER_ID`, card-back chip colors, `SOLITAIRE_GAME_IDS`, and `useFrameAutoAlign` for the
   menus it portals inside its rotated `RotatedScreen`), while the shell's reads `pack.games` and
   places its menus with hud's own placement, like every other menu in the shell. What Solitaire's has
   that the shell's doesn't, for step 5 to settle: a Guest entry (the shell's `createGameStats` keeps
   no guest bucket, so guests count only toward Everyone), opening on whoever is playing rather than
   Everyone, the game picker hidden on Achievements (its achievements are one catalog across games;
   the shell's are per game, so the filter means something there), and a press-away that also covers
   the header (`StatsPressAway`).
5. **Resume** (`GameDefinition.resumable`, opt-in). Solitaire's `stores/lastActiveGame.tsx` and
   `redux/lastActiveGameSlice.ts`, ported as they were (`hooks/useLastActiveGame.tsx`,
   `redux/lastActiveGameSlice.ts`), with their invariants: the saved id is read once, as the provider
   mounts (inside PersistGate, in `RootLayout`), never subscribed to; the provider's value never
   changes; any set or clear drops a pending resume (a deep link into a game can't later bounce into a
   stale one); an unchanged value is never rewritten. Home reads `consumeResumeGame()` once
   (`useState`) and, for a game the pack has and that is resumable, pushes its loadout (when it has
   one) and then its `play/[game]` over itself before its menu draws (a `Redirect` until 2026-11-21,
   see "Every back is a pop" below). `PlayRoute` sets the id as a resumable game's play screen
   mounts and clears it as it unmounts while the app is active (any back; backgrounding leaves it
   mounted). An unmount with the app not active keeps it: iOS terminating an app it hasn't suspended
   yet (swiped away from the app switcher soon after leaving it) stops every React Native surface
   (`RCTSurfacePresenter`'s will-terminate handler), which unmounts the whole tree, and clearing then
   sent the relaunch to Home (found on Jay's phone 2026-11-03, fixed in 0.2.1). Seen on the iOS 27
   simulator by swiping the app away from the switcher: a Solitaire 1.2.4 build (which cleared it the
   same way) relaunched on Home, and today's Solitaire bundle with this fix, swapped into that build,
   went back to its Klondike deal, while tapping Home in the game still cleared it. The key is
   `lastActiveGame`, `{ gameId }`, the same key and shape as Solitaire's, and `createPackStore` mounts
   it only when a game is resumable, so PuckTastic's and DuelTastic's saves don't change.
   `ShellState` has it as optional. The saved board stays in each game's own slice.
6. **Preview tiles** (`GameDefinition.Preview`, `GamePreviewProps`, `PREVIEW_ASPECT`). While any game
   in the pack has a `Preview`, Home lays its games out as tiles (`screens/homeLayout.ts`, Solitaire's
   `components/homeLayout.ts`): upright, the same column of rows with the preview (92pt wide, 360:200)
   in place of the icon; on a wide screen (rotated footprint wider than tall), two panes, the hero and
   seat 1's button on the left and a scrolling grid of up to three tile columns on the right, each
   tile its preview over its name and blurb, the rules button floating on the preview's corner. A game
   without a preview keeps its icon (centred in a preview-shaped box in the grid). The previews are
   held back until the frame after Home first paints (`previewsRevealed`), and the choice of layout is
   held while a screen covers Home (`hooks/useFrozenWhileHidden.ts`, Solitaire's, as it was). The hero
   gets `HeroTitleProps.fit`, the box it has in the left pane, in place of Solitaire's `heroScale`
   (which read Solitaire's own hero's size): how it shrinks is the pack's. What a preview draws stays
   with the game. A pack without previews keeps its column at every size, its hero without `fit`.

## What CardTastic needs (0.2.0, 2026-10-29)

Solitaire's move onto the shell (its `TODO.md`, "Step 2 in detail", items 1-12), each optional and
off when unset, so a pack that sets none (PuckTastic, DuelTastic) builds the same store and draws the
same screens, but for six fixes Solitaire had already made to the same screens, now on every pack
(below). README.md's tables say what each option does; this says why the shapes are what they are.

- **No Skia through the barrel (item 1).** Every hud import is `@tastic/hud/chrome`, `/guide` or
  `/lobby` (hud 0.26.0's Skia-free loadout entry: `PlayerSetupPanel`, `ReadyButton`,
  `SharedActionBand`, `useZoneClampedAlign`, `MenuOption`). hud's main entry reaches Skia
  (`TriggerGaugeHost`, `loadSkiaWeb`), and the barrel loads the loadout in every pack, so before this
  an app with no Skia (Solitaire dropped it on 2026-10-18; it's a native module and a CanvasKit
  `.wasm`) couldn't install the shell. `__tests__/hudImports.test.ts` fails on any other quoted hud
  specifier under `src/`, test mocks included. No pack's own imports change.
- **Peer floors an OTA can meet (item 2).** `@tastic/profile` >=0.16.2 (0.17 is native: a new build;
  the suites pass on 0.16.2, checked with it installed), and the Expo floors at Solitaire's installed
  versions (expo-router .23, expo-font .8, expo-splash-screen .10, expo-constants .12, expo-blur .4),
  native modules where even a patch can change the fingerprint. The devDependencies stay at the packs'
  versions, but for hud: **0.2.0 is released after hud 0.26.0**, with `npm install -D @tastic/hud@^0.26.0`
  here first, since this repo's own tests and tsc read `/lobby` (0.2.0 was built against hud's packed
  tarball).
- **`Backdrop`, `foreground` (item 3).** The navigation theme with a transparent background is built
  as `AppStack` renders, never at import: the packs' own tests load the barrel with expo-router stood in
  by its `router` alone, and a module-level `DarkTheme` read failed 15 of their suites before they ran
  (`__tests__/barrelImport.test.ts`). The root window is `useThemedRootBackground(true, ...)` under a
  backdrop whatever the mode: a light root window flashed white around Solitaire's felt on a push.
- **Root pieces (item 4).** `Provider` sits inside every game's provider and around the profiles gate,
  How to Play and the stack. `useScreenOptions` and `useFeedbackSounds` are hooks on the pack, called
  unconditionally through a default (`noScreenOptions`, `useShellFeedbackSounds`), since the pack never
  changes while it runs. `keepStatusBar` makes the play route's options a function of its `game` param.
  A pack `Toaster` renders inline in an absolute-fill, pass-through `ScreenFrame` (Solitaire's
  `RootOverlays`), so `ToastProvider` gets no `paper` then: with Paper the toaster portals out of the
  frame. `edgeGuard: false` leaves out the two props that make hud draw the row.
- **`seatTheme`, `previewColor` (item 5).** With a seatTheme, `useSeatColors` returns each seat's
  remembered color (a profile's pick, its own color, the guest's or the CPU's, seat 2 stepped aside on
  a clash) instead of the theme's primary and secondary, which no longer hold the raw colors; the theme
  is re-applied when `dark` flips (a ref keeps the focus effect's copy current), and skipped when it
  already is what it makes. `createShellReducers` seeds a fresh install's theme with
  `seatTheme(seatColors, appearance === 'dark')`. `previewColor` is mounted as `ProfileColorProvider`
  inside the theme, and Home hands it to seat 1's button (`color`, `colorSection.previewValue`) and the
  stats screen's player rows, which don't read the provider.
- **The pack's guide (item 6; over the board since 2026-11-30, see "How to Play over the board", so `autoShowPack` is gone).** `GuideHost` shows one subject at a time, the pack's (`__pack__`) or a
  game's. Home's `autoShowPack()` runs from an effect above the resume `Redirect`, so it never opens over
  a game a cold launch is dropping into; once per session, like hud's `useAutoShowGuide`, which reads
  whichever subject is current and so couldn't be used. **`GameDefinition.guide` stays required**: the
  plan made it optional, but DuelTastic's `packGuides` test reads `game.guide.getSteps` on its
  `GameDefinition`s and stopped compiling. A game without cards is a `GuidelessGameDefinition`
  (`guide?: undefined`), and `PackDefinition.games` takes either (`PackGameDefinition`).
- **Home (item 7).** A game's `Rules` renders inside a Paper `Portal.Host` in Home's frame (`RulesHost`,
  only in a pack with one, so the frame is unchanged otherwise): Solitaire's `RulesDialog` portals and
  lays out against the frame. The plan's two "check first" items, settled on the iOS 27 simulator
  (2026-10-29, a Solitaire-shaped probe pack swapped as a JS bundle into a copy of Solitaire's Release
  app, on a throwaway simulator, with a fake tilt): **Home's Settings sideways needs no change** (hud's
  sheet turns in its own frame and fits the short edge; Lock Orientation, its first row, is in reach),
  but **hud's own placement of seat 1's menu is wrong sideways**, as Solitaire found: held at +90 it
  opened toward the frame's bottom, where a low button has no room, and cut Manage off the screen. So
  `usePickerAlign` (a pack hook, `PickerAlign`) places seat 1's menu, the stats screen's two pickers and
  Profiles' color swatch where a pack has one; with Solitaire's `useFrameAutoAlign` the same menu
  flipped above and stayed on screen. Unset keeps hud's placement, so the two packs are unchanged. The
  same run confirmed the press-away bug before fixing it: with the overlay back as the frame's first
  child, pressing a row with seat 1's menu open opened that game.
- **Optional game fields (item 8):** `icon` (with a `Preview`), `Provider`, `AchievementList`,
  `resetStats`. Neither pack reads them off a `GameDefinition`, so unlike `guide` they could go optional.
- **The stats screen (item 9).** `GUEST_PLAYER_ID` is `'guest'`, Solitaire's id, not `seatPlayerKey`'s
  `guest:1`. `resetStats` is a hook plus labels, not an action: Solitaire's reset clears saves and
  records through its own hooks. `statsGameTitles: false` exists because Solitaire's rule-set wells
  already say "KLONDIKE · DRAW 3" under the heading the screen would add. With a pack's own tabs
  (`statsTabs`), each segment is as wide as its label (`LABEL_WIDE_TAB`), and it has to carry `flex: 0`.
  Paper gives every segment `flex: 1`, and Yoga (iOS, Android) treats a `flexBasis` of 'auto' as unset, so
  a positive `flex` makes the basis 0. Without the `flex: 0` the segments came out equal and cut
  "Achievements" to "Achievem…" on every phone (CardTastic's App Store screenshots, 2026-11-11). The web's
  CSS lets the longhands win, which is why checking it only there missed it. Seen fixed on the iOS 27
  simulator (CardTastic, a 440pt iPhone and a 13" iPad); `statsOptions.test.tsx` pins the `flex: 0`.
- **Profiles (item 10).** `newProfileColor` is an option rather than `seatColors[1]`: DuelTastic's
  seat 1 is blue, and a new profile there has always started on auto-paper's first swatch (red).
- **The store (item 11):** `blacklist`, `serializableIgnoredPaths`, `middleware` on `PackStoreConfig`.
- **Typed routes.** `routes.ts` hands expo-router the shell's routes as plain `Href`s. An app with
  expo-router's typed routes (Solitaire) type-checks this source against its own route tree, which has
  `play/[game]` and `stats` only once it has moved onto the shell, so pushing them as literals failed
  its `tsc` from the first import.
- **`playersRowFade`.** `LoadoutScreen` casts split-screen's fade style (typed for any component) to a
  view style: an app whose generated `expo-env.d.ts` pulls in Expo's react-native-web types (which widen
  Text's `cursor` to any string) couldn't hand it to `Animated.View`. It only sets opacity.

**On every pack (Decisions for Jay 5 in Solitaire's plan):** Home's press-away overlay sits in the
scroller beside seat 1's button in the upright layout, at zIndex 5 under the raised button (as the
frame's first child it was under the whole scroller, which on a phone took a press on a row), and at
zIndex 5 over the grid in the wide layout; seat 1's menu closes on every turn and resize, not only a
switch of layout; both of Home's scrollers were auto-paper's `FadingScrollView` (plain since 2026-12-15, see "Home's scrollers don't fade"); the stats screen sits
in `StatsPressAway` (a responder outside the frame that takes a press nothing else claims, so the header
and margins close a menu too) and hud's `ScreenFrame` (`RotatedFrame` before hud 0.34: the reset confirm
in its own Portal.Host, the column capped at 640pt in the wide layout); and Profiles sits in the same
frame, roster capped at 640pt.

## A pack whose every game opens a loadout (2026-11-18)

CardTastic gave every game a setup screen, which changed three things it had asked of the shell, each an option the other packs leave off:

- **`GameLoadout.placesSeats`:** with one person the seat buttons sit under the options row, over Ready; `true` hands them to `options` as `seats`, to put among its own (CardTastic: under the game's name, above its rules). The options row is lifted while seat 1's menu is open, so the menu clears Ready. 2 Player's seats stay in each person's half.
- **`PackDefinition.homePlayerPicker: false`** leaves seat 1's button off Home, whose hero then takes its room (`computeHomeLayout`'s `withPicker`).
- **`PackDefinition.resumeHref`** picks where a cold launch goes back into a resumable game, for a pack with more than one way to be playing it (CardTastic's Daily Deals). Null or unset is the play screen.

Tests: `loadoutOptions`' "a game that places the seat buttons itself", `homeOptions`' "where a cold launch resumes" and "a pack that leaves the player to its loadouts", `homeLayout`'s hero case.
