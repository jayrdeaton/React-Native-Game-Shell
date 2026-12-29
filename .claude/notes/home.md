# Home: tabs, tiles, sizes, scrolling, taps

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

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

## Home's row blurbs wrap to three lines (2026-11-11)

A row's blurb was clamped to two lines, which cut DuelTastic's off with an ellipsis on narrow phones ("Box the other rider i…"): its body text is a monospace, and on a 411dp Android phone or a 375pt iPhone SE a 55-character blurb needs a third line. Found while shooting DuelTastic's Play Store screenshots on the Pixel 9 emulator; the 6.9" iPhone it was shot on first is just wide enough for two. A row now allows `ROW_BLURB_LINES` (3, as a tile already did), so the row grows a line where it needs one. Pinned by `homeScreen.test.tsx` ("a row's blurb"). Checked on DuelTastic's web build with a packed tarball at 375 and 360 wide: every blurb three lines, none clipped.

## Home grows on a big screen (2026-11-30, released in 0.26.0)

Jay, on the 13-inch iPad ("Should the hero and cards be bigger on such a large screen?", then "maybe on large browser windows too"): the column of a pack without previews was a phone's (480pt across) at every size and ended halfway down. `homeLayout.ts`' `computeHomeScale` is how many times a phone's size it's drawn at, from the window alone, a tablet's, a Split View's or a browser's: as big as fits without Home having to scroll where it didn't, at most 82% of the window across and 1.75 times, and 1 on every phone and in a list that already fills the window. Above 1 the column sits in the middle of the window.

- **Sizes, not a transform:** each row's letters, icon, padding and rules button are at their new size, and the hero gets `HeroTitleProps.scale` and draws itself at it, so nothing is a stretched picture. At 1 every style is as it was. A pack's own `titleStyle` size is scaled too. The corner buttons, seat 1's button and the tabs keep their size.
- **A hero that doesn't read `scale`** stays its natural size over the bigger rows. DuelTastic's reads it; PuckTastic's and AlphaTastic's need it when they move onto this release.
- **A pack with previews** (CardTastic) is left alone: its wide layout is for big screens.
- **Checked** in DuelTastic on the iPad 13 simulator both ways up (1.75 and 1.48 or so, hero and trails crisp) and on its web dev server: 1920x1080 and 1280x800 grow and don't scroll, 375x667 is as it was. The web pane was hidden, so the hero's letters weren't seen there. Not checked: a device, an iPad mini, Android. Pinned by `homeLayout.test.ts` (`computeHomeScale`) and `homeScreen.test.tsx` ("a big screen").

## Home's trophy and cog scroll away with the games (2026-12-14, 0.32.2)

Jay, on CardTastic's Home in the iOS Simulator: "Should the settings and achievements buttons scroll or should the header have a background or what". Upright, Home's scroller ran from the screen's top, and the games scrolled under the trophy and the cog at full strength.

- **0.32.1 started the upright scroller 46pt under the safe area**, just under the icons, so a game faded out below them. Seen on the simulator, Jay didn't like it: "the header bar being largely blank in the middle, like CardTastic or the hero get obscured first". He turned down two more ideas: a fade shaped around the two buttons, and the buttons on dark see-through chips over full-height scrolling. His call: "they should just scroll away".
- **0.32.2: upright, the buttons are the last children of the scroller's content** (`corners` in `HomeScreen.tsx`, still absolutely placed at `8 + insets.top`), so they scroll off with the hero. They come last in the content so they paint over the hero and take their own presses without a zIndex. The scroller runs from the screen's top again, as in 0.32.0 (`HOME_SCROLL_TOP` is gone), and the games fade under the status bar with auto-paper's top fade.
- **Wide, they stay put over the frame**, as before: the left pane doesn't scroll, and the cog sits in the grid's right gutter, beside the games.
- **Tests:** `homeOptions.test.tsx`' "Home's scrollers" (its `IconButton` stand-in passes its style on now): upright, both buttons are inside the scroller's content at 8 under a 62pt inset, and the scroller has no top margin, with the hero 56 under the inset. Wide, neither is in the scroller's content.
- **Seen** on the iOS Simulator (CardTastic 1.5.0's Release build with this bundle swapped in): at rest Home is as before; scrolled, the buttons go with the hero and the tiles run to the top edge; the cog opens Settings from inside the list.
- **0.32.1's other changes stay:** `expo-router` ~58.1.0 and `react-native-screens` ~4.31.0 (what Expo 58.1's `bundledNativeModules.json` expects), and `npm update`.

## Home's scrollers don't fade (2026-12-15, released in 0.32.3)

Jay, on CardTastic 1.5.1 from TestFlight: "scrolling seems jittery", on Home. Nothing in 0.32.1 or 0.32.2 changed how Home scrolls (the corner buttons moved into the content; nothing runs per frame), and Home has masked its scrollers since 0.1.1, so this was there in CardTastic 1.3.0 too.

- **The suspect:** both of Home's scrollers were auto-paper's `FadingScrollView`, which fades a list's edges by masking it (`@react-native-masked-view/masked-view`, a `UIView.maskView` on iOS). A mask makes iOS draw everything under it again in an offscreen pass on every frame anything in it changes. Home's list is the whole screen (previews, rows with two box shadows each, the tabs), and in the upright layout the hero's wave runs inside it forever, so that pass ran on every frame at rest as well as while scrolling: at 120Hz the render server has about 8ms a frame. A masked scroll view stuttering on iOS is a well-known gotcha.
- **The change:** both are React Native's `ScrollView` now (`HOME_SCROLLER`, `testID='home-scroller'`), with no fade. The fade's 24pt bands sat inside the status bar's and the home indicator's insets upright, so it barely showed. `useClampOnShrink` passes `scrollEventThrottle: 16` itself, which `FadingScrollView` used to (it needs every offset). Every other `FadingScrollView` (Settings, the loadout's list, menus, Rules) keeps its fade: those lists are short and nothing animates in them.
- **On Jay's phone (otaVersion 26):** later scrolls were smooth, the first still stuttered. Part of that was CardTastic's own (its CLAUDE.md, "Home's jitter"); the other part was the hidden tab being built under the first scroll (next section). The rows' `boxShadow` was ruled out: React Native draws it with a shadow path (`RCTBoxShadow.mm`), no offscreen pass.
- Tests: `homeOptions`' "are plain scroll views with no fade at their edges" (no `FadingScrollView` rendered upright or wide), the scrollers' content padding read from `contentContainerStyle`, and `homeTabs`' clamp found by its test id (without tabs the scroller gets none of the clamp's handlers).

## Home builds nothing while it scrolls (2026-12-15, released in 0.32.4)

Jay, on CardTastic with otaVersion 28: "The first scroll is still laggy, and the hero also, while whatever background thing is happening". The background thing is `useBuiltGames`: from 1.2 s after Home appears, one of the hidden tab's games every 150ms, each mounting its row on the main thread (10 to 20ms each in a Time Profiler trace on the iOS 27 simulator; CardTastic's CLAUDE.md has the numbers). A player who scrolls straight away scrolls through it.

- **The hold:** before each game is built, `useBuiltGames` asks `settling()` how long until the scroller has been still `OTHER_PANES_QUIET_MS` (300), and waits that long instead (`useScrollMotion`: refs, so a scroll event renders nothing). Moving is any scroll event, a finger on the list (`onScrollBeginDrag` to `onScrollEndDrag`) and coasting (its scroll events, then `onMomentumScrollEnd`). A finger held still counts as still after `HELD_STILL_MS` (2000), so a drag whose end never arrives can't hold the tab back for good.
- **Where:** the scroller's events come through `useClampOnShrink`, which now takes the motion and adds `onScrollBeginDrag`, `onScrollEndDrag` and `onMomentumScrollEnd`. Only a pack with tabs gets it, the only one with anything to build. A tab picked sooner is still built at once.
- **Not exported:** `OTHER_PANES_QUIET_MS` is the module's, like the other two, for the tests. No README change: the README says only that the other tabs are built once Home has been up a moment.
- Tests: `homeTabs`' "waits while Home is scrolled, and goes on once the list has been still a while" and "goes on under a finger held still on the list"; both fail with the hold taken out. 489 tests. Not seen on a device.

## Home's grid in the middle of its pane (2026-12-17, released in 0.35.1)

Jay, on AtlasTastic's Home in a wide browser window: "The wide window the games all float to the top...". In the wide layout (a pack with previews) the left pane centers the hero and seat 1's button in the box under the corner buttons' band (`HOME_TOP_BAND`, 56 under the top inset, down to 16 over the bottom one), but the grid's scroller only padded its content 16 at the top and bottom, so AtlasTastic's five tiles in a 1680x1610 window sat at the top beside a hero in the middle.

- **The grid's content** (`wideGridContent`) is at least the pane's height (`flexGrow: 1`) and centers what's in it (`justifyContent: 'center'`), after a spacer (`wideGridBand`, test id `home-grid-band`) that grows to at most 40 (`HOME_TOP_BAND` less `HOME_WIDE_GRID_PADDING`, the grid's 16). The spacer takes the room first, so a grid that fits under the band is centered in the hero's box, on the hero's line; one up to 40 taller slides up into the band, its foot on the bottom padding; and one taller than the pane gets no spacer (it has no basis, so it adds no height) and scrolls from 16pt as before. The tabs, where a pack has them, are in the content with the grid and move with it.
- **Why a capped spacer and not only centering:** centering in the scroller's own padding would put the grid's middle 20pt above the hero's. A grower with a `maxHeight` leaves what it can't take to `justifyContent`, on the web (CSS) and natively (Yoga's `resolveFlexibleLength` keeps the free space left after its two passes, which `justifyMainAxis` then centers). Padding the scroller 56 instead would have started a tall grid 40pt lower on a sideways phone.
- **Nothing else changes:** the upright column (every pack without previews, at every size), the left pane, the corner buttons. No public API change, so nothing for the README.
- Tests: `homeOptions`' "centres a short grid in its pane under the corner buttons, as the hero is, and scrolls a tall one from the top" (the content's style, the spacer's cap and no height of its own, first in the content). Jest doesn't lay anything out, so the positions are from the web.
- **Seen on the web** (a packed build installed with `--no-save` in each app, each app's own copy put back after; sound off): AtlasTastic's five tiles at 1680x1610 at 609 to 1041 beside the hero at 739 to 911 (both centered on 825); at 1280x800 the same (both on 420); at 874x402 its 366pt grid taking the 4pt left (20 to 386). CardTastic's Solitaire tab (eleven tiles) at 1280x800 scrolling from 16pt as before (164pt, its foot 16 over the bottom at the end), and at 1680x1610 its tabs and grid together at 359 to 1291 beside the hero (both on 825). No console errors. Not seen: a device, CardTastic's Two Player tab, a switch between tabs.

## A drag on Home opens nothing (2026-12-22, released in 0.40.1)

Jay, on two things seen on his LG Stylo 6 in AtlasTastic: "can these be fixed?" One was a drag on Home sometimes opening the game under the finger. A Pressable counts any finger that comes up over it and leaves it to the scroller to take the finger away once it scrolls. Android's `ScrollView` never does when all of its content is in view (iOS's bounces, which takes it), and AtlasTastic's five rows fit a tall phone, so a drag begun and ended on one row opened that game.

- **`src/hooks/useTapNotDrag.ts`**, spread onto Home's rows and tiles in place of `onPress`: a press whose finger came up more than 10 points from where it went down (`TAP_SLOP`) does nothing. A keyboard's or a screen reader's press has no place it began and always counts. The press sound and tick still play as the finger goes down, as on every other button.
- Not on the rules buttons, the corner buttons or anything else: a finger sliding a little on a button is still a press there.
- **Tests:** `homeScreen.test.tsx`, "a drag on a game" (a row's and a tile's, a tap that slips a little, a keyboard's), which fail without the limit.

The other, a game's screen flashing back for a moment as it's left, is react-native-screens' on Android, not the shell's: AtlasTastic patches it (its CLAUDE.md, "Leaving a game on Android").

## Home's grid on a wide screen: no lone card, whole corners, even rows (2026-12-27, 0.45.1)

Jay, on AlphaTastic's live site in a wide browser window: "This looks terrible". Part of it was already fixed and not yet live (1.3.0 is on shell 0.32: the grid at the top and the rules buttons, gone in 0.35). What was left, in `homeLayout.ts` and `HomeScreen.tsx`:

- **A lone last card** (`roomierGrid`): four games in three columns left the fourth alone. Where the last row would be one tile, the grid takes fewer columns that leave none, its tiles bigger: as wide as the pane allows, or narrower so every row fits the window's height (then centred in the pane, `gridWidth`). Never by scrolling or with smaller tiles, so seven or ten games keep three columns. Not in a pack with tabs, whose grids share one size of tile (CardTastic's have eleven and nine games).
- **The first column's clipped edge:** the grid's scroller started right at the first tile, and a scroller clips at its own edge, so the tile's rounded corners and shadow were cut off. It starts at the left pane's edge now, and the 16pt between the panes is its content's `paddingLeft`. Nothing moved.
- **Even rows:** a tile grows to the tallest in its row (`flexGrow: 1`), which showed once the tiles were big and one blurb of two wrapped.
- **Tests:** `homeLayout` ("a last tile that would sit alone"), `homeOptions` ("starts the grid clear of its own edge"), `homeScreen` (two by two, not with tabs; as tall as the tallest).
