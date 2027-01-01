# The stack, the status bar, turning, iPad windows, pushes and pops

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs, `ScreenFrame`, the lettering and surface providers and the stats page (`BaseStatsScreen`, now `Page`) named here as hud's are `@rific/dialogs`' since 2026-12-30. `PlayerSetupPanel` and `useThemedRootBackground` are this package's own, the update toast is `@rific/updater/toast`'s and `useIsTouchPrimaryDevice` is `@rific/core`'s.

## Page Not Found, and an upright iPad's pages (2027-01-01, 0.52.0)

Both put to Jay as yes or no after the package round's first passes, and both yes.

- **`NotFoundScreen`** is for a pack's `src/app/+not-found.tsx`, one line in each: a mistyped web address or an old link into the app showed expo-router's "Unmatched Route". AlphaTastic sent such a link Home instead, with no word about it. It carries its own `PageTitle`, so the route needs nothing else, and no metadata: the web build's rewrites serve Home's HTML for an address that isn't a file, so the exported `+not-found.html` is never seen. React logs a hydration mismatch there (error 418) and draws the right page, as it did for expo-router's.
- **Home is `dismissTo('/')`,** so a back from Home doesn't return to the page.
- **Stats and Profiles stop at 640pt on an iPad held upright,** where they ran the full width. `@rific/dialogs` 0.3.0 and `@tastic/profile` 0.40.0 count a window with room for the arrow beside the capped page as wide, so there's nothing to do here: Settings and Edit Profile follow, and an iPad's pages are the same both ways up.
- **Tests:** `notFound.test.tsx`. The widths are tested in the two packages.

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

## Room for iPadOS's window controls (2026-11-12)

Found in CardTastic's iPad check before its App Store submission: when an app runs in a window on iPadOS 26 (resized, tiled beside another app, Slide Over), the system draws the window's controls (close, minimize, tile) over the app's top-left corner, and the regular safe area makes no room for them. Every screen's top-left button sat under them (a game's Home, Home's trophy, the stats screen's and Profiles' Back, a setup screen's Back), and a tap opened the controls instead, so a game's Home couldn't be reached. `components/WindowControlsInsets.tsx`, just inside RootLayout's `SafeAreaProvider`, hands every screen on an iPad the vertically corner-adapted safe area (`useSafeAreaInsets({ cornerAdaptation: 'vertical' })`, react-native-safe-area-context 5.11.0+, UIKit's `safeAreaLayoutRegionWithCornerAdaptation`): the same as the regular one in full screen, and in a window the top lowered below the controls, so the whole app sits under them like under a title bar. Everything below reads it through `useSafeAreaInsets()` (hud's corner buttons and stats header, profile's Profiles header, the pack's own screens), so nothing else changed. Measured on the iPad 13" simulator with a test bundle: full screen top 32 regular and vertical, in portrait and landscape; a 375x667 window top 10 regular, 53 vertical (and left 66 horizontal, the other way round the controls, not used: it would push only the left buttons, and every screen's title row would need it). Not on iPhone: it has no window controls, and its vertical inset is 18 against a regular 0 in landscape (the rounded corners), which would push every landscape screen down. Android and the web pass straight through. **The peer floor of `react-native-safe-area-context` is 5.11.0** (5.10.1 has no corner adaptation; it would ignore the option and fix nothing). Pinned by `windowControlsInsets.test.tsx` (iPad gets the vertical top; iPhone, Android and the web the regular one; the iPad case fails with the platform check switched off). Seen on the iPad 13" simulator with this change copied into CardTastic's `node_modules`, in a resized window: Klondike's Home, Home's trophy, the stats screen's and Profiles' Back and RatSlap's setup Back all below the controls (even when expanded) and each tap working; full screen in both orientations unchanged; an iPhone in portrait and landscape unchanged. Not on a device.

## Every back is a pop (2026-11-21, released in 0.17.1)

Jay saw a back slide the screen in from the right, as if going forward. iOS animates a replace as a push unless the incoming screen's `animationTypeForReplace` is `pop` (react-native-screens' `RNSScreenStack.mm` reads the new top screen's `replaceAnimation`), and Home's cold-launch resume was a `Redirect`, a replace, which left the game alone on the stack. So in CardTastic, after the app reopened into a game, the game's back arrow (`router.dismissTo` its loadout) had to replace the play screen with a new loadout, and the loadout's back (`safeBack`) had to replace that with a new Home: both slid in from the right. Android's back from the resumed game closed the app.
- **The resume pushes** (`HomeScreen`'s `useResume`): the game's loadout, when it has one, then its play screen (or `resumeHref`), on focus, once, both queued in one go so the stack takes them in one update and only the play screen slides in. The stack is then what the player had when they left, so every back is a pop. Home draws nothing while it's still on top (`useMenuShown`), so a launch never shows the menu ahead of the game, then its menu at low priority (`useDeferredValue`) once the game covers it, so the way back finds it mounted.
- **A replace slides as a pop everywhere but onto a play screen** (`RootLayout`'s `REPLACE_AS_BACK` in the stack's `screenOptions`, `REPLACE_AS_FORWARD` in the play screen's own options): what's left of replaces are ways back with nothing beneath (a deep link's back, `safeBack`'s fallback, a `Redirect` out of an unknown game), and the one that opens a play screen (a loadout link to a game with nothing to set up).
- **Unchanged:** Android crossfades over a backdrop and the web doesn't animate a screen change, so neither had a direction to get wrong; Reduce Motion crossfades.
- Tests: `resumeStack.test.tsx` runs the real Home and play route under expo-router's real in-memory router: the resumed stack is `[index, loadout/[game], play/[game]]` (or Home and the play screen for a game with nothing to set up, and `resumeHref`'s screen over the loadout), the game's `dismissTo` and the loadout's `safeBack` pop to the same route keys, and Android's back walks the same way; all five fail with the `Redirect` back. `packRoot.test.tsx`'s `a replace` checks the two options. Seen in CardTastic's web build in headless Chrome over CDP (with this tree yalc-linked): a cold load at `/` after leaving Klondike open landed on `/play/klondike` with the loadout and Home in the DOM beneath, the back arrow went to `/loadout/klondike` and the loadout's back to `/`, each a history pop. Not seen on iOS: no build of it was run.

## Android's back closes Home's and Stats' menus (2027-01-01, released in 0.52.1)

Found in HexFleet's pass: hud's `PressAwayOverlay` hears no back button, so with a menu open back left the page, and on Home the app. The setup pages had their own listener. Home and Stats now have `@rific/core`'s `useBackButton`, active only while the screen is the one shown and its menu is open. It isn't in `PressAwayOverlay` itself: Home stays mounted under every screen it opens, and a menu left open there would swallow the next screen's back. Tests: `homeOptions.test.tsx` and `statsOptions.test.tsx`. Not yet pressed on Android.
