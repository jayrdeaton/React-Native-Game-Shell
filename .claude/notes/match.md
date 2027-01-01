# Over a match: the chips, back, Edge Guard

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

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

## Keep Awake over every board (2026-12-29, released in 0.48.0)

Every game's play screen called core's `useKeepAwake('game')` itself: 35 calls in 16 apps. AlphaTastic's Word Search, Jumble and Cryptogram never got one, so a phone locked in the middle of a long think with Keep Awake on. Jay: "whouldnt all of alphatastic just use the same keepawake code?", then "I wonder if any games should NOT have keep awake... I cant think of any, so maybe it should be upstream. It'd be nice to have it be optional though, just in case".

- **`PlayRoute` calls it**, for every game the pack has, on for as long as its board is up. Every one of the 16 packs plays only through `PlayRoute`. The player's Keep Awake setting still decides (core's hook reads it).
- **`GameDefinition.keepAwake: false`** opts a game out (Jay, on the name: "Name is OK"). No game does.
- **No tag.** With none, core's hook makes one of its own for each play. A shared `'game'` tag is let go of by whoever leaves first: a board replacing another (CardTastic's Daily Deal over its regular game) is up before the old one goes, and the old one's release took the new one's hold with it. On the web a tag asked for twice also loses the first lock, which then stays held until the page is hidden. So a pack that still has its own `useKeepAwake('game')` beside this one does no harm.
- **Tests:** `keepAwake.test.tsx` (the real route and core's real hook over a stand-in expo-keep-awake: held and let go, the setting off, a game opted out, an id the pack doesn't have, one board replacing another).
- Not checked on a device. The packs' own calls come out as each takes the release (`TODO.md`).

## Two fingers don't zoom the page over a board (2026-12-31, 0.51.2)

Found in PuckTastic's pass of the package round, in a phone's browser: a game's touch layer sets `touch-action: none` over its board, and nothing else on a play page did. So two players pressing Ready together, or two fingers on How to Play, the coin flip or a result card, zoomed the page (to 5x in Chrome), and the board then refused the pinch that would zoom it back out.

- **`useNoPageZoom`** sets `touch-action: pan-x pan-y` on the page's root for as long as a board is up, and puts back what was there. The root, because dialogs are drawn outside the screen that opens them, and a browser goes by what every element above the touch allows. A finger can still scroll a board longer than the window.
- **Only over a board.** Home, setup, Stats and Settings still zoom, for anyone who needs them larger.
- **Counted,** as `boardUp.ts` is, for one board replacing another.
- **Tests:** `noPageZoom.test.tsx`. Checked in PuckTastic's web build in Chrome with touch on (`~/.claude/rounds/tools/pinch.mjs`). Not on a phone's Safari.

## The update toast waits for the board (2026-12-29, unreleased)

Jay: an over-the-air update's Restart/Later dialog was "blocking and annoying if youre in a game". hud 0.55.0 replaces it with a toast, "Update Ready", whose tap restarts the app (hud's `notes/dialogs.md`, "The update prompt is a toast"). A tap that lands on it mid-match would end the match, so hud's `hold` keeps it quiet.

- **`src/boardUp.ts`:** `PlayRoute` counts its board as up for as long as it's mounted (`useBoardShown`), and `components/UpdateToast.tsx` reads it (`useBoardUp`). A store of its own like `settingsPage.ts`, since the toast sits beside the stack. Counted, because CardTastic's Daily Deal is up before the game it replaces goes.
- **Not `liveplay.activelyPlaying`:** AlphaTastic, ArcheryDuel, CardTastic, HellFleet and TableTastic never set it, and it goes false on pause.
- **So a result and a rematch are held too:** someone who plays round after round hears of it when they leave the board. Not taken by then, the update loads on the next fresh launch by itself.
- No game does anything for it. Tests: `updateToast.test.tsx` (the real play route, hud's toast and the toaster, over a stand-in updater).
