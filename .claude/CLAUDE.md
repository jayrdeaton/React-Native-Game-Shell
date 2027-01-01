# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# `@tastic/shell`

The app around a pack of React Native games: Home, each game's loadout, the stats screen, Profiles and Settings, the pack's one Redux store, and every provider the games run under, driven by one `PackDefinition`. An app keeps its games, its hero, its `src/pack.ts` and its thin expo-router routes.

On npm since 2026-10-29. It began as the `src/shell/` folder PuckTastic and DuelTastic each carried, and nearly every Tastic game runs on it now (HexFleet doesn't). For how a pack is laid out around it, read "Pack structure" in PuckTastic's `.claude/CLAUDE.md`.

## How these notes work

- **This file is the rules as they stand.** The README documents what each option, hook and component does. The reasons, measurements and history are in `.claude/notes/`, one file per topic, and each section below names its own. Read the one you need before you change that part.
- **Keep it short.** When a rule changes, rewrite it here. Put the story (what Jay said, what was measured, what was tried) in the notes file, dated. Don't add a dated section here for each change.
- **When two notes disagree, the later date wins.** Many old entries say "unreleased": everything up to 0.48.0 is out.
- The index at the end lists every section title this file used to have. Code comments and other repos cite those titles.

## Commands

```bash
npm run lint      # ESLint, with Prettier
npm run fix       # fix lint and format
npm run typecheck # tsc --noEmit
npm test          # Jest (jest-expo)
npm run build     # dist/ through tsup
npm run verify    # lint, test, typecheck and build: what CI and `preversion` run
```

Run `npm run lint` before finishing any task.

## Release

Notes: `notes/package-and-releases.md`.

- Jay releases, with `npm run release:patch`, `release:minor` or `release:major`. Never run `npm version` or edit the version. The `v*` tag starts the shared publish workflow, which publishes to npm.
- **Order:** a package this one needs (hud, profile, split-screen and the rest) is released first. Then raise its dev range and its peer floor here and run `npm install`, so the lockfile has it before this one goes out: the workflow builds the type declarations from the lockfile.
- **Minor or patch:** a new or removed export, option or prop is a minor. A fix every pack should pick up with `npm update` is a patch.
- A change to the public API updates `README.md` in the same change.

### Local development

- Try an unreleased change in an app with yalc: `npm run build && yalc publish` here, then `yalc link @tastic/shell` in the one app. **Never `yalc push`:** it rewrites `package.json` in every project registered in yalc's store. Never a packed tarball or `npm link`.
- **Build before every publish.** An app's Metro reads `src/`, but whatever reads `dist/` would see the last build.
- Test in more than one kind of pack: a plain one (PuckTastic, DuelTastic), one over a `Backdrop` (CardTastic, TiltTastic), one over a `Stage` (AtlasTastic), and AlphaTastic for the table.

## Architecture

Notes: `notes/architecture-and-tests.md`, `notes/pack-options.md`.

| Path | |
| --- | --- |
| `index.ts` | The barrel, the only entry. |
| `types.ts` | `PackDefinition`, `GameDefinition` and all a game hands the shell, with the seat types and helpers. |
| `PackContext.tsx` | `usePack`, `usePackGame`: how the shell reaches the pack without importing it. |
| `RootLayout.tsx` | Every provider in order, the stack and its options, the splash's `screen` gate, the toaster. |
| `components/` | `Providers`, `Theme`, `Fonts`, How to Play (`GuideHost`, `StartGuide`, `GuideCards`), `RulesSheet`, `SettingsDialog`, `PlayersButton` with `SeatRing`, `TableSeats`, `LoadoutSheet`, `MatchChips`, `Staged`, `ToastHeader`, `WindowControlsInsets`, and since 2026-12-30 `PlayerSetupPanel` (a seat's button and its menu, not exported) and `AchievementUnlockList`, both hud's before. |
| `hooks/` | What games and screens read: the active round, seating, seat colors, profiles, the table, back mid-match, unlock toasts, and the window's background (`useThemedRootBackground`, `@tastic/core`'s before 2026-12-30). |
| `redux/` | `createPackStore`, `createShellReducers`, and the shell's slices. |
| `screens/` | Home (`homeLayout.ts` has its geometry), the two loadouts (`LoadoutScreen`, `TableLoadoutScreen`), the routes, stats. |
| `seo.tsx` | The packs' web pages. |
| `homeIntro.tsx` | The app opening. |

- **The layering:** nothing here imports a game or a pack. A game reaches the shell only through the `PackDefinition` an app hands `RootLayout`.
- **Every option is optional.** A pack that doesn't set one builds the same store and draws the same screens as before it existed, and a test says so. Use an option only where packs really differ: what every pack should do is the shell's, with no option to turn it off. Ask Jay before adding one that lets packs look different.
- **Never import hud's main entry.** Only `@tastic/hud/chrome`, `/guide` and `/lobby`: the main one brings in Skia, which AlphaTastic and CardTastic don't have. `hudImports.test.ts` checks it, test mocks included. For the same reason the seat ring is `react-native-svg`.
- **Nothing reads expo-router's themes or the pack as a module loads.** A pack's tests load the barrel with expo-router stood in by its `router` alone (`barrelImport.test.ts`). Only `navigation.ts`, `Theme.tsx` and `useThemedRootBackground.ts` do work on import, and `sideEffects` in `package.json` lists them: one left out is dropped from an app's production bundle.
- **A pack's hooks** (`useScreenOptions`, `useFeedbackSounds`, `useSettingsRules`, `useTable`) are called on every render, through a default for a pack without one. The pack never changes while the app runs.
- **Routes:** `routes.ts` hands expo-router plain `Href`s, so an app with typed routes can type-check this source. The game id comes second in a route, never first, or the web's base path can swallow it.
- **Icons** come from `@expo/vector-icons/MaterialCommunityIcons`, never the package's barrel, which carries every icon font (`iconImports.test.ts`).
- **`GameDefinition.guide` stays required.** A game without cards is a `GuidelessGameDefinition`. `useLoadout` stays a method, so a game for four people keeps a hook typed for its own seats.

### The store

- The shell's keys, then the pack's `reducers`, then each game's. A key two of them share is silently replaced, so never reuse one.
- `lastActiveGame`, `party` and `table` are mounted only in a pack that needs them, so other packs save exactly what they did. `liveplay` is never saved.
- A settings slice merges what's saved over its defaults, so a new default reaches only fresh installs (`edgeGuardDefault`).
- Never change a shipped pack's `keyPrefix` or a key's name: every player would start over.
- `GUEST_PLAYER_ID` (`'guest'`) is where a guest's stats are kept. It isn't `seatPlayerKey`'s `guest:1`, which tells two guests at one table apart.

## Public API

- `src/index.ts` is the one entry. It's served as source under the `react-native` and `browser` conditions (Metro, the web build, an app's `tsc` and Jest) and as `dist/` for the rest. So an app type-checks this source with its own settings.
- What `RootLayout` and the routes mount themselves (`Providers`, `Theme`, `Fonts`, `PlayersButton`, `LoadoutScreen`, the splash gates, the resume) isn't exported.
- A pack-level type that changes shape breaks every pack's `tsc`. Widen with a new type where you can: `PartySeat` stays 1 to 4 and `Seat` 1 and 2, and `TableSeat` was added for 1 to 8.

## Peer Dependencies

- Every package the source imports is a peer, and none is bundled or optional. Each one is a dev dependency too, beside what jest-expo and the lint preset need. The README's table says what each is for.
- A floor goes up only for something the source uses, and the README's table goes up with it. Don't raise one just because a dev range moved.
- Raising a floor to a release with native code means every pack needs a new build to take this one. Say so.
- `.npmrc` sets `legacy-peer-deps`, so npm installs no peers by itself.

## Seats and who plays

Notes: `notes/who-plays.md`, `notes/parties-and-table.md`.

- **Who's playing is one rule:** `useSeating(game)`, read by the loadouts and How to Play. Don't work it out again somewhere else.
- **Seat 2's saved choice is the pack's**, not a game's (`opponent.seatTwo`). `seatTwoFor` reads one a game doesn't offer as the CPU where the game has one, else as the game's first choice. Nothing is written back.
- **A person in seat 2 goes back to the CPU on a cold launch.** The CPU and Solo are kept, and so are seat 2's profile and the party's counts.
- **The Players button** (`PlayersButton`) is the one way to say who plays, in every game: PEOPLE, CPUS and LEVEL in one menu that stays open after every pick. It sits centered under the game's options, and above the seats on the table. There's no opponent button and no Add player.
- **Leaving:** Remove is the last row of a seat's own menu once two or more are seated, player 1's too. The people after them move up a seat, with their profiles and colors.
- **Kinds of game** (`GameDefinition`):
  - `maxPlayers` (3 or 4) is a party. On a touch screen three or four people need a window at least 700pt on its short side (`useRoomForParty`); at a computer any window does. CPUs need no room.
  - `partyCpus`: CPUs are counted, never seated one by one, and always come after the people.
  - `passedAround`: people hand the device round. The loadout stays one person's page for up to four people.
  - `passAndPlay`: the table, one to eight people and no CPUs, on `TableLoadoutScreen`.
  - `peopleNeedTouch`: at a computer the game is one person against the CPU, and the button says why.
  - `sideBySideAtComputer` and `sideBySideWhenWide` must match how the game's own match seats people. Unset, two people sit face to face.
- **Every pack's seat buttons are alike:** P1 and P2 for guests, PLAYER, PLAYER 1 and PLAYER 2 as captions, Guest as the menu row, hud's own menu placement. Don't add a per-pack label or placement without asking Jay.

### Seat colors

- A seat's color is remembered by who sits there: a profile's pick in this pack, the guest's, or the CPU's. A profile's own saved color is only changed on Edit Profile.
- With a pack's `seatTheme`, read colors from `useSeatColors`: the theme no longer holds the raw ones.
- When nobody sits in seat 2 its color moves clear of seat 1's (`clearSecondSeatColor`, `CPU_COLOR_GAP`). It's worked out, never saved. A person's pick is left alone.
- In a pack where any game sets `partyCpus`, every CPU's color is worked out from the people's, in all its games, and there's no Color row for a CPU.
- Seats 5 to 8 take the swatches furthest from the seats before them. Never a gray, since the boards' walls are gray.

## The loadout

Notes: `notes/loadout.md`, and `notes/shared-screen.md` for two or more people.

- **Nothing pops in or out (Jay).** Ready stays exactly as it is while a menu is open. A press on it then only closes the menu. Never hide something to fix an overlap.
- **One person:** the options are a full-width list in a scroll view whose edges fade, with the seat button and Ready fixed under it. **People sharing the screen:** compact dials in the band between them (`LoadoutOptionsProps.compact`).
- **Each player's column sits at their own edge:** their seat button with their controls beside it, then Ready, turned to face them where they're face to face. At a computer everyone is upright.
- **The header** names the game beside Back, everywhere but 2 Player face to face.
- **A match starts once each time everyone is Ready.** A window changing the number of people starts Ready over.
- **A layout change for a new number of people is drawn at once.** Only a window changing shape fades, so `useDualZoneLayout` is handed the window's shape alone.
- **Narrow windows:** `fitSideBySide` brings the halves closer, then cuts labels short. Below about 360pt two seat menus side by side overlap, which Jay accepted. Don't reopen it.
- **A game can** place the seat buttons (`placesSeats`), draw its own start (`drawsReady`), or draw a `backdrop` behind it all. Over a backdrop the options rest on one frosted sheet (`LoadoutSheet`), and Ready is filled with the seat's color. **The sheet is solid on Android** and with Blur off, so there a backdrop can hold the controls back (`controlsShown`) until what it draws is clear of them.

### Menus

- **Each player's menu stays open on its own.** Each seat has a popover host, and the band has its own. With one person there's one host.
- **A press nothing else takes closes the band's menus and the menus of the player whose part it lands in**, nobody else's (`closeForPress`, `pressRegion.ts`). It's claimed by the frame (`loadout-frame`), so a full-width box in the way can't swallow it.
- **The menu opened last is on top** (`useOpenOrder`). A player's menu may cover their half of the band up to its middle, never past it.
- **Android back and the Settings cog close every menu first.**
- **zIndex only orders one parent's children, and Fabric flattens a View that only does layout.** Where a raised group matters, give it `collapsable={false}`. Check stacking on native as well as on the web.
- A new `ConfirmDialog` needs `cancelLabel`, or it has no Cancel button. Only Remove is `destructive`.

### The table (`passAndPlay`)

- One scrolling list: the options, the Players button, the seats, New session. Only Ready stays fixed (with `secondAction` beside it). The seats rest over Ready while it all fits, and every seat's menu opens up.
- With `perPlayer`, a press on a seat that isn't shown only shows it, and a press on the seat shown opens its menu. Opening on the first press was tried and reverted.
- On a small phone the seats can be out of sight below the Players button. Jay said to leave it.
- A seat keeps its id (`p1`, `p2`) when it's dragged, so what it owns goes with it. `p1` is Home's player.
- A pack with its own table (`PackDefinition.useTable`, AlphaTastic) also owns its theme.

## Home

Notes: `notes/home.md`, `notes/launch-and-speed.md`.

- **Tabs** (`homeTabs`) are predicates over the pack's games. On a phone a hidden tab is never `display: 'none'`, because React Native drops its views and a switch then builds them all again: it's at opacity 0, out of the layout, `collapsable={false}`. The web uses `display: 'none'`.
- **The other tabs are built one game at a time**, after Home has been up a moment and only while the list is still.
- **Home's scrollers don't fade.** A mask makes iOS redraw the whole list every frame. The short lists elsewhere keep `FadingScrollView`.
- **Keep rows and tiles memoized:** `onOpen` and `onRules` have to stay the same functions. Previews are held back a frame, and shown through a context.
- **Upright, the trophy and the cog scroll away with the games.** On a wide screen they stay put.
- **A drag never opens a game** (`useTapNotDrag`): Android's scroller doesn't take the finger when everything fits.
- **Sizes, not a transform:** on a big screen Home without previews is drawn bigger (`computeHomeScale`), and a hero has to read `scale` to grow with it. With previews the wide layout is a grid with no card left alone on the last row, except in a pack with tabs.
- The rules button on each game is off unless a pack sets `homeRules`.

### The launch and the resume

- **Four splash gates** (`splashGate.ts`): theme, fonts, profiles, and the first screen drawn. After 10 s (`SPLASH_CEILING_MS`) the splash goes anyway. It isn't 2 s because a resumed game can need about 5 s on a slow phone.
- **The resume pushes** the loadout and then the play screen, so every back is a pop. Never a `Redirect`. Home draws nothing until the game's screen has come in.
- **Only a launch on Home resumes.** One on another screen (a web link to a game's setup) drops it (`useDropResumeOffHome`), so Back from there is Home, not another game.
- **The splash waits for the play screen to mount, never for its transition:** Android draws nothing under a held splash, so the transition wouldn't run.
- The saved game is read once, as the provider mounts. A play screen that unmounts while the app isn't active keeps it, because iOS unmounts everything as it closes the app.
- **On a slow phone, Text is the dear part.** Draw a long page through `Staged`, and give its idle callback no timeout.

## Over a match

Notes: `notes/match.md`, `notes/how-to-play.md`.

- **`MatchChips`:** the top corners, or the side edges at the line between two people face to face. They fade out while `playing`, except at a computer. The game decides what `playing` means, and the shell decides where and when.
- **`useBackBlock(held, onHeld, leave?)`** stops Android's, the browser's and any other back while `held`, and returns `quit`. `held` is a plain boolean read as the screen renders. Its order (mark, `repeat`, then off) matters: turned off sooner, Quit does nothing. Test it under expo-router's real router, never with a stand-in for `usePreventRemove`.
- **How to Play opens over the board** the first time a game starts, for every game that sets `GameGuide.atStart`. The game must hold everything while `useGuideCovering()` is true: that covers the first time, a replay from Settings and the rules sheet. The shell pauses nothing itself.
- `<PlayRoute guide={false} />` opens none, for a Daily Deal whose clock can't stop.
- hud's own `useGuide()` always reads closed under the shell, since hud's `GuideProvider` isn't mounted.
- **Keep Awake is `PlayRoute`'s:** it keeps the screen on over every game's board, and `keepAwake: false` on a game opts it out. A play screen never calls `useKeepAwake` itself, and the call here has no tag on purpose (`notes/match.md`, "Keep Awake over every board").
- **Two fingers never zoom the page over a board** (`hooks/useNoPageZoom.ts`, called by `PlayRoute`), in a phone's browser. Everywhere else they still can.
- **The update toast waits for the board to go** (`boardUp.ts`, set by `PlayRoute`): its tap restarts the app. Never hold it on `activelyPlaying`, which goes false on pause and which half the games don't set.
- **Edge Guard:** iOS follows the live round. Android hides both bars for the whole play screen, since a bar coming and going would resize the board.

## Screens and navigation

Notes: `notes/screens-and-navigation.md`.

- **The app's theme decides the status bar, the root window and the navigation background**, never the phone's appearance. Set the bar through screen options: nothing mounts a `StatusBar`.
- **A replace slides as a back everywhere but onto a play screen** (`REPLACE_AS_BACK`, `REPLACE_AS_FORWARD`).
- **The OS turns the screen and the shell reads the window.** No drawn rotation, and no `rotation` props.
- **iPad windows:** `WindowControlsInsets` lowers the top inset under iPadOS's window controls, on iPad only. Read insets through `useSafeAreaInsets()` and it's handled.
- **Wide windows have no header band** on Stats, Profiles, Edit Profile and Settings, and an iPad held upright is wide. Cap the width on the screen (`maxContentWidth`), not on `ScreenFrame`, or Back leaves the corner.
- **An address that isn't a page** gets `NotFoundScreen`, through each pack's own `src/app/+not-found.tsx` (the shell can't add a route).
- `usePreventRemove`, a `Portal` and `useProfiles` each depend on where they're mounted. Settings draws in a portal outside `ProfilesProvider`, so what's in it reads the store (`useProfileId`).

## Settings, profiles and stats

Notes: `notes/settings.md`, `notes/profiles.md`, `notes/stats.md`.

- **Settings is always a full page**, in every pack and on every screen, with About's links to games.infinitetoken.com. Apps link to the website, never to each other, and never list the other games: App Review has declined packs under 4.3.
- A pack's `useSettingsRules` comes first, then hud's rows, a play screen's `children`, and the pack's `SettingsSections`. A play screen passes no How to Play or Rules opener: the dialog finds them itself. It leaves `showProfile` off too, since leaving a game in play would keep its clock running.
- **A new profile is picked for the seat that went to make it.** The seat rides in the link (`/profiles?seat=1`), not in module state.
- Every app needs its own `src/app/profile/[id].tsx`: expo-router only reads routes in the app.
- **A deleted profile takes its stats and unlocks with it, in every app**, through `onProfileRemoved`. Forget one only on an explicit record of the deletion. A profile that's only missing from the roster keeps its data.
- **Game Center gets the device owner's achievements alone**, or the device's while it has no profiles, in a pack with `gameCenter` on, and only once the shared roster is read (`useGameCenter`): Apple keeps whatever was sent for the wrong person. Never change a `createGameStats` key once its app's achievements are in App Store Connect (`notes/profiles.md`, "Game Center").
- **The stats screen opens on seat 1's profile.** Its game picker groups by Home's tabs.
- **Planned, not started:** a Guest entry in every pack's stats, done here, with `guestStats` gone (`notes/stats.md`, "Guest stats in every game").

## Look, sounds and toasts

Notes: `notes/look-and-stage.md`, `notes/sounds-and-toasts.md`.

- **`Backdrop`** is a dark table under every screen: the root stays dark in every mode, and buttons become pills on the theme's surface. **`Stage`** is a layer only some screens show: the root follows the theme, every screen crossfades, and buttons stay plain. A `Backdrop` wins over a `Stage`.
- `foreground` and `stageDark` decide what's drawn straight on them. `previewColor` changes how a seat's color is drawn everywhere, and never what's saved.
- `createSeatTheme`, `paletteTone`, `surfaces`, `DialogSurface`, `menuSurface`, `dialFace` and `buttons` are how a pack looks like itself. Each is a module-level constant or function.
- **Corner buttons are size 24 and a panel's small ones are smaller.** A pack's own `buttons` tells them apart by that, so keep to it.
- **The app opening** (`HomeIntroProvider`) plays only where the app opens on Home. The splash waits up to a second for its picture, which matters only in a build running an over-the-air update.
- **Every press goes through feedback-press** (`Pressable`, `IconButton`, `SegmentedButtons`), so it follows Sound and Vibrate. A backdrop that closes a menu stays silent.
- The two button sounds are quiet on purpose. Make them with the generator in `~/Developer/Sounds/soft`, never by editing the WAVs. A pack whose feel they don't fit brings its own at the same level.
- **Toasts sit at the top, under the header, one at a time.** A screen whose header runs lower says so with `useToastHeader`. There's no option for the bottom.

## Web pages

Notes: `notes/web-pages.md`.

- Each pack's copy is `PackDefinition.seo`, and its routes export `homeMetadata`, `gameMetadata` or `screenMetadata`. These take `pack`, since `generateMetadata` runs outside React.
- A pack with no `seo` whose route asks for metadata fails its export on purpose.

## Testing

Notes: `notes/architecture-and-tests.md`.

- Jest through `@infinitetoken/jest-config/expo`, with no coverage floor. Tests are in `src/__tests__/`. Helpers go in `src/testUtils/`, since Jest takes every file in `__tests__/` for a suite.
- **Screen tests render the real screen in the real store and pack** (`shellWrapper`, `standInPack`, `standInGame`) and stand in only for what needs a native runtime or another provider. Navigation (`resumeStack`, `backBlock`) runs under expo-router's real in-memory router.
- React Native Testing Library 14 has no `UNSAFE_` queries: to find a component by type, stand it in with a test id.
- `src/__mocks__/` stands in for Reanimated, Worklets, sortables and gestures with no `jest.mock()`. The Reanimated mock has no `useAnimatedReaction`.
- A suite about something else stands `Staged` in with its children, or its frames land outside `act`.
- **A fix's test should fail with the fix taken out.** Check that before calling it covered.
- Jest lays nothing out. Check a layout change on a pack's web build at 375x667, about 480 wide, a wide window and a sideways phone.
- **The browser and React Native differ on** `flex` with an `auto` basis (Yoga reads it as 0, so a segment as wide as its label needs `flex: 0`), stacking, and `display: 'none'`.

## Code Style

The shared `@infinitetoken/eslint-config/react-native` preset and its Prettier config: single quotes, no semicolons, no trailing commas, print width 1000. Comments say why. No em dashes or en dashes anywhere (Jay).

## Open for Jay

Questions the notes left with Jay that `TODO.md` doesn't list. When one is answered, move it to its section.

- **Guest stats, once they're built:** one Guest entry for every guest, or one for each seat (`stats.md`).
- **AlphaTastic's Stats pickers** are white on near white in light mode. The table's pills had the same fault, and a shadow fixed them (`profiles.md`).

## Index of the notes

Every section title this file had before 2026-12-29, by the file in `.claude/notes/` that has it now.

- **`architecture-and-tests.md`:** Architecture; Testing; Code Style; No splash warning in a pack's tests
- **`home.md`:** Home's tabs; Home's row blurbs wrap to three lines; Home grows on a big screen; Home's trophy and cog scroll away with the games; Home's scrollers don't fade; Home builds nothing while it scrolls; Home's grid in the middle of its pane; A drag on Home opens nothing; Home's grid on a wide screen: no lone card, whole corners, even rows
- **`how-to-play.md`:** How to Play over the board; How to Play from Settings, in the loadout and in a match; Home's rules buttons off by default, and a Rules row in Settings
- **`launch-and-speed.md`:** Home's launch and tab switch on a slow phone; A resume showed Home first (0.21.0), and the fix; The stats screen on a slow phone: `Staged`; One icon set, not the whole barrel; A link to one game's setup went back into another
- **`loadout.md`:** The loadout on a felt; The loadout's header, and Ready a game's own; Every seat button names its seat; The options as a list with one person; Ready stays put while a menu is open; CONTINUE and NEW beside each other; A game's backdrop behind its loadout; The sheet follows the options on the web; Ready filled over a game's backdrop; The frosted sheet nearer the middle; The controls held back over a solid sheet
- **`look-and-stage.md`:** A Stage behind the whole stack; A theme from the player's color alone: `createSeatTheme`; A stage dark whatever the theme: `stageDark`; The pack's palette tone: `paletteTone`; The app opening: `HomeIntroProvider` and `HomeIntroPicture`; The pack's own surfaces: `surfaces`; The pack's own dialogs and buttons: `DialogSurface` and `buttons`; The pack's own menus and dials: `menuSurface` and `dialFace`
- **`match.md`:** The chips over a match; Back mid-match; Edge Guard on Android; Edge Guard on by default for a pack that asks; Keep Awake over every board; The update toast waits for the board
- **`pack-options.md`:** What a pack can leave out or add; What CardTastic needs; A pack whose every game opens a loadout
- **`package-and-releases.md`:** Overview as it stood; Commands; Release; Public API; Peer Dependencies; Released as 0.32.0; Local development: a packed tarball, never yalc (in Release)
- **`parties-and-table.md`:** Parties: three and four people; Pass and play: up to eight on one device; One table page for AlphaTastic and AtlasTastic; A game passed around keeps one page; The seats at the bottom on every table; The Players button above the seats; A press on another seat only shows it; One scroll on the table
- **`profiles.md`:** A profile's own Edit Profile screen; A new profile is picked for the seat that went to make it; Profiles and Edit Profile have no header band in the wide layout; Favorite profiles; Deleted profiles are forgotten in every app, a splash limit, and shadows on the table's pills; Game Center: the owner's achievements, and the Owner switch
- **`screens-and-navigation.md`:** The stack follows the app's theme; The OS turns, the shell reads the window; Room for iPadOS's window controls; Every back is a pop
- **`settings.md`:** The game's rules lead its Settings sheet; Settings opens your profile, and a pack's sections on Edit Profile; Settings links to the web, and is a full page: `links`
- **`shared-screen.md`:** 2 Player face to face: each player at their own edge; 2 Player lands at once, and fits a narrow window side by side; A press away closes every menu; Each player's menu stays open on its own; Remove in a seat's menu; Each player's controls beside their seat button; 2 Player in a short or narrow window
- **`sounds-and-toasts.md`:** Quieter button sounds, and every press through feedback-press; Toasts at the top, on every pack; Toasts below the header; Achievement toasts: `useUnlockToasts`
- **`stats.md`:** The stats screen's pickers: captions, and games grouped by Home's tabs; The stats screen has no header band in the wide layout; Guest stats in every game; The pickers are filled with the color as picked
- **`web-pages.md`:** The packs' web pages and `useRecordGame`
- **`who-plays.md`:** Player 1 picks seat 2; A game without a CPU; Profiles in the opponent menu; Seat 2 back to the CPU on a launch; Who plays, without an opponent button; Two people need a touch screen in some games; Every pack's seat buttons alike; A seat 2 nobody sits in moves off seat 1's color
