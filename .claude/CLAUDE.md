# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# @tastic/shell

The app around a pack of React Native games: Home, each game's loadout, the stats screen, Profiles
and Settings, the pack's one Redux store, and every provider the games run under, driven by one
`PackDefinition`. An app keeps only its games, its hero, its `src/pack.ts` and six thin expo-router
routes. Built for two-seat packs (PuckTastic, DuelTastic), opt-in 3/4-seat party games, and since step 3 also for card games
(CardTastic): games for one player, games with no loadout, a resume, previews on Home (see "What a
pack can leave out or add"), and since 0.2.0 for a pack for one player at a time with its own table,
theme, toaster, How to Play and stats tabs (see "What CardTastic needs (0.2.0)").

Part of the `@tastic` package ecosystem, on npm since 2026-10-29 (0.1.1). Created 2026-10-28
(step 2 of the `@tastic/shell` plan in DuelTastic's `TODO.md`) from the `src/shell/` folder PuckTastic
(`../PuckTastic`) and DuelTastic (`../DuelTastic`) each carried, which step 1 made byte-identical the
same day. **Both apps run on the package since step 4 (2026-10-29)**: their `src/shell/` copies are
gone (that switch was still uncommitted in both repos when 0.2.0 was written), so this is the one copy.
Solitaire moves onto it next, as CardTastic (Solitaire's `TODO.md`, "Step 2 in detail"). Read
DuelTastic's or PuckTastic's `.claude/CLAUDE.md`, "Pack structure", for how a pack is laid out around
the shell.

## Commands

```bash
npm run lint      # ESLint (includes Prettier via eslint-plugin-prettier) check
npm run fix       # Auto-fix lint/format issues
npm run typecheck # TypeScript type check (tsc --noEmit)
npm test          # Run all Jest tests (jest-expo)
npm run build     # Compile to dist/ via tsup
npm run verify    # lint && test && typecheck && build - the full gate, also run by CI and by `preversion`
```

Always run `npm run lint` before finishing any task.

## Release

The same as every `@rific`/`@tastic` package. Never run `npm version` directly:

```bash
npm run release:patch   # npm version patch && npm run release
npm run release:minor   # npm version minor && npm run release
npm run release:major   # npm version major && npm run release
```

`npm run release` is `git push --follow-tags`. `preversion` runs `npm run verify` first. The `Publish`
workflow (`.github/workflows/publish.yml`) fires on `v*` tags and calls the fleet's shared
`infinitetoken/Workflows/.github/workflows/npm-publish.yml@v1` (npm trusted publishing, OIDC, no
token). `.github/workflows/ci.yml` calls the shared `npm-ci.yml@v1` on every PR and push to `main`.

**The first release went out by hand (2026-10-29).** npm's trusted publishing is set per package on
npmjs.com, which needs the package to exist, so Jay published 0.1.0 with `npm publish` and then added
the GitHub repo (`jayrdeaton/React-Native-Game-Shell`, workflow `publish.yml`) as its trusted
publisher. npm holds a new package's first version for review: until it's released, npmjs.com shows a
`0.0.0-stage` stub ("Temporary Holding Version") as `latest`, the registry answers 404, `npm stage list`
shows nothing, and a tag for the held version fails in the workflow with "You cannot publish over the
previously published versions" (the `v0.1.0` run). 0.1.0 came out of review minutes later. 0.1.1,
which only bumps the version, is the first from the workflow (published by GitHub Actions, with
provenance), and every later version goes out by tag the same way.

### Local development: a packed tarball, never yalc

```bash
npm run build && npm pack                  # from this package: tastic-shell-<version>.tgz
cd ../DuelTastic && npm install --no-save ../React-Native-Game-Shell/tastic-shell-<version>.tgz
```

Build first, here and in hud: neither has a `prepack`, so `npm pack` alone ships the last-built `dist/` beside the current `src/`, and the app's Metro (the `react-native` condition, `src`) and its Jest and typecheck (`dist`) see different code (2026-12-05, a stale hud `dist` in PuckTastic).

Unreleased hud work goes in the same way, both tarballs in one `npm install --no-save` (a second
`--no-save` install prunes the first, since neither is in the lockfile). Here too: 0.2.0 was built
against hud's `/lobby` entry from a packed tarball before hud 0.26.0 was released.

`--no-save` leaves the app's `package.json` and lockfile alone, and adds only `@tastic/shell` (the
fleet's `legacy-peer-deps` installs no peers); a plain `npm install` in the app prunes it again and
puts `node_modules` back to the lockfile. **Never `yalc push`**: it rewrites every project registered
in yalc's store, not just one. `*.tgz` is gitignored.

Both packs import the package, so a plain run of a pack's `tsc` and tests exercises it. For an app
not on it yet (Solitaire), drop a probe in the app that imports `@tastic/shell` (a pack of its shape
assigned to `PackDefinition`, `createPackStore(pack, ...)`, the screens kept as exports so a web
export bundles them) and delete it afterwards. An app's `tsc` reads this package's `src/` (its preset
turns the `react-native` condition on) and so does its Jest (jest-expo resolves the same condition).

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
| `RootLayout.tsx` | The root: gesture root, safe area, `PackProvider`, `Fonts`, `Providers`, `Theme`, `ProfilesProvider`, every game's `Provider`, the profiles splash gate, the toaster, `GuideHost`, the stack and `UpdateDialog`. |
| `navigation.ts` | `safeBack`, `@rific/core`'s with expo-router's `router` injected at import. |
| `routes.ts` | The shell's own hrefs (`playHref`, `loadoutHref`, `STATS_HREF`, `PROFILES_HREF`), as plain `Href`s. Internal. |
| `splashGate.ts` | The shell's four splash gates: `theme`, `fonts`, `profiles`, and `screen` (the stack's first screen is mounted). Internal. |
| `components/` | `Providers` (Redux, PersistGate, Edge Guard, feedback-press with the UI sounds, Keep Awake), `Theme` (auto-paper's Provider over the `theme` key), `Fonts`, `GuideHost`/`useGameGuide` (How to Play from Home and the loadouts), `StartGuide`/`useGuideCovering` (over a board, see "How to Play over the board"), `GuideCards` (one set of cards, internal), `SettingsDialog`, `OpponentPicker`, `UpdateDialog`, `imageGameIcon`. |
| `hooks/` | `useActiveRound`, `useAppSettings`, `useOpponent`, `useParty`, `useRoomForParty`, `useSeating`, `usePartySeatColors`, `useProfiles`/`ProfilesProvider`, `useSeatColors`, `useLastActiveGame`/`LastActiveGameProvider` (the resume, internal), `useFrozenWhileHidden`. |
| `redux/` | `createPackStore`, `createShellReducers`/`ShellState`, and the shell's slices (`appSettings`, `liveplay`, `opponent`, `profileSelection`, `seatColors`, opt-in `party`, and `lastActiveGame` in a pack with a resumable game), `createGameGuideSlice`, `onProfileRemoved`/`forgetProfileAchievements`. |
| `screens/` | `HomeScreen` (and `homeLayout.ts`, its tiles' geometry), `LoadoutScreen` (with `LoadoutRoute` and `PlayRoute` in `GameRoute.tsx`), `ProfilesRoute`, `EditProfileRoute`, `StatsScreen`. |
| `playerSettings.ts` | `createPlayerSettings`, `seatPlayerKey`: a game's settings and controls, kept per player. |
| `gameStats.tsx` | `createGameStats`: a game's stats and achievements slice and context. |
| `cpuColors.ts` | The CPUs' colors in a pack with `partyCpus` (internal), and `colorDistance`. |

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
switch of layout; both of Home's scrollers are auto-paper's `FadingScrollView`; the stats screen sits
in `StatsPressAway` (a responder outside the frame that takes a press nothing else claims, so the header
and margins close a menu too) and hud's `ScreenFrame` (`RotatedFrame` before hud 0.34: the reset confirm
in its own Portal.Host, the column capped at 640pt in the wide layout); and Profiles sits in the same
frame, roster capped at 640pt.

## The loadout on a felt (0.3.0, 2026-11-04)

Solitaire adds RatSlap, its first game with a loadout (seat 2 the CPU or a person), and the loadout
ignored the options Home, the stats screen and Profiles already honored: it painted solid black or
white and said P1 for a guest. Each option now reaches it only where the pack sets it, so PuckTastic
and DuelTastic draw the same loadout. Needs **`@tastic/hud` 0.27.1** (`PlayerSetupPanel`'s
`nullLabel`, `previewValue`, `triggerStyle` and `useSeatPickerAlign`; 0.27.0 is the same code, tagged
while GitHub Actions was degraded, and its publish run never started, so it never reached npm). Built
against hud's packed tarball, then released on hud 0.27.1 from npm (the peer floor `>=0.27.1`).

- **`Backdrop`, `foreground`:** over a backdrop the screen is transparent; the corner buttons and 2
  Player's shared band draw in `foreground`, and the options row and seat controls get half of it as
  their `mutedColor` (`halfOf`, through auto-paper's `getRgb`; a color it can't read keeps the old
  muted black or white). Both seat buttons sit on the theme's surface as Home's does (`triggerStyle`,
  a 999 radius pill). So does every Ready button since 2026-11-07 (Jay: the outline and mono label
  in a muted seat color didn't read on Solitaire's felt): `readySurface` is the theme's surface over a
  backdrop, handed to player 1's `ReadyButton` as `surfaceColor` (with `dark`) and to a person in seat
  2's `PlayerSetupPanel` as `readySurfaceColor`; Ready then fills with the drawn seat color. Needs hud
  0.28.0 (`surfaceColor`/`readySurfaceColor`), the peer floor since 0.7.0; against 0.27.1 `tsc`
  fails on exactly those two props. Pinned by `loadoutOptions`' "keep 2 Player's Ready buttons the
  outline by default" and "draw every Ready button as a pill" cases.
- **`guestLabel`, `nullLabel`:** seat 1's panel, as Home's button (`'P1'` unset), and seat 2's in a 2 Player loadout (`'P2'` unset).
- **`previewColor`:** seat 1's panel gets it as `previewValue` (its chip, Color row, swatches and Ready
  button; the saved color stays the Color row's value), seat 2's `SeatTwoPanel` (`OpponentPicker` since 0.7.0) the same (its chip, Color
  row, each profile row, its Ready button), and the one-human Ready button and each seat control's
  `seatColor` are drawn with it. Home doesn't have the last two; drawing them raw beside a muted chip
  would have been the one raw seat color on the screen.
- **`usePickerAlign`:** places both seat buttons' menus in the one-human row (vs CPU, solo), where the
  frame turns with the phone and hud's placement measures against the upright window. Not in 2 Player:
  there each panel is in a split-screen zone, and `useZoneClampedAlign` keeps its menu in its own
  player's half, which a frame-wide placement wouldn't. The placement is a hook picked by `??` inside each
  panel, so the panels are keyed by layout (`p1-row`/`p1-zones`, `p2-...`): a change of seat 2 between a
  person and the CPU remounts them rather than swapping a hook under a mounted one (the two layouts are
  different trees anyway; the key makes it explicit).
- Tests: `loadoutOptions` (11): default opaque black and white with plain buttons, transparent in the
  foreground with half-strength options and both buttons on a surface, 2 Player's band in the
  foreground, seat 1's labels, colors through `previewColor` on both seats, the Ready button and seat
  controls and raw without it, the menus' placement (the panels' own by default, the pack's in the
  one-human row for both seats, never in 2 Player) and the remount when the layout changes. Six fail on
  0.2.1's loadout. Checked with both tarballs in PuckTastic and DuelTastic (`tsc` and their suites);
  not seen on a device or the web here.

## The stack follows the app's theme (0.3.1, 2026-11-04)

Found in DuelTastic's iOS Simulator Release build (its `TODO.md`, item 7), with the phone set to light
and the app in its dark theme (DuelTastic's `appearance: 'dark'`):

- **The status bar was invisible on Home.** `AppStack` passed `useRotationAwareStatusBar()` no style,
  so react-native-screens' default `auto` followed the phone's appearance: dark text on the black Home.
  It now asks for `'light'` on a dark root and `'dark'` on a light one (the same `darkRoot` the root
  background reads, so dark over a `Backdrop` in every mode). A pack's `useScreenOptions` still wins:
  Solitaire's own `style: 'light'` is now the shell's default for it, and harmless.
- **Light grey in the corners on every push and pop.** Not the phone's appearance at all: expo-router
  hands its `NavigationContainer` no theme, so React Navigation used `DefaultTheme`, and native-stack
  paints the `ScreenStack`'s native container `colors.background`, `rgb(242, 242, 242)`, which shows in
  a sliding screen's rounded corners. `useThemedRootBackground` only set the screens' `contentStyle` and
  the OS root window, both already on the app's theme. `AppStack` now always wraps the stack in a
  navigation theme (`DarkTheme` or `DefaultTheme` by `darkRoot`) whose background is the root
  background's own `contentStyle` color, so the two can't drift; over a `Backdrop` it's transparent, as
  before. Still built as the stack renders, never at import (see "What CardTastic needs", item 3).
- **Any app on `useThemedRootBackground` without the shell** has the same corners unless it provides a
  navigation theme of its own: core's hook doesn't (it depends on no navigation library).
- Tests: `packRoot`'s "the root follows the app's theme" (light, dark, the pack's style winning) and
  its backdrop case (a light status bar and the dark-based transparent theme in light mode).
- **Checked in the iOS Simulator** (2026-11-05, DuelTastic, iPhone 18 Pro, iOS 27, the phone in light
  mode, the app's Sound off): the Release binary from 2026-11-04 with its `main.jsbundle` swapped for a
  production bundle (`expo export:embed --dev false`, then hermesc `-O`, as Xcode's bundle phase does)
  built against a packed tarball of this change. A full Release rebuild didn't fit on the disk, and
  neither the shell nor hud ships native code. Before the swap, the status bar on the dark Home was
  invisible and a push to a loadout and back showed a light grey band between the sliding screens and
  in their rounded corners. After it, the status bar is light text on Home and the loadout, and frames
  of the same push and pop recorded with `simctl io recordVideo` are black there. Not checked: a
  device, Android, the light theme, a pack with a `Backdrop`.

## Home's tabs (0.4.0, 2026-11-04)

Solitaire (becoming CardTastic) has fifteen games: eleven solitaire games and four for two players, and
Jay asked for Home to split them by type. He picked tabs, Solitaire | Two Player, over section headings
or a filter pill, and no player count on each tile (each tab already says who plays). `homeTabs` is
optional, so a pack without it (PuckTastic, DuelTastic) draws the same Home.

- **The shape.** `HomeTab` is a `label` and `includes(game)`, a predicate over the pack's own games, in
  the pack's order. Solitaire's read `seatTwo` (none for one player), so the tabs follow the games'
  definitions with no id list kept beside `games`. A game no tab includes isn't on Home; fewer than two
  tabs is no switch at all.
- **The switch** is the stats screen's: Paper's `SegmentedButtons`, labels only, `SEGMENT_THEME`
  (`components/segmentTheme.ts`) and on the theme's surface over a `Backdrop`. The theme sets Paper's
  roundness to 3.8, a 19pt corner instead of 20, and the surface behind takes `SEGMENT_RADIUS`. With 20, iOS
  smears the last segment's left border into a line across it ("Two Player", "Achievements"; found in
  CardTastic's App Store screenshots, 2026-11-11, the same fix CardTastic made in its own switches). Upright it sits between seat 1's button and the rows, as wide
  as the list (480pt at most); wide, at the top of the grid's scroller, as wide as the grid, 16pt above
  the tiles. Both scroll with the games.
- **Hidden, not unmounted.** A game outside the tab is `display: 'none'` (its row in the column, its
  tile in the grid, which closes up around it), so a switch draws nothing new: every preview is already
  there, as on a Home without tabs, and none is drawn again in the commit a tap lands on. It also keeps
  each row's tree in place. A screen reader skips the hidden ones.
- **The tab** is Home's own state, the first on a cold launch. Home stays mounted under every screen it
  opens, and the column and grid are one `HomeMenu`, so it's kept while Home is covered and across turns.
  Not persisted: no new store key, so no pack's saved shape changes.
- **A switch to a shorter tab while scrolled down** (`useClampOnShrink`): React Native's iOS scroller
  leaves its offset past the end when its content shrinks (its own TODO, T190695447 in
  `RCTScrollViewComponentView.mm`; Solitaire saw the same with a long column losing cards), which would
  leave blank space under the last game until the next drag. Each scroller gets a ref and its layout,
  scroll and content-size events, and scrolls back to the new end on a shrink, as Android and the web do
  by themselves. Only in a pack with tabs. The ref is a callback that resets the offset to 0, so the grid
  or column mounted afresh by a turn never acts on the other's last offset.
- Tests: `homeTabs` (10): no switch and every game without tabs or with one, the first tab's games in
  order, a press showing another's, the surface over a backdrop, the grid's tabs on a wide screen, the tab
  kept while covered and across a turn, and the clamp (scrolled past the shorter end, within it, and never
  without tabs). Three fail with the hiding or the clamp taken out. Not seen on a device: the iOS clamp is
  from reading React Native's source and Solitaire's notes, unverified.

## The OS turns, the shell reads the window (0.5.0, 2026-11-06)

Needs `@tastic/core` 0.15 (its seat mode is the window's shape on every platform; it no longer reads the accelerometer or draws a turn). Jay's call (2026-11-06): the drawn rotation was "a misguided venture". DuelTastic and PuckTastic stay portrait on phones, CardTastic's phones rotate, and every tablet rotates with the OS. The plan is `dueltastic-pucktastic-rotation-plan.md` in the Swirlio side-session notes; this is its step 2.

- **Gone:** `OrientationBridge` (and with it the `expo-sensors` peer), Lock Orientation (`appSettings.lockOrientation`/`lockedRotation`, and the Settings row: hud hides it when its props aren't passed), `PackDefinition.portraitWhileKeyboard`, `GameDefinition.twoPlayerSeats`, and the `rotation` the shell handed a pack (`LoadoutOptionsProps.rotation`, `SeatControlLook.rotation`) or took (`SettingsDialog`'s `rotation`). `GuideHost`, `UpdateDialog` and the Settings dialog pass hud no rotation (its default, 0). A saved 0.4 `appSettings` keeps its old lock keys in storage; nothing reads them.
- **`GameDefinition.sideBySideWhenWide`** replaces `twoPlayerSeats`: the 2 Player loadout seats its players side by side (P1 on the left) in a window wider than tall; unset, face to face in any window. With one person the panels follow the window. The loadout reads `useOrientationState().orientationMode`, hands `useDualZoneLayout` `p1OnRight` false, resolved and not upside down, and its P2 press-away zone is the right half side by side. Old `faceToFaceOnWeb: false` is `sideBySideWhenWide: true` (Snake, AirHockey, Paddles, Breaker, Gin Rummy, Four Crowns); `followUpsideDown` has no replacement.
- **Plain frames:** Home's and the loadout's `FakeLandscapeView` are a plain `View` (`styles.frame`); `homeLayout` reads `useWindowDimensions()` and `useSafeAreaInsets()`; the loadout reads plain insets. Home's popover still closes on every window change (`homeOptions.test.tsx` now changes the window instead of the rotation).
- **Status bar:** the stack sets `statusBarStyle` from the theme itself, in place of core's `useRotationAwareStatusBar`. A play screen still hides the bar for the round unless the game has `keepStatusBar`.
- **Kept:** hud's `RotatedFrame` around the toaster, the stats screen and Profiles, for its safe-area hand-off, portal host and column cap; at rotation 0 it turns nothing. (Shell 0.11 moved to its successor, `ScreenFrame`, which has the portal host and column cap; at rotation 0 the safe-area hand-off passed the insets through unchanged.) `usePickerAlign` stays, though its reason (a turned frame) is gone.
- **Each pack, on bumping:** drop `twoPlayerSeats` (set `sideBySideWhenWide: true` where `faceToFaceOnWeb` was false), `portraitWhileKeyboard`, any `rotation` read from the loadout's props or passed to `SettingsDialog`; take the `@tastic/core` plugin out of `app.json` and set `UIViewControllerBasedStatusBarAppearance: true` in `ios.infoPlist`; make a new native build.
- **Dependencies:** dev `@tastic/core` ^0.15.0 (peer `>=0.15.0`), `expo-sensors` removed, Expo SDK 58 patch updates (`expo` 58.0.23, `react-native` 0.88.1, `expo-router` 58.0.30, `react-native-safe-area-context` 5.11.1 and the rest), `tsup` ^9.0.0, `@reduxjs/toolkit` 2.14. Not moved: what SDK 58 pins (React 19.3.0, gesture-handler 3.3, worklets, async-storage 2.2), Babel 8, ESLint 10, TypeScript 7.
- Tests: `loadoutSeats.test.tsx` (new: face to face, side by side when wide, one person following the window), and the lock, keyboard and `twoPlayerSeats` cases out of `appSettingsSlice`, `packRoot`, `homeScreen` and `seatlessGames`.

## The chips over a match (0.6.0, 2026-11-06)

Jay, from PuckTastic: during play the back and settings chips have to get out of the way, and in 2
Player sit between the players, not at player 2's end; and buttons and overlays like these should be
one shared layout, not each game's own (PuckTastic's Box Hockey, Air Hockey and paddle games, and
DuelTastic's match overlay and Snake each had their own, placed and shown differently). He picked the
window's top corners for one human (vs CPU, solo), the spot hud's `CornerActionButtons` uses on every
other screen. `src/components/MatchChips.tsx`: top corners; side edges at `centerLineY` (default the
window's middle) when `faceToFace` and not desktop web; faded out (150ms) and `pointerEvents='none'`
while `playing`, except on desktop web (web and at least 768 wide, the games' own cutoff), where they
stay up in the page's corners. The look is Box Hockey's (Jay's reference): the theme's full-contrast
icon on a 55% translucent chip of the page color. The game decides what `playing` and `faceToFace` mean
for it; the shell owns the where, when and look. Tested in `matchChips.test.tsx`.

## Player 1 picks seat 2 (0.7.0, 2026-11-07)

Jay (DuelTastic's `TODO.md`, playtest item 5, asked for again 2026-11-07): player 1 decides who sits in
seat 2, and a person there only picks who they are. Until now seat 2 was one button on seat 2's side
(`SeatTwoPanel`) listing the CPU's levels, Nobody, Player 2 and the profiles together, so once a person
sat there, the way back to the CPU was on their side of the table.

- **Player 1's opponent button** (`src/components/OpponentPicker.tsx`, an `OptionPicker` that opens
  under `p1-opponent` on player 1's host): beside seat 1's button in every mode, listing the CPU's
  levels (or one plain CPU row), Solo where the game has a solo mode (seat 2 empty, the saved
  `'nobody'`; it said Nobody until now), and Player, each kind of choice behind a divider (Jay; the
  options' `dividerBefore`, new in `@tastic/profile` 0.18.0). Never a profile.
  Picking a CPU level sets it and seat 2 back to the CPU; picking Player makes the round 2 Player. A
  game with no `seatTwo` has no opponent button.
- **The CPU's color** is the opponent button's Color row while the CPU is in seat 2 (Jay's pick), as it
  was seat 2's; a person's is on their own button, and Solo has none. Not in a pack with `partyCpus`, whose
  CPUs' colors are worked out ("CPUs in a party").
- **A person in seat 2** gets hud's `PlayerSetupPanel` in their half (idPrefix `p2`, their own host):
  Player 2 or a profile (`guestLabel` the pack's `guestLabel` or `'P2'`, `nullLabel` the pack's), never
  the CPU and no Manage, seat 1's profile marked taken as seat 1's menu marks seat 2's; their controls
  and Ready under it.
- **Player 1's column** (`seatOne` in `LoadoutScreen.tsx`): their seat button and the opponent button
  side by side (Jay's pick for 2 Player), their controls centered under both, then Ready. The same
  column in both layouts: in 2 Player it's player 1's half; with one person it sits under the options
  row, its Ready 28 below the buttons. (Its hiding while one of player 1's menus was open is gone at Jay's
  request, 2026-12-07: he never asked for it. See "Ready stays put while a menu is open".) Seat
  1's `PlayerSetupPanel` is the seat button alone now (`showReadyButton={false}`, no `secondPicker`).
- With one person, everything is on player 1's host as before; seat 2 has no button and no host of its
  own (`p2Host` is only used in 2 Player).
- **At a computer, side by side** (Jay, the same day: "It should only be face to face if on mobile or
  web-mobile"): a new `useAtComputer` hook, exported (the web without a touch-first screen: @tastic/core's
  `useIsTouchPrimaryDevice`), and a new
  `GameDefinition.sideBySideAtComputer`: the 2 Player loadout sits side by side at a computer whatever the
  window's shape, and `sideBySideWhenWide` decides on a phone or tablet as before. Opt-in per game,
  since the loadout has to agree with the game's own match: DuelTastic, PuckTastic and CardTastic set it on
  every two-player game, each with its own match seated the same way at a computer (their CLAUDE.md files). `MatchChips` reads
  `useAtComputer` too, in place of a browser window 768 wide (`MATCH_CHIPS_DESKTOP_MIN_WIDTH` is gone; no
  pack read it), so in a tablet's browser the chips now fade during play and sit between face-to-face
  players as on the device. Tests: `useAtComputer`, `loadoutSeats` (side by side at a computer in a tall
  window too, face to face on a touch screen in its browser or on the device, a game that doesn't ask
  keeping its own rule) and `matchChips` (up in the corners at a computer in a tall window, a touch
  screen's browser treated as the device however wide).
- **Needs `@tastic/profile` 0.18.0** for `dividerBefore`, and **`@tastic/core` 0.16.0**, whose
  `useIsTouchPrimaryDevice` no longer counts a thin browser window as a phone's (Jay: a thin desktop
  window still sat face to face, one player upside down), both as the peer floor and dev dependency.
- **Nothing saved changes:** `opponent.seatTwo` and `profileSelection` as before. Picking Player puts
  back whoever seat 2 last had (a profile or the guest).
- Tests: `loadoutOptions`' "who sits in seat 2" (the opponent button's rows in vs CPU and 2 Player on
  player 1's host, Solo in a solo game and the dividers, handing the seat to a person and back to the CPU at a level,
  seat 2's own button with the profiles and no CPU in 2 Player and none with the CPU, the CPU's color
  only on the opponent button), and the earlier cases moved from `p2-seat` to `p1-opponent`.

## Public API

`src/index.ts`, the one entry (`"."`). Served as source under the `react-native` and `browser`
conditions (Metro, Expo's web build, and an app's `tsc`, whose preset turns the `react-native`
condition on, so an app type-checks this source with its own settings), and as `dist/` for the rest.
Internal pieces (`Providers`, `Theme`, `Fonts`, `GuideHost`, `UpdateDialog`, `OpponentPicker`,
`LoadoutScreen`, the splash gates, `LastActiveGameProvider`/`useLastActiveGame`, `homeLayout`'s
geometry but `PREVIEW_ASPECT`) aren't exported: `RootLayout` and the routes mount them. The slices'
default-exported reducers are exported by name (`appSettingsReducer`, `liveplayReducer`,
`opponentReducer`, `profileSelectionReducer`). Step 3 added `seatTwoFor`, `GamePreviewProps`,
`PackStatsSectionsProps` and `PREVIEW_ASPECT` (the shape a game's `Preview` draws in). 0.2.0 added
`GUEST_PLAYER_ID` and the types `GuidelessGameDefinition`, `PackGameDefinition`, `PackGuide`,
`GameRulesProps`, `StackScreenOptions`, `FeedbackSounds`, `PackStatsTab`, `PackStatsReset` and
`PickerAlign`. 0.4.0 added the type `HomeTab` (Home's tabs). 0.6.0 added `MatchChips`, its props type, `MATCH_CHIPS_DESKTOP_MIN_WIDTH` and `MATCH_CHIPS_FADE_MS`. 0.7.0 added `useAtComputer` and removed `MATCH_CHIPS_DESKTOP_MIN_WIDTH`. 0.9.0 added `useBackBlock` (see "Back mid-match"), and the release after 0.9.0 adds its third argument, `leave`.

## Peer Dependencies

Every package the source imports, none bundled. Each floor is the version PuckTastic and DuelTastic
had installed when the package was made (2026-10-28), the lower of the two where they differ: only
`@rific/toaster` did (DuelTastic 0.12.0, PuckTastic 0.10.1). 0.2.0 lowered six to what Solitaire has
installed, so it can move onto the shell in an OTA (see "What CardTastic needs"), and raised
`@tastic/hud` to 0.26.0 for `/lobby`. `expo-audio` (>=58.0.11, the shell's own devDependency version)
became a peer on 2026-11-17: `Providers.tsx` imports `@rific/feedback-press/audio`, which imports it,
but it had only ever been a devDependency. Nothing is optional: every import is at
module scope. `redux` is imported for types only, but those types are in the built declarations. The
README's table says what each is for. Each peer is also a `devDependency`, at the apps' versions,
plus what jest-expo needs (`expo`, `jest-expo`, `@react-native/jest-preset`, `@babel/core`,
`@testing-library/react-native` and its `test-renderer`), what the peers themselves load at import
(`@rific/focus-chain`, `@rific/gestures`, `@rific/updater` with `expo-updates`,
`expo-system-ui`, `react-native-screens`, `react-native-worklets`), and the lint preset's plugins
(`eslint-plugin-react-hooks`, `eslint-plugin-react-native`, as in hud). The fleet's `.npmrc` sets
`legacy-peer-deps`, so npm installs none of these by itself.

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
- **Current suite** (2026-11-12, after 0.8.3): 27 suites, 216 tests, all passing. (2026-11-05, 0.4.0: 22 suites, 175 tests; 21 and
  165 at 0.3.1, 162 at 0.3.0, 20 and 151 at 0.2.1, 11 and 79 before 0.2.0).

## Code Style

Enforced by the shared `@infinitetoken/eslint-config/react-native` preset (a bare
`eslint.config.cjs`) and its Prettier config (`package.json`'s `"prettier"` field): single quotes,
no semicolons, no trailing commas, print width 1000. Comments say why, in the apps' voice; no em
dashes anywhere (Jay).

## The game's rules lead its Settings sheet (2026-11-10)

Jay, in Solitaire (CardTastic): a game's rules, drawn at the top of the pack's `SettingsSections`, still sat under every one of hud's own rows (Keep Awake, Sound, How to Play, Appearance), where they went unfound. `PackDefinition.useSettingsRules?: () => ReactNode` is a hook `SettingsDialog` calls on every render (a pack without one gets null) and hands to `BaseSettingsDialog` as `leading` (`@tastic/hud` 0.29.0), which draws it first and labels its own rows GENERAL under it. Solitaire's finds the game from the route and returns its rules section, or null on Home, where the dialog is unchanged. A minor release; DuelTastic and PuckTastic pass nothing and see no change. **Needs `@tastic/hud` 0.29.0** (`leading`), as the peer floor and dev dependency. Tests: `packSections.test.tsx`'s two cases (the rules leading, the pack's sections under them; nothing leading when the hook returns null). Seen on Solitaire's web build with this package's build copied into its `node_modules`; not on a device. Released in 0.8.0, with `@infinitetoken/tsconfig` brought to 0.7.

## Home's row blurbs wrap to three lines (2026-11-11)

A row's blurb was clamped to two lines, which cut DuelTastic's off with an ellipsis on narrow phones ("Box the other rider i…"): its body text is a monospace, and on a 411dp Android phone or a 375pt iPhone SE a 55-character blurb needs a third line. Found while shooting DuelTastic's Play Store screenshots on the Pixel 9 emulator; the 6.9" iPhone it was shot on first is just wide enough for two. A row now allows `ROW_BLURB_LINES` (3, as a tile already did), so the row grows a line where it needs one. Pinned by `homeScreen.test.tsx` ("a row's blurb"). Checked on DuelTastic's web build with a packed tarball at 375 and 360 wide: every blurb three lines, none clipped.

## Room for iPadOS's window controls (2026-11-12)

Found in CardTastic's iPad check before its App Store submission: when an app runs in a window on iPadOS 26 (resized, tiled beside another app, Slide Over), the system draws the window's controls (close, minimize, tile) over the app's top-left corner, and the regular safe area makes no room for them. Every screen's top-left button sat under them (a game's Home, Home's trophy, the stats screen's and Profiles' Back, a setup screen's Back), and a tap opened the controls instead, so a game's Home couldn't be reached. `components/WindowControlsInsets.tsx`, just inside RootLayout's `SafeAreaProvider`, hands every screen on an iPad the vertically corner-adapted safe area (`useSafeAreaInsets({ cornerAdaptation: 'vertical' })`, react-native-safe-area-context 5.11.0+, UIKit's `safeAreaLayoutRegionWithCornerAdaptation`): the same as the regular one in full screen, and in a window the top lowered below the controls, so the whole app sits under them like under a title bar. Everything below reads it through `useSafeAreaInsets()` (hud's corner buttons and stats header, profile's Profiles header, the pack's own screens), so nothing else changed. Measured on the iPad 13" simulator with a test bundle: full screen top 32 regular and vertical, in portrait and landscape; a 375x667 window top 10 regular, 53 vertical (and left 66 horizontal, the other way round the controls, not used: it would push only the left buttons, and every screen's title row would need it). Not on iPhone: it has no window controls, and its vertical inset is 18 against a regular 0 in landscape (the rounded corners), which would push every landscape screen down. Android and the web pass straight through. **The peer floor of `react-native-safe-area-context` is 5.11.0** (5.10.1 has no corner adaptation; it would ignore the option and fix nothing). Pinned by `windowControlsInsets.test.tsx` (iPad gets the vertical top; iPhone, Android and the web the regular one; the iPad case fails with the platform check switched off). Seen on the iPad 13" simulator with this change copied into CardTastic's `node_modules`, in a resized window: Klondike's Home, Home's trophy, the stats screen's and Profiles' Back and RatSlap's setup Back all below the controls (even when expanded) and each tap working; full screen in both orientations unchanged; an iPhone in portrait and landscape unchanged. Not on a device.

## A game without a CPU (2026-11-12)

Labyrinth (`../Labyrinth`, scaffolded on the shell the same day) is the first game whose `seatTwo` has no `'cpu'`: `['nobody', 'person']`, Solo or a time trial. Seat 2's saved choice is the pack's (`opponent.seatTwo`) and a fresh install's is the CPU, and `seatTwoFor` read any choice a game didn't offer as `'cpu'`, so a fresh install opened Labyrinth's loadout as `'vsCpu'` (a CPU in seat 2, its menu listing only Solo and Player, the picker's value matching no row), its How to Play described a CPU round, and `useActiveRound`'s fallback (`seatTwo` set, so `'vsCpu'`) played one. Now `seatTwoFor` falls back to the CPU only where the game offers it, and to the game's first choice otherwise (an empty `seatTwo` counts as none, so `'nobody'`, rather than handing back `undefined`). `useActiveRound`'s fallback is `seatTwoFor(DEFAULT_OPPONENT.seatTwo, game.seatTwo)`, a fresh install's seat 2 as the game reads it, in place of its own `'vsCpu'`/`'solo'` choice. Nothing is written back: the saved choice stays the CPU for the pack's other games until player 1 picks another.

**Every existing game reads the same:** each of PuckTastic's, DuelTastic's and CardTastic's two-seat games offers the CPU (CardTastic's real-time games at a computer offer only the CPU), so a choice they don't offer still reads as the CPU, `useActiveRound` still falls back to `'vsCpu'` for them and `'solo'` for a game with no seat 2, and the loadout, the opponent menu and the How to Play are handed the same value as before. `playerSettings.ts` and `HomeScreen` (what it hands `useSeatColors`) read the raw saved `'person'`, not `seatTwoFor`, and are unchanged (a saved CPU was never `'person'`). Tests: `seatlessGames`' "a game with seat 2 but no CPU" (`seatTwoFor`, `useActiveRound`'s fallback, a solo How to Play on a fresh install, the loadout opening on Solo with no CPU row, a solo round on Ready and the saved CPU left alone, and Player making it 2 Player), four of which fail on 0.8.3. Labyrinth's `useLoadout` treats any mode but 2 Player as solo to work around this; that can go once it is on a release with this fix.

## Back mid-match (2026-11-12)

Audit F093, from PuckTastic's Play Store checklist: during a match, Android's hardware or gesture back (and the browser's back) left the play screen at once, skipping the Quit Match? the back chip asks. DuelTastic had fixed it for its own games (2026-11-06) with a route-level `usePreventRemove` in `useMatchControls` and a copy in Snake's play screen, so the block moved here, for every pack: `hooks/useBackBlock.ts`, exported. `useBackBlock(held, onHeld)` turns expo-router's `usePreventRemove` on while `held` (a game passes the same test its Quit Match? asks with, and its `requestBack` from hud's `useQuitConfirmation` as `onHeld`), and returns `quit`, which marks the way out and calls `safeBack`. The block stops every navigation off the screen while it's on, Quit's own included, so its callback carries a marked navigation on with `repeat` and turns the block off in the same handler (the `leavingRef`/`leaving` latch), the order expo-router documents; any other navigation it stops runs `onHeld`. Turned off any sooner, the block can stand aside after stopping the navigation and never hand it to the callback, which is the bug DuelTastic's first version had (Quit did nothing mid-match).

- **Why here, not hud:** hud's `useQuitConfirmation` deliberately takes no expo-router dependency (its own comment and README), and its main entry, the only one exporting it, reaches Skia, which this package never imports (`hudImports.test.ts`). An opt-in `BackHandler` in hud would only have covered Android's hardware back, not the browser's back. The shell already peers expo-router and owns `safeBack`, which `quit` has to call, and `MatchChips`, the back chip. So `useBackBlock` takes `onHeld` rather than wrapping hud's hook.
- **`held` is a plain boolean**, read as the screen renders: expo-router has to know before a back arrives. hud's hook takes a lazy getter because a game's progress comes from a state hook that needs `paused` (from `confirmVisible`) first; such a game calls `useBackBlock` after that hook, and mirrors the same value into the getter through a ref (PuckTastic's three play screens do).
- **On the web it also asks before the page unloads** while it's on: expo-router's `usePreventRemove` adds a `beforeunload` handler with it, with no way to opt out. DuelTastic has had that since 2026-11-06.
- **`leave` (2026-11-15, unreleased):** an optional third argument, where `quit` goes, `safeBack` by default, kept in a ref and read when `quit` runs. CardTastic's two-player tables needed it: their Quit Match? opens from a back (Quit goes back to the game's setup screen) or from the table's Home button (Quit goes to Home with `router.dismissTo('/')`, past the setup screen), so CardTastic passes a `leave` that reads which one opened it. The block replays whatever navigation it stopped, so any navigation off the screen works as `leave`, a multi-screen `dismissTo` included. A third argument rather than an argument to `quit`, so `onPress={quit}` can't hand a press event to it. Tests: `backBlock`'s "with a way out of its own" (Home's Quit to Home past a setup screen, Android back's Quit still to the setup screen, the Home button's own `dismissTo` stopped while held); the first fails with `quit` calling `safeBack` again.
- **Dev dependency:** `expo-linking` ~58.0.17 (SDK 58's), which `expo-router/testing-library` needs; it's an app's own dependency already, so not a peer.
- Tests: `backBlock.test.tsx` runs the hook under expo-router's real in-memory router (`expo-router/testing-library`'s `renderRouter`), not a stand-in for `usePreventRemove` (DuelTastic's first test stubbed it, which is why the Quit bug got through). Android's back is played through a recording `BackHandler` (React Native's is a no-op off Android; the router's container listens to it and dispatches a go-back); the router's `back()` stands in for the browser's back, which goes through the same removal. Cases: Android's and the router's back open Quit Match? and stay; Quit leaves; Cancel stays and the next back asks again; the chip and both backs leave at once when nothing is held; no console warning or error in any case. Four fail with the block off, and the Quit case fails with the `repeat` branch taken out.
- **Checked** in PuckTastic and DuelTastic with a packed tarball (their suites and `tsc`), and on PuckTastic's web dev server with the browser's back (Paddles against the CPU, its shared paddle screen: Quit Match? at 0-2 with the address kept on `/play/paddles`, asked again after Cancel, Quit to the loadout, and at Game Over straight to the loadout; Air Hockey at 0-0 straight to the loadout). Not on a device: no Android device or emulator run.

## Edge Guard on Android (2026-11-14)

Jay wanted Edge Guard on Android too. `@tastic/edge-guard` gained `edgeGuardScreenOptions(enabled)`
(sticky immersive mode through react-native-screens' `navigationBarHidden` and `statusBarHidden`; see its
CLAUDE.md, "Android"), and hud shows the row on Android as well as iOS (its CLAUDE.md, "Edge Guard on
Android").

- **`AppStack`'s play options** are the status bar options as before, then
  `edgeGuardScreenOptions(edgeGuard && appSettings.deferBottomEdgeGestures)` spread over them. On iOS
  that adds nothing (the swizzle in `Providers`' `EdgeGuardBridge` is iOS's half, unchanged). On Android
  with the setting on, both bars hide for the whole play screen, a `keepStatusBar` game's status bar
  too; off, `navigationBarHidden: false` and the game's own status bar.
- **The whole play screen, not `liveplay.activelyPlaying`** (Jay's call): hiding a bar changes the safe
  area, so following the live round would resize a game laid out from the insets every time a round
  starts or pauses. The bars go as the screen opens, with the status bar, and two swipes are needed
  while paused or between rounds too.
- **Needs `@tastic/edge-guard` 0.2.0** (released 2026-11-15), the release that adds
  `edgeGuardScreenOptions`: the peer floor and the dev dependency went up to it.
- Tests: `packRoot`'s "Edge Guard on Android" (both bars on with the setting, a `keepStatusBar` game
  included; the navigation bar kept and the game's status bar left alone with it off; nothing for a pack
  with `edgeGuard: false`) and iOS adding nothing.

## Edge Guard on by default for a pack that asks (2026-12-03)

Jay, from PuckTastic: on a phone with gesture navigation the pocket behind a player's Air Hockey goal (Rink) sits in the bottom inset, where a sideways drag switched apps mid-match on an LG Stylo 6. Edge Guard already stops that (sticky immersive on Android, see "Edge Guard on Android"), but it was opt-in, so he wanted it on by default for PuckTastic.

- **`PackDefinition.edgeGuardDefault?: boolean`:** Edge Guard on in a fresh install. Off when absent, so every other pack is unchanged, and ignored with `edgeGuard: false`. `createShellReducers` builds `appSettings` from it (`createAppSettingsReducer` in `appSettingsSlice.ts`, the pack's defaults over `DEFAULT_APP_SETTINGS`; its actions are `appSettingsActions`, the slice's name being the same), as it builds the theme and seat colors from the pack. `PackStoreSource` takes `edgeGuard` and `edgeGuardDefault`.
- **A saved setting stays as it was** (the slice's merge mode): an existing install's saved `false` stays off. Switching existing players on would take a migration of their saved `appSettings`; not done.
- Tests: `appSettingsSlice.test.ts` (a pack's defaults, a saved choice kept) and `createPackStore.test.ts` (on with `edgeGuardDefault`, off without it or with `edgeGuard: false`, a saved `false` kept).

## A pack whose every game opens a loadout (2026-11-18)

CardTastic gave every game a setup screen, which changed three things it had asked of the shell, each an option the other packs leave off:

- **`GameLoadout.placesSeats`:** with one person the seat buttons sit under the options row, over Ready; `true` hands them to `options` as `seats`, to put among its own (CardTastic: under the game's name, above its rules). The options row is lifted while seat 1's menu is open, so the menu clears Ready. 2 Player's seats stay in each person's half.
- **`PackDefinition.homePlayerPicker: false`** leaves seat 1's button off Home, whose hero then takes its room (`computeHomeLayout`'s `withPicker`).
- **`PackDefinition.resumeHref`** picks where a cold launch goes back into a resumable game, for a pack with more than one way to be playing it (CardTastic's Daily Deals). Null or unset is the play screen.

Tests: `loadoutOptions`' "a game that places the seat buttons itself", `homeOptions`' "where a cold launch resumes" and "a pack that leaves the player to its loadouts", `homeLayout`'s hero case.

## The loadout's header, and Ready a game's own (2026-11-21)

Jay, on CardTastic's solitaire setup screens: the game's name sat right over the seat button, and READY? at the bottom of a one-person screen with a Daily Deal in between read as disjointed ("Ready" means nothing when nobody else is waiting).

- **The header names the game:** wherever the corner Back and Settings buttons show (everything but 2 Player face to face), `game.title` sits beside Back as the stats screen's title does (hud's `BaseStatsScreen`: `headlineSmall`, bold, the pack's title lettering, centered on the buttons' 52pt row, clear of Settings), and the frame's content starts under that row. `LoadoutOptionsProps.titleShown` tells a game's options, so a game that named itself there (CardTastic's `MatchSetup`) does so only in the face-to-face band.
- **`GameLoadout.drawsReady`:** with one person the shell draws no Ready and hands `options` an `onReady` (player 1 readying up), for a game that starts the round from a control of its own: CardTastic's solitaire games deal from a New Deal or Continue row in a card, like their Daily Deal's (Jay first saw a PLAY pill there, then asked for it to look like the rows around it). Seat 1's column isn't drawn at all once a game places its seat buttons and draws its start (no empty 28pt gap). 2 Player keeps each person's READY?.
- **The resume point survives one play screen replacing another:** CardTastic's new-Daily reminder replaces a regular game's play screen with its Daily's, and the stack keeps the old one drawn until its transition ends, so it unmounts after the new one set the resume point and used to clear it (a relaunch then went to Home). `GameRoute`'s `useResumePoint` counts the play screens up and clears only when the last one goes.
- Tests: `loadoutOptions`' "a game that draws its own start" and "the header: the game's name beside Back", `homeScreen`'s "is kept when a play screen goes while another is up".

## A profile's own Edit Profile screen (2026-11-20, released in 0.15.0)

Jay made a profile's edit screen a real route in `@tastic/profile` (its CLAUDE.md, "The Edit Profile screen"): `ProfilesManager` is the list and calls `onEdit(id)`, and the new `EditProfileScreen` takes the id (or `NEW_PROFILE_ID`, `'new'`) and the roster callbacks, saving on the back arrow, Done, a swipe back and a back button. The shell's half:

- **`EditProfileRoute`** (`screens/EditProfileRoute.tsx`, exported): `EditProfileScreen` for the route's `id` (`useLocalSearchParams`), in hud's `ScreenFrame` with `portalHost` (the delete confirm moved here from Profiles; the same 640pt column until 2026-11-30), starting a new profile on `newProfileColor` or auto-paper's first swatch, `safeBack` as its `onBack`, transparent over a pack's Backdrop in its foreground. Deleting still goes through `useProfiles().deleteProfile`, so every game's reducers answer the removal (`onProfileRemoved`).
- **`ProfilesRoute`** hands `ProfilesScreen` only the roster, `onEdit` (a push of `profileHref(id)`, `routes.ts`, `/profile/[id]`) and `onBack`; its frame lost `portalHost` (nothing on it portals now).
- **`PickerAlign` lost its `options` argument** (`maxContentWidth`): only Profiles' color swatch passed it, and there's no swatch popover any more (`@tastic/profile` removed `useColorPickerAlign`). A pack's hook that still takes the argument stays assignable. CardTastic's `useFrameAutoAlign` takes it and can drop it.
- **What every pack needs, since expo-router only reads routes in the app:** a `src/app/profile/[id].tsx` rendering `EditProfileRoute` (with the app's `generateMetadata`, kept out of search results like `profiles.tsx`; and, for a web build that's a static export, nothing to list: the page is a client route, like `profiles`). The packs with `ProfilesRoute` today: CardTastic, DragonHoard, DuelTastic, Hangman, HellFleet, Labyrinth and PuckTastic. Without the route file, tapping a profile pushes to a page the app doesn't have.
- **Needs `@tastic/profile` 0.22.0 or later** (`EditProfileScreen`): the peer floor is `>=0.22.0`, and the dev dependency 0.24.0 (with `@tastic/hud` 0.36.0, which profile 0.23+ needs at least 0.35 of). A minor, breaking for a pack: every pack with `ProfilesRoute` needs the `profile/[id]` route file, and profile 0.22+ is native, so a new build. Seen in CardTastic's web build (headless Chrome): Profiles' New Profile opening Edit Profile, a profile named and saved, and one deleted from its screen.
- Tests: `profilesRoute.test.tsx` (the list's frame and `onEdit` pushing `/profile/[id]`, the edit route's frame with `portalHost`, its id, a new profile's color, and both over a Backdrop).

## Settings opens your profile, and a pack's sections on Edit Profile (2026-11-20, released in 0.16.0)

Jay, the same day as the Edit Profile route: a profile's online controls belong on its Edit Profile screen ("delete online, show on public, all of that could be on edit profile"), and Settings should go "straight to editing your selected profile, especially when there's only one profile". On `@tastic/hud` 0.37.0 (`profilesRow`) and `@tastic/profile` 0.25.0 (`EditProfileScreen`'s `sections`, `ProfileOnlineSection`), the peer floors and dev dependencies.

- **`SettingsDialog`'s `showProfile`:** hud's Profiles row as "Profile" over seat 1's name (`account-outline`), opening its Edit Profile screen (`profileHref`), or hud's own Profiles / Add or edit players opening the roster while seat 1 is Guest. Home and the loadout pass it; a play screen's Settings (a pack's own `SettingsDialog`) leaves it off, as How to Play, since leaving a game in play would keep its clock running. Adding a second profile stays a seat picker's Manage away.
- **`PackDefinition.ProfileSections`** (`ComponentType<{ profile }>`): `EditProfileRoute` hands it to `EditProfileScreen`'s `sections`, drawn for a saved profile under Color. CardTastic's is its Daily Deals' `ProfileOnlineSection` with Show on Public Boards.
- **One toast at a time** (Jay, 2026-11-20, every game): the shell's own toaster (a pack without its own `Toaster`) takes `limit={1}`, from 3; a newer toast takes the older one's place.
- Tests: `packSections.test.tsx`' "Settings' Profile row" (seat 1's profile and its route, Guest and Profiles, left off a play screen), `profilesRoute.test.tsx`' "draws the pack's own sections".

## The stats screen's pickers: captions, and games grouped by Home's tabs (2026-11-20, released in 0.17.0)

Jay, on CardTastic's stats screen: the pills should say what they pick, and its 20 games want a Solitaire / Two Player split. The player pill's caption is PLAYER and the game pill's GAME (`OptionPicker`'s `caption`). With two or more `homeTabs`, the game picker is All Games, then a row per tab that opens a page (`@tastic/profile` 0.26.0's `OptionPicker` groups): an "All" row (`triggerLabel`, so the pill reads the tab's name) and the tab's games. A tab's All shows that tab's games and hands the pack `gameId` null with `gameIds` its games (`PackStatsSectionsProps.gameIds`, new; `[gameId]` for one game, null for All Games), so a pack can tell "All Two Player" from All Games. Without tabs the list is as before. Tests: `statsOptions.test.tsx`' "the pickers".

## Every back is a pop (2026-11-21, released in 0.17.1)

Jay saw a back slide the screen in from the right, as if going forward. iOS animates a replace as a push unless the incoming screen's `animationTypeForReplace` is `pop` (react-native-screens' `RNSScreenStack.mm` reads the new top screen's `replaceAnimation`), and Home's cold-launch resume was a `Redirect`, a replace, which left the game alone on the stack. So in CardTastic, after the app reopened into a game, the game's back arrow (`router.dismissTo` its loadout) had to replace the play screen with a new loadout, and the loadout's back (`safeBack`) had to replace that with a new Home: both slid in from the right. Android's back from the resumed game closed the app.
- **The resume pushes** (`HomeScreen`'s `useResume`): the game's loadout, when it has one, then its play screen (or `resumeHref`), on focus, once, both queued in one go so the stack takes them in one update and only the play screen slides in. The stack is then what the player had when they left, so every back is a pop. Home draws nothing while it's still on top (`useMenuShown`), so a launch never shows the menu ahead of the game, then its menu at low priority (`useDeferredValue`) once the game covers it, so the way back finds it mounted.
- **A replace slides as a pop everywhere but onto a play screen** (`RootLayout`'s `REPLACE_AS_BACK` in the stack's `screenOptions`, `REPLACE_AS_FORWARD` in the play screen's own options): what's left of replaces are ways back with nothing beneath (a deep link's back, `safeBack`'s fallback, a `Redirect` out of an unknown game), and the one that opens a play screen (a loadout link to a game with nothing to set up).
- **Unchanged:** Android crossfades over a backdrop and the web doesn't animate a screen change, so neither had a direction to get wrong; Reduce Motion crossfades.
- Tests: `resumeStack.test.tsx` runs the real Home and play route under expo-router's real in-memory router: the resumed stack is `[index, loadout/[game], play/[game]]` (or Home and the play screen for a game with nothing to set up, and `resumeHref`'s screen over the loadout), the game's `dismissTo` and the loadout's `safeBack` pop to the same route keys, and Android's back walks the same way; all five fail with the `Redirect` back. `packRoot.test.tsx`'s `a replace` checks the two options. Seen in CardTastic's web build in headless Chrome over CDP (with this tree yalc-linked): a cold load at `/` after leaving Klondike open landed on `/play/klondike` with the loadout and Home in the DOM beneath, the back arrow went to `/loadout/klondike` and the loadout's back to `/`, each a history pop. Not seen on iOS: no build of it was run.


## A new profile is picked for the seat that went to make it (2026-11-25, released in 0.19.0)

Jay, in PuckTastic: a profile made should be selected, upstream rather than in each game. HexFleet already did it in its own code (Jay, 2026-11-16: "a new profile should be selected in the seat that went to make it", its `components/manageProfiles.ts`), so the shell follows the same rule for every pack.

- **The seat rides in the link** (`routes.ts`): seat 1's Manage on Home (`HomeScreen`'s picker) and in a loadout (`LoadoutScreen`'s p1 panel), and Settings' Profiles row while seat 1 is a guest (`SettingsDialog`), open `profilesHref(1)`, `/profiles?seat=1`. `ProfilesRoute` reads it (`seatParam`) and hands it to New Profile only (`profileHref(NEW_PROFILE_ID, seat)`); a saved profile's link carries none. `EditProfileRoute` creates the profile, then `selectProfile(seat, profile.id)`. Making two in one trip leaves the newest picked; leaving without making one picks nothing.
- **The stats screen's Manage opens Profiles for no seat** (`PROFILES_HREF`, unchanged), so a profile made from there is picked for nobody, as in HexFleet. Seat 2 has no Manage. A link with any other `seat` value picks nothing.
- **A link, not module state** (HexFleet's `openedManage`/`takeMadeProfile` tokens): the seat survives a web reload of Profiles or New Profile, and nothing outlives the trip.
- **Docs in the same change:** the README's `titleStyle`, `labelStyle` and `fontFamily` rows now list where the lettering reaches with the releases made beside this one (`@tastic/hud` 0.38.0: How to Play card titles, the Achievements heading, READY?; `@tastic/profile` 0.27.0 and 0.28.0: the Profiles and Edit Profile titles and headings; `@rific/toaster` 0.14.0: toasts in the theme's font). No peer floor moved: an older hud, profile or toaster just letters fewer places.
- Tests: `profilesRoute.test.tsx`' "a new profile" (the seat carried to New Profile and not to a saved one, none from the stats screen, the new profile picked for seat 1 or 2 and for none without a seat or with an unknown one), `homeOptions`' and `loadoutOptions`' Manage opening `/profiles?seat=1`, `packSections`' guest Profiles row the same.

## Every seat button names its seat (2026-11-25, released in 0.20.0)

Jay, on PuckTastic's loadout: "Should these have labels too?" about the seat buttons, P1 beside MEDIUM, after the stats screen's pickers got their PLAYER and GAME captions (0.17.0). MEDIUM alone didn't say it was the CPU's difficulty. Each seat button now carries a caption: PLAYER over seat 1's button on Home (`HomeScreen`'s `ProfilePicker`) and in a one-person loadout, PLAYER 1 and PLAYER 2 over the two halves' buttons in 2 Player (`LoadoutScreen`'s `p1Caption` and the p2 panel, through hud's `PlayerSetupPanel` `caption`), and OPPONENT over player 1's opponent button (`OpponentPicker`'s `OptionPicker`, true of CPU, Solo and Player alike, where "CPU" wouldn't be). `ProfilePicker`'s `caption` is new in `@tastic/profile` 0.29.0 and `PlayerSetupPanel`'s in `@tastic/hud` 0.40.0, so the peer floors and dev dependencies move to them: a pack's tsc reads this package's source, which now hands both the prop. Tests: `homeOptions`' "is captioned PLAYER", `loadoutOptions`' "captions each seat button".

## Home's launch and tab switch on a slow phone (2026-11-29, released in 0.21.0)

Jay, on CardTastic on his LG Stylo 6: Home was "super slow to load" and "super slow to switch between solitaire and multiplayer". Measured there (CardTastic's CLAUDE.md, "Home on the LG Stylo 6", has the numbers and the method); the causes were mostly here.

- **A hidden tab is never `display: 'none'` on a phone.** Fabric doesn't mount a `display: 'none'` subtree's native views at all (`ShadowNodeTraits`' Hidden), so each switch built one tab's views and deleted the other's, and every row was rendered too (about a thousand components): a 0.4 to 0.85 s freeze. The comment that a switch "draws nothing new" was only true on the web. Each tab is a `TabPane` now: the hidden one is absolute at opacity 0, takes no touches, is out of a screen reader's way (`aria-hidden`) and stays its own view (`collapsable={false}`, or the change of opacity flattens it and rebuilds what's in it). The web keeps `display: 'none'`, which is cheap there and keeps the hidden games out of the Tab key's way.
- **Nothing re-renders that didn't change:** `GameList`/`GameGrid` and each `GameRow`/`GameTile` are memoized and take `onOpen`/`onRules` (stable as long as `GuideHost`'s context is, which it is; a test that mocks `useGameGuide` with a new object each render defeats it), the hero is one element held by `useMemo`, and whether previews may draw reaches `PreviewBox` through a context, so revealing them renders only the previews.
- **The other tabs are built a game at a time** (`TabPanes`, `useBuiltGames`): none until Home has been on screen for `OTHER_PANES_DELAY_MS` (1200), then one every `OTHER_PANES_STEP_MS` (150), each in a transition, only while Home is focused; all at once when the tab is picked sooner, and from the start on the web, so a static export's page still names every game. Building the whole tab in one go after the delay froze Home for half a second just as it came up.
- **The splash waits for the first screen** (the `screen` gate, `useFirstScreenGate` on `AppStack`'s root view, which every pack has now, Backdrop or not): its first layout plus two frames. The other three gates open in the commit that starts mounting the stack, and on that phone it was drawn 1 to 1.4 s later, so the splash faded to auto-paper's own background (`#F0F0F0`) first. A launch that resumes a game holds it longer (see the next section).
- **The shell's two sounds make no players while Sound is off** (`useAudioPool`'s `enabled`, from the store's `sound` key, since `FeedbackBridge` runs above the provider), and with it on one each to start with (`@rific/feedback-press` 0.15.0, the new peer floor). They made eight at every launch, about 0.1 s each on that phone. A pack with its own `useFeedbackSounds` does this itself.
- Dev dependencies moved to their latest in the same change.
- Tests: `homeTabs` (the hidden tab: built after a while, a game at a time, at once when picked or on the web, not while Home is covered, how it's hidden, no game rendered by a switch in either layout), `packRoot` (the `screen` gate), `feedbackSounds` (no players while Sound is off).

## A resume showed Home first (0.21.0), and the fix (2026-11-29, released in 0.21.1)

0.21.0 made Home quick enough to beat the game it was resuming: on the LG Stylo 6, a cold launch back into Klondike showed Home's menu for about half a second before the board. Found by checking the resume on the phone after the release (0.20.0 showed the felt there, then the board with blank cards; no Home). Two things were wrong, and each has its own signal now (`ResumeState` in `useLastActiveGame`: `opening`, `up`, `idle`; read outside React or through `useSyncExternalStore`, as the rest of that context is).

- **The splash holds while a resume is `opening`:** from the Home that resumes (a layout effect, so before the stack's first layout is acted on) until the play screen has mounted (`GameRoute`'s `useResumeUp`: two frames after it commits), then two frames more.
- **Home draws its menu only once the game's screen has come in** (`idle`: the end of the play screen's transition, RootLayout's `screenListeners`), not as soon as Home loses focus, which is when the navigation starts. A menu drawn earlier shows through the game's transparent screen as it fades in. A player back on Home sooner gets it at once, and `RESUME_SHOWN_MAX_MS` (4000) ends the wait where nothing reports a transition (the web).
- **The splash can't wait for the transition too:** Android draws nothing under a held splash (expo-splash-screen's `onPreDraw` returns false), so the transition never runs. A version that did sat on the splash until `RESUME_SHOWN_MAX_MS` in three of three runs (7.2 s against 4.7 s).
- Measured on the Stylo, three runs each: splash straight to the painted board at 4.6 to 4.9 s, no Home; back to the setup screen, back to Home.
- Tests: `homeScreen` (no menu while covered but not come in, at once when back, the play screen reporting itself up), `resumeStack` (the real router), `packRoot` (the splash held until the play screen is up, the menu until its transition ends, lifted once when Home gives up).

## The stats screen on a slow phone: `Staged` (2026-11-30)

Jay, in CardTastic: its Stats screen was slow to open. On his LG Stylo 6 it took 5.1 to 5.6 s from the press to anything showing, and now 1.6 to 1.7 (CardTastic's CLAUDE.md, "The Stats screen on the LG Stylo 6", has the method and every number). Two causes were here or could be fixed here; the third was @rific/heatmap's calendar.

- **Every game's sections mounted with the screen:** CardTastic's twenty games are about 590 texts, and a text is the dear part there, since Android builds an `AppCompatTextView` for each on the main thread (about 2 ms each on that phone), and nothing shows until the last one is built. `StatsScreen` draws them through `Staged` now: the first with the screen and a game at a time after, or none with the screen on the Stats tab of a pack with a `StatsSections` of its own, which fills it. Keyed by the tab and the game filter, so a longer list taking a shorter one's place starts over; another player keeps them all.
- **`components/Staged.tsx`** (exported) draws the `first` of its children and then `step` more at a time, handing React the same elements for what's drawn (`Children.toArray` memoized on the children), so a step renders only its own parts. A fragment, no view.
- **A step waits for the last to reach the screen:** two animation frames, then an idle moment (`onShown`). Idle moments alone made the page no sooner on screen than half of it (3.2 s): they're the JavaScript thread's, and it's idle while Android's main thread is still building the commit before, so the steps piled up there ahead of the first frame. On Android an animation frame comes from that main thread, so it's the brake. Home's tab panes (`useBuiltGames`) use timers instead, since they wait for the screen to be well up.
- **No timeout on the idle callback:** React Native runs idle callbacks soonest deadline first, and a 1 s timeout put the parts past the bottom edge ahead of the calendar at the top of the screen (no timeout, so 5 minutes), which waited two seconds behind all twenty wells.
- **In the shell rather than hud** (where it was first written): `AchievementCatalogSection` could use it too, but hud's working tree held another session's unreleased four-player work that day. Every per-game achievement list is staged a game at a time through the screen anyway.
- **Tests:** `staged.test.tsx` (the parts as they come, the two frames, nothing rendered twice, nested and empty children, a new key, what's pending cancelled, no idle callbacks) and `statsOptions.test.tsx`' "the games' sections". Suites about anything else stand `Staged` in with its children, or its frames land outside `act`.
- **Release:** a minor (0.22.0): a new export.

## How to Play over the board (2026-11-30, released in 0.23.0)

Jay, told where each app opens its first-time cards, on HexFleet's (over the board at the start): "is the only one that has it right then imo". Then, asked which way a card should face in a 2 Player match face to face: "Ugh I hadn't considered this. Maybe they should be on the loadout screen afterall for those games... I just meant pucktastic and dueltastic. I'm on the fence now. I'm waffling". So it's a choice per game, off by default. Later that day: "I guess I do want them moved on to the game screen for the first play, just in the first players orientation, for consistency", so DuelTastic and PuckTastic set it too, and every pack on this shell does.

- **`GameGuide.atStart`** opens a game's cards over its board the first time it's started (`StartGuide`, around the play screen in `PlayRoute`), 0.7 s after it comes up (`GUIDE_DELAY_MS`, HexFleet's), however the player got there. `openFirstTime` goes straight on for such a game. CardTastic's nine table games and AlphaTastic's four set it.
- **The pack's own cards** (`PackDefinition.guide`) open the same way, over the first game started that has none of its own (CardTastic's solitaire games; Jay's pick), where they opened on Home's first launch. `autoShowPack` is gone, and Home opens no cards by itself. Home's Settings still replays them.
- **`useGuideCovering()`** is true from the play screen's first frame until the cards are closed. The game ORs it into whatever holds it under its Settings. The shell holds nothing itself, so a game that sets `atStart` without reading it plays on under the cards.
- **`<PlayRoute guide={false} />`** opens none over that play and holds nothing: a CardTastic Daily Deal's seconds are the server's and count from the tap that started it. They stay unseen, for the next ordinary deal.
- **Upright, one card,** as Quit Match?, Paused and Settings are over a match (the packs' `uprightDialogs` tests). hud's `useAutoShowGuide` comment gives the other view: Home is the one screen with a single reader.
- **hud's `GuideProvider` is gone from here**: closing it always marked the cards seen, so leaving a game with them up couldn't count as nothing seen, and one provider couldn't draw a pack's own dialog. `GuideCards` draws hud's `HowToPlayDialog` (or `PackDefinition.HowToPlay`, AlphaTastic's) itself; `GuideHost` mounts it only while it's open. hud's `useGuide()` therefore reads closed under the shell; nothing in the packs read it.
- **Labyrinth, DragonHoard and HellFleet** are on older shells. Their guides have no `atStart`, so nothing moves for them when they update.
- **Tests:** `startGuide` (the real `PlayRoute`: the delay, the hold from the first frame, finish and skip, a game on its tile's tap, the pack's, a play turned off, leaving early and late, unfocused, no route) and `packGuide` (tile tap, replays, the pack's dialog). **Checked live** in the web preview, sound off (375x667): CardTastic's Home with no cards on a fresh install, Klondike's deal with the pack's cards over it, a resumed Klondike, a Daily and Golf, Speed against the CPU (nothing played in 11 s under the cards, then playing), War; AlphaTastic's Hangman (typing ignored until closed), a Cryptogram Pass & Play turn card waiting for them, and a replay from the setup page in the pack's dialog. Not on a device.
- **Release:** a minor (0.23.0): a new hook, option, prop and pack field, and `autoShowPack` gone from `useGameGuide()`.

## How to Play from Settings, in the loadout and in a match (2026-12-04, released in 0.28.0)

Jay: "the 'how to play' cards show before a game starts, replaying it should be reachable in the settings dialog in the loadout and in game", for every game in the fleet, then "I want cardtastic, alphatastic, and pucktastic to all behave this way too".

- **In a match:** `StartGuide` (around every play screen in `PlayRoute`) holds a replay as well as the first time's cards, and hands it out through `useGuideReplay()`. The shell's `SettingsDialog` reads it and shows the How to Play row whenever it's given no `onShowHowToPlay` of its own, so no pack's play screen changes. hud's row calls `onDismiss` and then the opener in one press, so Settings closing and the cards opening land in one render: `useGuideCovering()` is true for a replay too, and a game that ORs it into its pause never runs a frame between the two. Closing them lets the game go on as closing Settings would. Not offered while the first time's cards are up or due (it would show them twice), over a `guide={false}` play (a Daily Deal), or for a game with nothing to show. A game with no cards of its own replays the pack's (`replaySubject`), as its board opened them the first time.
- **In a loadout:** it already had the row (`openFor`), which opened nothing for a game the pack's own cards teach. It's `openReplay` now (`useGameGuide()`), the same `replaySubject`, and the row is left out where there's nothing to show.
- **Every pack on the shell holds under it already:** DuelTastic, PuckTastic, CardTastic and AlphaTastic OR `useGuideCovering()` into their pause for the first time's cards. KeyTastic's and TiltTastic's cards open on the tile, so their play screens didn't read it; both do now (KeyTastic's Escape and typing, TiltTastic's simulation). AlphaTastic's `/play` link route isn't a `PlayRoute`, so its Settings has no row.
- **HexFleet** isn't on the shell: its own `SettingsDialog` lost `howToPlay` (only the battle passed it, false) for `profile`, so the battle's Settings has How to Play and still no Profile row. Its battle already reads hud's `useGuide().isOpen`, since its guide opens there for a new player.
- **Tests:** `startGuide` (a replay over the board, seen or not, held until closed, nothing dispatched; a game whose cards open on its tile; the pack's; waiting while unfocused; none with `guide={false}`, with nothing to show, outside a play route or while the first time's are up; the play screen's Settings row is it) and `packGuide` (`openReplay`: a game's own, the pack's, nothing), all failing on the old shell.
- **Release:** a minor (0.28.0): a new hook and a new `useGameGuide()` function.

## One icon set, not the whole barrel (2026-11-30, released in 0.23.1)

`Fonts.tsx` took `MaterialCommunityIcons` from `@expo/vector-icons`' barrel, which requires every icon set it has, so each pack carried all of their fonts and glyph tables for the one it loads. It imports `@expo/vector-icons/MaterialCommunityIcons` now, the entry Paper's own icons come from, so nothing else in a pack pulled the barrel in. Measured in PuckTastic's Android bundle (the same tree, this line alone swapped): 58 assets to 40 and 4.65 MB of them to 1.88, the JavaScript 4.71 MB to 4.43 and the Hermes bytecode 6.57 to 6.39. Six cold launches each on the LG Stylo 6: the longest JS stall 970 ms to 630 (median), the JavaScript thread's total the same. Pinned by `iconImports.test.ts` (a source scan). `@expo/vector-icons` stays a peer.

## The stats screen has no header band in the wide layout (2026-11-30, released in 0.24.0)

Jay, on CardTastic's Stats sideways: the header "reserves a bunch of the vertical space unnecessarily", and upstream if possible, for any other game that turns. hud 0.41's `BaseStatsScreen` drops the band in a window wider than tall (its CLAUDE.md): Back stands in the window's corner, where Home's, the loadout's and the games' are, and the page runs the whole height.

- **`StatsScreen`** hands it the tabs (`tabs`: the first line of the page, beside Back, in place of the title naming the picked one) and the 640pt cap (`maxContentWidth`), so its `ScreenFrame` only hosts the reset confirm. The scroller is the window's width now: a swipe on the margins scrolls, and the page's own press-away overlay covers them.
- **Peer floor:** hud 0.41.0.
- **Profiles and Edit Profile** drew the same band themselves (`@tastic/profile`): see the next section.
- **Seen** on CardTastic's web build (hud's CLAUDE.md has the sizes). **Tests:** `statsOptions` (the frame and the cap; the tabs through the stand-in).

## Profiles and Edit Profile have no header band in the wide layout (2026-11-30, released in 0.25.0)

`@tastic/profile` 0.30 makes its two screens hud's landscape page, as `BaseStatsScreen` is since 0.41: Back (and Edit Profile's Done) in the window's corners, the page the window's whole height. `ProfilesRoute` hands the 640pt cap to the screen (`maxContentWidth`) and `EditProfileRoute` drops it (the form has its own 480pt column), so neither `ScreenFrame` is capped: a capped frame would bring Back in from the corner, and the delete confirm's backdrop now covers the whole window. Peer floor: profile 0.31.0 (the favorites below), native, so a pack needs a new build to take it. **Tests:** `profilesRoute` (the cap on the screen, not the frame). Seen on CardTastic's web build (profile's CLAUDE.md has the sizes).

## Favorite profiles (2026-11-30, released in 0.25.0)

Jay has 20 nieces and nephews on his phone and wants his own family at the top (`@tastic/profile`'s CLAUDE.md, "Favorites", has the design). Here:

- **Set on Edit Profile** (`@tastic/profile`'s Favorite switch): `ProfileEditPatch` carries it, so `createProfile` and `updateProfile` keep it and write it to the shared roster with nothing changed here.
- **Stats' player menu** lists the profiles as every other list does (`groupProfiles`: favorites, a divider, the rest, each alphabetical). It listed them in the order they were made until now. Everyone, Guest and Manage stay where they were.
- **Home's button** sizes its menu from the profiles, so the divider counts.
- **Tests:** `profiles` (the mark in the shared roster, and one arriving from another game), `statsOptions`.

## Parties: three and four people (2026-11-30, released in 0.26.0)

For DuelTastic's 2 to 4 player rounds (its FOUR_PLAYER.md). Opt-in per game (`GameDefinition.maxPlayers`), so a pack that sets none of it builds the same store and draws the same screens (pinned by `createPackStore.test.ts` and `loadoutSeats.test.tsx`; PuckTastic's 841 tests and typecheck passed against this build, 2026-11-30).

- **`Seat` is still 1 and 2.** Seats 3 and 4 are `PartySeat`'s, so a two-seat pack's `Record<Seat, ...>`, `seatControl` and `humanSeatsFor` keep compiling. `RoundMode` gained `'party'`; a game for two only ever sees `TwoSeatRoundMode` (`useActiveRound` without its third argument).
- **Who's playing is one rule:** `useSeating(game)`, read by the loadout and by How to Play's cards, whose `getSteps` gets a `GameGuideContext` (a party's `partySeats` and `cpuSeats` too, so its cards say who plays). Without the room, or past the game's `maxPlayers`, the saved count reads as 2, and the opponent menu's Player row is as it was.
- **The party loadout** is `@tastic/split-screen`'s `FourZoneLayout`: seat 1's panel with the opponent button bottom left, seat 3 bottom right, seat 4 top left, seat 2 top right (all of the top with three), the far side turned 180 except at a computer, the game's options with Back and Settings in the band between. Each seat's press-away covers its own zone (`seatZones.ts`); player 1's covers the rest. Seat 2's side-by-side zone had always sat over player 1's half: a `right: 0` with a `width` over `absoluteFill` keeps `left: 0`. Fixed with it.
- **Ready starts over when the number of people changes under it** (the window losing the room), as it does when player 1 changes seat 2: the two left may both be ready already.
- **Store:** `party` (`{ players, cpusAlone, cpusTogether }`) and seats 3 and 4 in `profileSelection` and `seatColors` only where a game sets `maxPlayers`.
- **CPUs in a party** (`GameDefinition.partyCpus`): counted, never seated one by one. People have the first seats and CPUs the rest, so two people are always across from each other, and the loadout is the people's alone: one person's is the loadout against the CPU, two people's 2 Player's halves, and only three or four people get the quarters (so only they need `useRoomForParty`; CPUs need none, and a phone takes a round of four). How many is player 1's opponent menu's: `OpponentPicker` asks for players, CPUs and their level (profile's `QuestionPicker`, `getRiderQuestions`) in a game with `partyCpus`, and stays the one list everywhere else. The button says who player 1 is up against, under Against (`getRidersLabel`: "3 Bots", "P2 + 2 CPUs", Playing / Solo). Answers that don't go together are faded (no CPUs for one player is only Snake's Solo). The counts are kept apart for one person (`party.cpusAlone`, at least 1) and for more (`cpusTogether`), so three CPUs picked alone never turn up in a 2 Player match. It was a robot button under each seat, then a dial among the match options ("confusing to have it in 2 places"), then one list with More CPUs and Player + CPUs pages ("not sure I love" it), for a few hours; Jay (2026-11-30): one person should get the whole screen and two half each, "then you could still play with 2 cpus on a split phone screen without it being terrible". **Their colors are worked out** (`cpuColors.ts`, Jay, 2026-12-01: the Color row in that menu set only the first CPU's, and with two people nobody's), from the people's, for the whole pack once any game has `partyCpus` (`hasCpuColors`; the theme is seat 2's on Home too): a CPU keeps its seat's default unless it's within `CPU_COLOR_GAP` of a person's (OKLab, `colorDistance`, through auto-paper's `getOklch`, so its floor is 0.14.0), then takes the first default clear of everyone, or the furthest swatch. Until then only an identical color moved one, so a Coral player's Red CPU looked the same. `useSeatColors` asks for seat 2's alone (`secondSeatCpuColor`), and it's the same however many CPUs follow, since `cpuSeatColors` always works out every seat left. No Color row (`onColorChange` unset), nothing for player 1's menu to mark taken or swap, and `lastCpuColor` unread. Pinned by `cpuColors.test.ts` (every swatch for one, two and three people), `partySeatColors`, `seatTheme` ("a CPU whose color is worked out") and `loadoutSeats`. Pinned by `seating.test.tsx`, `opponentPicker.test.tsx` and `loadoutSeats.test.tsx`.
- **The pack's own achievements** (`PackDefinition.AchievementSections`): the Achievements tab's counterpart of `StatsSections`, for DuelTastic's party ones. `createGameStats`' `record` answers for seats 3 and 4 too.
- **Checked** on the iPad 13 simulator in DuelTastic (a local Release build): the loadout portrait and landscape, menus on both sides at once, press-away, a round. **Not checked:** an iPad with several people.

## Home grows on a big screen (2026-11-30, released in 0.26.0)

Jay, on the 13-inch iPad ("Should the hero and cards be bigger on such a large screen?", then "maybe on large browser windows too"): the column of a pack without previews was a phone's (480pt across) at every size and ended halfway down. `homeLayout.ts`' `computeHomeScale` is how many times a phone's size it's drawn at, from the window alone, a tablet's, a Split View's or a browser's: as big as fits without Home having to scroll where it didn't, at most 82% of the window across and 1.75 times, and 1 on every phone and in a list that already fills the window. Above 1 the column sits in the middle of the window.

- **Sizes, not a transform:** each row's letters, icon, padding and rules button are at their new size, and the hero gets `HeroTitleProps.scale` and draws itself at it, so nothing is a stretched picture. At 1 every style is as it was. A pack's own `titleStyle` size is scaled too. The corner buttons, seat 1's button and the tabs keep their size.
- **A hero that doesn't read `scale`** stays its natural size over the bigger rows. DuelTastic's reads it; PuckTastic's and AlphaTastic's need it when they move onto this release.
- **A pack with previews** (CardTastic) is left alone: its wide layout is for big screens.
- **Checked** in DuelTastic on the iPad 13 simulator both ways up (1.75 and 1.48 or so, hero and trails crisp) and on its web dev server: 1920x1080 and 1280x800 grow and don't scroll, 375x667 is as it was. The web pane was hidden, so the hero's letters weren't seen there. Not checked: a device, an iPad mini, Android. Pinned by `homeLayout.test.ts` (`computeHomeScale`) and `homeScreen.test.tsx` ("a big screen").

## The options as a list with one person (2026-12-05)

Jay, from PuckTastic: with one person the loadout's settings are a full-width list with titles and captions, for discoverability; when people share the screen they're the compact dials, leaving each their half (his approval and words are in hud's CLAUDE.md, same date). Built on `@tastic/hud`'s `OptionGroup` and `SectionedDropdown` list form (unreleased hud 0.44.0). Unreleased here.

- **`LoadoutOptionsProps.compact`**: `shared` (two or more people), so false with one person. Side by side at a computer is dials too: the players' panels sit under the options there, and a list as tall as one person's would push them off a laptop's screen. A party is dials.
- **The one-person layout**: the options in a `FadingScrollView` (auto-paper's, `testID='loadout-list'`), whose edges fade while there's more to scroll (Jay, 2026-12-05: "maybe the edges should fade, like cardtastic"), centered while it fits (`flexGrow: 1`, `justifyContent: 'center'`), scrolling from the top once it doesn't. The options sit in an `optionsList` wrapper stretched to the scroll view's width. The scroll view runs the screen's width (`marginHorizontal: -FRAME_PADDING`, the 16pt padding inside its content): it clips what hangs past it, and with the frame's padding outside it a menu aligned to a row's end lay flush with its edge and its shadow was cut off in a hard line (seen in the simulator). The View round it is a `PopoverBoundsProvider`'s bounds, so every menu inside keeps within it. A `PressAwayOverlay` inside the content closes an open menu from a tap on its empty part (the frame's own sits under the scroll view).
- **Seat 1's controls are the list's last row** (`controlInList`: one person, no `placesSeats`), inside their own `OptionGroup compact={false}`, so a game's `SectionedDropdown` there (Box Hockey's Shot style) is a row like the rest (Jay: "the control picker is still the spedometer"). With `placesSeats` they stay with the seat buttons the game places.
- **The seat buttons and Ready sit in a footer** under the scroll view, always on screen, its bottom padding `Math.max(insets.bottom, 16)` so Ready rests above the home indicator (Jay: "Ready is now in the safe area"; he picked seats and Ready together over Ready alone). With `placesSeats` it holds Ready alone, with `drawsReady` the seat buttons alone, with both nothing. A footer menu (the seat buttons') is outside the list's bounds and keeps to the safe area as before.
- **Ready no longer hides while seat 1's picker is open.** This note used to describe the hiding as settled; it was never Jay's call, and it's gone at his request, 2026-12-07: see "Ready stays put while a menu is open".
- **`optionsPopoverOpen`** is `loadout.optionIds.includes(openId)`: a list row's menu opens under its dial's own id (hud draws one row per dial). It was hud's `isOptionMenuOpen`, while rows split by section and opened under `id/sectionId`.
- Needs hud's `PopoverBoundsProvider` and `ViewInstance` (`./chrome`) and `OptionGroup` (`./lobby`): the hud peer floor and dev dependency move to the release that has them.
- **Tests:** `loadoutOptions.test.tsx`' "the form of the options" (one person: `compact` false, the options inside the scroll view, the bounds handed down and mounted, seat 1's buttons and Ready in the footer outside it, seat 1's controls inside it as a list row, Ready staying up while the controls' row menu is open and hiding for the profile picker, a test replaced on 2026-12-07 when the hiding went; a tap on the list's Dismiss closing a row's menu; 2 Player: `compact` true, no scroll view, no bounds, seat 1's controls a dial, a dial's menu lifting the band). 416 tests.
- **Menu headings** (Jay, 2026-12-05: the opponent menu "should have a cpu title", seat 1's "a title to match"): `getOpponentOptions` puts `heading: 'CPU'` on the first CPU level (none on a lone CPU row, which names itself); seat menus get PLAYERS from `@tastic/profile` 0.33.0's `ProfilePicker` default. Tested in `opponentPicker.test.tsx`.
- **Seen** in PuckTastic's iOS Simulator (iPhone 18 Pro): see hud's section. Not seen on a 375 x 667 phone, so the list scrolling there is untried.


## 2 Player face to face: each player at their own edge (2026-12-05)

Jay, on PuckTastic's 2 Player loadout (each player's buttons floated in the middle of their half): "I'm thinking that in two player head to head, these should be in the same spot, so the player 2 would also get a 'footer' for theirs in their orientation. But then idk what to do about the play controls, unless maybe that was just right above or inline with the player dropdown." Built as recommended: each player's column at their own edge, top to bottom in their own frame their controls (Box Hockey's Shot style, `seatControl`), their seat buttons, then Ready nearest the edge, the dials in the band between. Controls above rather than inline: player 1's row of two seat buttons is about 270pt, tight on a 375pt phone with a third control beside it, and above matches the one-person list, which ends with Shot style just over the footer.

- **Where:** `atEdges` (2 Player, two people, face to face) in `LoadoutScreen`. Player 1's `seatOne` puts `p1ControlRow` before the seat buttons row and pads its bottom by `max(insets.bottom, 16)`. Player 2's controls leave `PlayerSetupPanel`'s `secondPicker` and sit above the panel in a column padded by `max(insets.top, 16)` at its bottom, which is the top of the screen in their turned half; the column and the controls' row are raised while one of their menus is open. `@tastic/split-screen` 0.7.1's `DualZoneLayout` puts each half's content at its edge (its CLAUDE.md). Side by side at a computer and a party's quarters are unchanged.
- **Tests:** `loadoutEdges.test.tsx` (face to face: each player's controls, seat buttons, then Ready, player 2's controls not handed to the panel, each column padded by its edge's inset; side by side: controls under the seat buttons as before).
- **Release:** needs split-screen 0.7.1 first, and `"@tastic/split-screen": "^0.7.1"` here.
- **Seen** in PuckTastic's iOS Simulator (iPhone 18 Pro, a Release build with split-screen, hud, profile and this package packed in): Box Hockey 2 Player, player 1's Shot style, seat buttons and READY at the bottom with READY exactly where one person's sits, player 2's the same turned under the Dynamic Island, the dials and back/settings in the band between; player 1's Shot style menu opening up inside their half (it scrolls: about 176pt free there, near the 195 it had before); a tap on player 1's empty half closing it (the halves pass presses through); player 2's seat menu opening toward the band, turned, PLAYERS heading and all. Not seen: an iPad, a 375 x 667 phone, Android, the web.

## Profiles in the opponent menu (2026-12-05)

Jay, on the opponent menu (the CPU's levels, then Player): "maybe it should show the profiles too, so that when Im playing one of my kids, I can just select them myself", then "Make sure to add that title too, like how cpu has a title", and, in 2 Player, "I don't think that the profiles need listed, just the ability to revoke 2nd players seat and go back to one player". It was the CPU and Player only, never a profile, since 2026-11-07.

- **The menu** (`getOpponentOptions`' fourth argument, an `OpponentRoster`: `profiles`, `takenId`, `guestLabel`): in a game for two (no `playerCounts`), Player is headed Players (always, the profiles or not, as seat 1's menu heads its Player row), then the profiles as `profile:<id>` rows (`@tastic/profile` 0.33.0's `OptionPickerOption.profile`: their chip, filled with their color while picked), favorites first through `groupProfiles` with a divider before the rest, player 1's own `disabled`. A party's 2, 3 and 4 Players rows and the QuestionPicker are unchanged.
- **Picking:** a profile row hands `{ seatTwo: 'person', profileId }` to the loadout's `changeOpponent`, which calls `selectProfile(2, profileId)` before `setSeatTwo`; Player hands `profileId: null` (the guest), so the row filled is always who sits there. A CPU level or Solo leaves seat 2's profile alone. The button shows the profile's tag and name while one is picked (`getOpponentValue`'s fourth argument, only while it's a listed profile).
- **Only while seat 2 isn't a person:** `LoadoutScreen` passes no roster in 2 Player (player 2's own button picks their profile there), so the menu is the CPU (and Solo) and Player, for taking the seat back, and its button reads Player.
- **Tests:** `opponentPicker.test.tsx`' "the profiles under Player, in a game for two" (5) and the Players heading; `loadoutOptions.test.tsx` (the profiles listed with the CPU in seat 2 and not in 2 Player, a profile seated from the menu and Player as the guest); `seatlessGames.test.tsx`' heading.
- **Release:** needs `@tastic/profile` 0.33.0 (`profile` and `disabled` on an option; without them the rows draw as plain rows).

## Seat 2 back to the CPU on a launch (2026-12-05)

Jay: "Should the p2 seat be persisted? Or should it just default to 1 player when I open the app from being closed", then yes to resetting a person in seat 2 to the CPU on a cold launch, the CPU and Solo kept. `opponentReducer` wraps the settings slice: on `persist/REHYDRATE` (a launch, or a page load on the web) a rehydrated `'person'` becomes `DEFAULT_OPPONENT.seatTwo` (the CPU; a game with no CPU reads that as its first choice, as on a fresh install, `seatTwoFor`). Within a launch 2 Player carries from game to game as before. Seat 2's profile (`lastSelected[2]`) and the party's player count are kept, so picking Player again brings back the same people. Every pack on the shell gets it. Tests: `createPackStore.test.ts` (a saved person opens on the CPU and Player lasts the launch once picked; Solo kept; the migrate test now uses Solo).

## Ready stays put while a menu is open (2026-12-07, released in 0.29.1)

Jay, on AtlasTastic's loadout: "Why does the ready button disappear when the profile picker is open? Is that really necessary", then "I don't really like it when UI changes like that, I'd rather it become disabled if anything, but things shouldnt be popping in and out". With one person, player 1's Ready vanished at once (`readyButtonHidden`: opacity 0 with no animation, no presses) while one of player 1's menus was open (any `p1-` id), so the uncovered part of it couldn't be pressed. On a phone the seat menu opens upward from the footer and never covered Ready at all. Jay, after: "It doesnt "fade" out at all. It's abrupt. And I'm frustrated that was made to happen without my approval."

- **Where it came from:** not Jay. It came into this package with 0.1.0 (d310d7e, 2026-10-29), carried over from the games' own loadouts. DuelTastic's CLAUDE.md ("Fleet-wide drift audit round 2", 2026-09-18) records a session adding it to DuelTastic's `lobby.tsx` as a fix for Ready overlapping an open menu, to match BoxHockey's, AirHockey's, Pong's and Snake's own `loadout.tsx`, which already hid it. No record of Jay asking for it, and this file's notes described it as settled. Gone at Jay's request, 2026-12-07. No app keeps a copy of its own: nothing outside this package uses `readyButtonHidden`, and ArcheryDuel's and HexFleet's own loadouts have no Ready (checked 2026-12-07).
- **Jay's rule:** nothing pops in or out, ever. Ready stays exactly as it is while a menu is open; disabled is the most it may change, and only if it has to. A fix for something overlapping it is never to hide it.

- **Now** Ready keeps its look under every menu (`readyPassesThrough`: one person and any menu of `controlsHost` open, the options' Map and Difficulty too) and only stops taking presses (`readyPassThrough`, `pointerEvents: 'none'`). No dimmed look: nothing called for one.
- **A press on it closes the menu**, as a press outside a menu does, and Ready isn't toggled (with one person that would have started the round with the menu open, which a press on it under the options' menus did before). Turning presses off alone wasn't enough: the press landed on the footer, which had no press-away of its own (the frame's sits under it), so neither Ready's spot nor the footer's empty space closed a menu (seen on the web). The footer now has its own `PressAwayOverlay`, as the list has, and seat 1's column is `box-none` with one person (left unset in 2 Player, where an explicit `auto` would become `!important` on the web), so a press on Ready, between the seat buttons and Ready, or beside them reaches it. On the web a `none` element's own rule is `!important`, so Ready stays inert inside the `box-none` column.
- **2 Player** is unchanged: each person's Ready never hid. Nor does hud's `PlayerSetupPanel` hide its own Ready (it raises its picker row over it); only `ReadyButton`'s `style` comment still offers `{ opacity: 0, pointerEvents: 'none' }` as a way to hide it.
- **Tests:** `loadoutOptions.test.tsx`: Ready's style under the seat, opponent, controls and an option's menu is `{ pointerEvents: 'none' }` and nothing once closed; the footer's Dismiss closes a menu with Ready still unready; seat 1's column passes presses on; 2 Player's Ready untouched. The first three fail on 0.29.0. 429 tests.
- **Seen** on AtlasTastic's web dev server (`/loadout/puzzle`, its `node_modules/@tastic/shell/src` with this file copied in), at the pane's size and at 375 x 812: with the seat menu, the Map menu and the Difficulty menu open, READY? stayed at full opacity in the same spot, the element under its middle was the footer's Dismiss, and a press there closed the menu and left the loadout showing READY?; a press on the footer's empty space and between the seat button and Ready closed the seat menu; the seat button still toggled its menu; with nothing open READY? took the press and started the puzzle. No console errors. Not seen: native, 2 Player.

## 2 Player lands at once, and fits a narrow window side by side (2026-12-10, released in 0.31.0; the long-label fix in 0.31.1)

Two bugs in the two-seat `LoadoutScreen`, found by the DuelTastic session on its web build (Jay approved sending them): picking 2 Players at a computer showed the players face to face for about 300ms before side by side, and in a 594pt window side by side (Trap, `sideBySideAtComputer`) player 1's seat button sat at x -8, their Ready off the left edge, and player 2's seat button ran to 602.

- **The flash:** `useDualZoneLayout` was handed the seating itself (`shared ? twoPlayerMode : orientationMode`), and its `panelLayout` lags what it's handed by a fade, which is meant for a window changing shape, so a change of who's playing faded the old layout out before the new one came in. It's handed the window's `orientationMode` alone now; the seating is worked out from its lagged window shape (`windowLayout.orientationMode`) and drawn at once (`panelLayout` is `windowLayout` with that `orientationMode`). A window turn still fades where 2 Player follows the window (`sideBySideWhenWide`, not at a computer: `twoPlayerFollowsWindow`); elsewhere `DualZoneLayout` gets no fade style, since a window changing shape changes nothing there. Going back to one person no longer fades the one-person row out and in either.
- **The overflow:** split-screen's `DualZoneLayout` keeps the halves 180pt apart, and player 1's half was their seat button and opponent button in one row, about 290pt. Side by side (`sideBySideTwo`: two people, not face to face) player 1's column can shrink (`seatOneNarrowing`, `flexShrink: 1`) and their row wraps (`playersRowWrap`), so in a narrow window the opponent button goes under the seat button, centered. A wide window is unchanged (one row, the two Readys level). In a narrow one the halves are centered on each other, so player 1's Ready sits a row lower than player 2's. Both halves stay inside the window down to about 460pt.
- **A longer opponent label (0.31.1):** the DuelTastic session found Trap's halves off screen again at 469pt with a party, "AGAINST / P2 + 1 CPU" (172pt wide: the opponent button at -12..160, player 2's seat button and Ready ending at 481 and 471). Player 1's column couldn't narrow past its widest button: on the web the row of halves is as wide as the narrowest its content can be, and a one-line label can't be narrower than itself. So side by side player 1's half now has a width of its own, `p1HalfMax`: the window less split-screen's 180pt gap (`SIDE_BY_SIDE_GAP`), 4pt at each edge (`SIDE_BY_SIDE_EDGE`) and player 2's half, measured by a wrapper (`seat-two`'s `onLayout`; the first time, before it's measured, half of what the gap leaves). Their buttons and row are no wider than it (`withinHalf`, `playersRowWrap`'s `maxWidth`), and the opponent button gives way in it: the loadout adds a `flexShrink` to its trigger style (`opponentTriggerStyle`), `OpponentPicker` passes that on to its own box, now a row so its trigger can narrow in it (@tastic/profile's `PickerMenu` shrinks its anchor in its host's row), and the label is cut short with an ellipsis. At 469 "P2 + 1 CPU" reads "P2 + ..."; whole from about 500pt. One person and face to face are unchanged. Not done, for Jay to decide: a narrower gap than 180 in a narrow window (split-screen's), which would keep the label whole.
- **Tests:** `loadoutSeats.test.tsx`: `DualZoneLayout` records the layout it's drawn in, and `useDualZoneLayout` can be made to lag; picking 2 Players at a computer draws side by side from the first render, and the hook is only ever handed the window (fails on the old wiring); the fade style only where the seating follows the window; player 1's column and row narrow and wrap side by side and nowhere else; player 1's half capped at what the window and player 2's measured half leave it, the opponent trigger shrinking, and neither with one person (fails on 0.31.0). `opponentPicker.test.tsx`: the button's box takes the trigger style's `flexShrink` (fails on 0.31.0).
- **Seen** on the web (Claude's browser pane at 594 x 806, its touch emulation overridden to a mouse pointer, a scratch clone with this package packed in): DuelTastic's Trap, released 0.30.0 first, reproduced both (a turned frame, then PLAYER 1 at -8..133 and PLAYER 2 at 461..602); with this, every DOM change from 1 Player to 2 Players and back showed no turned frame, and PLAYER 1 67..207, the opponent button 68..205 under it, its READY? 77..197, PLAYER 2 438..578 and its READY? 448..568; at 520 and 490 wide still inside, at 1200 one row as before. PuckTastic's Box Hockey the same at 594. The long label, in the same clone on this package's 0.31.0 source with the fix: at 469 picking 2 Players landed straight on PLAYER 1 4..145, the opponent button 4..145 under it, its READY? 14..134, PLAYER 2 325..465 and its READY? 335..455, the label cut to "P2 + ..." (88pt of text in 57), "P2 + 2 CPUs" the same; at 490 the button 4..166, PLAYER 2 346..486; whole at 520 and 594; one row at 1200; back to 1 Player the row as before (99..225, 237..370). Not seen: native, an iPad turning (`sideBySideWhenWide` games keep the fade by construction), PuckTastic with the long-label fix.

## Pass and play: up to eight on one device (2026-12-09, released in 0.30.0)

Jay, for AtlasTastic's Place It: "Can't any number play? How does AlphaTastic support more?", then "Yes, up to eight". A party's loadout gives each person a part of the screen, so it stops at four, and three or four need a window at least 700pt on its shortest side (`useRoomForParty`). A game whose people take turns on one device needs none of that. AlphaTastic seats up to eight on a setup page of its own; this is the shell's version of it.

- **`GameDefinition.passAndPlay`**, opt in, with `maxPlayers` up to 8. Without it a `maxPlayers` past 4 reads as 4 (`MOST_AT_ONCE` in `useSeating`). Its rounds are people only: `partyCpus` and the side-by-side options aren't read.
- **Seating:** no room needed (`useSeating`: `most = room || passing ? seats : 2`), so the opponent menu offers 2 to `maxPlayers` Players on any screen, a phone too. The menu sets the count; Jay was told of an Add player button, and the menu's Players rows were used instead.
- **Types:** `PartySeat` stays 1 to 4: DuelTastic's games type their loadout hooks, records and seats with it, and its typecheck broke when it was widened to 8. `TableSeat` is 1 to 8, for the seat memory (`profileSelection`, `seatColors`, liveplay's `ActiveRound.seats`, `gameStats`) and a pass and play round. `PlayerCount` is 2 to 8. `useActiveRound(game, defaults, 'table')` gives `TableSeat`s; `true` still gives `PartySeat`s. `GameDefinition.useLoadout` is a method signature, so a hook typed for `PartySeat`s still assigns (method parameters are checked bivariantly). How to Play's `GameGuideContext` gets no `partySeats` in a pass and play game.
- **The loadout** (`LoadoutScreen`, `table`): one person's layout at any count. Player 1's seat button and the opponent button in their row, then a wrapping row with a seat button for each other person (hud's `PlayerSetupPanel` on player 1's `controlsHost`: profile and color, no Ready of its own), then the one Ready, player 1's (`readySeats`). Two people in a pass and play game get this too, not face to face. The header is one person's, the game's name beside Back: `showMetaInSharedBand` only folds Back, Randomize, Reset and Settings into a band when people share the screen (before that, 2 Players on a phone did, as 2 Player face to face does).
- **Colors for seats 5 to 8** (`laterSeatDefaults` in `cpuColors.ts`): seats 1 to 4 keep the pack's defaults, and each later seat takes the colorful swatch (no grays) furthest from every seat before it, worked out once per pack. With Blue, Red, Green and Yellow they come out Magenta `#d500f9`, Deep Purple `#673ab7`, Amber `#ff9800` and Cyan `#00bcd4`. Cyan is 0.126 from Blue in OKLab, under `CPU_COLOR_GAP` (0.15): eight colors can't all clear it. A profile's own color still wins, and a taken one is marked as with four. CPUs only look at seats 1 to 4 (`MOST_CPU_SEATS`), so their colors are as they were.
- **Tests:** `cpuColors` (later seats furthest first, following the pack, cached; CPU colors unchanged), `seating` (2 to 8 Players on a phone and without room; more than 4 reads as 4 without `passAndPlay`), `loadoutSeats` (one person's layout for 8 on a phone and a tablet, taken colors, player 1's Ready committing seats 1 to 5, 2 people as `twoPlayer`, one person's header). DuelTastic (2,022 tests and its typecheck) and PuckTastic (typecheck) pass against this build.
- **Seen** in AtlasTastic's Place It on the web at 402 x 874, the packed build installed with `--no-save`: the opponent menu's Solo and 2 to 8 Players, 8 Players' nine seat buttons two to a row under one person's header, Player 8's menu opening over the rows above it, Ready starting a round named Player 1 to Player 8, each pass cover in its seat's color, the reveal with eight drops and eight standings. No console errors. And on the iOS simulator (AtlasTastic, a Release build): the phone's opponent menu with 2 to 8 Players, 5 Players' seat buttons two to a row with Player 5 in Magenta, the one Ready starting a round for five.

## One table page for AlphaTastic and AtlasTastic (2026-12-10, unreleased)

Jay, 2026-12-10: "I'd prefer code to be shared. This hasn't been released at all, so I'm still trying to hammer down the UI for an 8 player pass and play game." AlphaTastic had its own setup page for up to eight (its `LoadoutScreen`, `SeatsRow` and `LoadoutShell`) and 0.30.0 had this one, modeled on it but different in nine ways. Jay settled each the same day, every one as recommended:

- **Adding and removing players:** AlphaTastic's way. An Add player button in the header, and any seat removed with an x on its corner or by swiping it away, with a confirm only when the game says something goes with it (a standing, a word waiting). One seat is solo. The opponent menu's Solo and 2 to 8 Players are gone from a pass and play game.
- **The header:** the game's name beside Back, as on every shell loadout (Jay, 2026-11-21), so AlphaTastic's setup pages gain a title; Add player sits just left of the Settings cog, where it never moves as seats come and go.
- **Turn order:** stable seat ids (`p1`, `p2` and on) and dragging a seat to a new place (`react-native-sortables`), so everything a seat owns (its profile, its color, its standing) goes with it.
- **Whose settings the page shows:** a game can opt into per-player settings (AlphaTastic: each player's art, packs, difficulty and colors). A press on a seat then focuses it, ringed, and the rest of the page is that player's. One set of options for the whole match stays the default (Place It), where a press on a seat opens its menu.
- **Standings on the seats:** a game can hand the page a badge for each seat ("2/3", a puzzle game's points) and a New session that clears them.
- **Where the seats sit:** at the top of the page when a game uses per-player settings, since everything under them is the focused player's; above Ready in the footer otherwise. Ready stays in the footer either way, always on screen (AlphaTastic's Ready moved there from the end of its centered page).
- **The seat buttons:** AlphaTastic's uncaptioned pills (a guest reads "Player 3", a profile its name), not the captioned PLAYER 3 buttons, so eight seats fit in two rows on a phone with the badges and the x on their corners.
- **Removing without a focused seat:** with one set of options (no focus), the x is on every seat's corner once there are two or more, beside swipe to remove. With per-player settings it's on the focused seat alone, as AlphaTastic had it.
- **Ready's look:** the shell's READY? pill, dimmed and off when there's nothing to play, in place of AlphaTastic's filled Ready button with a play icon.

How it's built:

- **Its own screen:** a `passAndPlay` game's loadout route renders `screens/TableLoadoutScreen.tsx` (`GameRoute`'s `LoadoutRoute`), and the two-seat `LoadoutScreen` lost every pass and play branch (its `tableRow`, `SEAT_MENU` and the party seat buttons for a passing game), so DuelTastic's and PuckTastic's loadout is as it was. The seats row is `components/TableSeats.tsx`, AlphaTastic's `SeatsRow` ported onto hud's `PlayerSetupPanel` (`showReadyButton` false, no `caption`): `Sortable.Flex` with `customHandle` and `stackingOrder` 'desc', each seat a `Sortable.Handle` around `@rific/gestures`' `SwipeToDismiss`, its badge top-right and its remove glyph top-left. Its Reanimated presets are built on first draw (`tableMotions`), not as the module loads: expo-router's testing library swaps Reanimated for `{}` when its own mock fails to load, and the barrel imports this file through the route.
- **Whose table:** `useTable()` (`hooks/useTable.ts`) is `PackDefinition.useTable` when the pack has one, else `useShellTable`, called as `const useSource = pack.useTable ?? useShellTable` (the stats screen's `useStatsPlayer` pattern; the pack never changes, so the hook order holds). `useShellTable` reads the store directly (`profiles`, `profileSelection`, `seatColors`, the `table` key), never `useProfiles`, so `useSeating` works in tests without a `ProfilesProvider`. Seat `p1` is Home's player: its profile is `profileSelection[1]` and its color the theme's primary (or the pack's `seatTheme`), and a color picked there goes to the seat memory like any seat 1 pick; on the shell's own table the screen calls `useSeatColors(false)` (`SeatOneTheme`) so the theme follows. A pack with its own table owns its theme too, so the screen doesn't call it there: AlphaTastic puts the focused player's colors on screen, and `useSeatColors` re-applied seat 1's on every focus (seen on the web: Player 2 focused, Player 1's red on screen). The others: a profile's `profileSeatColor`, a guest's own `color` or the pack's seat default for its place, all moved apart by `avoidSeatColorClash` in id order.
- **The store:** `redux/tableSlice.ts` is mounted as `table` only where `hasShellTable(pack)` (a `passAndPlay` game and no `useTable`), and sanitizes its stored entry on the root REHYDRATE. `useSeating` counts a passing game's people from `useTable().seats` (clamped to 1 and `maxPlayers`), never from `party` or seat 2.
- **Ready:** `GameLoadout.onReady` when the game has its own start (AlphaTastic's resumes and pack turns), else `liveplayActions.setActiveRound` with `table` (each seat's place, profile, name and color) and a push to the play screen. hud's `ReadyButton` has no `disabled` or `accessibilityHint`, so `readyDisabled` is a wrapper's `pointerEvents` and opacity, and the hints AlphaTastic's Ready had ("Continues your puzzle") have nowhere to go yet.
- **Confirms and Android back:** remove, switch and New session go through one hud `ConfirmDialog`, with `cancelLabel` 'Cancel' (without it hud draws no Cancel button: the test's stand-in drew one whatever the props said, which hid that, so it now draws Cancel only when given the label). The page's one back listener, added once per focus after the game's (a child's effect runs first, so it's newer and runs first), closes the Settings sheet, then an open menu, and otherwise leaves the press to the router; a game's own layers (AlphaTastic's Choose Packs) take it next, and a confirm adds its own as it opens. AlphaTastic's page used to replace itself with Home through `safeBack` when nothing beneath; the shell's pages leave that to the stack, which the shell's resume always puts Home under.
- **A tap away from an open menu** only closes it (`PressAwayOverlay`, one over the scrolling list's rows and one over the footer). On native zIndex only orders one parent's children and a later sibling draws and takes taps over an earlier one, so first in the list wasn't enough: a tap on AlphaTastic's packs card with a seat menu open went through to it on iOS. Each catcher is `zIndex` 1 (over its siblings), the group holding the open menu 100, and the seats' and options' wrappers don't collapse (`collapsable={false}`), since Fabric flattens a View with only layout props and a game's own inner layers (AlphaTastic lifts a card to zIndex 1 in its cell) would become the catcher's siblings. The header's catcher has no zIndex: it has to stay under the list, which holds the open menu when the seats are in it. Checked on an iOS simulator (AlphaTastic, 2026-12-10). The seats themselves are the other half (Jay, 2026-12-10: a tap on the seats beside an open menu did nothing): their group is raised over the catcher, so while a menu is open every other seat and New session take no touches (`pointerEvents` 'none', no lift or swipe either), the seats' group (`table-seats-block`) claims whatever reaches it and closes the menu on release, and the seat whose menu it is claims a stray tap on its own menu's padding so that doesn't close it.
- **The badge over an open seat:** each seat's ring is its own layer (`zIndex` 0). hud's `PlayerSetupPanel` lifts itself to zIndex 100 while its menu is open, and on Fabric that lift reached past the ring (a border makes a view, not a stacking context) and drew the pill over the left half of the seat's badge and its remove glyph (Jay, 2026-12-10, on iOS). The web was never affected: react-native-web gives every view its own.
- **The confirms' colors:** only Remove is `destructive` (hud's danger red). New session and a switch are in the theme's primary, the player's color, as AlphaTastic's page had them (Jay, 2026-12-10: the red New session "doesn't look cohesive").
- **`GuideHost`** is exported, so a pack's test rendering this page outside `RootLayout` can give it the How to Play replay its Settings row opens.
- **Tests:** `tableSlice.test.ts`, `tableLoadout.test.tsx` (hud's `PlayerSetupPanel` and `ReadyButton` stood in for, `FeedbackPressProvider paper={RNPaper}` so feedback-press's IconButtons render as Paper's with their labels), and `seating.test.tsx`'s pass and play block, now seated from the table. `src/__mocks__/react-native-sortables.ts` and `src/__mocks__/@rific/gestures.ts` are AlphaTastic's mocks; the Reanimated mock gained real layout animation builders (`ZoomIn`, `ZoomOut`, `LayoutAnimationConfig`, `useReducedMotion`).
