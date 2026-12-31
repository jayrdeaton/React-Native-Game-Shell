# TODO

## Take `PlayerSetupPanel` and `AchievementUnlockList` from `@tastic/hud` (Jay, 2026-12-30: yes)

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. They make hud and `@tastic/profile` depend on each other, and this package already sits on both.

- **`PlayerSetupPanel`,** with its popover id helpers and tests: used only here (`TableSeats.tsx`, `LoadoutScreen.tsx`), so it needn't be exported.
- **`AchievementUnlockList`:** exported, for TiltTastic's `src/games/labyrinth/components/PlayCard.tsx`, its only user. Its `UnlockedAchievement` type is the same as the one in `src/hooks/useUnlockToasts.ts`: keep one.
- **In the round hud's TODO.md describes,** released right after the hud version that drops them. The dialogs, the Skia loader and the update toast change this package's imports in that same release.

## Give the GitHub repo a description (Jay, 2026-12-30: yes)

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. It has none, and neither does HexFleet-Engine (a private repo). Use each one's `package.json` description (the `github-repo-audit` skill does this).

## Take `useThemedRootBackground` from `@tastic/core` (Jay, 2026-12-30: yes)

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. `src/RootLayout.tsx` is its only user anywhere.

- Move the hook here with its test and `expo-system-ui` mock, make `expo-system-ui` a peer here (a dev dependency now), and import it from `./` in `RootLayout.tsx`. It has no need to be exported. `@tastic/core` deletes its copy after this is released.

## Code review of the apps (2026-12-24)

This file is new. From the 2026-12-24 review of the eleven released apps: this is the share of it that lands in this package. Each app's TODO.md has its own half under "Code review (2026-12-24)". Found by reading the apps' code and checked against this repo's `src` the same day. Nothing was run on a device. DuelTastic's TODO.md holds the plan for moving pack code into this package, and this section doesn't repeat it.

- **Deleted-profile rule.** Done 2026-12-27, not released (`.claude/CLAUDE.md`, "Deleted profiles are forgotten in every app"). HexFleet has its own roster provider and still keeps a deleted profile's stats.
- **Pack routes.** `src/app/index.tsx`, `profiles.tsx`, `stats.tsx`, `profile/[id].tsx`, `loadout/[game].tsx` and `play/[game].tsx` are identical in AtlasTastic, DuelTastic and PuckTastic once comments are stripped.
- **`PassCover`.** AtlasTastic (`src/shared/turns/PassCover.tsx`) and CardTastic (`src/games/table/PassCover.tsx`) share 27 of their 36 to 39 code lines. It belongs here or in `@tastic/hud`.
- **`seatTheme`.** AtlasTastic keeps a private one (`src/theme.ts:33-40` there), where `createSeatTheme` is exported here. Nothing to change here.
- **SEO.** Done 2026-12-29, not released: `src/seo.tsx` here, with each pack's own copy in `PackDefinition.seo`. All 15 packs had a copy, not three. No game is on it yet: see "Move the games onto the shell's web pages and `useRecordGame`" below.
- **Shared by DuelTastic and PuckTastic.** Match pause plumbing (`useMatchControls` in DuelTastic's `src/shared/match/useMatchFlow.ts:46-78` is the copy to lift), the live play effect (written 11 times in DuelTastic, where one `useLivePlay` would do), and control scheme helpers, guide slice boilerplate and player rankings (those three reported).
- **`toastStackFrame`.** Exported, and used by `RootLayout` (`src/RootLayout.tsx:32`). CardTastic still has its own, with the older placement inside the title band (`src/components/ThemedToaster.tsx:8-37` there). See the decision below.
- **`useFrozenWhileHidden` isn't exported.** `src/hooks/useFrozenWhileHidden.ts` is not in `src/index.ts`, and CardTastic carries a copy. Export it, with the README updated in the same change.
- **`useUnlockToasts`.** In the shell since 2026-12-23. DuelTastic's and PuckTastic's TODO.md record the move, and that `SeatToasters` stays in each app.

### Decided by Jay (2026-12-27)

- **A deleted profile takes its stats and unlocks with it, in every app.** One rule here that the packs share. For a profile deleted in another game, forget it only on an explicit record of the deletion, never because it is missing from the roster: a missing or empty shared roster reads as `[]`, and entries a version can't read are dropped one at a time. Done here and in `@tastic/profile`, not released.
- **CardTastic's toasts move below the header.** It drops its own `toastStackFrame` for the one here.

## Move the games onto the shell's web pages and `useRecordGame` (2026-12-29)

Done in all 15 packs on 2026-12-29, each on hud 0.54.0 and shell 0.47.0. Still to do:

- **Could follow:** AtlasTastic's `BestLine.tsx` and TiltTastic's Labyrinth read `lastSelected[1]` themselves, and DragonHoard's `useRunRecord` records the way `useRecordGame` does.

## Take the packs' own `useKeepAwake` out (2026-12-29)

`PlayRoute` keeps the screen on over every board (`.claude/notes/match.md`, "Keep Awake over every board"), so a pack's own `useKeepAwake` calls do nothing more. Out of 15 packs on 2026-12-29, each on 0.48.0. Still to do, skipped because another session was working in it:

- **SolSeed** (on 0.47.0): `games/solseed/PlayScreen.tsx`

What to keep:

- **`@rific/core` stays in every pack's `dependencies`,** used there or not: it's a peer of this package, and npm installs no peers under `legacy-peer-deps`.
- **TiltTastic's `shared/turn/dev/TurnTest.tsx` keeps its call.** It opens at its own `/turn-test` route, not through `PlayRoute`.
- **A pack's Reanimated stand-in needs `set` on its shared values** where its tests render a loadout: `useControlsShown` (0.48.0) calls it. AlphaTastic's had none and has it now. DragonHoard's and HellFleet's have none, and no test there needs it yet.

HexFleet and FreeRide aren't on the shell and keep their own.
