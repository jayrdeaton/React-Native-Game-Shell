import type { PaletteTone, Surfaces, ThemeAppearance, ThemeSettings } from '@rific/auto-paper'
import type { DialogSurfaceProps } from '@rific/dialogs'
import type { SettingsLinks } from '@rific/dialogs/settings'
import type { PaperModuleShape } from '@rific/feedback-press'
import type { DialFace, MenuSurface, PopoverHost } from '@tastic/hud/chrome'
import type { GuideStep, HowToPlayDialogProps } from '@tastic/hud/guide'
import type { MenuOption } from '@tastic/hud/lobby'
import type { Profile } from '@tastic/profile'
import type { FontSource } from 'expo-font'
import type { Href, Stack } from 'expo-router'
import type { ComponentProps, ComponentType, ReactNode } from 'react'
import type { TextStyle } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import type { Action, Reducer } from 'redux'

import type { ShellState } from './redux/shellState'

// The two seats every game in a pack shares: seat 1 is whoever picked a player on Home, seat 2 is
// the CPU, a second person, or (only in a game with a solo mode) nobody at all.
export type Seat = 1 | 2

// The seats of a party round: three or four, people and CPUs, in a game that sets GameDefinition.maxPlayers.
// Seats 1 and 2 are the two above, across the table from each other as in 2 Player; seat 3 sits beside seat 1
// and seat 4 beside seat 2. A pack with no such game never sees 3 or 4.
export type PartySeat = 1 | 2 | 3 | 4

// Any seat at a table: a party's four, or a pass and play game's up to eight (GameDefinition.passAndPlay), whose
// people take turns on one screen, so 5 to 8 sit nowhere in particular. Its own type so a game for up to four keeps
// PartySeat as it was; the seat memory (profiles, colors) and a pass and play round's seats take any of these.
export type TableSeat = PartySeat | 5 | 6 | 7 | 8

// The seats of a party the CPU can have: any but player 1's, after the people's (GameDefinition.partyCpus).
export type CpuSeat = 2 | 3 | 4

// How many players player 1 picked (OpponentPicker's 2, 3 and 4 Players rows, up to 8 in a pass and play game).
export type PlayerCount = 2 | 3 | 4 | 5 | 6 | 7 | 8

// Who sits in seat 2. One value for the whole pack (shell/redux/opponentSlice.ts), so the same two
// people stay set up from one game to the next.
export type SeatTwo = 'cpu' | 'person' | 'nobody'

// What a round is, from seat 2: a CPU opponent, two people on one device, or one player alone.
export type TwoSeatRoundMode = 'vsCpu' | 'twoPlayer' | 'solo'

// The same, or three or four riders (only in a game that sets GameDefinition.maxPlayers).
export type RoundMode = TwoSeatRoundMode | 'party'

export function roundModeFor(seatTwo: SeatTwo): TwoSeatRoundMode {
  return seatTwo === 'person' ? 'twoPlayer' : seatTwo === 'nobody' ? 'solo' : 'vsCpu'
}

// Seat 2's saved choice in one game (GameDefinition.seatTwo). The saved choice is the whole pack's, so
// a game can be handed one it doesn't offer: that reads as the CPU where the game has one (a saved
// 'nobody' in a game without a solo mode), and as the game's first choice where it has none (a fresh
// install's saved CPU, in a game offering ['nobody', 'person'], is Solo). A game with no seat 2 at all
// (no seatTwo) is always nobody, so it plays solo.
export function seatTwoFor(saved: SeatTwo, choices: readonly SeatTwo[] | undefined): SeatTwo {
  if (!choices?.length) return 'nobody'
  if (choices.includes(saved)) return saved
  return choices.includes('cpu') ? 'cpu' : choices[0]
}

// Seat 2's choices in one game on this device: a game whose people need a touch screen (GameDefinition.peopleNeedTouch)
// has no 'person' at a computer.
export function seatTwoChoices(game: Pick<GameDefinition, 'seatTwo' | 'peopleNeedTouch'> | undefined, atComputer: boolean): readonly SeatTwo[] | undefined {
  const choices = game?.seatTwo
  return choices && game?.peopleNeedTouch && atComputer ? choices.filter((choice) => choice !== 'person') : choices
}

// The players who take part in a round and have to press Ready: a CPU and nobody don't. A party round's
// are its own seats (partySeatsFor).
export function humanSeatsFor(mode: TwoSeatRoundMode): Seat[] {
  return mode === 'twoPlayer' ? [1, 2] : [1]
}

// The seats of a party round of this many people.
export function partySeatsFor(players: PlayerCount): TableSeat[] {
  return ([1, 2, 3, 4, 5, 6, 7, 8] as const).slice(0, players)
}

// A seat at a pass and play game's table (GameDefinition.passAndPlay), as the table loadout draws it.
export interface TableSeatEntry {
  // The seat's own for as long as it's at the table, whatever its place (p1, p2 and so on in the shell's table).
  id: string
  // Who sits there: a profile's id, or null for the seat's guest. A profile the roster no longer has reads as the guest.
  profileId: string | null
  // The seat's color, as its button and the board draw it.
  color: string
}

// Where a pass and play table's seats live and how they change (PackDefinition.useTable): the shell's own table
// (redux/tableSlice.ts), or a pack's that keeps more about each seat than who sits there and their color.
export interface TableSource {
  // In turn order: one to eight.
  seats: readonly TableSeatEntry[]
  // The seat whose things the page shows, in a game where each player has their own (TableLoadout.perPlayer).
  focusedId: string | null
  // A seat at the end; nothing past eight.
  add: () => void
  // Never the last seat. Called once the table loadout has asked, where its game says something goes with the seat.
  remove: (id: string) => void
  // Every seat's id, in its new order.
  reorder: (ids: readonly string[]) => void
  focus: (id: string) => void
  // Who sits in a seat: a profile, or null for the seat's guest.
  seatProfile: (id: string, profileId: string | null) => void
  setColor: (id: string, color: string) => void
  // Wraps a seat's button, for a context of the pack's own around its menu (how its swatches are drawn).
  wrapSeat?: (id: string, button: ReactNode) => ReactNode
}

// One seat of a pass and play round, as the table loadout committed it (ActiveRound.table): who sat there and in
// which color, in turn order. `seat` is its place at the table.
export interface TableRoundSeat {
  seat: TableSeat
  profileId: string | null
  name: string
  color: string
}

// A pass and play game's table, in its loadout (GameLoadout.table).
// A second pill beside Ready on a pass and play table (GameLoadout.secondAction).
export interface TableSecondAction {
  label: string
  onPress: () => void
  accessibilityHint?: string
  disabled?: boolean
}

export interface TableLoadout {
  // Each player has their own things on the page (their settings, their packs), so the page shows one seat's at a
  // time: a press on a seat that isn't shown shows it (the TableSource's focus), ringed; a press on the one shown
  // opens its menu, and only its menu has Remove. Unset, the options are the table's: every press opens that seat's
  // menu, and every seat's has Remove once there are two. Either way the seats come after the options in the one
  // scrolling list, resting over Ready (the one thing fixed) while it all fits.
  perPlayer?: boolean
  // A seat's standing this session, on its button's corner (text) and read to a screen reader (spoken, after the
  // seat's name), or null for none.
  badge?: (id: string) => { text: string; spoken: string } | null
  // While there's a session to clear: New session after the seats, asking first with this message.
  newSession?: { message: string; onConfirm: () => void } | null
  // What goes with a seat if it leaves (its standing), asked before it does, or null to let it go straight away.
  removalMessage?: (id: string) => string | null
  // The same for switching who sits in a seat (a new profile, or the guest), with the name of who would sit there.
  switchMessage?: (id: string, nextName: string) => string | null
}

// What the loadout's match-options row is handed (see GameLoadout.options): the popover host it
// shares with seat 1's panel, and the colors the row draws with.
export interface LoadoutOptionsProps {
  host: PopoverHost
  accentColor: string
  mutedColor: string
  onAccentColor: string
  dark: boolean
  // Undefined while the loadout folds randomize/reset into its shared action band instead.
  onRandomize?: () => void
  onReset?: () => void
  // With one person, player 1's row of buttons (their seat's, the opponent's and their controls), for a
  // game whose loadout sets placesSeats to put where it likes. Undefined otherwise.
  seats?: ReactNode
  // With one person, what starts the round (player 1 readying up), for a game whose loadout sets
  // drawsReady to draw its own start among its options. Undefined otherwise.
  onReady?: () => void
  // Whether the loadout's header already shows the game's name (beside Back, as the stats screen's
  // title does): everywhere but 2 Player face to face, whose back and settings fold into the band
  // between the players. A game that names itself among its options does so only when this is false.
  titleShown: boolean
  // The form the options take (Jay, 2026-12-05): false with one person, who has the screen to
  // themselves, for a full-width list of settings with titles and captions (hud's OptionGroup and
  // SectionedDropdown, not compact); true whenever two or more people share the screen (face to face,
  // side by side, a party), for the compact row of dials that leaves each player their half. The list
  // sits in a scroll view, which is the bounds every menu inside it keeps within (hud's
  // PopoverBoundsProvider), and stretches to its width, so the options can run full width.
  compact: boolean
  // Whether the loadout is out of sight (another screen over it) or under its Settings sheet: nothing on it should
  // move or play while it is.
  covered: boolean
}

// What a loadout's backdrop is handed (GameLoadout.backdrop), on LoadoutScreen and TableLoadoutScreen alike.
export interface LoadoutBackdropProps {
  // The safe area's insets, and how far down the header reaches (its row under the top inset), to frame what it shows
  // clear of them.
  insets: { top: number; bottom: number; left: number; right: number }
  headerHeight: number
  // How far up from the bottom of the screen the loadout's controls reach, on the frosted sheet they rest on over a
  // backdrop: the room between headerHeight and it is the backdrop's to show what matters in. 0 until it's measured,
  // and where the controls aren't on a sheet (two or more people's halves and quarters).
  sheetHeight: number
  // How much of the controls on that sheet shows, 1 unless the backdrop sets it. Given only where the sheet is solid
  // (Android, or with Blur off), which cuts off whatever of the backdrop is behind it: one that moves out from under the
  // sheet as the loadout is come back to can set 0 as `focused` turns true, and bring it to 1 as it gets clear. Always bring
  // it back: a loadout left at 0 has no Ready to see. The header isn't held.
  controlsShown?: SharedValue<number>
  dark: boolean
  // Whether the loadout is out of sight or under its Settings sheet: nothing on it should move while it is.
  covered: boolean
  // Whether the loadout is the screen in front, its Settings sheet open or not (covered is also true under the sheet):
  // what a backdrop shared with other screens (PackDefinition.Stage) goes by to know when it's the loadout's.
  focused: boolean
}

// The colors a seat's controls picker draws with: the loadout's tertiary accent, or the seat's own.
export interface SeatControlLook {
  accentColor: string
  seatColor: string
  mutedColor: string
  dark: boolean
}

// One game's part of the shared loadout (shell/screens/LoadoutScreen.tsx), built by the game's
// own useLoadout hook from its own saved settings.
export interface GameLoadout {
  // The settings snapshot committed as the round's when every human player readies up.
  roundSettings: object
  // The match-options row (board, rules, puck): the game's own controls, drawn under the shared
  // popover host so its menus open, elevate and close like every other loadout menu.
  options: (props: LoadoutOptionsProps) => ReactNode
  // With one person the seat buttons sit under the options row, over Ready. True hands them to `options`
  // instead (LoadoutOptionsProps.seats), for a game that wants them among its own (over its rules, under
  // its name). 2 Player's seats stay in each person's half.
  placesSeats?: boolean
  // With one person Ready sits under the options row (and the seat buttons). True draws no Ready and
  // hands `options` an onReady to call instead, for a game that starts the round from a control of its
  // own (CardTastic's solitaire games: a New Deal or Continue row in a card, like their Daily Deal's, since
  // READY? means nothing to one person). 2 Player's Ready buttons stay in each person's half.
  drawsReady?: boolean
  // Drawn behind the whole loadout, filling the screen under its header, options, seat buttons and Ready, with every
  // touch passing through it: a picture of what the options pick (AtlasTastic's map, framed on the board picked). The
  // loadout draws everything on it as it does on its own background, so a backdrop dims itself enough for them to read.
  backdrop?: (props: LoadoutBackdropProps) => ReactNode
  // The popover ids the options row opens, so the loadout can elevate the row while one is open.
  optionIds: readonly string[]
  randomize: () => void
  reset: () => void
  // A human seat's controls picker (shot style, keys), or undefined when the game has none.
  seatControl: (seat: Seat, host: PopoverHost, look: SeatControlLook) => ReactNode | undefined
  // The same for seats 3 and 4, in a game that sets GameDefinition.maxPlayers. Its own field so a game
  // for two keeps a seatControl that only knows seats 1 and 2.
  partySeatControl?: (seat: 3 | 4, host: PopoverHost, look: SeatControlLook) => ReactNode | undefined
  // Seat 2's CPU difficulty, saved per game since each game's CPU plays differently. Left out by a
  // game with no seat 2 (GameDefinition.seatTwo), or whose CPU has no levels: player 1's opponent
  // menu then offers one plain CPU.
  cpuDifficulty?: { value: string; options: MenuOption<string>[]; onChange: (value: string) => void }
  // A pass and play game's table (GameDefinition.passAndPlay): what its seats show and ask. Unread in any other.
  table?: TableLoadout
  // On a pass and play table: what Ready does, in place of committing the round and opening the play screen, for a
  // game that starts its rounds itself; and Ready dimmed and off (nothing to play yet).
  onReady?: () => void
  readyDisabled?: boolean
  // On a pass and play table: what Ready says in place of READY?, and what its press does to a screen reader: a game
  // whose Ready starts something it can name (AlphaTastic's NEW PUZZLE, or CONTINUE once one is under way).
  readyLabel?: string
  readyHint?: string
  // On a pass and play table: a second pill beside Ready, the same size and look, for a second way to start
  // (AlphaTastic's NEW beside CONTINUE, Jay 2026-12-16: "they should be in line"). `disabled` dims it and takes no
  // press, as readyDisabled does Ready.
  secondAction?: TableSecondAction
  // On a pass and play table: over the whole page (the game's own screens and dialogs, opened from its options).
  overlays?: ReactNode
}

// The id a guest's stats are kept under where a pack keeps them (PackDefinition.guestStats): the one
// player who isn't a profile, in a pack for one player at a time. Not seatPlayerKey's `guest:1`, which
// tells two guests at one table apart.
export const GUEST_PLAYER_ID = 'guest'

// The round a game's How to Play cards describe: the one seat 2's saved choice makes in this game.
export interface GameGuideContext {
  touch: boolean
  mode: RoundMode
  // A party round's seats, and the ones the CPU has. Absent in any other round, and in a pass and play game's
  // (GameDefinition.passAndPlay): their seats aren't places on the screen.
  partySeats?: readonly PartySeat[]
  cpuSeats?: readonly CpuSeat[]
}

// What a game's How to Play cards are built from: the live settings (through the game's own
// selector, so the guide host never has to know their shape), how seat 2 is set up, and whether
// the device is touch-first.
export interface GameGuide {
  version: number
  selectVersionSeen: (state: ShellState) => number
  markSeen: (version: number) => Action
  // Returns a value compared with shallowEqual, so keep it a flat object of the settings read.
  selectInput: (state: ShellState) => object
  getSteps: (input: object, context: GameGuideContext) => GuideStep[]
  // The cards open over the board the first time the game is started, however the player got there, in
  // place of its tile's first tap on Home. Only for a game whose play screen holds while useGuideCovering()
  // is true: the cards come up over a board that's already there, its clock and its CPU with it.
  atStart?: boolean
}

// A game's icon on Home, drawn in the seats' colors (seat 1's from Home's button, seat 2's from
// whoever sits there), so it matches the players about to play, and in the theme where a part of it
// follows the board's own colors. An icon drawn as a light and dark pair of pictures instead is
// imageGameIcon's (components/imageGameIcon.tsx).
export interface GameIconProps {
  size: number
  p1Color: string
  p2Color: string
  dark: boolean
}

// A game's preview on Home (GameDefinition.Preview), drawn in a box of this size: what a deal or a
// board of the game looks like, in place of its icon. Every preview box has the same shape
// (PREVIEW_ASPECT in screens/homeLayout.ts); the seats' colors and the theme as for the icon.
export interface GamePreviewProps {
  width: number
  height: number
  p1Color: string
  p2Color: string
  dark: boolean
}

// The pack's own How to Play (PackDefinition.guide): cards that teach every game with none of its own at
// once, shown over the board the first time any of them is started and replayed from Home's Settings. Each
// of those games' play screens holds while useGuideCovering() is true. Its seen version is a key of the
// pack's own (hud's createGuideSlice), so a pack keeps whatever it already saved.
export interface PackGuide {
  version: number
  selectVersionSeen: (state: ShellState) => number
  markSeen: (version: number) => Action
  getSteps: (context: { touch: boolean }) => GuideStep[]
}

// A game's rules sheet (GameDefinition.Rules), opened from the Rules row of its Settings, in its loadout and
// over a match, and from its tile's rules button on Home in a pack that keeps those (PackDefinition.homeRules).
// It renders through a Paper Portal: on Home into a host Home mounts inside its own frame.
export interface GameRulesProps {
  visible: boolean
  onDismiss: () => void
}

export interface GameDefinition {
  id: string
  title: string
  // A sentence or two under the game's name on Home: a row shows up to three lines (ROW_BLURB_LINES)
  // on the narrowest phones, a tile three.
  blurb: string
  // Left out only by a game with a Preview, which Home draws in its place.
  icon?: ComponentType<GameIconProps>
  // Drawn on Home in place of the icon, a frame after Home first paints (a preview is far more to
  // draw than an icon). While any game in the pack has one, Home lays its games out as tiles: rows
  // with the preview at their start, and a grid beside the hero on a wide screen. A game without one
  // keeps its icon there. What it draws is the game's own.
  Preview?: ComponentType<GamePreviewProps>
  // Seat 2's choices in this game, in the order player 1's opponent menu lists them ('person' is its
  // Player row). 'nobody' only where the game has a solo mode. Left out by a game for one player only:
  // its loadout has no opponent button and every round is solo.
  seatTwo?: readonly SeatTwo[]
  // How many can play it at once, for a game more than two can: player 1's opponent menu offers
  // 2, 3 and 4 Players up to this, in place of its Player row, where there's room for them
  // (useRoomForParty). Three or more riders is a 'party' round, with its seats in the active round. Unset is
  // two, and a pack with no game that sets it builds the same store and draws the same screens as before
  // there were parties. Past 4 only with passAndPlay: a game whose players share the screen at once reads
  // anything more as 4, since four corners are all a screen has.
  maxPlayers?: 3 | 4 | 5 | 6 | 7 | 8
  // Its players take turns on one device, handing it round, rather than sharing the screen at once (a
  // turn-based game with a pass screen between turns). Its loadout is the table (screens/TableLoadoutScreen.tsx):
  // one to maxPlayers seats (as many as 8) on any screen, added from the header and taken away by a seat's remove
  // glyph or a swipe, dragged into turn order, one Ready for everyone. There's no opponent menu: one seat is a
  // game alone, and seatTwo isn't read. Its rounds are people only: partyCpus isn't read, and the 2 Player options
  // (sideBySideWhenWide, sideBySideAtComputer) aren't either. The seats are the pack's (PackDefinition.useTable),
  // or the shell's own table, whose seats past the first start on colors worked out from the first four seats'
  // (cpuColors.ts' seatDefaults).
  passAndPlay?: boolean
  // Its people play at the same moment on one screen (CardTastic's RatSlap, Slapjack and Speed, each slapping or
  // playing as fast as they can), which takes a touch screen: a computer's one mouse can't take two people's presses
  // at once. At a computer seat 2 is only ever the CPU (a 'person' among seatTwo isn't offered there), and the Players
  // button keeps PEOPLE with 2 and up faded, saying why ("2 need a touch screen"; Jay, 2026-12-12, "Yes, dim
  // it"). On a phone or tablet, natively or in its browser, seatTwo is read as it is.
  peopleNeedTouch?: boolean
  // Its people take turns on one device, handing it round between turns (a card game with hidden hands and a pass
  // screen), rather than each having a part of the screen. Its two-seat loadout stays one person's page for any
  // number of people (up to maxPlayers, with CPUs beside them where it sets partyCpus): the options as a list, then
  // every person's seat button in one row and one Ready, never halves or quarters, so 3 or 4 people need no bigger
  // screen (Jay, 2026-12-12, "Yes, move them": Crazy Eights' and Four Crowns' players 3 and 4). The 2 Player options
  // (sideBySideWhenWide, sideBySideAtComputer) aren't read. Not a pass and play game (passAndPlay): seat 2 and its
  // CPUs are as in any other game.
  passedAround?: boolean
  // A round can have more CPUs than seat 2's, up to maxPlayers riders in all, on any device: one person
  // against two or three, or CPUs beside two or three people, at the game's own cpuDifficulty (GameLoadout).
  // Player 1's opponent menu offers them, and the active round says which seats they have (cpuSeats). Their
  // colors are worked out from the people's (cpuColors.ts). Only read with maxPlayers. Unset, a party is all
  // people.
  partyCpus?: boolean
  // The 2 Player loadout seats its players side by side (P1 on the left) in a window wider than tall,
  // to match a game whose board does the same there. Unset, they sit face to face in any window (P1 at
  // the bottom). Only read in 2 Player, so a game without 'person' among its seatTwo choices leaves it out.
  sideBySideWhenWide?: boolean
  // The 2 Player loadout seats its players side by side (P1 on the left) at a computer, whatever the
  // window's shape: two people at one keyboard sit side by side, where the game's match seats them the
  // same way. A computer is anything without a touch-first screen (useAtComputer): the web on one, or the
  // iOS app on a Mac. On a phone or
  // tablet, natively or in its browser, sideBySideWhenWide decides as before. Only read in 2 Player.
  sideBySideAtComputer?: boolean
  // The store keys this game mounts (settings, achievements, guide), merged into the pack's store.
  reducers: Record<string, Reducer>
  // Mounted at the app root for the game's lifetime (its stats and achievements context). Left out by
  // a game whose stats live in the pack's own (PackDefinition.Provider).
  Provider?: ComponentType<{ children: ReactNode }>
  // Left out by a game with nothing to set up before it starts: Home opens its play screen
  // straight away (after its How to Play the first time, where that isn't over its board), and its rule
  // variants are rows in its play screen's own Settings (SettingsDialog's children).
  // Handed the round seat 2 makes and the people in it: up to eight in a pass and play game, four in any other.
  // A method, so a game for up to four keeps a hook typed for its own seats (TS checks a method's parameters
  // both ways), where a property would ask every game's hook to take seats it never gets.
  useLoadout?(mode: RoundMode, humanSeats: readonly TableSeat[]): GameLoadout
  PlayScreen: ComponentType
  // A cold launch drops the player back into this game's play screen if that's where they left the
  // app (they didn't back out of it first). For a game whose play screen saves and restores its own
  // board: the shell only remembers which game it was (redux/lastActiveGameSlice.ts). A match that
  // isn't saved (liveplay) shouldn't opt in, or a relaunch would open a fresh one.
  resumable?: boolean
  // False lets the device lock over the game's board. Every other game's keeps the screen on while it's up, with
  // the player's Keep Awake on (PlayRoute), so a play screen never calls useKeepAwake itself.
  keepAwake?: boolean
  // The play screen keeps the status bar. Unset, the bar is hidden on every play screen for the whole
  // round; set, it shows as on every other screen.
  keepStatusBar?: boolean
  // The game's stats sections and its achievement list for the stats screen, for one profile
  // (null is Everyone).
  StatsSections: ComponentType<{ profileId: string | null }>
  // Left out by a game whose achievements are in the pack's one list (PackDefinition.AchievementList).
  AchievementList?: ComponentType<{ profileId: string | null }>
  // Clears the game's stats and achievements (the stats screen's Reset). Left out by a game whose stats
  // the pack resets itself (PackDefinition.resetStats).
  resetStats?: () => Action
  // The game's own How to Play cards: shown the first time its tile is picked, or over its board the first
  // time it's started (GameGuide.atStart), and from its loadout's and its match's Settings (and its rules
  // button on Home, PackDefinition.homeRules).
  guide: GameGuide
  // Its full rules, beside its How to Play cards: a Rules row in its Settings opens them, in its loadout and
  // over a match, and so does its tile's rules button on Home in a pack that keeps those, in place of its
  // cards (PackDefinition.homeRules).
  Rules?: ComponentType<GameRulesProps>
}

// A game with no How to Play cards of its own, taught by the pack's own (PackDefinition.guide): those open
// over its board the first time any such game is started, its tile opens without cards, and its rules
// button shows its Rules or nothing. Its own type
// rather than an optional `guide` on GameDefinition, so a pack's code that reads its own games' cards
// (DuelTastic's packGuides test) keeps compiling.
export type GuidelessGameDefinition = Omit<GameDefinition, 'guide'> & { guide?: undefined }

// Any game a pack holds: one with How to Play cards of its own, or one without.
export type PackGameDefinition = GameDefinition | GuidelessGameDefinition

// What Home hands the pack's hero (PackDefinition.HeroTitle).
export interface HeroTitleProps {
  // The pack's wordmark (see PackDefinition.wordmark).
  words: readonly [string, string]
  color: string
  // The live theme's primary/secondary: whatever the players actually picked, not a fixed pair, so
  // an accent in each player's color matches their real in-game color.
  p1Color: string
  p2Color: string
  // False while another screen covers Home or the app is in the background: a hero that animates
  // forever pauses then.
  active: boolean
  // The box the hero has to fit in, when Home gives it one: beside the game grid on a wide screen
  // (a pack whose games have previews, see GameDefinition.Preview), where the hero shares a narrow
  // pane with seat 1's button. Undefined is the full width of a phone held upright, its natural size.
  fit?: { width: number; height: number }
  // How many times its natural size to draw it: more than 1 where a big screen has room for the whole of
  // Home to be bigger (a pack without previews). Its letters at that size, not a picture of them stretched.
  scale?: number
}

// What the stats screen hands a pack's own section (PackDefinition.StatsSections): its two filters,
// the player (null is Everyone) and the game (null is All Games).
export interface PackStatsSectionsProps {
  profileId: string | null
  // The one game the game picker is on, or null for several
  gameId: string | null
  // The games it's on: null for All Games, one of the pack's Home tabs' games (its Solitaire, its Two Player), or [gameId]
  gameIds: readonly string[] | null
}

// A tab on Home (PackDefinition.homeTabs): its label, and which of the pack's games it shows, in the
// pack's order (Solitaire's: the games with no seat 2, and the ones with one).
export interface HomeTab {
  label: string
  includes: (game: PackGameDefinition) => boolean
}

// The stack's screen options (expo-router's Stack), as an object: what PackDefinition.useScreenOptions
// returns.
export type StackScreenOptions = Exclude<NonNullable<ComponentProps<typeof Stack>['screenOptions']>, (...args: never[]) => unknown>

// The two sounds feedback-press plays on every button press (PackDefinition.useFeedbackSounds): a tap,
// and a refused or notifying press.
export interface FeedbackSounds {
  selection: () => void
  notification: () => void
}

// A tab of the pack's own on the stats screen (PackDefinition.statsTabs), between Stats and
// Achievements, handed the screen's two filters.
export interface PackStatsTab {
  value: string
  label: string
  Content: ComponentType<PackStatsSectionsProps>
}

// The stats screen's Reset, where the pack resets stats itself (PackDefinition.resetStats). It follows
// the player picker: one player's (a profile id, or GUEST_PLAYER_ID), or everyone's (null).
export interface PackStatsReset {
  useReset: () => (profileId: string | null) => void
  // The button, the confirm's title and its body, for a player's name (Guest for a guest) or null for
  // Everyone.
  labels: (name: string | null) => { label: string; title: string; body: string }
}

// What a pack's web pages say in search results, link previews and the browser's tab (seo.tsx).
export interface PackSeo {
  // What the pack is, in a sentence or two: its games by name, which is what people search for. Home's description, and every other
  // page's but a game's.
  description: string
  // A line added after the blurb on each game's page ("One of five tabletop puck games in PuckTastic, free in your browser with no
  // ads."). Unset, a game's page has its blurb alone.
  gameDescription?: string
  // The pack's name in its home page's title, where it's longer than `name` (CardTastic's App Store name, "CardTastic: Solitaire &
  // More", which keeps the word people search for).
  homeName?: string
  // A game's name in its page's title, where people search for it by more than its own (CardTastic's "Klondike Solitaire"). Unset is
  // its title. A game named the same as the pack is named once.
  gameName?: (game: PackGameDefinition) => string
  // Its App Store listing's id, once it's released: Safari on an iPhone or iPad then offers the app in a banner over every page.
  appStoreId?: string
}

export interface PackDefinition {
  name: string
  // The Home wordmark's two lines.
  wordmark: readonly [string, string]
  // A seat's color pick for a profile is kept for this pack only; the seat button says so.
  colorCaption: string
  games: readonly PackGameDefinition[]
  // Home splits the games into these tabs, a switch under seat 1's button (over the grid on a wide
  // screen) showing one tab's games at a time. It opens on the first, and keeps the tab picked while Home
  // is covered. Unset, or a single tab, shows every game with no switch.
  homeTabs?: readonly HomeTab[]
  // False leaves seat 1's button off Home, for a pack whose every game opens a loadout, where the
  // player is picked anyway (CardTastic). Home's hero then takes its room.
  homePlayerPicker?: boolean
  // True puts a rules button on each game's row and tile on Home, opening its rules sheet or else its How
  // to Play cards. Off by default (Jay, 2026-12-17: the blurb says what a game is, How to Play opens at its
  // start and from Settings, and a game's rules sheet is a Rules row in its Settings), so the blurbs and
  // the previews take the room it had.
  homeRules?: boolean
  // Where a cold launch goes back into a resumable game, for a pack with more than one way to be playing
  // it (CardTastic's Daily Deals). Null, or unset, is the game's play screen.
  resumeHref?: (gameId: string) => Href | null
  // Player 1's and player 2's own default colors. They seed the theme's primary and secondary (the
  // tertiary is derived from them, see shellState.ts) and the guest and CPU colors a fresh install
  // starts with (seatColorsSlice.ts), so a fresh install's live theme and its remembered colors agree.
  // Also what @tastic/profile's avoidSeatColorClash moves seat 2 to when both seats land on one color.
  seatColors: Record<Seat, string>
  // Seats 3's and 4's, for a pack with a game more than two can play (GameDefinition.maxPlayers), and
  // ignored in any other. Defaults to green and yellow (DEFAULT_PARTY_SEAT_COLORS). The theme stays
  // seats 1's and 2's.
  partySeatColors?: { 3: string; 4: string }
  // The theme's appearance on a fresh install ('system' when unset). Still changeable in Settings.
  appearance?: ThemeAppearance
  // Home's wordmark, drawn by the pack: the shell only says where and in which colors.
  HeroTitle: ComponentType<HeroTitleProps>
  // Fonts the pack's own art needs (its hero's display face), loaded beside the icon font behind
  // the splash screen's 'fonts' gate (components/Fonts.tsx).
  fonts?: Record<string, FontSource>
  // The typeface every Paper text variant is set in (auto-paper's Provider). Unset is Paper's own.
  fontFamily?: string
  // How the theme draws each of its three colors (auto-paper's Provider `paletteTone`, a module-level function): How
  // Big's and AtlasTastic's darken a pale color in light mode so it reads as text and icons on the surface (an orange
  // player's buttons). Unset, the colors are drawn as picked. A pack that draws a player's color on a map of its own
  // reads it untoned there.
  paletteTone?: PaletteTone
  // The pack's own surface colors, light and dark (auto-paper's Provider `surfaces`, a module-level constant): every card,
  // dialog, sheet and menu, and the text on them. For a pack whose Backdrop has a strong color of its own, where
  // Material's white and near black look pasted on (TiltTastic's wooden table: cream cards, walnut ones in dark). What's
  // drawn straight on the background is `foreground`. Unset is Material's.
  surfaces?: Surfaces
  // What every dialog and card is made of, in place of the theme's plain surface (hud's DialogSurfaceProvider): TiltTastic's
  // wooden frame round plain paper. It fills the card behind what's on it, given the card's corner radius, takes no touches and
  // changes no layout, so a frame goes in the 24pt a card keeps clear round its edge; and it hides whatever is behind the card, so
  // paint all of it. Drawn inside the store, so it can read `reducers`. Unset is the theme's surface.
  DialogSurface?: ComponentType<DialogSurfaceProps>
  // What every popover menu is made of, in place of black or white with a border in its color (hud's MenuSurfaceProvider): the
  // options' dials', the seat buttons' and the Players button's. Its `Surface` draws the box behind the rows, `edgeWidth` keeps
  // them clear of its edge, and it says what colors read on it, light and dark. TiltTastic's paper in a thin wooden frame. A
  // module-level constant, drawn inside the store like DialogSurface. Unset is hud's own.
  menuSurface?: MenuSurface
  // What the options' dials are, in place of the gauge ring round a bare icon (hud's DialFaceProvider): beside each other, at the
  // front of a list row, and the Players button's ring, whose segments are then the seats. Its `Face` draws a mark per option with
  // the picked ones lit, under an icon in `iconColor`. TiltTastic's turned wooden dial. A module-level constant. Unset is hud's
  // ring.
  dialFace?: DialFace
  // The pack's own buttons, in place of Paper's, wherever anything in the app draws one through @rific/feedback-press (the
  // shell, hud, the profile screens and the pack's games all do): the same props, taps, sounds and haptics. TiltTastic's painted
  // tiles and turned knobs. The shell and hud draw a screen's corner buttons (back, Settings, the trophy) at `size` 24 and the
  // small ones among a panel's rows below that, so an IconButton can tell them apart. A module-level constant. Unset is Paper's.
  buttons?: Partial<Pick<PaperModuleShape, 'Button' | 'IconButton'>>
  // The lettering of the pack's titles alone (a title font, AlphaTastic's), laid over each title's own
  // type: Home's game cards, the stats screen's title and game headings, and every hud dialog's title
  // (through hud's DialogHeaderStyleProvider, in the standard tone). Unset, titles keep their type.
  titleStyle?: TextStyle
  // The lettering of the pack's small labels alone, laid over each one's own type: the stats screen's
  // tabs and section headings, the Settings sheet's sections and every picker pill (through hud's
  // LetteringProvider). Unset, labels keep their type.
  labelStyle?: TextStyle
  // The version label in Settings: src/constants/release.ts's otaVersion, which the OTA tooling bumps.
  otaVersion: number
  // Its web pages' descriptions and titles (PackSeo), for a pack whose routes export the shell's metadata (homeMetadata and the rest).
  seo?: PackSeo
  // The pack's own Settings sections (how cards look, how play is helped along), in every Settings
  // dialog under the shell's own rows and any a play screen adds. Their values live in `reducers`.
  SettingsSections?: ComponentType
  // The web pages Settings' About section opens (hud's SettingsLinks): More Games, Support and Privacy Policy. Unset is the games
  // hub's (HUB_LINKS), which every Tastic game shares. A pack's own replace all three, so give every row it should have.
  links?: SettingsLinks
  // What goes FIRST in every Settings dialog the pack opens, above the shell's own rows: the rules of
  // the game the dialog is opened in (Solitaire finds it from the route), which someone opening
  // Settings from a game is most likely there for. Null where there is nothing to put first (Home), and
  // the dialog is then as it was. A hook, called on every render of the dialog.
  useSettingsRules?: () => ReactNode
  // Store keys of the pack's own, beside the shell's and each game's (GameDefinition.reducers): what
  // SettingsSections saves, or anything else that belongs to every game. Never a key the shell or a
  // game already mounts.
  reducers?: Record<string, Reducer>
  // A section of the pack's own at the top of the stats screen's Stats tab, across its games (a
  // calendar of play), above each game's own StatsSections. It follows the screen's two filters.
  StatsSections?: ComponentType<PackStatsSectionsProps>
  // The same on its Achievements tab, above each game's own AchievementList, for achievements that belong to
  // the pack rather than a game (DuelTastic's party rounds). Not drawn where AchievementList is the pack's one list.
  AchievementSections?: ComponentType<PackStatsSectionsProps>

  // A table drawn once behind the whole stack (a felt), seen through every screen: the stack's own
  // layers go transparent, and Home, each loadout, the stats screen and Profiles draw on it in
  // `foreground`, with their buttons on the theme's surface.
  Backdrop?: ComponentType
  // A layer drawn once behind the whole stack that some screens show and others cover (AtlasTastic's one map, which a
  // game's setup screen frames and its game goes on drawing on): the stack's own layers go transparent, as over a
  // Backdrop, and so does every loadout, which draws nothing of its own behind its controls, but Home, the stats screen and Profiles keep their own backgrounds and look, covering it.
  // The root window and status bar follow the theme, where a Backdrop's are always dark, and every screen crossfades,
  // iOS too: a push slides a transparent screen over the one it leaves, which would show through it. A play screen
  // that shows the stage paints no background of its own. Not with a Backdrop, which wins.
  Stage?: ComponentType
  // Home draws no background of its own over the Stage, so the stage shows through it (AtlasTastic's globe behind its
  // wordmark, on the web), its corner buttons and hero as they are. Without it Home covers the stage. Only with a Stage.
  stageBehindHome?: boolean
  // The Stage is dark whatever the theme (AtlasTastic's globe in space, the same in light mode): Home (with
  // stageBehindHome) and every loadout then draw what's straight on it (the hero's `color`, the corner buttons, the
  // header, the status bar) in white, and in light mode a loadout's sheet and a match's chips are all but solid, so the
  // dark behind them doesn't show through under their dark text. The stats screen and Profiles, which cover it, follow
  // the theme. `foreground` wins over the white. Only with a Stage.
  stageDark?: boolean
  // The text and icon color of what Home, the loadouts, the stats screen and Profiles draw straight on
  // the screen's background (the hero, the corner buttons, headers; a loadout's options at half of
  // it). Unset is black or white with the theme.
  foreground?: string
  // Mounted once around How to Play and the stack, inside the store, Theme, ProfilesProvider and every
  // game's Provider: a context of the pack's own (one stats context across its games).
  Provider?: ComponentType<{ children: ReactNode }>
  // Merged into the stack's screen options after the shell's own (a status bar style, a crossfade).
  useScreenOptions?: () => StackScreenOptions
  // The two sounds every button plays, in place of the shell's own.
  useFeedbackSounds?: () => FeedbackSounds
  // The pack's own toaster, drawn in a frame over the whole app (inside the safe area) in place of the
  // shell's. It renders inline: the toast provider is given no
  // Paper, so nothing portals it out of the frame.
  Toaster?: ComponentType
  // false leaves Edge Guard out of Settings (a pack with no edge controls and no Edge Guard plugin).
  edgeGuard?: boolean
  // Edge Guard on in a fresh install: for a pack whose games are played right at the screen's edges,
  // where one stray edge swipe leaves a match (PuckTastic, 2026-12-03). Off when absent, and ignored
  // with edgeGuard false. The player can still turn it off in Settings, and a saved setting stays as
  // it was.
  edgeGuardDefault?: boolean
  // The theme seat 1's color makes (a muted seed with a harmony), applied whenever the seats' colors or
  // dark mode change and as a fresh install's theme, in place of a triad of the raw seat colors. With it,
  // each seat's color is read from the seat colors rather than from the theme. createSeatTheme makes the
  // usual one, for a pack played by one person.
  seatTheme?: (colors: Record<Seat, string>, dark: boolean) => Pick<ThemeSettings, 'color' | 'harmony'>
  // How every profile color is drawn (the seat buttons' chips on Home and in the loadouts, their
  // swatches, a loadout's Ready button, each ProfileChip): mounted as @tastic/profile's
  // ProfileColorProvider. The saved colors stay as picked.
  previewColor?: (hex: string, dark: boolean) => string
  // The pack's own How to Play: shown over the board the first time a game with no cards of its own is
  // started, and from Home's Settings.
  guide?: PackGuide
  // The dialog every set of How to Play cards is drawn in, in place of hud's HowToPlayDialog: a pack's own
  // around it (a theme that keeps its titles readable).
  HowToPlay?: ComponentType<HowToPlayDialogProps>
  // The stats screen keeps a guest's stats under GUEST_PLAYER_ID: a Guest entry in the player picker
  // once a profile exists, and the screen opens on it while a guest is in seat 1.
  guestStats?: boolean
  // The profile the stats screen opens on, for a pack that keeps its own idea of who is playing (a
  // hook, called on every render of the screen; only its value as the screen mounts is used): the
  // player picker starts there, and on Everyone when it's null or not a profile. Without it, seat 1's
  // profile (Guest for a guest with guestStats, else Everyone).
  useStatsPlayer?: () => string | null
  // One achievement list across the pack's games, on the Achievements tab (the game picker hidden there).
  AchievementList?: ComponentType<{ profileId: string | null }>
  // Tabs of the pack's own between Stats and Achievements.
  statsTabs?: readonly PackStatsTab[]
  // The stats screen's Reset, following the player picker rather than the game picker.
  resetStats?: PackStatsReset
  // false leaves out each game's name over its sections on All Games, where its sections name it.
  statsGameTitles?: boolean
  // A new profile's starting color on its Edit Profile screen. Unset is auto-paper's first swatch.
  newProfileColor?: string
  // Reports achievements to Apple's Game Center, on iPhone and iPad: only those of the profile marked as the device's owner, by a
  // switch this adds to Edit Profile (Game Center has one player a device, and a device can have many profiles), or the device's
  // own while it has no profiles. Turn it on once the app has the Game Center entitlement in its app.json, and its achievements
  // in App Store Connect (README, "Game Center").
  gameCenter?: boolean
  // The pack's own sections on a saved profile's Edit Profile screen (EditProfileRoute), under Color and above Delete Profile: its
  // online play's, say (@tastic/profile/online's ProfileOnlineSection), which is where a profile's online life lives (Jay,
  // 2026-11-20). Drawn in the screen's own colors (@tastic/profile's EditProfileSection and EditProfileRow).
  ProfileSections?: ComponentType<{ profile: Profile }>
  // A pass and play table of the pack's own (GameDefinition.passAndPlay), for a pack that keeps more about each
  // seat than who sits there and their color (each player's own settings). A hook, called on every render of the
  // screens that read the table. Unset, the shell keeps the table (redux/tableSlice.ts).
  useTable?: () => TableSource
}
