# Themes, the Stage, the app opening, a pack's own dialogs, menus and dials

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs, `ScreenFrame`, the lettering and surface providers and the stats page (`BaseStatsScreen`, now `Page`) named here as hud's are `@rific/dialogs`' since 2026-12-30. `PlayerSetupPanel` and `useThemedRootBackground` are this package's own, the update toast is `@rific/updater/toast`'s and `useIsTouchPrimaryDevice` is `@rific/core`'s.

## A Stage behind the whole stack (2026-12-19, released in 0.37.0)

Jay, in AtlasTastic: "what it would take for it to be one constant component in the background, animating, from the main page, to loadout, to selected regions in loadout, then to gameplay for puzzle, or fading out for games like compare", then "Yes, start there" (the loadout into the games first; Home's globe later). `PackDefinition.Stage` is drawn once behind the stack where a `Backdrop` would be (`RootLayout`'s `AppStack`, inside the pack's `Provider`, so a context of the pack's own can hand it what to show), and a `Backdrop` wins over it. What differs from a `Backdrop`, which is CardTastic's felt under transparent screens with pills:

- **Some screens show it, others cover it.** The stack's `contentStyle` and the navigation theme's background go transparent, as over a `Backdrop`, and the loadouts draw no background of their own (`LoadoutScreen` and `TableLoadoutScreen`'s `bg`), but Home, the stats screen and Profiles keep their own opaque backgrounds and their plain buttons (no pills: `triggerStyle`, `readySurface` and the rest still read `pack.Backdrop` alone). A play screen that shows the stage paints no background; one that doesn't paints its own.
- **The root window and status bar follow the theme** (`darkRoot` is still `!!Backdrop`): the stage is the pack's, not a dark felt.
- **Every screen crossfades, iOS too** (`animation: 'fade'`): iOS's push slides the incoming screen over the one it leaves, and a transparent loadout over an opaque Home would show Home through it.
- **Each screen fades itself out as it's covered and in as it's shown again** (2026-12-19; Jay, in AtlasTastic: "switching from the main menu to the puzzle loadout is jarring, not smooth like it's supposed to be"): react-native-screens' iOS fade (`RNSScreenStackAnimator`'s `animateFadeWithTransitionContext`) only fades the incoming screen in on a push and the outgoing one out on a pop, so Home stayed fully drawn under the transparent loadout for the whole fade and went in one frame when the push ended, and on a pop Home was there at once. Over a Stage, `RootLayout` hands the stack a `screenLayout` (`StageFade`) that wraps every screen in an `Animated.View` faded over 350 ms (`STAGE_FADE_MS`, the stack's own fade), starting at 1 if the screen opens focused, so the two screens really crossfade and the stage comes up between them. On the phones it follows the stack's `transitionStart` (`closing` fades it out), sent from `onWillAppear` and `onWillDisappear` as the native animation starts: faded on `focus` and `blur`, which come as the navigation state changes, Home was all faded in by the time the native pop began 0.3 s later on the simulator, and came back in one frame. `focus` and `blur` still fade it if no transition comes in 1.5 s (`STAGE_FADE_WAIT_MS`), and at once on the web, whose stack sends no `transitionStart`. Recorded on the simulator in AtlasTastic: the push crossfades over about 0.2 s, where Home had gone in a single frame. Tests: `packRoot.test.tsx`' "each screen over it". The shell's Reanimated mock now keeps a shared value as one object across renders, with `get` and `set`, as Reanimated's does.
- **`LoadoutBackdropProps.focused`**, new with it: whether the loadout is the screen in front, its Settings sheet open or not (`covered` is also true under the sheet). AtlasTastic's loadout backdrop goes by it to take the stage while the loadout is in front and hand it on when the game opens.

Tests: `packRoot.test.tsx` ("a pack's Stage"), `loadoutOptions.test.tsx` (the loadout transparent over one, its buttons as they are; the backdrop's props with `focused`), `tableLoadout.test.tsx`. README: `Stage?` and `focused`.
- **`stageBehindHome`** (2026-12-19, Jay's "Yes, phase 2"): with it Home draws no background over the Stage (`HomeScreen`'s `bg`), so AtlasTastic's globe behind its wordmark is the stage's own map on the web; its buttons stay plain (no pills, which read `pack.Backdrop` alone). Unset, or with no Stage, Home covers it as before. Test: `homeOptions.test.tsx`. README: `stageBehindHome?`.
- **`useHomeIntro` on the pack** (2026-12-19, released in 0.37.0, gone since 2026-12-22 for the shell's own opening, "The app opening" below, which holds Home's content back the same way; Jay: AtlasTastic's splash should fade into its globe in the middle of the screen and rise to its place behind the wordmark): a hook on the pack that Home called every render. While it says an intro is playing, Home's own content (the corner buttons' layer, seat 1's button, the tab bar and the games, in both layouts) is drawn at its `content` opacity, takes no presses and is `aria-hidden`; the hero is the pack's and plays the intro itself. Each is wrapped in `IntroHeld`, the corner buttons in a `box-none` layer over the frame: a plain `View` without an intro, and an `Animated.View` (`IntroFaded`) only with one, so a pack without an intro loads no Reanimated on Home (expo-router's test renderer, `resumeStack.test.tsx`, gives an empty Reanimated where its own mock won't load). Tests: `homeOptions.test.tsx` ("Home's own content while the app opening plays").

## A theme from the player's color alone: `createSeatTheme` (2026-12-21, released in 0.38.0, needs @rific/auto-paper 0.18.0)

`createSeatTheme({ color, harmony })` (`src/seatTheme.ts`, exported with its `SeatThemeOptions`) is the `seatTheme` AtlasTastic and KeyTastic each carried in `src/theme.ts`, moved here by Jay's rule that shared code belongs in a package. In a pack played by one person nobody in seat 2 owns a color, so auto-paper works out the second and third from seat 1's.

- **Grays are auto-paper's** (Jay, 2026-12-21: "I really thought this was already part of auto-paper...", then "Move it"): a gray player keeps their color and gets the default color's second and third, through `getTriadicPalette`'s `grayFallback`. `isGrayColor` also replaced `cpuColors.ts`'s own threshold (`MIN_CHROMA`, the same 0.08), which keeps a CPU off the gray swatches.
- **What it doesn't do:** keep the borrowed colors `CPU_COLOR_GAP` clear of the gray (Emerald's third is 0.13 from Brown), or the second and third clear of each other for any color (Violet's and Magenta's are two greens under 0.08 apart). Same as the copies.
- **Its type takes the colors alone**, not `seatTheme`'s `dark` too: both games' tests call theirs with one argument.

Tests: `createSeatTheme.test.ts`. README: the `seatTheme?` row and Hooks and helpers. The games still carry their copies until each takes 0.38.0 (and auto-paper 0.18.0 with it).

## A stage dark whatever the theme: `stageDark` (2026-12-21, released in 0.39.0)

Jay, in AtlasTastic, on its globe in color: "Should it still be on a white background in light mode or should there be space behind it?", then yes to black space, "light and dark mode should just change the color of the drawers, wells, and dialogs" and "the globe should always look the same". `PackDefinition.stageDark` says the `Stage` is dark in light mode too, read through `useStageDark` (`hooks/useStageDark.ts`: false with no Stage, or over a `Backdrop`).

- **White on it:** Home's `fg` (the hero's `color` and the corner buttons, with `stageBehindHome`) and both loadouts' headers. A loadout's options keep the theme's colors (`fgMuted`), as they're on the sheet. The stats screen and Profiles cover the stage and follow the theme.
- **The status bar** is light on Home and the loadouts, as those screens' own options in `RootLayout` (`overStage`; `loadout/[game]` is declared there only for such a pack), the theme's on the rest. A play screen hides it.
- **In light mode the frosted sheet and `MatchChips`' buttons are all but solid** (0.9 of the surface for the sheet's 0.15 and the chips' 0.55): seen on a mock, the sheet over black was dark navy under dark text, and the chips gray under a black icon. The sheet is 0.8 there and 0.45 in dark mode since 2026-12-22 (below).
- `useStageDark` reads the pack through `useOptionalPack`, null outside the shell's root, since games' own tests draw `MatchChips` on its own.

Tests: `matchChips.test.tsx`, `homeOptions.test.tsx`, `loadoutOptions.test.tsx`, `packRoot.test.tsx`. README: `stageDark?`.

## The pack's palette tone: `paletteTone` (2026-12-21, released in 0.39.0)

AtlasTastic's player 1 became orange (Jay, 2026-12-21, in the How Big session: "Yes, orange and blue"), and an orange as text or an icon on white is about 2:1. `PackDefinition.paletteTone` is handed to auto-paper's Provider as How Big hands its own, so a pack can darken a pale color in light mode (How Big's `textShade`, 4.6:1 on the surface). Only the theme's colors change: a pack's map reads the colors as picked. Test: `statusBar.test.tsx`. README: `paletteTone?`.

## The app opening: `HomeIntroProvider` and `HomeIntroPicture` (2026-12-22, released in 0.40.0)

Home's first frames show the splash's picture where the native splash drew it, then it rises to its place as Home fades in. AtlasTastic had it first (its globe), and KeyTastic copied it for its logo ("like in atlastastic", Jay, 2026-12-22), so it moved here by Jay's rule that shared code belongs in a package. `src/homeIntro.tsx`; the README's "The app opening" has the API.

- **What each pack keeps:** its picture, `holdMs` where it differs (KeyTastic's 550 to AtlasTastic's 500), and what fades with `splash` (KeyTastic's splash colors, AtlasTastic's still picture over the live globe). The rise (900 ms) and Home's fade (500 ms, from half way up) were the same in both and aren't options.
- **Home finds it by itself** (`useProvidedHomeIntro`), so a pack mounts only the provider. The pack's own hook for it (`PackDefinition.useHomeIntro`, with the `HomeIntro` type, 0.37.0 to 0.41.0) went on 2026-12-22, on Jay's yes, once AtlasTastic moved onto this and nothing used it: a pack with an opening mounts the provider.
- **`ready`** is for AtlasTastic, whose globe has to have drawn before the picture fades into it. The wait itself (the map drawn, or 4 seconds) stays there.
- **Skipped where the app opens on another screen**, which AtlasTastic did from its Stage and KeyTastic didn't do: `IntroOffHome` in `RootLayout` reads the router's path as the stack first renders. Its own component, so a path changing doesn't render the stack again.
- **The native splash:** `Theme.tsx` sets its 400 ms fade at import, and the picture sets it aside (`fade: false`) only when the opening plays.
- **The native splash waits for the picture** (2026-12-24, released in 0.45.0; Jay, on AtlasTastic with its first over-the-air update: "a flicker between the splash and the switchover"): `HomeIntroPicture`'s `drawn`, an `Image`'s `onLoadEnd`, holds the shell's `screen` gate (`useAwaitIntroPicture` in `RootLayout`'s `useFirstScreenGate`), for a second at most (`PICTURE_WAIT_MS`), and the opening sets off after it. iOS has a picture in the app's own bundle ready as it's mounted, but one from an update sits in expo-updates' folder and React Native loads it in the background (`RCTLocalAssetImageLoader` takes bundle files only), so the splash went first and the screen was black till it came. **So a build never shows it, only a build running an update**: seen on the simulator with a real update and the picture made slow to load (6,300 pixels square), and gone with the same picture in the bundle. KeyTastic's logo is drawn rather than loaded, so it needs no `drawn`.
- **The mock:** `useFrameCallback` records its callbacks and `measure` and `withTiming` are `jest.fn`s, so `homeIntro.test.tsx` runs the measuring frames itself. Nineteen of its rules broken one at a time in a copy, each caught by the tests.

Tests: `homeIntro.test.tsx`, `packRoot.test.tsx` ("the app opening"), `homeOptions.test.tsx` ("Home's intro"). KeyTastic runs on it from a packed tarball (its own checks pass); AtlasTastic still has its own copy, left alone while another session had work in the same files.

## The pack's own surfaces: `surfaces` (2026-12-22, released in 0.41.0)

TiltTastic's screens lie on a wooden table, and Material's lilac white and blue black cards looked pasted onto it (Jay, 2026-12-22: "to better match the wood", then "Build A", cream cards and walnut ones). `PackDefinition.surfaces` is handed to auto-paper's Provider (`surfaces`, 0.19.0), as `paletteTone` is; everything the shell and hud draw on the theme's surface follows. Needs auto-paper 0.19.0 (the dependency and the peer floor). Test: `statusBar.test.tsx`. README: `surfaces?`.

## The pack's own dialogs and buttons: `DialogSurface` and `buttons` (2026-12-23, released in 0.43.0, needs @tastic/hud 0.51.0)

Jay, in TiltTastic: "I wonder if we could change the treatment of the dialogs to suit the wooden and natural esthetic better", then "And the icon buttons too". Two options, and a pack without them draws what it always did:

- **`DialogSurface`** goes to hud's `DialogSurfaceProvider`, mounted with the lettering in `DialogLook` (`RootLayout.tsx`, `DialogTitles` until now), above Theme so it reaches the dialogs in auto-paper's portal host and inside the store so it can read the pack's own `reducers` (TiltTastic's picked wood).
- **`buttons`** are laid over the Paper module `Providers` hands feedback-press, so every wrapper in the shell, hud, @tastic/profile and the pack draws them with no change of its own. They get no hint of where they are but their props: the corner buttons are the ones at size 24 (Home's two, hud's `CornerActionButtons`, the stats and profile screens' back arrows, `MatchChips`), so **a corner button added at another size, or a panel's small one at 24, would look wrong in TiltTastic**.
- The peer floor and dev dependency are hud 0.51.0, since `RootLayout` mounts its `DialogSurfaceProvider`. Tests: `packRoot.test.tsx`, `feedbackSounds.test.tsx`. README: `DialogSurface?`, `buttons?`.

## The pack's own menus and dials: `menuSurface` and `dialFace` (2026-12-23, released in 0.44.0, needs @tastic/hud 0.52.0 and @tastic/profile 0.36.0)

Jay, in TiltTastic, the day after its wooden dialogs: "I think that the popover from hud also needs an update, and the dials for settings, to allow a custom version, would make it look a lot more unified... The current treatment is good for like, my arcade games". Two more options, and a pack without them draws what it always did.

- Both go to hud's providers in `DialogLook` (`RootLayout.tsx`), under `DialogSurfaceProvider`.
- **The Players button's ring is a dial too**: `SeatRing` draws the pack's `Face` with a mark a seat, at the size its chip is (the dials' beside them, 32 on the table), and `PlayersButton` hands `SegmentedPicker` the face's `iconColor`.
- The dev dependencies and peer floors are hud 0.52.0 and @tastic/profile 0.36.0.
- Tests: `packRoot.test.tsx`, `SeatRing.test.tsx`, `PlayersButton.test.tsx`. README: `menuSurface?`, `dialFace?`.
