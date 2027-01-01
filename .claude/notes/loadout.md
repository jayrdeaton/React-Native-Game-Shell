# The loadout with one person: header, options, Ready, the frosted sheet

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs, `ScreenFrame`, the lettering and surface providers and the stats page (`BaseStatsScreen`, now `Page`) named here as hud's are `@rific/dialogs`' since 2026-12-30. `PlayerSetupPanel` and `useThemedRootBackground` are this package's own, the update toast is `@rific/updater/toast`'s and `useIsTouchPrimaryDevice` is `@rific/core`'s.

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

## The loadout's header, and Ready a game's own (2026-11-21)

Jay, on CardTastic's solitaire setup screens: the game's name sat right over the seat button, and READY? at the bottom of a one-person screen with a Daily Deal in between read as disjointed ("Ready" means nothing when nobody else is waiting).

- **The header names the game:** wherever the corner Back and Settings buttons show (everything but 2 Player face to face), `game.title` sits beside Back as the stats screen's title does (hud's `BaseStatsScreen`: `headlineSmall`, bold, the pack's title lettering, centered on the buttons' 52pt row, clear of Settings), and the frame's content starts under that row. `LoadoutOptionsProps.titleShown` tells a game's options, so a game that named itself there (CardTastic's `MatchSetup`) does so only in the face-to-face band.
- **`GameLoadout.drawsReady`:** with one person the shell draws no Ready and hands `options` an `onReady` (player 1 readying up), for a game that starts the round from a control of its own: CardTastic's solitaire games deal from a New Deal or Continue row in a card, like their Daily Deal's (Jay first saw a PLAY pill there, then asked for it to look like the rows around it). Seat 1's column isn't drawn at all once a game places its seat buttons and draws its start (no empty 28pt gap). 2 Player keeps each person's READY?.
- **The resume point survives one play screen replacing another:** CardTastic's new-Daily reminder replaces a regular game's play screen with its Daily's, and the stack keeps the old one drawn until its transition ends, so it unmounts after the new one set the resume point and used to clear it (a relaunch then went to Home). `GameRoute`'s `useResumePoint` counts the play screens up and clears only when the last one goes.
- Tests: `loadoutOptions`' "a game that draws its own start" and "the header: the game's name beside Back", `homeScreen`'s "is kept when a play screen goes while another is up".

## Every seat button names its seat (2026-11-25, released in 0.20.0)

Jay, on PuckTastic's loadout: "Should these have labels too?" about the seat buttons, P1 beside MEDIUM, after the stats screen's pickers got their PLAYER and GAME captions (0.17.0). MEDIUM alone didn't say it was the CPU's difficulty. Each seat button now carries a caption: PLAYER over seat 1's button on Home (`HomeScreen`'s `ProfilePicker`) and in a one-person loadout, PLAYER 1 and PLAYER 2 over the two halves' buttons in 2 Player (`LoadoutScreen`'s `p1Caption` and the p2 panel, through hud's `PlayerSetupPanel` `caption`), and OPPONENT over player 1's opponent button (`OpponentPicker`'s `OptionPicker`, true of CPU, Solo and Player alike, where "CPU" wouldn't be). `ProfilePicker`'s `caption` is new in `@tastic/profile` 0.29.0 and `PlayerSetupPanel`'s in `@tastic/hud` 0.40.0, so the peer floors and dev dependencies move to them: a pack's tsc reads this package's source, which now hands both the prop. Tests: `homeOptions`' "is captioned PLAYER", `loadoutOptions`' "captions each seat button".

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

## Ready stays put while a menu is open (2026-12-07, released in 0.29.1)

Jay, on AtlasTastic's loadout: "Why does the ready button disappear when the profile picker is open? Is that really necessary", then "I don't really like it when UI changes like that, I'd rather it become disabled if anything, but things shouldnt be popping in and out". With one person, player 1's Ready vanished at once (`readyButtonHidden`: opacity 0 with no animation, no presses) while one of player 1's menus was open (any `p1-` id), so the uncovered part of it couldn't be pressed. On a phone the seat menu opens upward from the footer and never covered Ready at all. Jay, after: "It doesnt "fade" out at all. It's abrupt. And I'm frustrated that was made to happen without my approval."

- **Where it came from:** not Jay. It came into this package with 0.1.0 (d310d7e, 2026-10-29), carried over from the games' own loadouts. DuelTastic's CLAUDE.md ("Fleet-wide drift audit round 2", 2026-09-18) records a session adding it to DuelTastic's `lobby.tsx` as a fix for Ready overlapping an open menu, to match BoxHockey's, AirHockey's, Pong's and Snake's own `loadout.tsx`, which already hid it. No record of Jay asking for it, and this file's notes described it as settled. Gone at Jay's request, 2026-12-07. No app keeps a copy of its own: nothing outside this package uses `readyButtonHidden`, and ArcheryDuel's and HexFleet's own loadouts have no Ready (checked 2026-12-07).
- **Jay's rule:** nothing pops in or out, ever. Ready stays exactly as it is while a menu is open; disabled is the most it may change, and only if it has to. A fix for something overlapping it is never to hide it.

- **Now** Ready keeps its look under every menu (`readyPassesThrough`: one person and any menu of `controlsHost` open, the options' Map and Difficulty too) and only stops taking presses (`readyPassThrough`, `pointerEvents: 'none'`). No dimmed look: nothing called for one.
- **A press on it closes the menu**, as a press outside a menu does, and Ready isn't toggled (with one person that would have started the round with the menu open, which a press on it under the options' menus did before). Turning presses off alone wasn't enough: the press landed on the footer, which had no press-away of its own (the frame's sits under it), so neither Ready's spot nor the footer's empty space closed a menu (seen on the web). The footer now has its own `PressAwayOverlay`, as the list has, and seat 1's column is `box-none` with one person (left unset in 2 Player, where an explicit `auto` would become `!important` on the web), so a press on Ready, between the seat buttons and Ready, or beside them reaches it. On the web a `none` element's own rule is `!important`, so Ready stays inert inside the `box-none` column.
- **2 Player** is unchanged: each person's Ready never hid. Nor does hud's `PlayerSetupPanel` hide its own Ready (it raises its picker row over it); only `ReadyButton`'s `style` comment still offers `{ opacity: 0, pointerEvents: 'none' }` as a way to hide it.
- **Tests:** `loadoutOptions.test.tsx`: Ready's style under the seat, opponent, controls and an option's menu is `{ pointerEvents: 'none' }` and nothing once closed; the footer's Dismiss closes a menu with Ready still unready; seat 1's column passes presses on; 2 Player's Ready untouched. The first three fail on 0.29.0. 429 tests.
- **Seen** on AtlasTastic's web dev server (`/loadout/puzzle`, its `node_modules/@tastic/shell/src` with this file copied in), at the pane's size and at 375 x 812: with the seat menu, the Map menu and the Difficulty menu open, READY? stayed at full opacity in the same spot, the element under its middle was the footer's Dismiss, and a press there closed the menu and left the loadout showing READY?; a press on the footer's empty space and between the seat button and Ready closed the seat menu; the seat button still toggled its menu; with nothing open READY? took the press and started the puzzle. No console errors. Not seen: native, 2 Player.

## CONTINUE and NEW beside each other (2026-12-16, released in 0.33.0, needs @tastic/hud 0.47.0)

Jay, of AlphaTastic's setup page, where a started puzzle showed READY? over a red New Puzzle text link: "they should be in line, and it should be continue or new or something like that", then "When nothings started I think it should just be NEW PUZZLE, on it's own, not READY?". So a table's Ready can say what it starts, and a game can put a second way to start beside it.

- **`GameLoadout.readyLabel` and `readyHint`:** Ready's label in place of READY? and its screen reader hint, through hud 0.47.0's `ReadyButton` `label` and `accessibilityHint`. AlphaTastic: NEW PUZZLE playing alone with nothing started, CONTINUE with one started; READY? at a table of two or more, where Ready starts the next player's turn.
- **`GameLoadout.secondAction`:** `{ label, onPress, accessibilityHint?, disabled? }`, a second `ReadyButton` beside Ready in one row (`ready-row`, 12 apart), each in a holder 150 wide (`PAIRED_WIDTH`: two and the gap fit a 375pt phone's 343pt row), each dimmed and inert on its own (`second-action-holder`, as `ready-holder`). Its press closes an open menu first, as Ready's does, and while a menu is open it passes presses through to the footer's press-away as Ready does. Ready alone keeps its own width.
- **`footer` is gone:** only AlphaTastic used it (its New Puzzle text button under Ready), and `secondAction` replaces it; no other pack sets it.
- **Tests:** `tableLoadout.test.tsx`' "says what Ready starts, with a second way to start beside it in the same row", "holds the second pill off, dimmed, on its own" and "keeps READY? alone". 502 tests.

## A game's backdrop behind its loadout (2026-12-18, released in 0.36.0, needs @rific/auto-paper 0.17.0)

Jay, 2026-12-17, for AtlasTastic: "the map behind all of the settings and the header, full screen". `GameLoadout.backdrop` (`(props: LoadoutBackdropProps) => ReactNode`) is drawn by `LoadoutScreen` and `TableLoadoutScreen` as the first thing in the screen's root, absolutely filling it with `pointerEvents='none'`, so the frame with the header, options, seat buttons and Ready draws over it and every touch passes through. It's handed the safe area's `insets`, `headerHeight` (`HEADER_TOP + HEADER_ROW_HEIGHT + insets.top`, how far down the header reaches), `dark` and `covered` (`LoadoutScreen` now keeps `covered` in a variable for the options and the backdrop alike). The pack's `Backdrop` is different: one picture behind every screen (CardTastic's felt), which can't follow a game's options. AtlasTastic draws its map there, framed on the board picked.

- **One frosted sheet** (Jay, 2026-12-18: the pick sat behind the menus, and a blur behind them would have hidden it; "Yes, one sheet" over frosting each button): over a game's backdrop the options rest at the bottom of the list (`listAtBottom`, `justifyContent: 'flex-end'`; on the table the options stop growing too, `optionsAtBottom`, so they and the seats rest together over Ready), and `LoadoutSheet` (`src/components/LoadoutSheet.tsx`) draws one `BlurView` from 12 points above the options (`SHEET_GAP`) to the screen's bottom, its top corners rounded, every touch passing through. `useLoadoutSheet` measures it from the column's height (`loadout-column`, which runs to the screen's bottom) and the options' top in the list (`loadout-options`, `table-options`); a list taller than the screen scrolls on the sheet from its top. The backdrop is handed `sheetHeight`, how far up the sheet reaches, so it frames what matters above it; nothing dims it any more. Only one person's loadout and the table have it; two or more people's halves and quarters draw over the backdrop as before, with `sheetHeight` 0. The list keeps its whole height, so menus still have the room above the options to open into. **Thin frost** (Jay, the same day: "I can't hardly see through the frost"): auto-paper's own frost was a 10px blur under about half an opaque wash, so the sheet passes `intensity={30}` (a 6px blur on web) and `surfaceOpacity={0.15}` (`SHEET_BLUR`, `SHEET_SURFACE`), the map's shapes and colors showing through and the text still reading. It had a faint line along its top for a day; Jay took it off (2026-12-18: "There's no line around the blur dialog"), so the sheet matches the shell's other frosted surfaces. A 20px blur with the same thin wash still read as solid on a pale map, since it leaves only the average color. `surfaceOpacity` is auto-paper's, new and unreleased, so this repo's `@rific/auto-paper` is on yalc too (`file:.yalc/@rific/auto-paper` in `package.json` and the lockfile, out of commits until auto-paper is released, then back to its range).
- **`yalc push` copies without building:** the package's `dist` (its types and `main`) is only rebuilt by `npm run build` (or `verify`), so run that before each push; Metro reads `src` and would pick up a change anyway, `tsc` in the app wouldn't. Tests: `loadoutOptions.test.tsx` and `tableLoadout.test.tsx` ("a game's backdrop"). Not yet released (Jay, 2026-12-18: he may change the shell more first): AtlasTastic runs it through yalc (`yalc publish` here, `yalc push` after each change).

## Ready filled over a game's backdrop (2026-12-22, released in 0.42.0)

Jay, a yellow player in AtlasTastic in light mode: "The ready button should probably follow that too, because its outlined in the loadout and hardly readable as yellow on light mode". Over a game's own backdrop (`GameLoadout.backdrop`) one person's Ready, and the table's (its second action too), is a pill filled with the seat's color, its label white where that reads on it and black where it doesn't (auto-paper's `getColorRoles`, the theme's `onPrimary` rule; `isDarkColor` alone put white on the default orange, 2.2:1): `screens/readyFill.ts` hands hud's `ReadyButton` the color as its `surfaceColor`, with `dark` picking the label, so hud needed no change. AtlasTastic is the only pack with such a backdrop, so no other game's Ready moves. Two people's halves have no sheet and keep the outline, which is how a ready half is told from one that isn't. Tests: `loadoutOptions.test.tsx` and `tableLoadout.test.tsx`, "a game's backdrop". README: `backdrop`.

## The frosted sheet nearer the middle (2026-12-22, released in 0.42.0)

Jay, in AtlasTastic: "Why is dark mode so much easier to see through the blur than light mode?", then "I'd like them to be somewhere in the middle", and "Use 80 and 45" from a set of levels on its own setup screen. `sheetSurface` (`src/components/LoadoutSheet.tsx`) washes the sheet's blur with 0.45 of the theme's surface in dark mode (it was 0.15) and 0.8 in light mode over a dark stage (0.9). A light stage in light mode keeps 0.15; no pack has one. Measured there on the web, small captions against the sheet: dark over the blue globe 5.4:1 (3.5 before), light over black space 5.7:1 (7.3 before), and light at 0.75 5:1 and at 0.6 3.2:1, the whole sheet turning grey, so light mode has little room left. `MatchChips`' buttons are as they were. Test: `loadoutOptions.test.tsx`.

## The controls held back over a solid sheet (2026-12-29, released in 0.48.0)

Jay, on AtlasTastic's Android build: "going back from puzzle blacks for instance out part of the globe for a second". Android has no blur target, so auto-paper's `BlurView` draws the sheet as the theme's solid surface there, near black in dark mode, and it came up over the globe while the globe was still where the game had it, waiting for the screen to be built before it flew up (recorded on an emulator: the lower half of the globe under the sheet for 0.3 seconds, longer on a slow phone). The map itself never drew a gap. On iOS the sheet is frosted and shows the globe through.

- **`LoadoutBackdropProps.controlsShown`**, a shared value the backdrop may set: 0 as the loadout is come back to, and up to 1 as what it draws gets clear of the sheet. It fades `loadout-column` (the sheet, the options, the seats and Ready), not the header. `useControlsShown` (`src/components/LoadoutSheet.tsx`) gives it only where the sheet is solid (Android, or the player's Blur off), so iOS is as it was, and puts it back to 1 if the sheet goes or turns frosted.
- Tests: `loadoutOptions.test.tsx` and `tableLoadout.test.tsx`, "a game's backdrop".

## The sheet follows the options on the web (2026-12-31, for 0.51.1)

AtlasTastic's pass found it: with a second person's seat the options sat above the sheet over the globe, and back at one there was a gap. react-native-web calls `onLayout` from a ResizeObserver, so a view that moves without changing size says nothing, and the sheet's `top` was the options' `layout.y`. A shorter browser window did the same.

- **`useLoadoutSheet`'s `onMoved`** measures the options again, on the web only (a phone tells of every move itself). The column calls it, and so do the seats' block and the footer, which are what can push the options. `holdOptions` is the options' ref, a function so React Compiler's lint doesn't take the hook's whole result for a ref.
- **Something new under the options** needs `onLayout={sheetOn ? sheet.onMoved : undefined}` as well.
- **Tests:** `loadoutSheet` (the hook), `tableLoadout` (who calls it).
