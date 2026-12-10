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
computer, or in a window at least 700pt on its shortest side) its opponent menu offers 2, 3 and 4
Players, and three or four each get a quarter of the loadout, two to a side with the far pair turned to
face their end. A pack with no such game builds the same store and draws the same screens as before.

A turn-based game can take up to eight, passing one device round (`GameDefinition.passAndPlay`): its
loadout is a table (Jay, 2026-12-10, from AlphaTastic's). The game's name sits beside Back, Add player
just left of Settings, and each seat is an uncaptioned button saying who sits there (a profile by name,
a guest as Player and its place) in their color. A seat leaves by its remove glyph or a sideways swipe,
asking first where the game says something goes with it, and held still it can be dragged into a new
place in the turn order. One seat is a game alone; there's no opponent menu. The seats are the shell's
own (`table`), or the pack's (`PackDefinition.useTable`) for a pack that keeps more about each player,
and a game can show one seat's things at a time (`TableLoadout.perPlayer`), standings on the seats and a
New session button. One Ready, the shell's READY? pill, starts the round.

Every seat button names its seat in a small caption over it (0.20.0+, on `@tastic/profile` 0.29.0 and
`@tastic/hud` 0.40.0), as the stats screen's PLAYER and GAME pickers do: PLAYER over seat 1's button on
Home and in a loadout with one person, PLAYER 1 and PLAYER 2 in 2 Player's halves, and OPPONENT over
player 1's opponent button.
Inside, the menus head what they list (0.29.0+, on `@tastic/profile` 0.33.0): a seat button's
players under PLAYERS (`ProfilePicker`'s own heading), and the opponent button's CPU levels under CPU
(`getOpponentOptions`, a `heading` on the first level; a lone CPU row names itself) and its Player row
under PLAYERS. In a game for two (no party), while seat 2 isn't a person, the opponent menu lists the
profiles after Player too (0.29.0+, on `@tastic/profile` 0.33.0's `OptionPickerOption.profile`),
favorites first, player 1's own faded: picking one makes it 2 Player with that profile in seat 2, and
Player seats player 2's guest. Once a person sits there player 2 has their own button, so the menu
lists only the CPU (and Solo) and Player, for taking the seat back.

Built from the shell PuckTastic and DuelTastic each carried in `src/shell/` (made identical on
2026-10-28), so the packs and the next ones (CardTastic) share one copy. Part of the `@tastic`
package ecosystem, on [`@tastic/hud`](https://github.com/jayrdeaton/react-native-hud),
[`@tastic/profile`](https://github.com/jayrdeaton/react-native-game-profile) and
[`@tastic/core`](https://github.com/jayrdeaton/react-native-game-core).

## What's in here

- **`RootLayout`**: the root of the app (gesture root, safe area, fonts, Redux and its persist gate,
  the theme, profiles, every game's own provider, the splash gates,
  toasts, How to Play, the OTA update dialog) around expo-router's stack. The stack follows the app's
  own theme, not the phone's light or dark appearance: the status bar's text, the root window and the
  navigation theme's background (what shows in a sliding screen's corners during a push or pop).
- **Screens** for the routes: `HomeScreen` (the pack's hero, seat 1's button, a row per game, or a
  grid of preview tiles on a wide screen, split into tabs where the pack has them), `LoadoutRoute` and `PlayRoute` (`loadout/[game]`,
  `play/[game]`), `ProfilesRoute`, `EditProfileRoute` (`profile/[id]`, one profile's Edit Profile
  screen, which Profiles pushes with the profile's id or `new`; a profile made there is picked for the seat whose Manage opened Profiles) and `StatsScreen`.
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
  `useAppSettings`, `useGameGuide`, `useGuideCovering`, `useAtComputer`, `roundModeFor`, `humanSeatsFor`, `seatTwoFor`,
  `useParty`, `useSeating`, `useRoomForParty`, `usePartySeatColors`, `partySeatsFor`, `colorDistance`,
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

and `src/app/` holds seven thin routes:

```tsx
// _layout.tsx
export default function Layout() {
  return <RootLayout pack={pack} store={store} persistor={persistor} />
}

// index.tsx, profiles.tsx, profile/[id].tsx, stats.tsx
export default HomeScreen // ProfilesRoute, EditProfileRoute, StatsScreen

// loadout/[game].tsx and play/[game].tsx (PlayRoute): the web build is a static export
export function generateStaticParams() {
  return games.map((g) => ({ game: g.id }))
}
export default LoadoutRoute
```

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
| `titleStyle?` | The lettering of the pack's titles alone (a title font, AlphaTastic's), laid over each title's own type: Home's game cards, each loadout's header, the stats screen's title and game headings, every hud dialog's title (the shell mounts hud's `DialogHeaderStyleProvider` in the standard tone, so the big icon and accent color stay), each How to Play card's title (`@tastic/hud` 0.38.0+) and the Profiles and Edit Profile titles (`@tastic/profile` 0.27.0+). Needs `@tastic/hud` with `titleStyle` in the standard tone and on `BaseStatsScreen`. |
| `labelStyle?` | The lettering of the pack's small labels alone, laid over each one's own type: the stats screen's and Home's tabs, the stats screen's section headings (the Achievements tab's too, `@tastic/hud` 0.38.0+), the Settings sheet's sections, every `@tastic/profile` picker pill, a loadout's READY? (`@tastic/hud` 0.38.0+) and Edit Profile's headings (`@tastic/profile` 0.28.0+). The shell mounts hud's `LetteringProvider` with it and `titleStyle`. Needs `@tastic/hud` with `LetteringProvider` and `@tastic/profile` reading it. |
| `otaVersion` | The version label in Settings. |
| `useSettingsRules?` | A hook returning what goes first in every Settings dialog, above the shell's rows: the rules of the game it's opened in. Null where there's nothing (Home). |
| `SettingsSections?` | The pack's own Settings sections, in every Settings dialog, under the shell's rows and any a play screen adds. |
| `reducers?` | The pack's own store keys (what `SettingsSections` saves), beside the shell's and the games'. Never a key either already mounts. |
| `StatsSections?` | A section across the pack's games (a calendar of play), first on the stats screen's Stats tab, handed its two filters (`PackStatsSectionsProps`: `profileId`, null for Everyone; `gameId`, the one game picked, else null; and `gameIds`, the games picked: null for All Games, a Home tab's games, or `[gameId]`). |
| `AchievementSections?` | The same on the Achievements tab, above each game's own list, for achievements of the pack's rather than a game's. Not drawn in a pack with one `AchievementList`. |

For a pack for one player at a time (CardTastic, from Solitaire), each optional and off when unset, so
PuckTastic and DuelTastic draw what they always did:

| Field | |
| --- | --- |
| `Backdrop?` | A table drawn once behind the whole stack (Solitaire's felt). The stack's two layers go transparent (the screens' `contentStyle` and the navigation theme's `colors.background`, which React Navigation paints around every screen), the root window stays dark so light mode doesn't flash white on a push, Android's push and pop crossfade (its default holds the outgoing screen opaque), and Home, each loadout, the stats screen and Profiles draw transparent, with their buttons and tabs on the theme's surface (a loadout's Ready buttons too, filled with the seat's color once ready). |
| `foreground?` | The color of what those screens draw straight on the background (the hero, the corner buttons, headers), and at half strength a loadout's muted options. Unset is black or white with the theme. |
| `Provider?` | Mounted once around How to Play and the stack, inside the store, the theme, profiles and every game's `Provider` (one stats context across the pack's games). |
| `useScreenOptions?` | A hook returning stack screen options (`StackScreenOptions`), merged after the shell's own (a status bar style of the pack's own, Reduce Motion's crossfade). The shell's already follow the app's theme, and stay dark over a `Backdrop`. They also slide a replaced screen in as a pop (`animationTypeForReplace: 'pop'`) on every screen but a play screen, since a replace there is a way back with nothing beneath to pop to (`safeBack`'s fallback to Home, a `dismissTo` whose screen isn't on the stack). |
| `useFeedbackSounds?` | A hook returning the two sounds every button plays (`FeedbackSounds`: `selection`, `notification`), in place of the shell's two wavs. The shell's own make no players while Sound is off; a pack's pools can do the same with `useAudioPool`'s `enabled`, read from the store (`state.sound.enabled`), since the hook runs above feedback-press's provider. |
| `Toaster?` | The pack's own toaster, drawn in a frame over the whole app (inside the safe area) in place of the shell's. The toast provider is given no Paper, so nothing portals it out of the frame. |
| `edgeGuard?` | `false` leaves Edge Guard out of Settings (no edge controls, no Edge Guard plugin), and out of the play screens' options on Android. |
| `edgeGuardDefault?` | `true` starts Edge Guard on in a fresh install, for a pack whose games are played right at the screen's edges, where one stray edge swipe leaves a match. Off when absent, and ignored with `edgeGuard: false`. The player can still turn it off in Settings, and a saved setting stays as it was. |
| `seatTheme?` | `(colors, dark) => ({ color, harmony })`: the theme the seats' colors make (a muted seed from seat 1's color), applied whenever they or dark mode change and as a fresh install's theme, in place of a triad of the raw colors. With it, `useSeatColors` reads each seat's color from where it's remembered (`seatColors`) rather than from the theme. |
| `previewColor?` | `(hex, dark) => string`: how every profile color is drawn (the seat buttons and their swatches on Home and in the loadouts, a loadout's Ready button and seat controls, each `ProfileChip`), mounted as `@tastic/profile`'s `ProfileColorProvider`. Saved colors stay as picked. |
| `guide?` | The pack's own How to Play (`PackGuide`: `version`, `selectVersionSeen`, `markSeen`, `getSteps({ touch })`), for cards that teach every game with none of its own at once: shown over the board the first time any of those games is started (0.23.0; on Home's first launch before), and replayed from Home's Settings. Each of those games' play screens holds while `useGuideCovering()` is true (see [How to Play](#how-to-play)). Its seen version is a key of the pack's own. |
| `HowToPlay?` | The dialog every set of How to Play cards is drawn in (hud's `HowToPlayDialogProps`), in place of hud's `HowToPlayDialog`: a pack's own around it, such as a theme that keeps its titles readable (0.23.0). |
| `guestLabel?`, `nullLabel?` | Seat 1's button on Home and in every loadout: the chip's label for a guest (default `'P1'`) and the guest row's in its menu. A 2 Player loadout's seat 2 button takes the same two (its guest default `'P2'`). |
| `guestStats?` | The stats screen keeps a guest's stats under `GUEST_PLAYER_ID` (`'guest'`): a Guest entry between Everyone and the profiles once a profile exists, and the screen opens on seat 1's player. Without it the screen opens on Everyone, where guests count. |
| `useTable?` | A hook returning the pass and play table (`TableSource`) for a pack that keeps more about each player than a profile and a color (AlphaTastic: each player's own art, packs and stats, and its sessions' standings). Its seats (`TableSeatEntry`: `id`, `profileId`, `color`) in turn order, the one shown (`focusedId`, with `TableLoadout.perPlayer`), and `add`, `remove(id)`, `reorder(ids)`, `focus(id)`, `seatProfile(id, profileId)` and `setColor(id, color)`, with an optional `wrapSeat(id, button)` drawn around each seat's button. Unset, the shell keeps the table itself (its `table` key). |
| `useStatsPlayer?` | A hook returning the profile id the stats screen opens on, for a pack that keeps its own idea of who is playing (AlphaTastic's active player). Null, or an id not on the roster, opens on Everyone. Takes precedence over `guestStats`' opening on seat 1. |
| `AchievementList?` | One achievement list across the pack's games, on the Achievements tab, with the game picker hidden there. |
| `statsTabs?` | Tabs of the pack's own between Stats and Achievements (`PackStatsTab`: `value`, `label`, `Content`, handed both filters). With them every tab is as wide as its label, with no icons, so three fit a phone. |
| `resetStats?` | The stats screen's Reset where the pack resets stats itself (`PackStatsReset`: a `useReset` hook returning `(profileId) => void`, and the `labels` for a player's name, Guest, or `null` for Everyone). It follows the player picker, not the game picker. |
| `statsGameTitles?` | `false` leaves each game's name off its sections on All Games, where the sections name it. |
| `newProfileColor?` | A new profile's starting color on its Edit Profile screen. Unset is auto-paper's first swatch. |
| `ProfileSections?` | `ComponentType<{ profile }>`: the pack's own sections on a saved profile's Edit Profile screen, under Color and above Delete Profile, drawn with `@tastic/profile`'s `EditProfileSection` and `EditProfileRow`. A pack with online play puts its `ProfileOnlineSection` (`@tastic/profile/online`) there. |
| `usePickerAlign?` | `(open, contentWidth, contentHeight) => AlignResult` (`PickerAlign`), a hook: where seat 1's menu on Home, both seat buttons' menus in a loadout's one-human row (2 Player keeps each menu in its own player's half) and the stats screen's two pickers open. It was added because hud's own placement measured a button in a frame turned by `@tastic/core`'s drawn rotation against the upright window (Solitaire's `useFrameAutoAlign`); nothing turns since core 0.15, so a pack may no longer need one. (A profile's color swatch used it too, until the swatches moved onto the Edit Profile screen.) Unset is hud's placement. |
| `resumeHref?` | `(gameId) => Href \| null`: where a cold launch goes back into a resumable game, for a pack with more than one way to be playing it. Null, or unset, is the game's play screen. |
| `homePlayerPicker?` | `false` leaves seat 1's button off Home, for a pack whose every game opens a loadout, where the player is picked anyway. |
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
| no `seatTwo` (nor `sideBySideWhenWide`) | A game for one player: its loadout has no opponent button, every round is solo (`useActiveRound` falls back to `'solo'`), and its How to Play describes a solo round. |
| `maxPlayers?: 3 \| 4 \| 5 \| 6 \| 7 \| 8` | How many people can play it at once, for a game more than two can. Its opponent menu offers 2, 3 and 4 Players up to this in place of its Player row where there's room (`useRoomForParty`); anywhere else the menu is as without it, and a saved 3 or 4 Players reads as 2. Three or more is a `'party'` round. Past 4 only with `passAndPlay`: a game whose players share the screen at once reads more as 4. |
| `passAndPlay?` | Its players take turns on one device, handing it round, rather than sharing the screen at once. Its loadout is a table (`TableLoadoutScreen`, in place of the two-seat loadout): the game's name beside Back, Add player just left of Settings (up to `maxPlayers`, as many as 8, on any screen), and a seat button for each person, uncaptioned, a guest named Player and its place, a profile by name, each menu marking the others' colors and profiles taken. A seat leaves by its remove glyph (on every seat once there are two) or a sideways swipe, and a seat held still is dragged into a new place in the turn order; one seat is always left. There's no opponent menu and `seatTwo` isn't read: one seat is a `'solo'` round, two `'twoPlayer'`, three or more a `'party'`, whose seats `useActiveRound(game, defaults, 'table')` gives as `TableSeat`s with `table`, who sat in each and in which color, in turn order; `useLoadout` is handed them too (a method, so a game for up to four keeps a hook typed for `PartySeat`s), and How to Play's `GameGuideContext` gets no `partySeats` for it. People only: `partyCpus` isn't read, and neither are `sideBySideWhenWide` and `sideBySideAtComputer`. The seats are the shell's own `table` key, seat 1's color and profile being Home's player's, or the pack's (`PackDefinition.useTable`). What the game puts on the page is `GameLoadout`'s `table`, `onReady`, `readyDisabled`, `footer` and `overlays`. |
| `partyCpus?` | A round can have more CPUs than seat 2's, up to `maxPlayers` riders in all, on any device: one person against two or three, or CPUs beside two or three people, all at the game's own `cpuDifficulty`. People have the first seats and CPUs the rest (the active round's `cpuSeats`), and the loadout is laid out for the people alone. Player 1's opponent menu then asks for players, CPUs and the CPUs' level, a row each opening its choices. The CPUs' colors are worked out from the people's, in every game of a pack where any sets this: a CPU keeps its seat's (`seatColors`, `partySeatColors`) unless it's too near a person's, and there's no Color row to pick one in. Only read with `maxPlayers`. Unset, a party is all people. |
| no `'cpu'` in `seatTwo` | A game with no CPU, such as `['nobody', 'person']`. Seat 2's saved choice is the whole pack's and starts on the CPU, so `seatTwoFor` reads a choice a game doesn't offer as the CPU where it has one, and as its first choice where it has none: a fresh install opens this game's loadout on that choice, its How to Play describes it, and `useActiveRound` falls back to it. The saved choice only changes when player 1 picks another. |
| no `useLoadout` | Nothing to set up first: Home opens its play screen straight away, after its How to Play the first time (where that isn't over its board), and a link to its loadout plays it. Its rule variants go in its play screen's Settings: `<SettingsDialog>` takes `children`. |
| no `cpuDifficulty` (in `GameLoadout`) | A CPU with no levels: player 1's opponent menu offers one plain CPU. |
| `resumable` | A cold launch drops the player back into its play screen if they left the app there rather than backing out of it, with its loadout (when it has one) and Home beneath it, as if they'd walked there, so every way back is a pop. The shell remembers only which game (`lastActiveGame`); the game saves and restores its own board. |
| `Preview` | Drawn on Home in place of the icon (`GamePreviewProps`: `width`, `height`, the seats' colors, `dark`), in a box of `PREVIEW_ASPECT` (360:200), a frame after Home first paints. While any game has one, Home shows tiles: rows upright, and on a wide screen a grid beside the hero and seat 1's button. A game without one keeps its icon. |
| no `icon` | Only with a `Preview`, which Home draws in its place. |
| no `Provider` | A game whose stats live in the pack's own `Provider`. |
| no `AchievementList`, no `resetStats` | A game whose achievements are in the pack's one list, and whose stats the pack resets (`PackDefinition.AchievementList`, `resetStats`). |
| no `guide` (`GuidelessGameDefinition`) | A game the pack's own `guide` teaches: its tile opens without cards, and the pack's open over its board the first time any such game is started. A `GameDefinition` keeps `guide` required, so a pack's code that reads its games' cards keeps compiling; `PackDefinition.games` takes either (`PackGameDefinition`). |
| `Rules` | Its tile's rules button opens this sheet (`GameRulesProps`: `visible`, `onDismiss`) in place of its How to Play. It portals into a host inside Home's frame, so it's laid out against Home's safe area. |
| `keepStatusBar` | Its play screen keeps the status bar. Unset, every play screen hides it for the whole round. |

A game never imports another game, and the shell never imports a game: games reach the shell only
through the pack (`usePack()`).

`useLoadout(mode, humanSeats)` (the people in the round) returns the game's part of the loadout (`GameLoadout`), built from its own saved
settings for the round `mode` seat 2 makes:

| Field | |
| --- | --- |
| `roundSettings` | The settings the round plays with, committed (liveplay's `activeRound.settings`) once every human seat is Ready. The play screen reads them back with `useActiveRound`. |
| `options` | `(props: LoadoutOptionsProps) => ReactNode`: the match-options row (board, rules, puck), drawn under the loadout's popover `host` in its colors (`accentColor`, `mutedColor`, `onAccentColor`, `dark`). `onRandomize` and `onReset` are undefined while the loadout folds them into its shared action band. `titleShown` says whether the loadout's header already names the game (beside Back, as the stats screen's title): everywhere but 2 Player face to face, whose back and settings fold into the band between the players, so a game that names itself among its options does so only when it's false. `compact` (0.29.0+) is the form to draw them in: `false` with one person, who has the screen, for a full-width list of settings with titles and captions; `true` whenever two or more people share it (face to face, side by side at a computer, a party), for the compact row of dials that leaves each their half. Draw both from one description with `@tastic/hud`'s `OptionGroup` (0.44.0+) handed `compact`, its `SectionedDropdown`s becoming rows or dials. With one person the list runs the screen's width in a scroll view whose edges fade while there's more to scroll (auto-paper's `FadingScrollView`), every menu inside keeping within it (hud's `PopoverBoundsProvider`); seat 1's controls (Box Hockey's Shot style) are the list's last row, and the seat buttons and Ready sit in a footer under it, always on screen, clear of the home indicator. Ready looks the same while a menu is open, and a press on it, or anywhere in the footer outside the menu, closes the menu without readying. 2 Player face to face (0.29.0+, on `@tastic/split-screen` 0.7.1) gives each person the same at their own edge of the screen: their controls (`seatControl`), then their seat buttons, then Ready nearest the edge, clear of the home indicator for player 1 and the Dynamic Island for player 2, turned to face them, with the dials in the band between. `covered` is true while the loadout is out of sight or under Settings, for options that animate or play something to hold still. |
| `placesSeats?` | With one person the seat buttons sit in the footer under `options`, over Ready. `true` passes them to `options` as `seats` instead (seat 1's controls with them), so a game can put them where it likes (CardTastic: first, above its Daily Deal and rules); the footer then holds Ready alone. 2 Player's seats stay in each person's half. |
| `drawsReady?` | With one person Ready sits in the footer under `options` (under the seat buttons). `true` draws no Ready and passes `options` an `onReady` that starts the round, for a game that starts it from a control of its own (CardTastic's solitaire games: a New Deal or Continue row in a card, as their Daily Deal's); the footer then holds the seat buttons alone, and with `placesSeats` too there's no footer. 2 Player's Ready buttons stay in each person's half. |
| `table?` | For a `passAndPlay` game (`TableLoadout`): `perPlayer` (each player has their own things on the page: the seats come first, over the options, a press on a seat shows that seat's rather than opening its menu, the seat shown is ringed and only it has a remove glyph; unset, the options are the table's and the seats sit in the footer over Ready), `badge(id)` (a seat's standing, `{ text, spoken }`, on its top-right corner), `newSession` (`{ message, onConfirm }`: a New session button after the seats, its confirm saying `message`), `removalMessage(id)` (what goes with a seat leaving: a confirm says it first; null leaves straight away) and `switchMessage(id, nextName)` (the same for a seat changing who sits there). |
| `onReady?`, `readyDisabled?` | A `passAndPlay` game's own start in place of the round the table commits, and Ready held off and dimmed while there's nothing to play. |
| `footer?`, `overlays?` | A `passAndPlay` game's own things under Ready (AlphaTastic's New Puzzle), and its own layers over the page (its pack chooser, its confirms). |
| `optionIds` | The popover ids the options row opens, so the loadout lifts the row while one is open: a dial's id, which its list row's menu opens under too. |
| `randomize`, `reset` | The loadout's randomize and reset buttons. |
| `seatControl` | `(seat, host, look) => ReactNode \| undefined`: a human seat's controls picker (shot style, keys) in `look`'s colors (`SeatControlLook`: `accentColor`, `seatColor`, `mutedColor`, `dark`), or undefined where the game has none. With one person, unless `placesSeats`, seat 1's is drawn inside an `OptionGroup` as the list's last row (0.29.0+), so a `SectionedDropdown` (hud's `ControlSchemePicker` is one) is a row there and a dial everywhere else. |
| `partySeatControl?` | The same for seats 3 and 4, in a game that sets `maxPlayers`. Its own field so a game for two keeps a `seatControl` that only knows seats 1 and 2. |
| `cpuDifficulty?` | The CPU's levels (`{ value, options, onChange }`, the options hud's `MenuOption`s), saved per game, in player 1's opponent menu. Left out by a game with no seat 2, or whose CPU has no levels. |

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

- `createPlayerSettings({ id, defaults, distinctControls })`: a game's loadout settings, kept per
  player. `defaults` holds every setting, with `controlScheme` (`{ 1, 2 }`) for each seat's controls (seats
  3 and 4 get theirs in a party of people, with or without a default).
  The match settings follow seat 1's player (only what they changed is saved, so a setting added later
  starts at its default), and each seat's controls follow the player in it (seat 2's only for a
  person). `distinctControls`, optional, lists every control in menu order where two seats can't
  share one (a desktop key cluster): a seat that would get one an earlier seat has shows and plays the first
  that none of them is using, never saved. It returns `reducers` (`<id>Settings` and `<id>Controls`, for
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
  `resetAll()`.
- `createGameGuideSlice(mountKey)`: which version of a game's How to Play a player has finished or
  skipped, under the game's own key: `{ actions: { markSeen }, reducer, selectVersionSeen }`, for its
  `GameGuide`. Unlike hud's `createGuideSlice`, a saved store without the key reads as not seen, so a
  game added to a pack in an update shows its cards to everyone.
- `onProfileRemoved(reducer, forget)`: wraps a game's reducer so it runs `forget(state, profileId)`
  when the Profiles screen deletes a profile (not when a sibling app's roster sync drops one).
  `forgetProfileAchievements(dropStats)` is a `forget` for a `createAchievementsSlice` state: it drops
  the profile's unlocks, and its stats through `dropStats(stats, profileId)`.

### Hooks and helpers

`RootLayout` mounts every provider these read.

- `usePack()`: the `PackDefinition`. `usePackGame(id)`: one of its games, or undefined for an id the
  pack doesn't have. `PackProvider` (`pack`, `children`) provides them.
- `useProfiles()`: `profiles`, `lastSelected` (each seat's profile id, or null), `loaded`,
  `createProfile(input)`, `updateProfile(id, patch)`, `deleteProfile(id)` (which also clears it from
  any seat) and `selectProfile(seat, profileId)`. Its `ProfilesProvider` reconciles the saved roster
  with `@tastic/profile`'s shared one in the App Group `group.com.infinitetoken.tastic` once at launch
  (`loaded` turns true then, and the splash screen waits for it) and keeps the two in step.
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
  come to in one game (`Seating`): `{ seatTwo, mode, partySeats, cpuSeats, humanSeats, playerCounts, players, cpus,
  riders }`.
- `usePartySeatColors(seats, cpuSeats?)`: `{ colors, handleColorChange }`, every seat's color (a profile's pick, or
  the seat's guest color, each later seat moved off the earlier ones, and then the CPUs', worked out from
  those), for drawing seats 3 and on (up to 8 in a `passAndPlay` game).
  `handleColorChange(seat, color)` changes theirs; seats 1's and 2's are `useSeatColors`' to change.
- `colorDistance(a, b)`: how far apart two colors look, from 0 (the same) to about 1 (black and white),
  in OKLab; `Infinity` for a color it can't read. Under about 0.15 two riders look alike on a board.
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
  from its Settings is open (see [How to Play](#how-to-play)); false everywhere else.
- `useGuideReplay()`: on a play screen, a function that shows the game's How to Play cards over its board
  again (its own, or the pack's for a game they teach), holding the game through `useGuideCovering()`
  until they close. The shell's `SettingsDialog` reads it itself; a pack with a Settings dialog of its own
  on a play screen can call it. Undefined outside a play route, over a `<PlayRoute guide={false} />`, for a
  game with no cards to show, and while the first time's cards are up.
- `useAtComputer()`: true on the web without a touch-first screen (`@tastic/core`'s
  `useIsTouchPrimaryDevice`), where `sideBySideAtComputer` and `MatchChips` see a computer.
- `roundModeFor(seatTwo)`: `'cpu'` is `'vsCpu'`, `'person'` `'twoPlayer'` and `'nobody'` `'solo'`.
  `humanSeatsFor(mode)`: the seats that press Ready, `[1, 2]` in 2 Player and `[1]` otherwise (a party's are
  its own people, `useSeating`'s `humanSeats`); `partySeatsFor(players)`: the seats of a party of that many.
  Types: `Seat` is 1 or 2, `PartySeat` 1 to 4, `TableSeat` 1 to 8 (a party's seats or a `passAndPlay` game's), `CpuSeat` 2 to 4, `PlayerCount` 2 to 8 (past 4 only in a `passAndPlay` game), and `RoundMode` a
  `TwoSeatRoundMode` (`'vsCpu'`, `'twoPlayer'`, `'solo'`) or `'party'`.
  `seatTwoFor(saved, choices)`: seat 2's saved choice as one game reads it (see `GameDefinition`).
- `SettingsDialog` (`SettingsDialogProps`): `visible`, `onDismiss`, `onShowHowToPlay` (optional: shows
  the How to Play row, as a loadout does; a play screen leaves it out and gets the row anyway, replaying
  the game's cards over the board, `useGuideReplay`), `showProfile` (optional:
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

Either way they replay from the tile's rules button (in a game without `Rules`) and its loadout's
Settings, and the pack's own from Home's Settings; finishing or skipping a replay counts as having seen
them.

### On every pack (0.2.0)

Six fixes CardTastic's move brought to every pack's screens: Home's press-away overlay sits in the
scroller beside seat 1's button in the upright layout (as the frame's first child it was under the whole
scroller, so a press on a row played the game), seat 1's menu closes on every change of window, both of
Home's scrollers fade out at an edge with more past it (auto-paper's `FadingScrollView`), a press
anywhere on the stats screen (its header and margins too) closes a picker's menu, the stats screen's
column is capped at 640pt in the wide layout, with Back in the window's corner and no header band, the tabs
beside Back (hud 0.41's `BaseStatsScreen`), and Profiles' roster is capped at 640pt in the wide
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
  players (the top corners are the far player's end); at a computer (`useAtComputer`: the web without
  a touch-first screen), the page's top corners always.
- **When:** faded out over `MATCH_CHIPS_FADE_MS` (150) and not pressable while `playing`, back the moment
  it stops; up all match at a computer.
- **Look:** a 24 icon in the theme's full contrast on a translucent chip of the page's color.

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
| `expo-router` | >=58.0.23 | the stack, the routes, `safeBack`, focus effects, the web tab title |
| `expo-font`, `@expo/vector-icons` | >=58.0.8, >=15.1.1 | the icon font and the pack's `fonts`, behind the splash screen |
| `expo-splash-screen`, `@rific/splash-gate` | >=58.0.10, >=0.2.3 | holding the splash screen until the theme, fonts and profiles are ready and the first screen is drawn |
| `expo-constants` | >=58.0.12 | the web tab title |
| `expo-blur`, `@react-native-masked-view/masked-view` | >=58.0.4, >=0.3.2 | auto-paper's blur and its scroll fade, Home's fading scrollers |
| `expo-haptics`, `expo-keep-awake` | >=58.0.7, >=58.0.3 | the toaster's haptics, Keep Awake |
| `expo-audio` | >=58.0.11 | the UI sounds, through `@rific/feedback-press/audio` |
| `react-native-gesture-handler`, `react-native-reanimated`, `react-native-safe-area-context` | >=3.3.0, >=4.7.1, >=5.11.0 | the gesture root, auto-paper's dialogs and the loadout's fades, insets (with room for iPadOS's window controls) |
| `react-native-paper` | >=5.15.3 | text, icons, the toaster and feedback-press |
| `@reduxjs/toolkit`, `redux`, `react-redux`, `redux-persist`, `@react-native-async-storage/async-storage` | >=2.13.0, >=5.0.1, >=9.3.0, >=6.0.0, >=2.2.0 | the store and where it's saved |
| `@rific/auto-paper` | >=0.14.0 | the theme |
| `@rific/core` | >=0.5.0 | settings slices, Keep Awake, `safeBack` |
| `@rific/feedback-press` | >=0.15.0 | haptic and sound settings, the UI sounds |
| `@rific/toaster` | >=0.10.1 | toasts |
| `@tastic/core` | >=0.16.0 | the seat mode from the window's shape, the root background, the test for a computer behind `useAtComputer` (0.16.0's `useIsTouchPrimaryDevice`) |
| `react-native-sortables`, `@rific/gestures` | >=1.10.1, >=0.1.5 | a pass and play table's seats dragged into a new order and swiped away |
| `@tastic/hud` | >=0.44.0 | Settings, the stats screen, the loadout's panels (its Skia-free `/lobby` entry, new in 0.26.0; 0.27.1's options for a pack drawn on its own backdrop; 0.28.0's Ready pill; 0.29.0's leading Settings sections), How to Play, and `ScreenFrame` around the stats screen, Profiles, Edit Profile and the toaster (0.34.0, where `RotatedFrame` became `ScreenFrame`), a pack's lettering (0.35.0's `LetteringProvider`), Settings' Profile row (0.37.0's `profilesRow`), the stats screen with no header band in a landscape window (0.41.0's `tabs` and `maxContentWidth`), a party's seats taken by several others (0.42.0's `takenColors` and `takenProfileIds`), a game's options as a list with one person and every dialog's header compact (0.44.0's `OptionGroup`, `OptionActions` and `DialogHeader`) |
| `@tastic/profile` | >=0.33.0 | profiles and the shared roster, the seat buttons, seat colors, the dividers in player 1's opponent menu (0.18.0's `dividerBefore`), and each profile's Edit Profile screen (0.22.0's `EditProfileScreen`, behind `EditProfileRoute`, with a pack's sections from 0.25.0), the seat buttons' captions (0.29.0), Profiles and Edit Profile with no header band in a landscape window (0.30.0's `maxContentWidth`), favorites (0.31.0's `groupProfiles` and Edit Profile's Favorite switch), the opponent menu's questions and a party's colors (0.32.0's `QuestionPicker` and `avoidSeatColorClash` for any number of seats), the opponent menu's headings and its profiles (0.33.0's option `heading` and `profile`) |
| `@tastic/achievements` | >=0.6.0 | `createGameStats`, `forgetProfileAchievements` |
| `@tastic/split-screen` | >=0.7.1 | the 2 Player loadout's two halves, each player's column at their own edge (0.7.1), and a party's quarters (0.7.0's `FourZoneLayout`) |
| `@tastic/edge-guard` | >=0.2.0 | Edge Guard during play (`useEdgeGestureGuard` on iOS, `edgeGuardScreenOptions` on Android) |

The two UI sounds every button plays (`assets/sounds/select.wav` and `notification.wav`) ship with the
package. They play through `@rific/feedback-press/audio`'s `useAudioPool`, which imports `expo-audio`.

---

Made by [Infinite Token](https://www.infinitetoken.com), the team behind [Lumber](https://lumber.infinitetoken.com): end-to-end encrypted logging.
