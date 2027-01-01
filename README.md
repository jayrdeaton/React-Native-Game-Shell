# @tastic/shell

The app around a pack of React Native games: Home, each game's loadout, the stats screen, Profiles
and Settings, the pack's one Redux store, and every provider the games run under. An app hands it one
`PackDefinition` (its name, its games, its seat colors, its hero) and keeps only its games, its hero
and a handful of thin expo-router routes. Two-seat duels and games for one player alike: a game can
leave out its seat 2 and its loadout, come back on a cold launch, and show a preview on Home, and a
pack for one player at a time (CardTastic, Solitaire renamed) can lay its own table, theme, toaster,
How to Play and stats tabs into the same screens.

The stats screen's player picker is always there, with no profile yet too: Everyone, each profile
(and Guest, with `guestStats`, once one exists), then Manage, which opens the Profiles screen.
A game can take three or four people (`GameDefinition.maxPlayers`): where there's room for them (at a
computer, or in a window at least 700pt on its shortest side) the Players button takes the loadout up to 4,
and three or four each get a quarter of the loadout, two to a side with the far pair turned to
face their end. A game passed round one device (`GameDefinition.passedAround`, 0.32.0+: a card game with hidden
hands and a pass screen) keeps its loadout one person's page for any number of people up to `maxPlayers`, with
CPUs beside them where it sets `partyCpus`: every person's seat button in one row and one Ready, on any screen.
A pack with no such game builds the same store and draws the same screens as before.

A turn-based game can take up to eight, passing one device round (`GameDefinition.passAndPlay`): its
loadout is a table (Jay, 2026-12-10, from AlphaTastic's). The game's name sits beside Back, the Players button
on its own row above the seats (0.32.0+), and each seat is an uncaptioned button saying who sits there (a profile by name,
a guest as Player and its place) in their color. A seat leaves by Remove, the last row of its own menu, or a sideways swipe,
asking first where the game says something goes with it, and held still it can be dragged into a new
place in the turn order. One seat is a game alone; there are no CPU rows. The seats are the shell's
own (`table`), or the pack's (`PackDefinition.useTable`) for a pack that keeps more about each player,
and a game can show one seat's things at a time (`TableLoadout.perPlayer`), standings on the seats and a
New session button. The seats sit at the bottom of the page, right over one Ready, the shell's READY? pill, which
starts the round. The page is one scrolling list (0.32.0+): the game's options, then the Players button and the
seats, resting over Ready while it all fits and scrolling as one once it doesn't, with only Ready fixed.

Every seat button names its seat in a small caption over it (0.20.0+, on `@tastic/profile` 0.29.0 and
`@tastic/hud` 0.40.0), as the stats screen's PLAYER and GAME pickers do: PLAYER over seat 1's button on
Home and in a loadout with one person, and PLAYER 1 to PLAYER 4 over each person's button with more.
A seat button's menu heads its players PLAYERS (`ProfilePicker`'s own heading, 0.29.0+ on
`@tastic/profile` 0.33.0).

Every seat button is the same in every pack (0.32.0+, Jay, 2026-12-13): a guest's reads P1, P2 and on (Player 3
and on at the pass and play table, whose buttons have no caption), its menu's no-profile row reads Guest
(`@tastic/profile` 0.34.0's default), and hud places every seat and picker menu. The pack options that changed them
(`guestLabel`, `nullLabel`, `usePickerAlign` and the `PickerAlign` type) are gone.

Who plays is set in two places (0.32.0+, Jay, 2026-12-11), the same in every game, with no opponent
button and no Add player:
- **The Players button**, built like a seat button (the people glyph in a ring of the theme's tertiary color, PLAYERS
  over "1 + 1 CPU", "2 + 2 CPUs", or just "2" in a game with no CPU), as wide whatever it says, so a pick
  never moves it. On the two-seat loadout it's always centered under the game's options, never in the row of
  people: with one person after the list's last row (player 1's controls included), so the bottom keeps only
  player 1's seat button and Ready; with two or more, on its own line under the game's dials (side by side,
  face to face and with three or four people), so the players' row keeps its full width. At the pass and play table it's on
  its own row above the seats, centered, never dragged (0.32.0+; it was after the last seat), so every setup page
  reads the options, the Players button, the seat buttons, then Ready. Its menu is one page (`@tastic/profile`'s
  `SegmentedPicker`), each row of plain choices with only the picked one filled: PEOPLE over 1 to the game's
  most (`maxPlayers`, or 2 in a game a person can join), the counts the window can't take faded and off with
  why under them ("3 or 4 need a bigger screen", one line at the menu's 240pt; in a game whose people need a touch
  screen, `peopleNeedTouch`, at a computer 2 and up are off and "2 need a touch screen"); then, in a game with a CPU, CPUS over None (where
  the game has a solo mode, or with two or more people) up to the seats left, left out where it could only
  ever be one number, and LEVEL over the game's `cpuDifficulty`, each read plainly (a saved value of `easy`,
  `normal` or `medium`, and `hard` reads Easy, Medium and Hard) with the game's own name beside it where it
  says more ("Easy", "Garter") and its own icon, or a CPU's (`robot-outline`) where it has none, dimmed and off at None. Every pick leaves the menu open, a new count of people
  too, so 1 person then 3 CPUs is one visit: the seats lay out again around the button (a second person on
  a phone turns the page face to face, and at the table it moves along the seats) and the menu goes with it,
  placed again where it lands once the page has settled. More people are guests added at the end; fewer drop
  the last seats, and at the table a seat the game says loses something asks first, as its Remove
  does, the menu closing for the question. A press away, Android back and Settings close it, on either
  page. Its chip says the same at a glance. While CPUs play its glyph is their level's own icon from the
  game's options (Snake's happy, neutral or devil face), and a screen reader hears the level after the count
  ("PLAYERS, 1 + 2 CPUS, Medium"); with none, or a level with no icon, it's the people glyph. The ring around
  it shows how full the game is: one segment per seat the game takes (its most people, or its most people
  and CPUs together: Snake's four), all the same length and gap, in fixed places from 12 o'clock clockwise.
  Every seat taken, person or CPU, is solid in the button's color, filling from the first; the rest are a
  faint thin track. So Snake's "1 + 2 CPUs" is three solid and one faint, like "3". A new count only fills
  or empties segments, none moves, and a pick in the open menu updates the ring and glyph at once. The
  button keeps its width. The glyph is in the text color, white on dark and ink on light, as the dials'
  glyphs are; only the ring carries color (0.32.0+). On the two-seat loadout the chip, ring and glyph are the
  game's dials' size, read from `@tastic/hud`'s `DIAL_SIZE`, `DIAL_ICON_SIZE` and its arcs' widths (0.45.0+),
  with round ends spaced as the dials' dashes (`DIAL_DASH_GAP`), 55 across as they are, so the button reads as
  one of them, its pill growing to hold it, and PLAYERS sits as far from the ring as a list row's label from
  its dial (`DIAL_LABEL_GAP`, less how far a dial's gauge reaches past it); at the table it keeps the seat
  pills' height and its thin ring, round-ended too, with the same room past the ring.
  At the table, a seat the menu drops goes at once rather than shrinking away, which drew it over the
  menu. There's no button in a game for
  one, or where nothing in it could change. The game's options are only its own, so Randomize and Reset
  don't reach who plays.
- **Remove**, the last row of every person's seat menu, player 1's included, once two or more are
  seated, in the danger red and named "Remove Player 2" (or the profile's name) for a screen reader. It
  was an x on each seat's corner until 0.32.0: with the Players button setting the count, an x on every
  seat was mostly clutter, and the menu row still removes one seat in the middle. The people after them move up a seat, each with their profile and guest color, so player 1
  leaving makes player 2 player 1 (the seat Home and Settings' Profile row show). The last but one leaving
  leaves the one left against the CPU, or alone in a game without one. Player 2 picks their own profile from
  their own seat button. At the table a seat can also be swiped away.
- **Each player keeps their own menu open** while the others pick, and the menus in the band between them
  (the game's options and the Players button) are nobody's: opening one never closes another's (0.32.0+, with
  `@tastic/hud` 0.45.0+, whose menu box keeps a press on its own padding). A press away from them closes the
  band's menus wherever it lands, another player's half included, and the menus of the player whose part of
  the screen it lands in, nobody else's. A screen reader's Dismiss closes them all. A press on another control
  still works that control: a seat button or an option opens its own menu. Where two menus overlap, the one
  opened last draws on top, and a player with nothing open stays under the band's menu (on the web; natively
  a half side by side, or a quarter, goes up with its neighbor's open menu).

A game for two (no `partyCpus`) has no CPU color to pick any more: it keeps the one last picked, moved
off player 1's where they'd clash. Since 0.36.0, a seat 2 nobody sits in (the CPU, or nobody in a
game played alone) also moves off a color too near player 1's (Sky beside Blue, Orange beside Red), to the
pack's seat color furthest from theirs, so the theme's primary and secondary always read as two colors.

In 2 Player side by side (0.32.0+) the halves come closer than split-screen's 180pt, down to 24, where
player 1's seat button wouldn't otherwise fit (a narrow window), and out from the loadout's padding to 4pt
from the window's edges where that's what fits; only past that is the seat button's label cut short. The
halves are level at their feet, so the two Readys line up.

Built from the shell PuckTastic and DuelTastic each carried in `src/shell/` (made identical on
2026-10-28), so the packs and the next ones (CardTastic) share one copy. Part of the `@tastic`
package ecosystem, on [`@tastic/hud`](https://github.com/jayrdeaton/react-native-hud),
[`@tastic/profile`](https://github.com/jayrdeaton/react-native-game-profile) and
[`@tastic/core`](https://github.com/jayrdeaton/react-native-game-core).

## What's in here

- **`RootLayout`**: the root of the app (gesture root, safe area, fonts, Redux and its persist gate,
  the theme, profiles, every game's own provider, the splash gates,
  toasts, How to Play, the OTA update toast) around expo-router's stack. An update downloads quietly, then
  a toast says "Update Ready" and a tap restarts into it; while a game's board is up (`PlayRoute`) it says
  nothing, and waits until the player leaves. The stack follows the app's
  own theme, not the phone's light or dark appearance: the status bar's text, the root window and the
  navigation theme's background (what shows in a sliding screen's corners during a push or pop).
- **Screens** for the routes: `HomeScreen` (the pack's hero, seat 1's button, a row per game, or a
  grid of preview tiles on a wide screen, split into tabs where the pack has them), `LoadoutRoute` and `PlayRoute` (`loadout/[game]`,
  `play/[game]`), `ProfilesRoute`, `EditProfileRoute` (`profile/[id]`, one profile's Edit Profile
  screen, which Profiles pushes with the profile's id or `new`; a profile made there is picked for the seat whose Manage opened Profiles), `StatsScreen`, and
  `NotFoundScreen` (`+not-found`, 0.52.0+), which says there's nothing at the address and has a Home button. Without that
  route expo-router shows a plain page of its own.
- **On a phone's browser**, two fingers don't zoom the page while a game's board is up (`PlayRoute`), dialogs and
  cards over it included: with two players they're two people pressing. Every other page still zooms.
- **The web pages** those routes export: `homeMetadata`, `gameMetadata` and `screenMetadata` for each route's
  `generateMetadata`, and `PageTitle` and `GamePageTitle` for the tab (see [The web pages](#the-web-pages-seo-0470)).
- **The store**: `createPackStore(pack, { keyPrefix, migrate, blacklist, serializableIgnoredPaths,
  middleware })` builds one persisted store from the shell's keys (theme, haptics, sound, Keep Awake,
  profiles, seat selection, seat colors, app settings, seat 2, the never-saved `liveplay`, `party` in a
  pack with a game that sets `maxPlayers`, and
  `lastActiveGame` in a pack with a resumable game), the pack's own `reducers` and every game's own
  `reducers`. Each of the shell's keys exports its reducer, actions and defaults, and
  `createShellReducers` builds them all (see [The store's keys](#the-stores-keys)).
- **What a game builds on**: `createPlayerSettings` and `seatPlayerKey` (its settings and controls,
  kept per player), `createGameStats` (its stats and achievements), `createGameGuideSlice` (which
  version of its How to Play a player has seen), `onProfileRemoved` (forget a deleted profile),
  `usePack` and `usePackGame`, `useActiveRound`, `useProfiles`, `useSeatColors`, `useOpponent`,
  `useAppSettings`, `useGameGuide`, `useGuideCovering`, `useAtComputer`, `roundModeFor`, `humanSeatsFor`, `seatTwoFor`, `seatTwoChoices`,
  `useParty`, `useSeating`, `useRoomForParty`, `usePartySeatColors`, `partySeatsFor`, `colorDistance`, `createSeatTheme`,
  `useUnlockToasts` (a toast per achievement unlocked), `AchievementUnlockList` (the same unlocks as rows on a game's own result card), `useProfileId` and `useRecordGame` (who's playing a game for one person, and recording it), `useGameCenter` (a pack's own stats in Game Center), `HomeIntroProvider`, `HomeIntroPicture` and `useHomeIntro` (the app opening on the splash's picture),
  `MatchChips`, `SettingsDialog`, `safeBack`, `useBackBlock` (Android's and the browser's back
  mid-match open Quit Match?), `Staged` (a long page a few parts at a time) and `imageGameIcon` (see [Hooks and helpers](#hooks-and-helpers)).

## Install

```bash
npm install @tastic/shell
```

The shell is an Expo Router app's own code, so it needs every peer below in the app's `dependencies`.

## Use

`src/pack.ts` describes the pack and builds its store:

```ts
import { createPackStore, type GameDefinition, type PackDefinition } from '@tastic/shell'

export const games: readonly GameDefinition[] = [lightCycles, turf, tag, snake]

export const pack: PackDefinition = {
  name: 'DuelTastic',
  wordmark: ['Duel', 'Tastic'],
  colorCaption: 'DuelTastic only',
  games,
  seatColors: { 1: '#2196f3', 2: '#f44336' },
  partySeatColors: { 3: '#4caf50', 4: '#fdd835' }, // used only if a game opts into party mode
  appearance: 'dark',
  HeroTitle,
  fonts: HERO_FONTS,
  fontFamily: MONO_FONT,
  otaVersion: release.otaVersion
}

// Never change the prefix or a key once the pack ships: every player would start over.
export const { store, persistor } = createPackStore(pack, { keyPrefix: 'dueltastic:' })
```

and `src/app/` holds eight thin routes:

```tsx
// _layout.tsx
export default function Layout() {
  return <RootLayout pack={pack} store={store} persistor={persistor} />
}

// index.tsx, profiles.tsx, profile/[id].tsx, stats.tsx
export default HomeScreen // ProfilesRoute, EditProfileRoute, StatsScreen

// +not-found.tsx: an address that isn't a page
export { NotFoundScreen as default } from '@tastic/shell'

// loadout/[game].tsx and play/[game].tsx (PlayRoute): the web build is a static export
export function generateStaticParams() {
  return games.map((g) => ({ game: g.id }))
}
export default LoadoutRoute
```

For the web build, each route also exports its page's metadata: see [The web pages](#the-web-pages-seo-0470).

The game id comes second in a route, never first: expo-router strips the web build's base path off
the front of an in-app link, so a route starting with a game id equal to the base path
(`boxhockey/loadout` under `/boxhockey`) would lose that segment.

### `PackDefinition`

| Field | |
| --- | --- |
| `name`, `wordmark`, `colorCaption` | The pack's name, Home's two-line wordmark, and the caption under a seat's Color row while a profile is in it ("DuelTastic only"). |
| `games` | Every `GameDefinition`, in Home's order. |
| `seatColors` | Player 1's and player 2's default colors: the theme's primary and secondary, and a fresh install's guest and CPU colors. In a pack with `partyCpus`, the colors its CPUs take come from these and `partySeatColors`. |
| `partySeatColors?` | Seats 3's and 4's starting colors (`{ 3, 4 }`), for a pack with a game that sets `maxPlayers`, and ignored in any other. Defaults to green and yellow (`DEFAULT_PARTY_SEAT_COLORS`). The theme stays seats 1's and 2's. A `passAndPlay` game's seats 5 to 8 start on colors worked out from these four. |
| `appearance?` | The theme's appearance on a fresh install (`'system'` when unset). |
| `HeroTitle` | Home's wordmark, drawn by the pack (`HeroTitleProps`: `words`, `color`, `p1Color`, `p2Color`, `active`, false while Home is covered or the app is in the background, and `fit`, the box it has beside the preview grid on a wide screen, undefined at its own size, and `scale`, how many times that size to draw it: more than 1 where a big screen has room for all of Home to be bigger, in a pack without previews). |
| `fonts?` | Fonts the pack's own art needs, loaded behind the splash screen beside the icon font. |
| `fontFamily?` | The typeface on every Paper text variant, and on every toast (`@rific/toaster` 0.14.0+ takes the theme's font). Unset is Paper's own. |
| `titleStyle?` | The lettering of the pack's titles alone (a title font, AlphaTastic's), laid over each title's own type: Home's game cards, each loadout's header, the stats screen's title and game headings, every dialog's title (the shell mounts `@rific/dialogs`' `DialogHeaderStyleProvider` in the standard tone, so the big icon and accent color stay), each How to Play card's title (`@tastic/hud` 0.38.0+) and the Profiles and Edit Profile titles (`@tastic/profile` 0.27.0+). |
| `labelStyle?` | The lettering of the pack's small labels alone, laid over each one's own type: the stats screen's and Home's tabs, the stats screen's section headings (the Achievements tab's too, `@tastic/hud` 0.38.0+), the Settings sheet's sections, every `@tastic/profile` picker pill, a loadout's READY? (`@tastic/hud` 0.38.0+) and Edit Profile's headings (`@tastic/profile` 0.28.0+). The shell mounts `@rific/dialogs`' `LetteringProvider` with it and `titleStyle`. |
| `otaVersion` | The version label in Settings. |
| `seo?` | (0.47.0+) What its web pages say in search results, link previews and the browser's tab (`PackSeo`). See [The web pages](#the-web-pages-seo-0470). |
| `useSettingsRules?` | A hook returning what goes first in every Settings dialog, above the shell's rows: the rules of the game it's opened in. Null where there's nothing (Home). |
| `SettingsSections?` | The pack's own Settings sections, in every Settings dialog, under the shell's rows and any a play screen adds. Settings is a full page in every pack (0.47.0+), and the status bar follows it while it's up, over a `Backdrop` or a dark `Stage` too. A test that closes Settings presses its Back, not Done. |
| `links?` | (0.47.0+) The web pages Settings' ABOUT section opens, `@rific/dialogs/settings`' `SettingsLinks` (`moreGames`, `support`, `privacy`). Unset is the games hub's (games.infinitetoken.com, its support page and its privacy policy), which every Tastic game shares. A pack's own replace all three, and one left out has no row. |
| `reducers?` | The pack's own store keys (what `SettingsSections` saves), beside the shell's and the games'. Never a key either already mounts. |
| `StatsSections?` | A section across the pack's games (a calendar of play), first on the stats screen's Stats tab, handed its two filters (`PackStatsSectionsProps`: `profileId`, null for Everyone; `gameId`, the one game picked, else null; and `gameIds`, the games picked: null for All Games, a Home tab's games, or `[gameId]`). |
| `AchievementSections?` | The same on the Achievements tab, above each game's own list, for achievements of the pack's rather than a game's. Not drawn in a pack with one `AchievementList`. |

For a pack for one player at a time (CardTastic, from Solitaire), each optional and off when unset, so
PuckTastic and DuelTastic draw what they always did:

| Field | |
| --- | --- |
| `Backdrop?` | A table drawn once behind the whole stack (Solitaire's felt). The stack's two layers go transparent (the screens' `contentStyle` and the navigation theme's `colors.background`, which React Navigation paints around every screen), the root window stays dark so light mode doesn't flash white on a push, Android's push and pop crossfade (its default holds the outgoing screen opaque), and Home, each loadout, the stats screen and Profiles draw transparent, with their buttons and tabs on the theme's surface (a loadout's Ready buttons too, filled with the seat's color once ready). |
| `Stage?` | (0.37.0+) A layer drawn once behind the whole stack that some screens show and others cover (AtlasTastic's one map, which a game's setup screen frames and its game goes on drawing on). As over a `Backdrop`, the stack's two layers go transparent, and each loadout draws no background of its own; but Home, the stats screen and Profiles keep their own backgrounds and look (no pills), covering it, the root window and status bar follow the theme, and every screen crossfades on every platform, iOS too, since a push would show the screen it leaves through a transparent one. Each screen also fades itself out as another covers it and back in as it's shown again, in step with the stack's fade, since iOS's fade only fades the screen coming in: the screen left stayed drawn under it and went in one frame. A play screen that shows it paints no background of its own. A `Backdrop` wins over it. |
| `stageBehindHome?` | (0.37.0+) With a `Stage` only: Home draws no background of its own, so the stage shows through it (AtlasTastic's globe behind its wordmark, on the web). Its hero, corner buttons and seat 1's button are drawn as they are, with no pills. Unset, Home covers the stage. |
| `stageDark?` | (0.39.0+) With a `Stage` only: the stage is dark whatever the theme (AtlasTastic's globe in space, the same in light mode). Home (with `stageBehindHome`) and every loadout then draw what's straight on it in white: the hero's `color`, the corner buttons, the header and the status bar. In light mode a loadout's sheet and `MatchChips`' buttons are all but solid, so the dark behind them doesn't show through under their dark text. The stats screen and Profiles, which cover the stage, follow the theme, and `foreground` wins over the white. |
| `paletteTone?` | (0.39.0+) How the theme draws each of its three colors, handed to auto-paper's Provider (`paletteTone`, a module-level function). How Big's and AtlasTastic's darken a pale color in light mode so it reads as text and icons on the surface. Unset, the colors are drawn as picked. A pack that draws a player's color on a map of its own reads it untoned there. |
| `surfaces?` | (0.41.0+) The pack's own surface colors, `{ light?, dark? }`, each a `surface`, an `onSurface` and an `onSurfaceVariant`, handed to auto-paper's Provider (`surfaces`, 0.19.0+, a module-level constant): Home's game cards, every dialog, sheet, menu and pill, and the text on them. For a pack whose `Backdrop` has a strong color of its own. What's drawn straight on the background is `foreground`. Unset is Material's near white and near black. |
| `DialogSurface?` | (0.43.0+) What every dialog and card is made of, in place of the theme's plain surface: a component (`DialogSurfaceProps`: `radius`, the card's corner radius) handed to `@rific/dialogs`' `DialogSurfaceProvider`, drawn behind what's on Settings, every confirmation, How to Play and the pack's own `OverlayCard`s. It takes no touches and changes no layout, so a frame goes in the 24pt a card keeps clear round its edge, and it should paint the whole card, which doesn't blur under it. It's inside the store. Unset is the theme's surface. |
| `menuSurface?` | (0.44.0+) What every popover menu is made of (the options' dials', the seat buttons', the Players button's and the stats screen's pickers'), in place of black or white with a border: hud's `MenuSurface`, a module-level constant handed to its `MenuSurfaceProvider`. `Surface` draws the box behind the rows, `edgeWidth` (5 at most) keeps them clear of its edge, `fontFamily?` replaces the menus' monospace, and `light` and `dark` are the colors that read on it. Drawn inside the store. Unset is hud's own. |
| `dialFace?` | (0.44.0+) What the options' dials are, in place of the gauge ring round a bare icon: hud's `DialFace`, a module-level constant handed to its `DialFaceProvider`. `Face` draws a mark per option with the picked ones lit, under an icon in `iconColor?`, on a dial, at the front of a list row, and round the Players button's glyph, a mark a seat. Unset is hud's ring. |
| `buttons?` | (0.43.0+) The pack's own `Button` and `IconButton` in place of Paper's, either or both, a module-level constant: every button in the shell, hud, the profile screens and the pack's games is drawn with them, keeping its sounds and haptics, since all of them draw through `@rific/feedback-press`. They're given Paper's props. A screen's corner buttons (back, Settings, the trophy, `MatchChips`) have a `size` of 24, and the small ones among a panel's rows less, so an `IconButton` can treat them differently. |
| `foreground?` | The color of what those screens draw straight on the background (the hero, the corner buttons, headers), and at half strength a loadout's muted options. Unset is black or white with the theme. |
| `Provider?` | Mounted once around How to Play and the stack, inside the store, the theme, profiles and every game's `Provider` (one stats context across the pack's games). |
| `useScreenOptions?` | A hook returning stack screen options (`StackScreenOptions`), merged after the shell's own (a status bar style of the pack's own, Reduce Motion's crossfade). The shell's already follow the app's theme, and stay dark over a `Backdrop`. They also slide a replaced screen in as a pop (`animationTypeForReplace: 'pop'`) on every screen but a play screen, since a replace there is a way back with nothing beneath to pop to (`safeBack`'s fallback to Home, a `dismissTo` whose screen isn't on the stack). |
| `useFeedbackSounds?` | A hook returning the two sounds every button plays (`FeedbackSounds`: `selection`, `notification`), in place of the shell's two wavs. The shell's own make no players while Sound is off; a pack's pools can do the same with `useAudioPool`'s `enabled`, read from the store (`state.sound.enabled`), since the hook runs above feedback-press's provider. |
| `Toaster?` | The pack's own toaster, drawn in a frame over the whole app (inside the safe area) in place of the shell's (see [Toasts at the top](#toasts-at-the-top)). The toast provider is given no Paper, so nothing portals it out of the frame: hand `@rific/toaster`'s `Toaster` a `theme`, an `Icon` and `levelIcons`, or its toasts have none. `toastStackFrame` with `useToastHeaderBottom()` lays its stack where the shell's own sit. |
| `edgeGuard?` | `false` leaves Edge Guard out of Settings (no edge controls, no Edge Guard plugin), and out of the play screens' options on Android. |
| `edgeGuardDefault?` | `true` starts Edge Guard on in a fresh install, for a pack whose games are played right at the screen's edges, where one stray edge swipe leaves a match. Off when absent, and ignored with `edgeGuard: false`. The player can still turn it off in Settings, and a saved setting stays as it was. |
| `seatTheme?` | `(colors, dark) => ({ color, harmony })`: the theme the seats' colors make (a muted seed from seat 1's color), applied whenever they or dark mode change and as a fresh install's theme, in place of a triad of the raw colors. With it, `useSeatColors` reads each seat's color from where it's remembered (`seatColors`) rather than from the theme. `createSeatTheme` makes the usual one for a pack played by one person (see [Hooks and helpers](#hooks-and-helpers)). |
| `previewColor?` | `(hex, dark) => string`: how every profile color is drawn (the seat buttons and their swatches on Home and in the loadouts, a loadout's Ready button and seat controls, each `ProfileChip`), mounted as `@tastic/profile`'s `ProfileColorProvider`. Saved colors stay as picked. |
| `guide?` | The pack's own How to Play (`PackGuide`: `version`, `selectVersionSeen`, `markSeen`, `getSteps({ touch })`), for cards that teach every game with none of its own at once: shown over the board the first time any of those games is started (0.23.0; on Home's first launch before), and replayed from Home's Settings. Each of those games' play screens holds while `useGuideCovering()` is true (see [How to Play](#how-to-play)). Its seen version is a key of the pack's own. |
| `HowToPlay?` | The dialog every set of How to Play cards is drawn in (hud's `HowToPlayDialogProps`), in place of hud's `HowToPlayDialog`: a pack's own around it, such as a theme that keeps its titles readable (0.23.0). |
| `guestStats?` | The stats screen keeps a guest's stats under `GUEST_PLAYER_ID` (`'guest'`): a Guest entry between Everyone and the profiles once a profile exists, which the screen opens on while a guest is in seat 1. Without it a guest in seat 1 opens it on Everyone, where guests count. In every pack the screen opens on seat 1's profile (0.32.0+; with `guestStats` only until then). |
| `useTable?` | A hook returning the pass and play table (`TableSource`) for a pack that keeps more about each player than a profile and a color (AlphaTastic: each player's own art, packs and stats, and its sessions' standings). Its seats (`TableSeatEntry`: `id`, `profileId`, `color`) in turn order, the one shown (`focusedId`, with `TableLoadout.perPlayer`), and `add`, `remove(id)`, `reorder(ids)`, `focus(id)`, `seatProfile(id, profileId)` and `setColor(id, color)`, with an optional `wrapSeat(id, button)` drawn around each seat's button. Unset, the shell keeps the table itself (its `table` key). |
| `useStatsPlayer?` | A hook returning the profile id the stats screen opens on, for a pack that keeps its own idea of who is playing (AlphaTastic's active player). Null, or an id not on the roster, opens on Everyone. Takes precedence over opening on seat 1's player. |
| `AchievementList?` | One achievement list across the pack's games, on the Achievements tab, with the game picker hidden there. |
| `statsTabs?` | Tabs of the pack's own between Stats and Achievements (`PackStatsTab`: `value`, `label`, `Content`, handed both filters). With them every tab is as wide as its label, with no icons, so three fit a phone. |
| `resetStats?` | The stats screen's Reset where the pack resets stats itself (`PackStatsReset`: a `useReset` hook returning `(profileId) => void`, and the `labels` for a player's name, Guest, or `null` for Everyone). It follows the player picker, not the game picker. |
| `statsGameTitles?` | `false` leaves each game's name off its sections on All Games, where the sections name it. |
| `newProfileColor?` | A new profile's starting color on its Edit Profile screen. Unset is auto-paper's first swatch. |
| `gameCenter?` | `true` reports the device owner's achievements (the device's own while it has no profiles) to Apple's Game Center on iPhone and iPad, and adds the Owner switch that picks them to Edit Profile (0.50.0+). Set the app up first: see [Game Center](#game-center-gamecenter-0500). |
| `ProfileSections?` | `ComponentType<{ profile }>`: the pack's own sections on a saved profile's Edit Profile screen, under Color and above Delete Profile, drawn with `@tastic/profile`'s `EditProfileSection` and `EditProfileRow`. A pack with online play puts its `ProfileOnlineSection` (`@tastic/profile/online`) there. |
| `resumeHref?` | `(gameId) => Href \| null`: where a cold launch goes back into a resumable game, for a pack with more than one way to be playing it. Null, or unset, is the game's play screen. |
| `homePlayerPicker?` | `false` leaves seat 1's button off Home, for a pack whose every game opens a loadout, where the player is picked anyway. |
| `homeRules?` | `true` puts a rules button on each game's row and tile on Home, opening its `Rules` sheet or else its How to Play cards. Off by default (0.35.0+; before, every row and tile had one): a game's rules are its Settings' Rules row, and its How to Play opens at its start and from its Settings, so the blurbs and previews take the room. |
| `homeTabs?` | Tabs splitting Home's games (`HomeTab`: a `label`, and `includes(game)`, which of the pack's games it shows, in the pack's order): a switch under seat 1's button, or over the grid on a wide screen, on the theme's surface over a `Backdrop`, showing one tab's games at a time. It opens on the first tab and keeps the one picked while Home is covered or the window changes. The other tabs' games are built once Home has been on screen a moment (at once on the web, or when their tab is picked), and stay mounted, hidden, so a switch draws nothing new. A game no tab includes isn't on Home. Unset, or a single tab, shows every game with no switch. Solitaire's: Solitaire (no `seatTwo`) and Two Player. The stats screen's game picker groups its games by them too: All Games, then a row per tab opening its page of an All row (the pill then reads the tab's name) and its games. |

### `GameDefinition`

Each game is one object: its `id`, `title`, `blurb` and `icon` (a component drawn in the seats'
colors, handed `GameIconProps`: `size`, `p1Color`, `p2Color` and `dark`; or `imageGameIcon({ light,
dark })` for a light and dark pair of pictures), its seat 2 choices (`seatTwo`, each a `SeatTwo`: `'cpu'`,
`'person'`, `'nobody'`), whether 2 Player seats its players side by side
at a computer (`sideBySideAtComputer`) and in a wide window (`sideBySideWhenWide`), the store `reducers` it mounts, its root `Provider`, its `useLoadout(mode, humanSeats)`, its
`PlayScreen`, its `StatsSections` and `AchievementList`, `resetStats`, and its How to Play `guide`.
See `src/types.ts` for every field.

What a game can leave out or add, each optional, so a two-seat game sets none of them:

| Field | |
| --- | --- |
| no `seatTwo` (nor `sideBySideWhenWide`) | A game for one player: its loadout has no Players button, every round is solo (`useActiveRound` falls back to `'solo'`), and its How to Play describes a solo round. |
| `maxPlayers?: 3 \| 4 \| 5 \| 6 \| 7 \| 8` | How many people can play it at once, for a game more than two can. The Players button's PEOPLE row goes up to this, the counts past 2 off where there's no room (`useRoomForParty`), saying 3 or 4 need a bigger screen; a saved 3 or 4 Players reads as 2 there. A `passedAround` game needs no room. Three or more is a `'party'` round. Past 4 only with `passAndPlay`: a game whose players share the screen at once reads more as 4. |
| `passAndPlay?` | Its players take turns on one device, handing it round, rather than sharing the screen at once. Its loadout is a table (`TableLoadoutScreen`, in place of the two-seat loadout): the game's name beside Back, the Players button on its own row above the seats (PEOPLE up to `maxPlayers`, as many as 8, on any screen; fewer drops the last seats), and a seat button for each person, uncaptioned, a guest named Player and its place, a profile by name, each menu marking the others' colors and profiles taken. A seat leaves by Remove in its own menu (every seat's once there are two) or a sideways swipe, and a seat held still is dragged into a new place in the turn order; one seat is always left. There are no CPU rows and `seatTwo` isn't read: one seat is a `'solo'` round, two `'twoPlayer'`, three or more a `'party'`, whose seats `useActiveRound(game, defaults, 'table')` gives as `TableSeat`s with `table`, who sat in each and in which color, in turn order; `useLoadout` is handed them too (a method, so a game for up to four keeps a hook typed for `PartySeat`s), and How to Play's `GameGuideContext` gets no `partySeats` for it. People only: `partyCpus` isn't read, and neither are `sideBySideWhenWide` and `sideBySideAtComputer`. The seats are the shell's own `table` key, seat 1's color and profile being Home's player's, or the pack's (`PackDefinition.useTable`). What the game puts on the page is `GameLoadout`'s `table`, `onReady`, `readyDisabled`, `readyLabel`, `readyHint`, `secondAction` and `overlays`. |
| `passedAround?` | 0.32.0+. Its people take turns on one device, handing it round between turns (CardTastic's Crazy Eights and Four Crowns), rather than each having a part of the screen, but it isn't a `passAndPlay` table: seat 2 is still the CPU, a person or nobody, and CPUs sit beside people with `partyCpus`. Its two-seat loadout stays one person's page however many play: the options as a list, then every person's seat button in one row under it (Player 1 to 4, each a guest or a profile, its menu marking the others' colors and profiles taken and ending in Remove; on the game's options with `placesSeats`), their `seatControl` and `partySeatControl` rows in the list, and player 1's one Ready for everyone. Never halves or quarters, so 3 or 4 people need no bigger screen. `sideBySideWhenWide` and `sideBySideAtComputer` aren't read. With `maxPlayers` 4 and `partyCpus`, the round is a `'party'` of every rider, its people first and its CPUs after (`useActiveRound(game, defaults, true)`'s `seats` and `cpuSeats`). |
| `peopleNeedTouch?` | 0.32.0+. Its people play at the same moment on one screen (CardTastic's RatSlap, Slapjack and Speed), which takes a touch screen: at a computer (`useAtComputer`) seat 2 is only ever the CPU, a `'person'` in `seatTwo` left out wherever seat 2's choices are read (`seatTwoChoices`: the loadout, `useSeating`, `useActiveRound`'s fallback), and the Players button keeps PEOPLE with 2 and up faded and "2 need a touch screen" under them. A saved 2 Player plays the CPU there. On a phone or tablet, natively or in its browser, `seatTwo` is read as it is. |
| `partyCpus?` | A round can have more CPUs than seat 2's, up to `maxPlayers` riders in all, on any device: one person against two or three, or CPUs beside two or three people, all at the game's own `cpuDifficulty`. People have the first seats and CPUs the rest (the active round's `cpuSeats`), and the loadout is laid out for the people alone. The Players button's CPUS row then counts them, from None to the seats left, beside the CPU level. The CPUs' colors are worked out from the people's, in every game of a pack where any sets this: a CPU keeps its seat's (`seatColors`, `partySeatColors`) unless it's too near a person's, and there's no Color row to pick one in. Only read with `maxPlayers`. Unset, a party is all people. |
| no `'cpu'` in `seatTwo` | A game with no CPU, such as `['nobody', 'person']`. Seat 2's saved choice is the whole pack's and starts on the CPU, so `seatTwoFor` reads a choice a game doesn't offer as the CPU where it has one, and as its first choice where it has none: a fresh install opens this game's loadout on that choice, its How to Play describes it, and `useActiveRound` falls back to it. The saved choice only changes when player 1 picks another. |
| no `useLoadout` | Nothing to set up first: Home opens its play screen straight away, after its How to Play the first time (where that isn't over its board), and a link to its loadout plays it. Its rule variants go in its play screen's Settings: `<SettingsDialog>` takes `children`. |
| no `cpuDifficulty` (in `GameLoadout`) | A CPU with no levels: the Players button's menu has no LEVEL rows. |
| `resumable` | A cold launch drops the player back into its play screen if they left the app there rather than backing out of it, with its loadout (when it has one) and Home beneath it, as if they'd walked there, so every way back is a pop. Only a launch on Home does: one on another screen (a web link to a game's setup) doesn't, and Back from there is Home. The shell remembers only which game (`lastActiveGame`); the game saves and restores its own board. |
| `Preview` | Drawn on Home in place of the icon (`GamePreviewProps`: `width`, `height`, the seats' colors, `dark`), in a box of `PREVIEW_ASPECT` (360:200), a frame after Home first paints. While any game has one, Home shows tiles: rows upright, and on a wide screen a grid beside the hero and seat 1's button. A game without one keeps its icon. |
| no `icon` | Only with a `Preview`, which Home draws in its place. |
| no `Provider` | A game whose stats live in the pack's own `Provider`. |
| no `AchievementList`, no `resetStats` | A game whose achievements are in the pack's one list, and whose stats the pack resets (`PackDefinition.AchievementList`, `resetStats`). |
| no `guide` (`GuidelessGameDefinition`) | A game the pack's own `guide` teaches: its tile opens without cards, and the pack's open over its board the first time any such game is started. A `GameDefinition` keeps `guide` required, so a pack's code that reads its games' cards keeps compiling; `PackDefinition.games` takes either (`PackGameDefinition`). |
| `Rules` | Its full rules (`GameRulesProps`: `visible`, `onDismiss`), beside its How to Play. A Rules row in its Settings opens them, in its loadout and over a match, where the game is held while they're up (`useGuideCovering()`, 0.35.0+). In a pack with `homeRules`, its tile's rules button opens them too, in place of its How to Play, portalled into a host inside Home's frame so they're laid out against Home's safe area. |
| `keepAwake: false` | (0.48.0+) The device can lock over its board. Every other game's board keeps the screen on while it's up (`PlayRoute`), with the player's Keep Awake on in Settings, so a play screen never calls `useKeepAwake` itself. |
| `keepStatusBar` | Its play screen keeps the status bar. Unset, every play screen hides it for the whole round. |

A game never imports another game, and the shell never imports a game: games reach the shell only
through the pack (`usePack()`).

`useLoadout(mode, humanSeats)` (the people in the round) returns the game's part of the loadout (`GameLoadout`), built from its own saved
settings for the round `mode` seat 2 makes:

| Field | |
| --- | --- |
| `roundSettings` | The settings the round plays with, committed (liveplay's `activeRound.settings`) once every human seat is Ready. The play screen reads them back with `useActiveRound`. |
| `options` | `(props: LoadoutOptionsProps) => ReactNode`: the match-options row (board, rules, puck), drawn under the loadout's popover `host` in its colors (`accentColor`, `mutedColor`, `onAccentColor`, `dark`). `onRandomize` and `onReset` are undefined while the loadout folds them into its shared action band. `titleShown` says whether the loadout's header already names the game (beside Back, as the stats screen's title): everywhere but 2 Player face to face, whose back and settings fold into the band between the players, so a game that names itself among its options does so only when it's false. `compact` (0.29.0+) is the form to draw them in: `false` with one person, who has the screen, for a full-width list of settings with titles and captions; `true` whenever two or more people share it (face to face, side by side at a computer, a party), for the compact row of dials that leaves each their half. Draw both from one description with `@tastic/hud`'s `OptionGroup` (0.44.0+) handed `compact`, its `SectionedDropdown`s becoming rows or dials. With one person the list runs the screen's width in a scroll view whose edges fade while there's more to scroll (auto-paper's `FadingScrollView`), every menu inside keeping within it (hud's `PopoverBoundsProvider`); seat 1's controls (Box Hockey's Shot style) are the list's last row, and the seat buttons and Ready sit in a footer under it, always on screen, clear of the home indicator. Ready looks the same while a menu is open, and a press on it, or anywhere in the footer outside the menu, closes the menu without readying. 2 Player face to face (0.29.0+, on `@tastic/split-screen` 0.7.1) gives each person the same at their own edge of the screen: their controls (`seatControl`), then their seat buttons, then Ready nearest the edge, clear of the home indicator for player 1 and the Dynamic Island for player 2, turned to face them, with the dials in the band between. Three or four people (0.32.0+, on `@tastic/split-screen` 0.7.2) are seated at their edges too, each in their quarter, their menus opening toward the middle: face to face as two are; at a computer, upright, each column in its own order (the seat button, the controls, then Ready), the far side's seat buttons at the top edge and the near side's Ready at the bottom. `covered` is true while the loadout is out of sight or under Settings, for options that animate or play something to hold still. |
| `backdrop` | Optional (0.36.0+): `(props: LoadoutBackdropProps) => ReactNode`, drawn behind the whole loadout, filling the screen under its header, options, seat buttons and Ready, every touch passing through it, on `LoadoutScreen` and `TableLoadoutScreen` alike: a picture of what the options pick (AtlasTastic draws its map framed on the board picked). Over one, the options, seats and Ready rest at the bottom of the screen on one frosted sheet (auto-paper's `BlurView`, following the player's blur setting), so they read on whatever it draws, Ready there a pill filled with the seat's color, its label black or white (0.42.0+; it was the outline), and the room between the header and the sheet is the backdrop's: it's handed the safe area's `insets`, `headerHeight` (how far down the header reaches), `sheetHeight` (how far up from the screen's bottom the sheet reaches; 0 until measured, and with two or more people's halves and quarters, which have no sheet), `controlsShown` (0.48.0+: a Reanimated shared value, how much of the controls on the sheet shows, 1 unless the backdrop sets it. Given only where the sheet is solid, on Android or with Blur off, which cuts off whatever is behind it: a backdrop that moves out from under the sheet as the loadout is come back to can set 0 as `focused` turns true and bring it to 1 as it gets clear. Always bring it back), `dark`, `covered` (out of sight or under its Settings sheet) and `focused` (0.37.0+: the screen in front, its Settings sheet open or not, for a backdrop that hands a shared `Stage` back and forth). |
| `placesSeats?` | With one person the seat buttons sit in the footer under `options`, over Ready. `true` passes them to `options` as `seats` instead (seat 1's controls with them), so a game can put them where it likes (CardTastic: first, above its Daily Deal and rules); the footer then holds Ready alone. 2 Player's seats stay in each person's half. |
| `drawsReady?` | With one person Ready sits in the footer under `options` (under the seat buttons). `true` draws no Ready and passes `options` an `onReady` that starts the round, for a game that starts it from a control of its own (CardTastic's solitaire games: a New Deal or Continue row in a card, as their Daily Deal's); the footer then holds the seat buttons alone, and with `placesSeats` too there's no footer. 2 Player's Ready buttons stay in each person's half. |
| `table?` | For a `passAndPlay` game (`TableLoadout`): `perPlayer` (each player has their own things on the page: the options are the seat shown's, a press on a seat shows that seat's rather than opening its menu, the seat shown is ringed and only its menu has Remove; unset, the options are the table's; either way the seats come after the options in the one scrolling list, resting over Ready while it all fits, only Ready fixed, 0.32.0+, where before a `perPlayer` table put them first in the list and any other in a fixed footer), `badge(id)` (a seat's standing, `{ text, spoken }`, on its top-right corner), `newSession` (`{ message, onConfirm }`: a New session button after the seats, its confirm saying `message`), `removalMessage(id)` (what goes with a seat leaving: a confirm says it first; null leaves straight away) and `switchMessage(id, nextName)` (the same for a seat changing who sits there). |
| `onReady?`, `readyDisabled?` | A `passAndPlay` game's own start in place of the round the table commits, and Ready held off and dimmed while there's nothing to play. |
| `readyLabel?`, `readyHint?` | On a `passAndPlay` table (0.33.0+): what Ready says in place of READY? (a game that can name what it starts: AlphaTastic's NEW PUZZLE, or CONTINUE once one is under way), and what its press does to a screen reader. |
| `secondAction?` | On a `passAndPlay` table (0.33.0+): `{ label, onPress, accessibilityHint?, disabled? }`, a second pill beside Ready in one row, the same look and both 150 wide (AlphaTastic's NEW beside CONTINUE). Its press closes an open menu first, as Ready's does; `disabled` dims it and takes no press. It replaced `footer`, a game's own things under Ready. |
| `overlays?` | A `passAndPlay` game's own layers over the page (its pack chooser, its confirms). |
| `optionIds` | The popover ids the options row opens, so the loadout lifts the row while one is open: a dial's id, which its list row's menu opens under too. |
| `randomize`, `reset` | The loadout's randomize and reset buttons. |
| `seatControl` | `(seat, host, look) => ReactNode \| undefined`: a human seat's controls picker (shot style, keys) in `look`'s colors (`SeatControlLook`: `accentColor`, `seatColor`, `mutedColor`, `dark`), or undefined where the game has none. With one person, unless `placesSeats`, seat 1's is drawn inside an `OptionGroup` as the list's last row (0.29.0+), so a `SectionedDropdown` (hud's `ControlSchemePicker` is one) is a row there and a dial everywhere else. Where people share the screen each person's sits beside their seat button, one row over their Ready (0.32.0+), wrapping under it only where their part of the screen can't hold both. |
| `partySeatControl?` | The same for seats 3 and 4, in a game that sets `maxPlayers`. Its own field so a game for two keeps a `seatControl` that only knows seats 1 and 2. |
| `cpuDifficulty?` | The CPU's levels (`{ value, options, onChange }`, the options hud's `MenuOption`s, easiest first), saved per game, picked in the Players button's LEVEL rows (the shell's, not the game's `options`). A level whose value is `easy`, `normal` or `medium`, or `hard` reads Easy, Medium or Hard there, its label beside it where it's another name ("Rattler"); any other value reads as its label. Left out by a game with no seat 2, or whose CPU has no levels. |

A game's `guide` (`GameGuide`) builds its How to Play cards from the live settings: `version`,
`selectVersionSeen(state)` and `markSeen(version)` (from `createGameGuideSlice`), `selectInput(state)`
(the settings the cards read, as a flat object, compared shallowly) and `getSteps(input, context)`,
hud's `GuideStep`s for a `GameGuideContext`: `touch` (a touch-first device or not), `mode`, the round
(`RoundMode`) seat 2's saved choice makes in this game (`seatTwoFor`), and, in a party round,
`partySeats` and `cpuSeats`. `atStart` (optional) opens them over the board
instead of on the tile's first tap (see [How to Play](#how-to-play)).

### `createPackStore`

`createPackStore(pack, config)` returns `{ store, persistor }` (`PackStore` is the store's type). It
reads only the pack's `seatColors`, `appearance`, `seatTheme`, `reducers` and its games' `reducers` and
`resumable` (`PackStoreSource`). `config` is `PackStoreConfig`:

| Field | |
| --- | --- |
| `keyPrefix` | Where the root entry is saved (`<keyPrefix>root`). Never change it once the pack ships. |
| `migrate?` | redux-persist's migrate, run on the saved store before it rehydrates. |
| `blacklist?` | Keys left out of the root entry beside `liveplay`: keys that persist themselves (Solitaire's saved boards, one entry per game, since Android can't read an entry back past ~2MB). |
| `serializableIgnoredPaths?` | State paths the dev serializability check skips (keys too big to walk on every action). |
| `middleware?` | The pack's own middleware, after the shell's (Solitaire's settings that follow the player). |

### The store's keys

`createPackStore` mounts these beside the pack's and the games' own keys.
`createShellReducers({ seatColors, partySeatColors, appearance, seatTheme }, partyEnabled)` builds the same set
(all but `lastActiveGame` and `party`; `partyEnabled`, false unless given, adds seats 3 and 4 to
`profileSelection` and `seatColors`), and `ShellState` is their state, what a game's selectors read. Each key's reducer,
actions and defaults are exported for a pack's own code and its tests.

| Key | |
| --- | --- |
| `theme` | auto-paper's theme, starting from the pack's `appearance` and a triad of its `seatColors` (or what `seatTheme` makes of them). |
| `haptic`, `sound` | feedback-press's settings. Sound starts off in a development build. |
| `keepAwake` | `@rific/core`'s Keep Awake setting. |
| `profiles` | `@tastic/profile`'s roster, kept in step with the shared one (see `useProfiles`). |
| `profileSelection` | Which profile each seat last picked, null for a guest: `profileSelectionReducer`, starting from `defaultProfileSelectionState` (`{ 1: null, 2: null }`), with seats 3 and 4 too in a pack with a game that sets `maxPlayers`. `profileSelectionActions`: `select({ seat, profileId })` (a profile already in the other seat swaps the two), `clearProfile(profileId)` and `pruneToRoster(profileIds)`. Never shared with a sibling app. |
| `seatColors` | Each seat's remembered color: `createSeatColorsReducer(seatColors, partySeatColors?)`, starting from `defaultSeatColorsState(seatColors)` (each guest seat on its own seat color, the CPU on seat 2's, no profile picks). A pack with `partyCpus` doesn't read the CPU's. `seatColorsActions`: `setLastGuestColor({ seat, color })`, `setLastCpuColor(color)` and `setProfileColor({ profile, color })`, a profile's pick in this pack (null, or the profile's own color, drops it). |
| `appSettings` | Settings for the whole pack (`AppSettings`): `deferBottomEdgeGestures`, Edge Guard's switch, false in `DEFAULT_APP_SETTINGS` (a fresh install starts it on in a pack with `edgeGuardDefault`). `appSettingsReducer`, and `appSettingsActions.initialize(patch)`, which merges. Read and written with `useAppSettings`. |
| `opponent` | Who sits in seat 2 for the whole pack (`OpponentState`: `seatTwo`), the CPU in `DEFAULT_OPPONENT`. `opponentReducer`, and `opponentActions`: `setSeatTwo(seatTwo)` and `initialize(state)`. Read and written with `useOpponent`. A person in seat 2 lasts until the app closes (0.29.0+): a launch that finds one opens on the CPU, as a fresh install does; the CPU and Solo are kept. |
| `party` | Only in a pack with a game that sets `maxPlayers`: how many people and CPUs player 1 last picked (`PartyState`: `players` (`PlayerCount`, 2 to 8, past 4 only in a `passAndPlay` game), `cpusAlone`, `cpusTogether`), `{ players: 2, cpusAlone: 1, cpusTogether: 0 }` in `DEFAULT_PARTY`. `partyReducer`, and `partyActions`: `setPlayers(players)`, `setCpusAlone(count)`, `setCpusTogether(count)` and `initialize(state)`. Read and written with `useParty`. |
| `table` | Only in a pack with a `passAndPlay` game and no `useTable` of its own: who sits at the table, in turn order (`TableState`: `seats`, each `{ id, profileId, color }`, `id` `p1` to `p8` and kept as seats move; seat `p1` takes its profile and color from Home's player 1). One seat to start. `tableActions`: `addSeat()`, `removeSeat(id)` (never the last), `reorderSeats(ids)`, `seatProfile({ id, profileId })` (refused for a profile seated elsewhere) and `setGuestColor({ id, color })`; a deleted profile's seats go back to their guests. `MOST_TABLE_SEATS` is 8. Read and written with `useTable`. |
| `liveplay` | This round, never saved (`LiveplaySliceState`): `activelyPlaying` (false) and `activeRound` (null until a loadout commits one; `ActiveRound`: `game`, `mode`, `settings`, a party's `seats` and `cpuSeats`, and a pass and play round's `table`). `liveplayReducer`, and `liveplayActions`: `setActivelyPlaying(on)`, `setActiveRound(round)` and `initialize(state)`. A play screen sets `activelyPlaying` while a round is live and unpaused, and back to false as it unmounts: Edge Guard, when the player has turned it on, only guards while it's true. |
| `lastActiveGame` | Only in a pack with a `resumable` game: the play screen a cold launch resumes. Not exported. |

### Building a game's keys

- `createPlayerSettings({ id, defaults, distinctControls, perDevice })`: a game's loadout settings, kept per
  player. `defaults` holds every setting, with `controlScheme` (`{ 1, 2 }`) for each seat's controls (seats
  3 and 4 get theirs in a party of people, with or without a default).
  The match settings follow seat 1's player (only what they changed is saved, so a setting added later
  starts at its default), and each seat's controls follow the player in it (seat 2's only for a
  person). `distinctControls`, optional, lists every control in menu order where two seats can't
  share one (a desktop key cluster): a seat that would get one an earlier seat has shows and plays the first
  that none of them is using, never saved. `perDevice` (0.36.0+) keeps the match settings the device's, one setup
  whoever is picked for seat 1 (controls stay each player's), for a game where picking a profile shouldn't change
  the options already set (AtlasTastic). It returns `reducers` (`<id>Settings` and `<id>Controls`, for
  the game's own `reducers`), `settingsReducer`, `controlsReducer`, `actions` (`patch(player,
  changes)`, `setControl(player, control)`), `compose(saved, controls, selection, seatTwoIsPerson, party?)`,
  `select(state)` (the same settings read straight from the store, as How to Play reads them) and
  `useSettings()` (`{ settings, setSettings(patch) }`, the loadout's one write path). A deleted
  profile's settings and controls go with it.
- `seatPlayerKey(selection, seat)`: who a seat's saved settings belong to: the profile picked for it,
  or that seat's guest (`'guest:1'` to `'guest:4'`).
- `createGameStats({ key, defaultStats, isValidStats, catalog, getProfileStatsView })`: one game's
  stats and achievements, on `@tastic/achievements`' `createAchievementsSlice` under the store key
  `key`. The stats keep a `profiles` bucket per profile beside the device-wide totals, and
  `getProfileStatsView(bucket)` shows a bucket in the same shape, so every achievement in `catalog`
  reads either. `isValidStats` is optional. It returns `reducer` (a deleted profile takes its bucket
  and unlocks with it), `actions`, `Provider` (the game's `Provider`) and `useStats()`: `stats`,
  `unlockedAchievements`, `record(update, profileIds)`, which applies a result and returns what it
  unlocked (`RecordResult`: `device`, and `profiles` by seat for each seat the optional `profileIds`
  maps to a profile), and
  `resetAll()`. In a pack with `gameCenter` on, its `Provider` also reports the device owner's unlocks to
  [Game Center](#game-center-gamecenter-0500).
- `createGameGuideSlice(mountKey)`: which version of a game's How to Play a player has finished or
  skipped, under the game's own key: `{ actions: { markSeen }, reducer, selectVersionSeen }`, for its
  `GameGuide`. Unlike hud's `createGuideSlice`, a saved store without the key reads as not seen, so a
  game added to a pack in an update shows its cards to everyone.
- `onProfileRemoved(reducer, forget)`: wraps a game's reducer so it runs `forget(state, profileId)`
  when the Profiles screen deletes a profile (not when a sibling app's roster sync drops one).
  `forgetProfileAchievements(dropStats)` is a `forget` for a `createAchievementsSlice` state: it drops
  the profile's unlocks, and its stats through `dropStats(stats, profileId)`.

### The web pages (`seo`, 0.47.0+)

What each page of a pack's web build says in search results, link previews and the browser's tab. The pack gives its
copy once, in `PackDefinition.seo` (`PackSeo`):

| Field | |
| --- | --- |
| `description` | What the pack is, naming its games, which is what people search for: Home's description, and every other page's but a game's. |
| `gameDescription?` | A line added after the blurb on each game's page. Unset, it has its blurb alone. |
| `homeName?` | The pack's name in Home's title, where it's longer than `name` (`'CardTastic: Solitaire & More'`). |
| `gameName?` | `(game) => string`, a game's name in its page's title. Unset is its `title`. A game with the pack's own name isn't named twice. |
| `appStoreId?` | Its App Store listing's id: Safari on an iPhone or iPad offers the app in a banner over every page. |

Expo Router reads `generateMetadata` only from the app's own routes, so each route exports the shell's and draws the
title that stays in the tab once the app has loaded:

```tsx
// index.tsx
export const generateMetadata: GenerateMetadataFunction = () => homeMetadata(pack)

export default function Home() {
  return (
    <>
      <PageTitle />
      <HomeScreen />
    </>
  )
}

// stats.tsx, profiles.tsx and any page of the pack's own, by its name and path, with <PageTitle name='Stats' />
export const generateMetadata: GenerateMetadataFunction = () => screenMetadata(pack, 'Stats', '/stats')

// loadout/[game].tsx and play/[game].tsx, with <GamePageTitle />
export const generateMetadata: GenerateMetadataFunction = (_request, { game }) => gameMetadata(pack, game)
```

- `homeMetadata(pack)`, `gameMetadata(pack, id)` and `screenMetadata(pack, name, path)` return Expo Router's `Metadata`:
  the title ("Air Hockey | PuckTastic | Infinite Token Games"), the description, the canonical link and the link
  previews. They throw for a pack with no `seo`.
- A game's loadout and play pages both name the one Home opens as their canonical, so search engines count them as one.
  An id the pack doesn't have gets Home's.
- `screenMetadata`'s pages are kept out of search results (`noindex`): they're this device's own records.
- Every address is on games.infinitetoken.com, under the path the build is served from (Expo's `experiments.baseUrl`).
- `PageTitle` (`name` for a screen, none for Home) and `GamePageTitle` draw nothing in the native apps.

### Hooks and helpers

`RootLayout` mounts every provider these read.

- `usePack()`: the `PackDefinition`. `usePackGame(id)`: one of its games, or undefined for an id the
  pack doesn't have. `PackProvider` (`pack`, `children`) provides them.
- `useProfiles()`: `profiles`, `lastSelected` (each seat's profile id, or null), `loaded`, `deletedProfileIds`,
  `createProfile(input)`, `updateProfile(id, patch)`, `deleteProfile(id)` (which also clears it from
  any seat) and `selectProfile(seat, profileId)`. Its `ProfilesProvider` reconciles the saved roster
  with `@tastic/profile`'s shared one in the App Group `group.com.infinitetoken.tastic` once at launch
  (`loaded` turns true then, and the splash screen waits for it) and keeps the two in step. A profile
  deleted here or in another app of the group is forgotten in both: each dispatches `profilesActions.remove`,
  which every reducer in `onProfileRemoved` answers (more than once for the same id over later launches). For
  what a pack keeps outside its reducers, `deletedProfileIds` lists every profile known to be deleted. One
  that's missing from `profiles` and not listed there wasn't deleted: keep its data.
- `useProfileId()` (0.47.0+): seat 1's profile id, or null for the guest. It reads the store alone, so it also works in the
  pack's `SettingsSections`, where `useProfiles` throws: Settings draws outside `ProfilesProvider`.
- `useGameCenter({ achievements, unlocked, idPrefix })` (0.50.0+): reports the device owner's unlocks in a pack with
  `gameCenter` on. `createGameStats` calls it already: it's for stats a pack keeps another way ([Game Center](#game-center-gamecenter-0500)).
- `useRecordGame(record)` (0.47.0+): for a game one person plays, a function that records a finished game with the game's own
  `record` (`createGameStats`' `useStats().record`) for whoever is in seat 1, and shows a toast for each achievement it
  unlocks (`useUnlockToasts`), named for the profile that played.

  ```ts
  const profileId = useProfileId()
  const recordGame = useRecordGame(sprintStats.useStats().record)
  // When the game ends:
  recordGame((stats) => applySprint(stats, result, profileId))
  ```
- `useSeatColors(p2IsHuman)`: both seats' live colors and their pickers' handlers (`p1Color`,
  `p2Color`, `handleP1ColorChange`, `handleP2ColorChange`), with the theme following them (see
  `seatTheme`). A pick of the other seat's current color swaps the two. In a pack with `partyCpus` the
  CPU's color is worked out from player 1's instead, so it moves off a color like theirs.
- `useActiveRound(game, defaults)`: the round a play screen plays, `{ mode, settings }`: the one its
  loadout committed, with its settings over `defaults`, or with none (a direct link, a web reload, a
  game with no loadout) `defaults` and the mode a fresh install's seat 2 makes in this game. A game that
  sets `maxPlayers` passes `true` after `defaults`: its `mode` can then be `'party'`, with the round's
  `seats` and `cpuSeats`. A `passAndPlay` game passes `'table'` instead: its `seats` are `TableSeat`s, up to 8,
  it has no CPUs, and `table` says who sat in each seat (`TableRoundSeat`: `seat`, `profileId`, `name`, `color`).
- `useTable()`: the pack's pass and play table (`TableSource`), its own (`PackDefinition.useTable`) or the
  shell's. A `passAndPlay` game's `useSeating` counts its people from it.
- `useOpponent()`: `{ seatTwo, setSeatTwo }`, seat 2's saved choice for the whole pack.
- `useParty()`: `{ players, cpusAlone, cpusTogether, setPlayers, setCpusAlone, setCpusTogether }`, how many
  people player 1 last picked and how many CPUs, counted apart for one person and for more
  (`useRoomForParty()` says whether three or four people fit: at a computer, or a window at least
  `PARTY_MIN_WINDOW`, 700pt, on its shortest side). `useSeating(game)`: what those and seat 2's choice
  come to in one game (`Seating`): `{ choices, seatTwo, mode, partySeats, cpuSeats, humanSeats, gamePeople,
  mostPeople, needsTouch, cpus, riders }` (0.32.0+: `choices` seat 2's choices on this device, `gamePeople` the most
  people the game takes at once, 1 with no person for seat 2, `mostPeople` the most the window has room for now, in
  place of `playerCounts` and `players`, and `needsTouch` whether a `peopleNeedTouch` game is at a computer, where
  `mostPeople` is 1).
- `usePartySeatColors(seats, cpuSeats?)`: `{ colors, handleColorChange }`, every seat's color (a profile's pick, or
  the seat's guest color, each later seat moved off the earlier ones, and then the CPUs', worked out from
  those), for drawing seats 3 and on (up to 8 in a `passAndPlay` game).
  `handleColorChange(seat, color)` changes theirs; seats 1's and 2's are `useSeatColors`' to change.
- `colorDistance(a, b)`: how far apart two colors look, from 0 (the same) to about 1 (black and white),
  in OKLab; `Infinity` for a color it can't read. Under about 0.15 two riders look alike on a board.
- `createSeatTheme({ color, harmony })` (`SeatThemeOptions`): a `seatTheme` from the player's color alone, for a
  pack played by one person, where nobody in seat 2 owns a color. auto-paper works out the second and third
  colors from seat 1's by `harmony` (its `ColorHarmony`). A gray (Brown, Taupe, Blue Grey: auto-paper's
  `isGrayColor`) has no hue to work from, so a gray player keeps their own color and gets the second and third
  of `color`, the pack's own seat 1 color.

  ```ts
  const SEAT_ONE_COLOR = '#4caf50'

  export const pack: PackDefinition = {
    // ...
    seatColors: { 1: SEAT_ONE_COLOR, 2: '#2196f3' },
    seatTheme: createSeatTheme({ color: SEAT_ONE_COLOR, harmony: 'split-complementary' })
  }
  ```
- `toastStackFrame(width, insets, headerBottom?)`, `HEADER_BOTTOM`, `TOAST_GAP`, `TOAST_SIDE_MARGIN`,
  `TOAST_MAX_WIDTH`: where every toast sits at the top of the window, below the header (see
  [Toasts at the top](#toasts-at-the-top)), for a pack's own `Toaster`.
- `useToastHeader(bottom)`: while this screen is in front, its toasts sit under its own header, `bottom` points
  below the top inset (a title row, a prompt, a result line). `useToastHeaderBottom()` reads it, for a pack's
  own `Toaster`.
- `useAppSettings()`: `{ settings, setSettings(patch) }`, the pack-wide settings (`AppSettings`). A
  patch changes only the fields it names.
- `GuideHost`: what `useGameGuide` reads, which `RootLayout` puts around the stack, inside the toast provider. A pack's test rendering a screen outside `RootLayout` (a pass and play game's table, which replays How to Play from its Settings) puts one around it.
- `useGameGuide()`: How to Play. `openFirstTime(gameId, next)` shows a game's cards if this player
  hasn't finished or skipped this version, then runs `next` once they close (at once otherwise, and
  for a game whose cards open over its board); `openFor(gameId)` shows them now; `openPack()` shows
  the pack's own `guide`; `openReplay(gameId)` shows what the game's loadout Settings replays, its own
  cards or, for a game with none, the pack's. A game with no cards of its own opens nothing from
  `openFor`.
- `useGuideCovering()`: true from a play screen's first frame until its How to Play cards are closed,
  the first time the game is started, in a game whose cards open over its board, and while a replay
  from its Settings or its `Rules` sheet from there is open (see [How to Play](#how-to-play)); false
  everywhere else.
- `useGuideReplay()`: on a play screen, a function that shows the game's How to Play cards over its board
  again (its own, or the pack's for a game they teach), holding the game through `useGuideCovering()`
  until they close. The shell's `SettingsDialog` reads it itself; a pack with a Settings dialog of its own
  on a play screen can call it. Undefined outside a play route, over a `<PlayRoute guide={false} />`, for a
  game with no cards to show, and while the first time's cards are up.
- `useAtComputer()`: true without a touch-first screen (`@rific/core`'s `useIsTouchPrimaryDevice`): the web on a
  computer, and the iOS app running on a Mac (once the app has loaded `@tastic/input/keys` 0.7.0+, whose native code can tell). It's where `sideBySideAtComputer` and `MatchChips` see a computer.
- `roundModeFor(seatTwo)`: `'cpu'` is `'vsCpu'`, `'person'` `'twoPlayer'` and `'nobody'` `'solo'`.
  `seatTwoChoices(game, atComputer)` (0.32.0+): a game's `seatTwo` on this device, without `'person'` at a
  computer in a `peopleNeedTouch` game.
  `humanSeatsFor(mode)`: the seats that press Ready, `[1, 2]` in 2 Player and `[1]` otherwise (a party's are
  its own people, `useSeating`'s `humanSeats`); `partySeatsFor(players)`: the seats of a party of that many.
  Types: `Seat` is 1 or 2, `PartySeat` 1 to 4, `TableSeat` 1 to 8 (a party's seats or a `passAndPlay` game's), `CpuSeat` 2 to 4, `PlayerCount` 2 to 8 (past 4 only in a `passAndPlay` game), and `RoundMode` a
  `TwoSeatRoundMode` (`'vsCpu'`, `'twoPlayer'`, `'solo'`) or `'party'`.
  `seatTwoFor(saved, choices)`: seat 2's saved choice as one game reads it (see `GameDefinition`).
- `SettingsDialog` (`SettingsDialogProps`): `visible`, `onDismiss`, `onShowHowToPlay` (optional: shows
  the How to Play row, as a loadout does; a play screen leaves it out and gets the row anyway, replaying
  the game's cards over the board, `useGuideReplay`), `onShowRules` (optional, 0.35.0+: shows the Rules
  row, opening the game's `Rules` sheet, as a loadout does for a game with one; a play screen leaves it
  out and gets the row anyway, holding the game while the sheet is up), `showProfile` (optional:
  the Profile row, "Profile" over seat 1's name, opening its Edit Profile screen, or Profiles while
  seat 1 is Guest; Home and a loadout show it, a play screen leaves it off) and `children` (a play
  screen's own rows). The pack's `useSettingsRules` goes above the shell's rows, and `children` and
  then the pack's `SettingsSections` under them.
- `safeBack()`: back, or Home (`/`) where there's nothing to go back to.

### How to Play

A game's cards open by themselves once for each version, in one of two places:

- **On its tile's first tap on Home**, before its loadout (the default): nothing in the game has to
  wait.
- **Over its board, the first time it's started** (0.23.0): a `guide` with `atStart: true`, or a game
  with no cards of its own in a pack with a `guide`. They come up 0.7 seconds after the board
  (`PlayRoute`), however the player got there: Ready, a link, a relaunch into the board. The card is
  upright, at player 1's end in a match face to face, as Quit Match?, Paused and Settings are. Leaving before they're closed counts
  as nothing seen.

Over a board the game has to hold itself: `useGuideCovering()` is true from the play screen's first
frame until the cards are closed, and whatever stops the game under its Settings stops for it too (its
clock, its countdown, its CPU, its input, any card of its own such as a hand-off).

```tsx
import { useGuideCovering } from '@tastic/shell'

const covered = useGuideCovering()
const paused = settingsOpen || confirmVisible || backgroundPaused || covered
```

`<PlayRoute guide={false} />` opens none over a play whose clock can't be held (CardTastic's Daily
Deals, timed by the server from the tap that starts one): they stay unseen, for the next play.

**Again, from Settings** (0.28.0): a loadout's Settings and a play screen's both have a How to Play row,
wherever the cards open the first time. The loadout's shows them over the loadout; the play screen's
closes Settings and shows them over the board, with `useGuideCovering()` true until they're closed, so a
game that holds for the first time's cards holds for these too. A game whose cards open on its tile reads
`useGuideCovering()` for the replay alone. A game with no cards of its own replays the pack's. A play with
`guide={false}` has no row.

Either way they replay from its loadout's Settings (and from its tile's rules button in a pack with
`homeRules`, in a game without `Rules`), and the pack's own from Home's Settings; finishing or skipping a
replay counts as having seen them. A game's `Rules` sheet is a Rules row under How to Play in the same
Settings, in its loadout and over a match (0.35.0+, needs `@tastic/hud` 0.48.0).

### On every pack (0.2.0)

Six fixes CardTastic's move brought to every pack's screens: Home's press-away overlay sits in the
scroller beside seat 1's button in the upright layout (as the frame's first child it was under the whole
scroller, so a press on a row played the game), seat 1's menu closes on every change of window, both of
Home's scrollers are plain, with no fade at their edges (a masked list made scrolling Home jittery on an iPhone), a press
anywhere on the stats screen (its header and margins too) closes a picker's menu, the stats screen's
column is capped at 640pt in the wide layout, with Back in the window's corner and no header band, the tabs
beside Back (`@rific/dialogs`' `Page`), and Profiles' roster is capped at 640pt in the wide
layout, it and Edit Profile with no header band there either (profile 0.30). Every hud import goes through `@tastic/hud/chrome`,
`/guide` or `/lobby`, so an app with no Skia can install the shell; a pack's own imports don't change.
The shell's routes are handed to expo-router as plain `Href`s, so an app with typed routes type-checks
the shell before its own routes match.

### The OS turns (0.5.0)

Needs `@tastic/core` 0.15, where the seat mode is the window's shape on every platform. The shell no
longer reads the accelerometer, draws a turn or offers Lock Orientation. A pack bumping to it:

- replaces `twoPlayerSeats` with `sideBySideWhenWide: true` on the games whose 2 Player seats go side by
  side in a wide window (where `faceToFaceOnWeb` was false), and drops it elsewhere;
- drops `portraitWhileKeyboard`, and any `rotation` it read from the loadout's props or passed to
  `SettingsDialog`;
- takes `"@tastic/core"` out of `app.json`'s plugins, sets `UIViewControllerBasedStatusBarAppearance: true`
  in `ios.infoPlist` (the stack sets the status bar per screen), and makes a new native build.

### The chips over a match (0.6.0)

`MatchChips` is every game's back and settings chips during a match, so they sit and show the same
way in every game of every pack. A play screen renders it (`MatchChipsProps`) with `playing` (true while play is on: a
live puck, a shot in flight, a round being ridden), `faceToFace` (two players at opposite ends of the
screen right now) and `onBack`/`onSettings`, plus `centerLineY` when the line between the players isn't
the window's middle.

- **Where:** the window's top corners; 2 Player face to face, the side edges at the line between the
  players (the top corners are the far player's end); at a computer (`useAtComputer`: the web on
  one, or the iOS app on a Mac), the window's top corners always.
- **When:** faded out over `MATCH_CHIPS_FADE_MS` (150) and not pressable while `playing`, back the moment
  it stops; up all match at a computer.
- **Look:** a 24 icon in the theme's full contrast on a translucent chip of the page's color.

### Toasts at the top

Every toast (an achievement unlocked, an update that failed) sits at the top of the window, below the
screen's header: under the corner buttons' line (Back and Settings over a match, `MatchChips`; the trophy
and the cog on Home), or under a header of the screen's own that runs lower. At the bottom, where they were
until 0.32.7, a toast covered the controls a game keeps along its foot; from 0.32.7 to 0.33 they sat
between the corner buttons, over a game's title, progress or result line. Every pack without a `Toaster`
of its own moves with it.

- **Where:** `TOAST_GAP` (8) under the header, `HEADER_BOTTOM` (56) under the top inset unless the screen
  says otherwise, and `TOAST_SIDE_MARGIN` (12) in from each side past that side's inset. On a wide window
  the stack is at most `TOAST_MAX_WIDTH` (360) wide, centered.
- **A screen's own header:** `useToastHeader(bottom)` with where the header ends, in points below the top
  inset (a play screen's prompt and result line, a title row under the corner buttons): while the screen is
  in front its toasts sit under that, the newest screen in front winning. Measure it from a view laid out
  under the inset (`12 + height` for a block 12 under it). It never sits higher than the corner buttons'
  line.
- **How:** one toast at a time (a newer one takes the older one's place), no history or clear buttons,
  Paper's cards and icons, laid over the stack in `@rific/dialogs`' pass-through `ScreenFrame`, so only the toast takes
  a touch. A toast is swiped away sideways or upward.
- **A pack's own `Toaster`** (its own card, say) lays its stack the same way:
  `toastStackFrame(width, insets, useToastHeaderBottom())` returns the `wrapperStyle` (`left`, `right`,
  `marginTop`) for a `position='top'` `Toaster`.

```tsx
import { Toaster } from '@rific/toaster'
import { toastStackFrame, useToastHeaderBottom } from '@tastic/shell'
import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export function PackToaster() {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const headerBottom = useToastHeaderBottom()
  return <Toaster position='top' wrapperStyle={toastStackFrame(width, insets, headerBottom)} Card={MyCard} Icon={MyIcon} levelIcons={MY_LEVEL_ICONS} historyButton={null} clearButton={null} limit={1} />
}
```

### Achievement toasts (`useUnlockToasts`)

(0.43.0+) One toast per achievement unlocked, in its tier's color with its own icon, over "Alice unlocked" for a
profile or "Achievement unlocked" for a guest. `useUnlockToasts()` returns a stable function,
`show(unlocks, seats, owners, stacks?)`:

- `unlocks`: seat to the achievements it unlocked, as `@tastic/achievements`' `broadcastDeviceUnlocks` returns them.
- `seats`: the seats to tell, in order.
- `owners`: seat to its profile's name, null or absent for a guest.
- `stacks`: seat to the `@rific/toaster` stack its toasts go to, for a pack that draws a `Toaster` per seat.
  `SEAT_TOAST_STACKS` names one for each of seats 1 to 4. Without it they show on the shell's own.

A game for one person gets this and its recording together from `useRecordGame` ([Hooks and helpers](#hooks-and-helpers)).

The same achievement for two guests on one stack is one toast. The types are `UnlockedAchievement`, `SeatOwnerNames`,
`SeatStacks` and `ShowUnlockToasts`.

```tsx
const showUnlocks = useUnlockToasts()
const seat = { 1: profileId }
const unlocked = record(update, seat)
showUnlocks(broadcastDeviceUnlocks([1], unlocked.profiles, unlocked.device, seat), [1], { 1: profileName })
```

### Achievement unlocks on a result card (`AchievementUnlockList`)

(0.50.0+, `@tastic/hud`'s until its 0.57.0.) What a match just unlocked, on a game's own result card: a row per
achievement with whose it is, its icon on its tier's color, and its title. It draws nothing when nobody unlocked
anything.

```tsx
<AchievementUnlockList
  unlocks={unlocked}
  seats={[1, 2]}
  owners={{ 1: { profile: playerOne, color: colorOne }, 2: { profile: null, color: colorTwo } }}
/>
```

| Prop | |
| --- | --- |
| `unlocks` | Seat to the achievements it unlocked (`UnlockedAchievement[]`), as `useUnlockToasts` takes them. A seat left out has none. |
| `seats` | The row order: every unlock of the first seat, then the next. |
| `owners` | Seat to its `AchievementUnlockOwner`: a `profile`, drawn as its chip, or null for a guest, who gets a plain avatar in the seat's `color`. |
| `tierColors?` | The badges' colors. Unset is `@tastic/achievements`' `ACHIEVEMENT_TIER_COLORS`. |
| `fg?` | The titles' color. Unset is black or white by appearance. |
| `style?` | On the list. |

### Game Center (`gameCenter`, 0.50.0+)

`gameCenter: true` on the pack reports achievements to Apple's Game Center. A device has one Game Center player and can have
many profiles, so one profile reports, the device's owner, and everyone else's unlocks stay in the app. Edit Profile gets an
Owner switch (a crown) to pick them, shared with every other Tastic app on the device. What the owner had already unlocked goes too.

A device with no profiles reports its own unlocks, so a player who never makes one has Game Center all the same. Apple's
sign-in screen can come up as they open the app. Once there's a profile, nobody is asked to sign in and nothing more is sent
until one is the owner.

On Android, on the web, and in an iOS build made before `@tastic/achievements` 0.7.0, there's no switch and nothing happens.

To set an app up, before turning it on:

1. Add the entitlement to `app.json`, and make a new native build. An over-the-air update can't add it.

   ```json
   { "expo": { "ios": { "entitlements": { "com.apple.developer.game-center": true } } } }
   ```

2. In App Store Connect, add each game's achievements. An achievement's id there is its game's `createGameStats` key, a period
   and its id in the catalog (`rallyAchievements.first_win`), and can't be changed once made. Leave out `scope: 'device'`
   ones, which are never reported. Apple takes 100 an app.

A pack that keeps its stats without `createGameStats` calls `useGameCenter` itself, once, beside its `useAchievements` (in the
pack's `Provider`, say, which is inside the roster's):

```tsx
useGameCenter({ achievements: ACHIEVEMENT_CATALOG, unlocked: unlockedAchievements, idPrefix: 'solitaire.' })
```

A report Game Center doesn't take (offline, or an id that isn't in App Store Connect) is a console warning in development and
nothing to the player. It's sent again on the next launch.

### Back mid-match (`useBackBlock`)

`useBackBlock(held, onHeld)` holds a play screen while `held`: every way off it but the `quit` it
returns (Android's hardware or gesture back, the browser's back, a link) runs `onHeld` instead. Hand it
the same test the back chip's Quit Match? asks with, and `requestBack` from `@tastic/hud`'s
`useQuitConfirmation`, so a system back opens the same Quit Match? the chip does; use `quit` for
Quit Match?'s and Paused's own Quit, which `safeBack` alone would be stopped by.

```tsx
const hasProgressRef = useRef(false)
const { confirmVisible, requestBack, cancelBack } = useQuitConfirmation(() => hasProgressRef.current, safeBack)
// ... the game's state hook, which needs `paused` from confirmVisible ...
const hasProgress = phase !== 'gameOver' && (scores[0] > 0 || scores[1] > 0)
useEffect(() => {
  hasProgressRef.current = hasProgress
})
const quit = useBackBlock(hasProgress, requestBack)

<ConfirmDialog visible={confirmVisible} title='Quit Match?' onConfirm={quit} onCancel={cancelBack} />
```

- `held` is a plain boolean read as the screen renders (expo-router has to know before a back comes
  in), so a game whose progress comes from a state hook that itself needs Quit Match?'s `paused` calls
  this after that hook, and mirrors the value into the getter it gives `useQuitConfirmation`.
- Off when there's nothing to lose (0-0, Game Over), so a back there leaves at once, as the chip does.
- `quit` goes back (`safeBack`) unless a third argument, `leave`, says where: `useBackBlock(held,
  onHeld, leave)`. For a Quit Match? that more than one thing opens, such as a back and a Home button
  that goes to Home past the screen underneath, pass a `leave` that reads which one opened it
  (`() => router.dismissTo('/')` for Home). It's read when `quit` runs, so it can change between
  renders.
- While it's on, the web also asks before the page unloads (expo-router's `usePreventRemove` adds a
  `beforeunload` handler with it). iOS's swipe back is off on every screen anyway.

### The app opening (`HomeIntroProvider`, 0.40.0+)

Home's first frames show the splash's own picture where the native splash drew it. It holds there, then rises to its
place in the hero as the rest of Home fades in over the second half of the way. The splash and Home have to be the
same picture for it: the same image, the same width and the same background color as `app.json`'s
`expo-splash-screen` entry. The provider goes round the stack, as the pack's `Provider`, and the picture in the
pack's `HeroTitle`. Home finds the provider by itself.

```tsx
export function HeroTitle({ active, words, p1Color }: HeroTitleProps) {
  const { content } = useHomeIntro()
  const nameIn = useAnimatedStyle(() => ({ opacity: content.get() }))
  return (
    <View>
      {/* 200 is app.json's imageWidth */}
      <HomeIntroPicture active={active} size={160} splashWidth={200}>
        <Logo size={160} color={p1Color} />
      </HomeIntroPicture>
      <Animated.View style={nameIn}>
        <Text>{words.join('')}</Text>
      </Animated.View>
    </View>
  )
}

export const pack: PackDefinition = {
  // ...
  HeroTitle,
  Provider: HomeIntroProvider
}
```

- `HomeIntroProvider`: `holdMs`, how long the picture holds before it rises, 500 when unset (wrap it in a component of
  the pack's to set it, or to put it beside another provider). The rise takes 900 ms.
- `HomeIntroPicture` (`HomeIntroPictureProps`): the hero's picture, a square. `active` is the hero's own
  (`HeroTitleProps.active`), `size` its width and height on Home, and `splashWidth` how wide the native splash draws
  it. It measures its place until the opening is over, so it stands on the window's middle wherever that place moves
  to. `ready` (true when unset) holds it in the splash's place while false, for a hero that can't take over from the
  picture yet (a map that hasn't drawn): the pack says when to stop waiting. `drawn` (0.45.0+, true when unset) is false
  till the picture itself is drawn, and the native splash stays up till then, for a second at most. Give it for an
  `Image` (`onLoadEnd={() => setDrawn(true)}`, with `fadeDuration={0}`, or Android fades it in): iOS has a picture built
  into the app ready as it's mounted, but loads one that came with an over-the-air update in the background, and without
  it the screen goes black for a moment as the splash leaves. `style` and `testID` go on its box.
- `useHomeIntro()` (`HomeIntroState`), for the hero and a `Stage`: three Reanimated shared values, `content` (how much
  of Home shows, 0 to 1), `splash` (1 to 0 while the picture holds, for what's the splash's alone, such as its colors
  over the player's) and `rise` (0 in the splash's place, 1 home), with `playing`, `play()` and `skip()`. With no
  provider it's over from the start.

It plays once a launch. It's skipped, with the picture in its place at once, when Home isn't in front as it first
shows (a resume), when the app opens on another screen (a web link to a game: Home, gone to later, plays none) and
with Reduce Motion. When it plays, the native splash goes at once for the same picture, where the shell otherwise
fades it over 400 ms. On the web, with no native splash, the picture fades in first.

A pack's Jest mock of Reanimated needs `useFrameCallback`, `measure`, `useAnimatedRef` and `useReducedMotion` to draw
the picture.

### A long page a few parts at a time (`Staged`, 0.22.0)

A stats screen's wells or an achievement list's rows, drawn all at once, hold the screen back until the last of them is
built: seconds on a budget phone, for parts past its bottom edge. `Staged` draws the `first` of its children with the screen
(default 1) and `step` more (default 1) each time what's drawn has reached the screen and the app has a moment. It draws no
view of its own, so the parts are flat siblings of what's round it (a stats page's gap still spaces them), and a part never
renders again as later ones come. Give it a `key` that changes with what's listed (a filter), so a longer list taking a
shorter one's place is drawn the same way.

`StatsScreen` draws the games' own sections in it, the first with the screen (none, under a pack's own `StatsSections`). Use
it inside a section of your own that is long: a pack's `AchievementList`, or a tab of its own (`statsTabs`).

```tsx
import { Staged } from '@tastic/shell'

<Staged first={8} step={3}>
  {rows.map((row) => (
    <AchievementRow key={row.id} {...row} />
  ))}
</Staged>
```

## Peer dependencies

None are bundled. The floors started as the versions PuckTastic and DuelTastic ran the shell on when
it became a package (the lower of the two where they differ), and some have been raised since for
what the shell started using (noted in the table).

| Peer | Floor | Used for |
| --- | --- | --- |
| `react`, `react-native` | >=19.3.0, >=0.88.0 | everything |
| `expo-router` | >=58.0.23 | the stack, the routes, `safeBack`, focus effects, the web tab title and each web page's metadata |
| `expo-font`, `@expo/vector-icons` | >=58.0.8, >=15.1.1 | the icon font and the pack's `fonts`, behind the splash screen |
| `expo-splash-screen`, `@rific/splash-gate` | >=58.0.10, >=0.3.0 | holding the splash screen until the theme, fonts and profiles are ready and the first screen is drawn |
| `expo` | >=58.0.0 | `isRunningInExpoGo`, so the splash screen's fade is set only where it can be |
| `expo-constants` | >=58.0.12 | the web tab title |
| `expo-blur` | >=58.0.4 | auto-paper's blur |
| `@rific/scroll-view`, `@react-native-masked-view/masked-view` | >=1.3.0, >=0.3.2 | the scroll fade (`FadingScrollView`, from `@rific/scroll-view/fading`, which needs no `react-native-keyboard-controller`) on the setup screens, Settings, Stats and Profiles |
| `expo-haptics`, `expo-keep-awake` | >=58.0.7, >=58.0.3 | the toaster's haptics, Keep Awake |
| `expo-audio` | >=58.0.11 | the UI sounds, through `@rific/feedback-press/audio` |
| `react-native-gesture-handler`, `react-native-reanimated`, `react-native-safe-area-context` | >=3.3.0, >=4.7.1, >=5.11.0 | the gesture root, auto-paper's dialogs and the loadout's fades, insets (with room for iPadOS's window controls) |
| `react-native-paper` | >=5.15.3 | text, icons, the toaster and feedback-press |
| `@reduxjs/toolkit`, `redux`, `react-redux`, `redux-persist`, `@react-native-async-storage/async-storage` | >=2.13.0, >=5.0.1, >=9.3.0, >=6.0.0, >=2.2.0 | the store and where it's saved |
| `@rific/auto-paper` | >=0.21.0 | the theme, its color and harmony pickers pressing with the game's sound and haptic (0.21.0's `pressables`) |
| `@rific/core` | >=0.6.0 | settings slices, Keep Awake, `safeBack`, and the test for a computer behind `useAtComputer` (0.6.0's `useIsTouchPrimaryDevice`) |
| `@rific/dialogs` | >=0.1.0 | every confirmation, the stats screen's `Page`, `ScreenFrame` around the stats screen, Profiles, Edit Profile and the toaster, and a pack's own dialog surface, titles and labels |
| `@rific/updater` | >=0.10.0 | the update toast and a failed update's (its `./toast` entry) |
| `@rific/feedback-press` | >=0.16.2 | haptic and sound settings, the UI sounds, and the controls auto-paper presses through |
| `@rific/toaster` | >=0.13.0 | toasts, the update toast's own time among them (0.13.0's `duration`) |
| `@tastic/core` | >=0.16.0 | the seat mode from the window's shape |
| `expo-system-ui` | >=58.0.7 | the window's own background, kept with the theme's |
| `react-native-sortables`, `@rific/gestures` | >=1.10.1, >=0.1.5 | a pass and play table's seats dragged into a new order and swiped away |
| `react-native-svg` | >=15.16.0 | the Players button's seat ring (hud's own dials are Skia, which a pack may not have) |
| `@tastic/hud` | >=0.57.0 | Settings, the loadout's panels (its Skia-free `/lobby` entry, new in 0.26.0; 0.27.1's options for a pack drawn on its own backdrop; 0.28.0's Ready pill; 0.29.0's leading Settings sections), How to Play, Settings' Profile row (0.37.0's `profilesRow`), a game's options as a list with one person (0.44.0's `OptionGroup` and `OptionActions`), the dials' measurements (0.45.0's `DIAL_SIZE` and the rest, which size the Players button beside them), a pack's own menus and dials (0.52.0's `MenuSurfaceProvider` and `DialFaceProvider`), Settings' web links (0.54.0's `links`) |
| `@tastic/profile` | >=0.38.0 | profiles and the shared roster, menus on a pack's own surface (0.36.0), the seat buttons, seat colors, the dividers in the stats screen's player picker (0.18.0's `dividerBefore`), and each profile's Edit Profile screen (0.22.0's `EditProfileScreen`, behind `EditProfileRoute`, with a pack's sections from 0.25.0), the seat buttons' captions (0.29.0), Profiles and Edit Profile with no header band in a landscape window (0.30.0's `maxContentWidth`), favorites (0.31.0's `groupProfiles` and Edit Profile's Favorite switch), a party's colors (0.32.0's `avoidSeatColorClash` for any number of seats), the menus' headings and profile rows (0.33.0's option `heading` and `profile`), the Players button (0.34.0's `SegmentedPicker`, its rows, faded counts and note, its `relayoutKey`, and its `ring` and `accessibilityDetail` for the seat ring and the CPUs' level; `ProfilePicker`'s `onRemove` and `removeLabel` for a seat's Remove row, and the guest row's Guest default), and a seat menu slid back into a party's quarter (0.35.0's `shift`, with hud 0.45.0) |
| `@tastic/achievements` | >=0.7.0 | `createGameStats`, `forgetProfileAchievements`, and Game Center (0.7.0's `./game-center`, native on iOS) |
| `@tastic/split-screen` | >=0.7.2 | the 2 Player loadout's two halves, each player's column at their own edge (0.7.1), the gaps beside the shared band giving way in a short window and the halves brought closer in a narrow one (0.7.2's `sideBySideGap` and `SIDE_BY_SIDE_GAP`), a party's quarters (0.7.0's `FourZoneLayout`), each at its own edge (0.7.2), and which open menu draws on top (0.7.2's numbered `*Elevated`) |
| `@tastic/edge-guard` | >=0.2.0 | Edge Guard during play (`useEdgeGestureGuard` on iOS, `edgeGuardScreenOptions` on Android) |

The two UI sounds every button plays (`assets/sounds/select.wav` and `notification.wav`) ship with the
package. They're quiet on purpose, well under a game's own sounds (about -45 and -40 LUFS), so a press is
felt more than heard. They play through `@rific/feedback-press/audio`'s `useAudioPool`, which imports
`expo-audio`.

Every press the shell draws goes through `@rific/feedback-press`, so it plays these sounds and ticks with
the Sound and Vibrate settings: its buttons, Home's and the stats screen's tabs, and toasts (the shell
hands `@rific/toaster` feedback-press's `Pressable`).

---

Made by [Infinite Token](https://www.infinitetoken.com), the team behind [Lumber](https://lumber.infinitetoken.com): end-to-end encrypted logging.
