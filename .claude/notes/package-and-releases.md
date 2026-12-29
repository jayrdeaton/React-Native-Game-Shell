# The package: what it came from, commands, releasing, local installs, exports and peers

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

## Overview as it stood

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

## Public API

`src/index.ts`, the one entry (`"."`). Served as source under the `react-native` and `browser`
conditions (Metro, Expo's web build, and an app's `tsc`, whose preset turns the `react-native`
condition on, so an app type-checks this source with its own settings), and as `dist/` for the rest.
Internal pieces (`Providers`, `Theme`, `Fonts`, `GuideHost`, `UpdateDialog`, `PlayersButton`,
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

## Released as 0.32.0 (2026-12-13)

Jay, 2026-12-13: "commit the packages and then release them in order". Out the same evening: @tastic/split-screen 0.7.2, @tastic/profile 0.34.0, @tastic/hud 0.45.0, @tastic/profile 0.35.0, then this. **The profile floor is 0.35.0, not 0.34.0:** hud 0.45.0 and profile each needed the other's new release to typecheck, and the publish workflow builds type declarations from the lockfile, so profile 0.34.0 went out without handing `PopoverBody` hud 0.45.0's `shift` and 0.35.0 added it once hud was out (profile's CLAUDE.md, "A menu slid back into its room"). Without 0.35.0 a party's seat menus don't slide to stay in their quarters. The sections above that say "needs @tastic/profile 0.34.0" are right for what they name; the release needs 0.35.0. Peer floors and dev dependencies: hud >=0.45.0, profile >=0.35.0, split-screen >=0.7.2, react-native-svg >=15.16.0 (the Players button's seat ring).
