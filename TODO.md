# TODO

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

Done in 14 packs on 2026-12-29, each on hud 0.54.0 and shell 0.47.0. Still to do:

- **HellFleet:** on shell 0.11 and SDK 58.0, so its bump is a job of its own.
- **Could follow:** AtlasTastic's `BestLine.tsx` and TiltTastic's Labyrinth read `lastSelected[1]` themselves, and DragonHoard's `useRunRecord` records the way `useRecordGame` does.

## Take the packs' own `useKeepAwake` out (2026-12-29)

`PlayRoute` keeps the screen on over every board (`.claude/notes/match.md`, "Keep Awake over every board"), so once a pack is on the release that has it, its play screens' own `useKeepAwake` calls do nothing more and can go, with their tests' mocks and `@rific/core` where nothing else uses it. Nothing breaks until then. By app:

- **AlphaTastic:** `games/hangman.tsx`, `games/puzzleGames.tsx`
- **ArcheryDuel:** `games/shared/useDuelScreen.tsx`
- **AtlasTastic:** `PlayScreen.tsx` in `compare`, `find`, `place`, `puzzle` and `shape`
- **CardTastic:** `components/GameChrome.tsx`, and the screens of `crazyeights`, `fourcrowns`, `ginrummy`, `ratslap`, `sixcardgolf`, `speed`, `trash` and `war`
- **DragonHoard:** `games/dragonhoard/PlayScreen.tsx`
- **DuelTastic:** `games/snake/PlayScreen.tsx`, `shared/match/useMatchFlow.ts`
- **HellFleet:** `games/hellfleet/PlayScreen.tsx`
- **KeyTastic:** `shared/TypingGame.tsx`
- **MathTastic:** `games/math/PlayScreen.tsx`
- **PuckTastic:** `PlayScreen.tsx` in `airhockey`, `boxhockey` and `dischockey`, `shared/paddleGame/PlayScreen.tsx`
- **RampantRats:** `shared/components/RatGame.tsx`
- **SolSeed:** `games/solseed/PlayScreen.tsx`
- **SpellTastic:** `games/spell/PlayScreen.tsx`
- **TableTastic:** `shared/match/useHold.tsx`
- **TiltTastic:** `games/labyrinth/PlayScreen.tsx`, `shared/toy/useToyGo.ts` (and `shared/turn/dev/TurnTest.tsx`, a dev screen: check whether it opens through `PlayRoute` first)
- **TurtleMaze:** `shared/components/LevelPlayer.tsx`

HexFleet and FreeRide aren't on the shell and keep their own.
