import { defaultColors, FadingScrollView, getRgb, useAutoPaperTheme } from '@rific/auto-paper'
import { useOrientationState } from '@tastic/core'
import { CornerActionButtons, PopoverBoundsProvider, type PopoverHost, PressAwayOverlay, useLettering, usePopoverHost, type ViewInstance } from '@tastic/hud/chrome'
import { OptionGroup, PlayerSetupPanel, ReadyButton, SharedActionBand } from '@tastic/hud/lobby'
import type { Profile } from '@tastic/profile'
import { DualZoneLayout, FourZoneLayout, needsSharedNeutralZone, useDualZoneLayout } from '@tastic/split-screen'
import { router, useFocusEffect, useIsFocused } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type LayoutChangeEvent, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native'
import { Text } from 'react-native-paper'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch } from 'react-redux'
import type { Action, Dispatch } from 'redux'

import { replaySubject } from '../components/GuideCards'
import { useGameGuide } from '../components/GuideHost'
import { type OpponentChoice, OpponentPicker } from '../components/OpponentPicker'
import { SettingsDialog } from '../components/SettingsDialog'
import { hasCpuColors } from '../cpuColors'
import { useAtComputer } from '../hooks/useAtComputer'
import { useOpponent } from '../hooks/useOpponent'
import { useParty } from '../hooks/useParty'
import { usePartySeatColors } from '../hooks/usePartySeatColors'
import { useProfiles } from '../hooks/useProfiles'
import { useSeatColors } from '../hooks/useSeatColors'
import { useSeating } from '../hooks/useSeating'
import { safeBack } from '../navigation'
import { usePack } from '../PackContext'
import { liveplayActions } from '../redux/liveplaySlice'
import { playHref, profilesHref } from '../routes'
import type { PackGameDefinition, TableSeat } from '../types'
import { seatZones } from './seatZones'

// The player-panel area: whenever the window changes shape (a tablet turning, a browser window
// resized) and the panels go from face to face to side by side or back, they fade out, the layout
// underneath swaps while invisible, then they fade back in - masking what would otherwise be an
// instant jump-cut as panels reflow. Short and symmetric on purpose: this is masking a reflow that
// already happened at the OS's own pace, not a deliberate reveal.
const PANEL_SWAP_FADE_MS = 180

// The popover ids a game's seat controls open under (GameLoadout.seatControl).
const P1_CONTROL_ID = 'p1-control'
const P2_CONTROL_ID = 'p2-control'

const NOT_READY: Record<TableSeat, boolean> = { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false, 8: false }
// Whose Ready starts the round where one person sets it up for everyone: player 1's.
const SEAT_ONE: readonly TableSeat[] = [1]

// The header's title, placed as the stats screen's (hud's BaseStatsScreen): beside the corner Back
// button (8pt from the edge, Paper's 6pt IconButton margin, its 40pt box, 6pt margin, 4pt gap), clear
// of the Settings button on the right, and centered on the buttons' 52pt row.
const HEADER_TOP = 8
const HEADER_ROW_HEIGHT = 52
const HEADER_TITLE_LEFT = 64
const HEADER_TITLE_RIGHT = 60
// The loadout's own side padding, inside which everything but the one-person list's scroll view sits.
const FRAME_PADDING = 16
// 2 Player side by side: @tastic/split-screen's DualZoneLayout keeps the two halves this far apart (its
// playersRow's gap), and a half that has to narrow stays at least this far in from the window's edge.
const SIDE_BY_SIDE_GAP = 180
const SIDE_BY_SIDE_EDGE = 4

// A game that has a loadout (GameDefinition.useLoadout): the loadout route sends any other straight
// to its play screen, and a pass and play game's to its table (TableLoadoutScreen).
export type LoadoutGame = PackGameDefinition & Required<Pick<PackGameDefinition, 'useLoadout'>>

// Every game's loadout: seat 1 (the player picked on Home), seat 2 (the CPU, a second person, or
// nobody, picked on player 1's opponent button beside their seat button, or no button in a game for
// one player), the game's own match options, and Ready. A person in seat 2 gets their own seat button
// (Player 2 or a profile) in their half; only player 1 can hand the seat back to the CPU. Three or four
// people (a game that sets maxPlayers) each get a quarter of the screen. It's laid out for the people alone:
// CPUs, however many (a game's partyCpus), have no buttons of their own. A pass and play game
// (GameDefinition.passAndPlay) has its table instead (TableLoadoutScreen). Remounted per game (the route keys it
// by id), so a game's useLoadout hook only ever runs for that one game.
export function LoadoutScreen({ game }: { game: LoadoutGame }) {
  const pack = usePack()
  const { setSeatTwo } = useOpponent()
  const { setPlayers, setCpusAlone, setCpusTogether } = useParty()
  const { seatTwo, mode, partySeats, cpuSeats, humanSeats, playerCounts, players, cpus, riders } = useSeating(game)
  const people = humanSeats.length
  // Seat 2 is a person, and so are any after it.
  const together = people > 1
  // More than one player's side of the screen: each has their own zone, and back and settings sit between.
  const shared = together
  // Three or four people, each in a quarter, each one's menus marking the others' colors and profiles taken.
  const crowd = shared && people > 2
  // A CPU takes a seat on the board; nobody doesn't (solo).
  const p2Exists = mode !== 'solo'

  const loadout = game.useLoadout(mode, humanSeats)
  // Settings' How to Play row: the game's own cards, or the pack's for a game they teach.
  const { openReplay } = useGameGuide()
  const showHowToPlay = replaySubject(pack, game) !== null ? () => openReplay(game.id) : undefined

  const { profiles, lastSelected, selectProfile } = useProfiles()
  // The window's shape (@tastic/core's useOrientationState): side by side in a window wider than tall,
  // face to face otherwise. The OS turns the interface; a portrait-locked phone is always face to face.
  const { orientationMode } = useOrientationState()

  // A computer: the web without a touch-first screen (see GameDefinition.sideBySideAtComputer).
  const atComputer = useAtComputer()
  // The window's shape as the panels are drawn: it lags one fade behind the window above (see
  // useDualZoneLayout's own comment), so a window changing shape fades the panels across. Only the
  // window goes in: a change of who's playing (one person to 2 Player and back) lands on its layout at
  // once, where handing the hook the seating made the old layout linger a fade (Jay, 2026-12-10: picking
  // 2 Players at a computer showed them face to face for a moment, then side by side).
  const { panelLayout: windowLayout, panelFadeStyle } = useDualZoneLayout(orientationMode, false, true, false, PANEL_SWAP_FADE_MS)
  // 2 Player seats its players the way the game's own match does: face to face (P1 in the bottom half, P2
  // in the top) in any window, unless the game seats them side by side at a computer
  // (GameDefinition.sideBySideAtComputer) or in a wide window (sideBySideWhenWide), P1 on the left, so
  // each player gets the same half here and in the match. With one person the panels follow the window.
  const twoPlayerAtComputer = !!game.sideBySideAtComputer && atComputer
  const twoPlayerFollowsWindow = !twoPlayerAtComputer && !!game.sideBySideWhenWide
  const twoPlayerMode = twoPlayerAtComputer ? 'sideBySide' : twoPlayerFollowsWindow ? windowLayout.orientationMode : 'faceToFace'
  const panelMode = shared ? twoPlayerMode : windowLayout.orientationMode
  const panelLayout = useMemo(() => ({ ...windowLayout, orientationMode: panelMode }), [windowLayout, panelMode])
  // split-screen types the fade as a style for any component (useAnimatedStyle's DefaultStyle). An app
  // whose types widen Text's style (Expo's react-native-web types, which a generated expo-env.d.ts pulls
  // in, make its cursor any string) can't hand that to Animated.View. It only ever sets opacity.
  const playersRowFade = panelFadeStyle as unknown as StyleProp<ViewStyle>

  const [settingsOpen, setSettingsOpen] = useState(false)
  const focused = useIsFocused()
  const insets = useSafeAreaInsets()
  const { title: lettering } = useLettering()
  const { colors: themeColors, dark } = useAutoPaperTheme()
  const { p1Color, p2Color, handleP1ColorChange, handleP2ColorChange } = useSeatColors(together)
  // Seats 3's and 4's too: seats 1's and 2's, in a party as in 2 Player, are the theme's.
  const { colors: partyColors, handleColorChange: handlePartyColorChange } = usePartySeatColors(partySeats ?? humanSeats, cpuSeats)
  const dispatch = useDispatch<Dispatch<Action>>()

  // A seat's color follows its newly selected profile (useSeatColors). Picking the other seat's
  // profile swaps the two (see @tastic/profile's select): only reachable from seat 1 with one person,
  // since 2 Player marks each seat's profile taken in the other's menu.
  const handleP1ProfileSelect = useCallback((profile: Profile | null) => selectProfile(1, profile?.id ?? null), [selectProfile])
  const handleP2ProfileSelect = useCallback((profile: Profile | null) => selectProfile(2, profile?.id ?? null), [selectProfile])

  const [ready, setReady] = useState(NOT_READY)
  const clearReady = useCallback(() => setReady(NOT_READY), [])

  // Every time this screen (re)gains focus - arrival from Home, or coming back from a match - Ready
  // starts false again. Without this, popping back to a loadout whose players both left it Ready
  // would immediately re-trigger the all-ready effect below and bounce straight back into the match.
  useFocusEffect(
    useCallback(() => {
      clearReady()
    }, [clearReady])
  )
  // A change of who's playing starts Ready over too: otherwise player 1, ready and waiting on
  // player 2, would be launched into a match the moment seat 2 switched to the CPU.
  // A profile picked there (or Player, the guest) is seat 2's from then on, as from player 2's own button.
  const changeOpponent = useCallback(
    ({ seatTwo: next, players: people, cpus: count, profileId }: OpponentChoice) => {
      clearReady()
      if (people !== undefined) setPlayers(people)
      if (count !== undefined && riders > 2) (next === 'cpu' ? setCpusAlone : setCpusTogether)(count)
      if (profileId !== undefined) selectProfile(2, profileId)
      setSeatTwo(next)
    },
    [clearReady, riders, setPlayers, setCpusAlone, setCpusTogether, selectProfile, setSeatTwo]
  )
  // So does the window taking a party's room away (Split View): the two people it leaves in the round
  // may both be ready already, and a window being dragged isn't anyone starting a match. Reset while
  // rendering, so the effect below never sees the smaller round with the old answers.
  const [readyFor, setReadyFor] = useState(humanSeats)
  if (readyFor !== humanSeats) {
    setReadyFor(humanSeats)
    if (readyFor.length !== humanSeats.length) setReady(NOT_READY)
  }

  // Read through a ref rather than listed as a dependency of the effect below: this screen stays
  // mounted (and still all Ready) under the play screen, so a settings change made there would
  // otherwise re-run that effect and push a second match.
  const roundSettingsRef = useRef(loadout.roundSettings)
  useEffect(() => {
    roundSettingsRef.current = loadout.roundSettings
  }, [loadout.roundSettings])

  // Each person readies up in their own part of the screen; alone, player 1's Ready is everyone's.
  const readySeats = shared ? humanSeats : SEAT_ONE
  useEffect(() => {
    if (!readySeats.every((s) => ready[s])) return
    dispatch(liveplayActions.setActiveRound({ game: game.id, mode, settings: roundSettingsRef.current, ...(partySeats && { seats: partySeats }), ...(cpuSeats.length > 0 && { cpuSeats }) }))
    router.push(playHref(game.id))
  }, [ready, readySeats, partySeats, cpuSeats, game.id, mode, dispatch])

  // Over the pack's Backdrop the loadout draws nothing of its own behind its controls, in the pack's
  // foreground, as Home does.
  const bg = pack.Backdrop ? 'transparent' : dark ? '#000000' : '#FFFFFF'
  const fg = pack.foreground ?? (dark ? '#FFFFFF' : '#000000')
  const fgMuted = (pack.foreground && halfOf(pack.foreground)) ?? (dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)')
  // Each seat's color as the pack draws profile colors (PackDefinition.previewColor), and the seat
  // buttons on the theme's surface over a backdrop, as Home's seat 1 button is. The saved colors stay
  // what the Color rows pick and compare.
  const { previewColor } = pack
  const seatPreview = useMemo(() => (previewColor ? (hex: string) => previewColor(hex, dark) : undefined), [previewColor, dark])
  const p1Drawn = seatPreview ? seatPreview(p1Color) : p1Color
  const p2Drawn = seatPreview ? seatPreview(p2Color) : p2Color
  // Where the CPUs' colors are worked out from the people's (cpuColors.ts), nobody picks one or has to keep off it.
  const cpuColors = hasCpuColors(pack.games)
  // With three or four people, each seat's menu marks every other's color and profile taken.
  const others = (seat: TableSeat) => humanSeats.filter((other) => other !== seat)
  const takenColorsFor = (seat: TableSeat) => (crowd ? others(seat).map((other) => partyColors[other]!) : undefined)
  const takenProfilesFor = (seat: TableSeat) => (crowd ? others(seat).flatMap((other) => lastSelected[other] ?? []) : undefined)
  const triggerStyle = useMemo(() => (pack.Backdrop ? [styles.pill, { backgroundColor: themeColors.surface }] : undefined), [pack.Backdrop, themeColors.surface])
  // Ready too: a pill on the surface, filled in the seat's color once ready, over a backdrop, where the
  // outline in a muted seat color read dim (Solitaire's felt); the outline on a plain screen.
  const readySurface = pack.Backdrop ? themeColors.surface : undefined

  const isPortrait = panelLayout.orientationMode === 'faceToFace'
  // 2 Player side by side: player 1's half gives up width where the window is narrow (a browser window at a
  // computer, the halves a fixed gap apart), their seat button and opponent button wrapping onto two lines
  // and the opponent button's label cut short with an ellipsis, so both halves stay on screen (Jay,
  // 2026-12-10: in a 594pt window player 1's buttons and Ready ran off the left edge and player 2's off the
  // right; then in a 469pt one with a party's longer label, "P2 + 1 CPU").
  const sideBySideTwo = shared && !crowd && !isPortrait
  // The most player 1's half may take side by side: the window less the gap and player 2's half, a few points
  // in from each edge. Player 2's half is measured (its buttons are stacked already and never narrow); until it
  // has been, the first time, it's taken as half of what the gap leaves. Without a width of its own the half
  // couldn't narrow past its widest button, which a cut-short label never is: the row of halves is as wide as
  // what's in it can get.
  const { width: windowWidth } = useWindowDimensions()
  const [p2HalfWidth, setP2HalfWidth] = useState<number | null>(null)
  const handleP2HalfLayout = useCallback((event: LayoutChangeEvent) => setP2HalfWidth(event.nativeEvent.layout.width), [])
  const halvesRoom = windowWidth - 2 * SIDE_BY_SIDE_EDGE - SIDE_BY_SIDE_GAP
  const p1HalfMax = sideBySideTwo ? Math.max(0, halvesRoom - (p2HalfWidth ?? halvesRoom / 2)) : undefined
  // The opponent button gives way in player 1's half (a flexShrink in its trigger style: OpponentPicker and
  // @tastic/profile's PickerMenu), its label cut short where the half is narrower than it.
  const opponentTriggerStyle = useMemo(() => (sideBySideTwo ? [triggerStyle, styles.givesWay] : triggerStyle), [sideBySideTwo, triggerStyle])
  // See @tastic/split-screen's needsSharedNeutralZone: whether back/settings/randomize/reset fold
  // into one band between the two players instead of sitting in the corners. Only where people share the
  // screen.
  const showMetaInSharedBand = crowd || (shared && needsSharedNeutralZone(panelLayout.orientationMode, people))

  // Where P2's own press-away zone lives on screen - matches panelLayout (what's actually painted
  // right now, mid-fade included). Portrait puts P2's panel in the top half; landscape on the right
  // (P1 sits on the left). Three people leave P2 the whole far side, four the right of it. Only where
  // seat 2 is a person: with one there's no seat 2 button.
  const p2ZoneStyle = crowd ? (people === 4 ? seatZones.topRight : seatZones.top) : shared ? (isPortrait ? seatZones.top : seatZones.right) : null

  // The seat buttons' menus are placed by the pack where it places them itself (PackDefinition.
  // usePickerAlign), as on Home, but only in the one-human row: 2 Player's halves keep each menu in
  // its own player's half (hud's useZoneClampedAlign, the panels' own). The panels are keyed by layout,
  // so a placement hook never changes under a mounted panel.
  const seatPickerAlign = shared ? undefined : pack.usePickerAlign
  const layoutKey = shared ? 'zones' : 'row'
  // Player 1's buttons (their seat's, the opponent's and their controls) and the match options share
  // one host - they sit in the same near/bottom zone, and one person drives them all. 2 Player gives
  // player 2 their own host so two people can pick at once, each press-away zone closing only its own
  // player's menu.
  const controlsHost = usePopoverHost()
  const p2Host = usePopoverHost()
  const p3Host = usePopoverHost()
  const p4Host = usePopoverHost()
  // Player 1's menus: their seat button's, the opponent button's and their controls'.
  const p1PickerOpen = controlsHost.openId?.startsWith('p1-') ?? false
  // With one person, Ready stays exactly as it is while any menu is open (Jay, 2026-12-07: "things
  // shouldnt be popping in and out"; it used to vanish at once, opacity 0), and a press on it does what a
  // press anywhere outside the menu does: it passes through to the footer's press-away, which closes the
  // menu, and Ready isn't toggled. Nothing here may pop in or out; disabled is the most Ready may change.
  const readyPassesThrough = !shared && controlsHost.openId !== null
  // Its dial's menu, or its row's in the one-person list (the same id).
  const p1ControlOpen = controlsHost.openId === P1_CONTROL_ID

  const controlLook = { accentColor: themeColors.tertiary, mutedColor: fgMuted, dark }
  const p1Control = loadout.seatControl(1, controlsHost, { ...controlLook, seatColor: p1Drawn })
  // Seat 1's button alone: player 1's controls and Ready sit under the row it shares with the
  // opponent button, centered under both.
  // Each seat button names its seat (Jay, 2026-11-25, as the stats screen's PLAYER and GAME pills): PLAYER with
  // one person, PLAYER 1 and PLAYER 2 in 2 Player's halves, and OPPONENT over player 1's opponent button.
  const p1Caption = together ? 'Player 1' : 'Player'
  const p1Panel = <PlayerSetupPanel key={`p1-${layoutKey}`} idPrefix='p1' caption={p1Caption} host={controlsHost} color={p1Color} onColorChange={handleP1ColorChange} swatches={defaultColors} takenColor={p2Exists && (together || !cpuColors) ? p2Color : undefined} takenColors={takenColorsFor(1)} allowSwapTaken={!together && p2Exists} colorCaption={pack.colorCaption} isHuman dark={dark} showReadyButton={false} profiles={profiles} selectedProfileId={lastSelected[1]} takenProfileId={together ? lastSelected[2] : null} takenProfileIds={takenProfilesFor(1)} guestLabel={pack.guestLabel ?? 'P1'} nullLabel={pack.nullLabel} onProfileSelect={handleP1ProfileSelect} onManageProfiles={() => router.push(profilesHref(1))} previewValue={seatPreview} triggerStyle={triggerStyle} useSeatPickerAlign={seatPickerAlign} />
  // Who sits in seat 2, player 1's to pick in every mode. A game for one player (no seatTwo) has none:
  // seat 1's button stands alone.
  // Player 1 can seat a profile in seat 2 from their opponent menu in a game for two (Jay, 2026-12-05),
  // their own profile faded. Not once a person sits there: player 2 has their own button then, and the
  // menu is only for taking the seat back (Jay, the same day: "when its already in two player mode, I don't
  // think that the profiles need listed"). A party's 2, 3 and 4 Players rows stay as they are.
  const opponentRoster = useMemo(() => (playerCounts || riders > 2 || seatTwo === 'person' ? undefined : { profiles, takenId: lastSelected[1], guestLabel: pack.nullLabel }), [playerCounts, riders, seatTwo, profiles, lastSelected, pack.nullLabel])
  const opponentPicker = game.seatTwo && <OpponentPicker key={`opponent-${layoutKey}`} idPrefix='p1' host={controlsHost} choices={game.seatTwo} playerCounts={playerCounts} players={players} riders={riders} people={people} cpus={cpus} seatTwo={seatTwo} onChange={changeOpponent} cpuDifficulty={loadout.cpuDifficulty} roster={opponentRoster} profileId={lastSelected[2]} color={p2Color} onColorChange={cpuColors ? undefined : handleP2ColorChange} swatches={defaultColors} takenColor={p1Color} allowSwapTaken={!shared} dark={dark} previewValue={seatPreview} triggerStyle={opponentTriggerStyle} usePickerAlign={seatPickerAlign} />
  const toggleReady = (seat: TableSeat) => setReady((r) => ({ ...r, [seat]: !r[seat] }))
  // With one person a game can draw its own start among its options (GameLoadout.drawsReady)
  const readyInOptions = !shared && !!loadout.drawsReady
  // With one person a game can place the seat buttons among its own options (GameLoadout.placesSeats).
  const seatsInOptions = !shared && !!loadout.placesSeats
  // With one person player 1's controls (Box Hockey's Shot style) are the list's last row, not a dial
  // under the seat buttons (Jay, 2026-12-05: "the control picker is still the speedometer"), unless the
  // game places the seat buttons, controls and all, itself.
  const controlInList = !shared && !seatsInOptions
  // 2 Player face to face: each player's buttons sit at their own edge of the screen, as one person's
  // footer does, player 2's turned to face them, the shared band between (Jay, 2026-12-05: "in two
  // player head to head, these should be in the same spot, so the player 2 would also get a 'footer'
  // for theirs in their orientation"). Each player's controls (Box Hockey's Shot style) go above their
  // seat buttons, as the one-person list ends with them just over its footer, then the seat buttons,
  // then Ready at the edge, clear of the home indicator for player 1 and the Dynamic Island for player 2
  // (@tastic/split-screen's DualZoneLayout puts each half's panel at its edge).
  const atEdges = shared && !crowd && isPortrait
  const p1ControlRow = p1Control && !controlInList && <View style={[styles.controlRow, p1ControlOpen && styles.raised]}>{p1Control}</View>
  const seatButtons = (
    <View style={[styles.seatOneButtons, sideBySideTwo && styles.withinHalf, p1PickerOpen && styles.raised]}>
      {atEdges && p1ControlRow}
      <Animated.View testID='seat-one-buttons' style={[styles.playersRow, sideBySideTwo && styles.playersRowWrap, p1PickerOpen && styles.raised, !shared && playersRowFade]}>
        {p1Panel}
        {opponentPicker}
      </Animated.View>
      {!atEdges && p1ControlRow}
    </View>
  )
  // With one person the column's own empty space (between and beside its buttons) passes presses on to the
  // footer's press-away, as Ready does while a menu is open (readyPassesThrough).
  const seatOne = (
    <View testID='seat-one' pointerEvents={shared ? undefined : 'box-none'} style={[styles.seatOne, !shared && styles.seatOneAlone, sideBySideTwo && [styles.seatOneNarrowing, { maxWidth: p1HalfMax }], atEdges && { paddingBottom: Math.max(insets.bottom, 16) }, p1PickerOpen && !seatsInOptions && styles.raised]}>
      {!seatsInOptions && seatButtons}
      {/* Drawn the same while a menu is open, a press on it closing the menu (see readyPassesThrough) */}
      {!readyInOptions && <ReadyButton color={p1Drawn} ready={ready[1]} onToggleReady={() => toggleReady(1)} surfaceColor={readySurface} dark={dark} style={readyPassesThrough && styles.readyPassThrough} />}
    </View>
  )

  // The options' form: a list with one person, the row of dials whenever two or more share the screen
  // (see LoadoutOptionsProps.compact). Side by side at a computer is dials too: the two players' panels
  // sit under the options there, and a list as tall as one person's would push them off a laptop's screen.
  const compact = shared
  // The one-person list's scroll view, the bounds its menus (and the seat buttons' under it) keep within.
  const listBounds = useRef<ViewInstance>(null)
  const optionsRow = loadout.options({
    compact,
    host: controlsHost,
    accentColor: themeColors.tertiary,
    mutedColor: fgMuted,
    onAccentColor: themeColors.onTertiary,
    dark,
    seats: seatsInOptions ? seatButtons : undefined,
    onReady: readyInOptions ? () => setReady((r) => ({ ...r, 1: true })) : undefined,
    titleShown: !showMetaInSharedBand,
    covered: !focused || settingsOpen,
    // Left out (the row's own actions unrendered) whenever the shared band below carries them.
    onRandomize: showMetaInSharedBand ? undefined : loadout.randomize,
    onReset: showMetaInSharedBand ? undefined : loadout.reset
  })

  // A dial's id, which its list row's menu opens under too.
  const optionsPopoverOpen = controlsHost.openId !== null && loadout.optionIds.includes(controlsHost.openId)
  const sharedControls = showMetaInSharedBand ? (
    <SharedActionBand onBack={safeBack} onSettings={() => setSettingsOpen(true)} onRandomize={loadout.randomize} onReset={loadout.reset} fg={fg} popoverOpen={optionsPopoverOpen}>
      {optionsRow}
    </SharedActionBand>
  ) : (
    optionsRow
  )

  // A person in seat 2: their own seat button (Player 2 or a profile, never the CPU), controls and
  // Ready, in their half.
  const p2Control = shared ? loadout.seatControl(2, p2Host, { ...controlLook, seatColor: p2Drawn }) : undefined
  // Under the seat button in the panel, or above it with each player at their own edge (atEdges)
  const p2ControlInPanel = atEdges ? undefined : p2Control
  const p2SetupPanel = shared && <PlayerSetupPanel key='p2-zones' idPrefix='p2' caption='Player 2' host={p2Host} color={p2Color} onColorChange={handleP2ColorChange} swatches={defaultColors} takenColor={p1Color} takenColors={takenColorsFor(2)} colorCaption={pack.colorCaption} isHuman ready={ready[2]} onToggleReady={() => toggleReady(2)} dark={dark} secondPicker={p2ControlInPanel} secondPickerId={p2ControlInPanel ? P2_CONTROL_ID : undefined} profiles={profiles} selectedProfileId={lastSelected[2]} takenProfileId={lastSelected[1]} takenProfileIds={takenProfilesFor(2)} guestLabel={pack.guestLabel ?? 'P2'} nullLabel={pack.nullLabel} onProfileSelect={handleP2ProfileSelect} previewValue={seatPreview} triggerStyle={triggerStyle} readySurfaceColor={readySurface} />
  // Player 2's half is turned, so the bottom of their column is the top of the screen: its padding clears the Dynamic Island
  const p2Panel = atEdges ? (
    <View style={[styles.seatOne, { paddingBottom: Math.max(insets.top, 16) }, p2Host.openId !== null && styles.raised]}>
      {p2Control && <View style={[styles.controlRow, p2Host.openId === P2_CONTROL_ID && styles.raised]}>{p2Control}</View>}
      {p2SetupPanel}
    </View>
  ) : sideBySideTwo ? (
    // Measured, so player 1's half knows how much the window leaves it (p1HalfMax)
    <View testID='seat-two' onLayout={handleP2HalfLayout} style={p2Host.openId !== null && styles.raised}>
      {p2SetupPanel}
    </View>
  ) : (
    p2SetupPanel
  )
  // Seats 3 and 4, with that many people: the same, each in their quarter.
  const partyPanel = (seat: 3 | 4, host: PopoverHost) => {
    const color = partyColors[seat]!
    const onColorChange = (next: string) => handlePartyColorChange(seat, next)
    const control = loadout.partySeatControl?.(seat, host, { ...controlLook, seatColor: seatPreview ? seatPreview(color) : color })
    return <PlayerSetupPanel key={`p${seat}-zones`} idPrefix={`p${seat}`} caption={`Player ${seat}`} host={host} color={color} onColorChange={onColorChange} swatches={defaultColors} takenColors={takenColorsFor(seat)} colorCaption={pack.colorCaption} isHuman ready={ready[seat]} onToggleReady={() => toggleReady(seat)} dark={dark} secondPicker={control} secondPickerId={control ? `p${seat}-control` : undefined} profiles={profiles} selectedProfileId={lastSelected[seat] ?? null} takenProfileIds={takenProfilesFor(seat)} guestLabel={pack.guestLabel ?? `P${seat}`} nullLabel={pack.nullLabel} onProfileSelect={(profile: Profile | null) => selectProfile(seat, profile?.id ?? null)} previewValue={seatPreview} triggerStyle={triggerStyle} readySurfaceColor={readySurface} />
  }
  const p3Panel = crowd && partyPanel(3, p3Host)
  const p4Panel = people === 4 && partyPanel(4, p4Host)
  // A zone can't self-elevate above a later sibling zone; these lift whichever zone has a menu open (see
  // DualZoneLayout's p1Elevated/p2Elevated/sharedElevated doc).
  const elevated = { p1Elevated: p1PickerOpen, p2Elevated: p2Host.openId !== null, sharedElevated: optionsPopoverOpen }

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {/* The Settings dialog stays outside this frame: it renders through a Portal. */}
      <View style={[styles.frame, !showMetaInSharedBand && { paddingTop: HEADER_TOP + HEADER_ROW_HEIGHT + insets.top }]}>
        {/* Press-away overlays for the loadout's own menus. P1's covers the whole screen (their
        panel plus the match options read as theirs), while P2's covers only their half and, as a
        later sibling, takes priority there. P2's mounts whenever either host has a menu open, so it
        always shields P2's half from P1's press-away. */}
        <PressAwayOverlay active={controlsHost.openId !== null} onPress={controlsHost.close} />
        {p2ZoneStyle && <PressAwayOverlay active={controlsHost.openId !== null || p2Host.openId !== null} onPress={p2Host.close} style={p2ZoneStyle} />}
        {p3Panel && <PressAwayOverlay active={controlsHost.openId !== null || p3Host.openId !== null} onPress={p3Host.close} style={seatZones.bottomRight} />}
        {p4Panel && <PressAwayOverlay active={controlsHost.openId !== null || p4Host.openId !== null} onPress={p4Host.close} style={seatZones.topLeft} />}

        {!showMetaInSharedBand && <CornerActionButtons onBack={safeBack} onSettings={() => setSettingsOpen(true)} fg={fg} insets={insets} />}
        {/* The game's name in the header, as a screen's title beside Back (Jay, 2026-11-21: over the
        seat buttons it read as part of the options). 2 Player face to face has no header: its back
        and settings sit in the band between the players, where a game names itself. */}
        {!showMetaInSharedBand && (
          <View style={[styles.headerTitle, { top: HEADER_TOP + insets.top, left: HEADER_TITLE_LEFT + insets.left, right: HEADER_TITLE_RIGHT + insets.right }]} pointerEvents='none'>
            <Text variant='headlineSmall' numberOfLines={1} accessibilityRole='header' style={[styles.title, { color: fg }, lettering]}>
              {game.title}
            </Text>
          </View>
        )}

        {p3Panel ? (
          p4Panel ? (
            <FourZoneLayout playerCount={4} p1={seatOne} p2={p2Panel} p3={p3Panel} p4={p4Panel} shared={sharedControls} rotateFarPlayers={!atComputer} {...elevated} p3Elevated={p3Host.openId !== null} p4Elevated={p4Host.openId !== null} />
          ) : (
            <FourZoneLayout playerCount={3} p1={seatOne} p2={p2Panel} p3={p3Panel} shared={sharedControls} rotateFarPlayers={!atComputer} {...elevated} p3Elevated={p3Host.openId !== null} />
          )
        ) : shared ? (
          // Faded across a change of window only where 2 Player's layout follows the window: otherwise the window
          // changing shape changes nothing here, and a fade would only blink the panels out and back.
          <DualZoneLayout panelLayout={panelLayout} panelFadeStyle={twoPlayerFollowsWindow ? panelFadeStyle : undefined} p1={seatOne} p2={p2Panel} shared={sharedControls} {...elevated} />
        ) : (
          // One person: the options as a full-width list, then player 1's controls as its last row, scrolling
          // where they don't fit with their edges fading (auto-paper's FadingScrollView, as Home's), over a
          // footer that keeps the seat buttons and Ready on screen and clear of the home indicator (Jay,
          // 2026-12-05: Ready rested under it, and nothing said the list scrolled). Every menu in the list
          // keeps within the scroll view, which cuts off what hangs past it, and a tap on its empty space
          // closes one, as the frame's own press-away does above it; the footer's menus open over the list.
          <View style={styles.alone}>
            <View ref={listBounds} collapsable={false} style={styles.listBounds}>
              <PopoverBoundsProvider value={listBounds}>
                <FadingScrollView testID='loadout-list' contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
                  <PressAwayOverlay active={controlsHost.openId !== null} onPress={controlsHost.close} />
                  {/* Stretched, so the list can run the scroll view's width. A menu opening from seat buttons placed in the options has to clear what follows them */}
                  <View style={[styles.optionsList, seatsInOptions && p1PickerOpen && styles.raised]}>
                    {sharedControls}
                    {controlInList && p1Control && <OptionGroup compact={false}>{p1Control}</OptionGroup>}
                  </View>
                </FadingScrollView>
              </PopoverBoundsProvider>
            </View>
            {/* Nothing left of seat 1's column once a game places its buttons and draws its own start (no empty footer) */}
            {/* Its own press-away, as the list has: the footer sits over the frame's, so without it a press on
            its empty space (or on Ready, see readyPassesThrough) left an open menu open */}
            {!(seatsInOptions && readyInOptions) && (
              <View testID='loadout-footer' style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <PressAwayOverlay active={controlsHost.openId !== null} onPress={controlsHost.close} />
                {seatOne}
              </View>
            )}
          </View>
        )}
      </View>

      <SettingsDialog visible={settingsOpen} onDismiss={() => setSettingsOpen(false)} onShowHowToPlay={showHowToPlay} showProfile />
    </View>
  )
}

// A foreground at half strength: the loadout's muted text and icons, drawn on the pack's backdrop.
// Undefined for a color it can't read.
function halfOf(color: string): string | undefined {
  const rgb = getRgb(color)
  return rgb ? `rgba(${rgb.r},${rgb.g},${rgb.b},0.5)` : undefined
}

const styles = StyleSheet.create({
  // One person's column under the header: the list, then the footer. The screen's width (out past the
  // frame's padding, which moves inside each), since a scroll view cuts off what hangs past its edges, a
  // menu's shadow included, so its edges are the screen's, clear of where any menu is placed.
  alone: {
    alignSelf: 'stretch',
    flex: 1,
    marginHorizontal: -FRAME_PADDING
  },
  container: {
    flex: 1
  },
  // Player 1's controls, under their row of buttons.
  controlRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12
  },
  // The seat buttons and Ready under the list, its bottom inset under them.
  footer: {
    alignItems: 'center',
    paddingHorizontal: FRAME_PADDING,
    paddingTop: 12
  },
  // A real full-bleed box to size the absolutely-positioned children against.
  frame: {
    alignItems: 'center',
    flex: 1,
    gap: 32,
    justifyContent: 'center',
    paddingHorizontal: FRAME_PADDING
  },
  // The opponent button's trigger side by side: it narrows with player 1's half (see opponentTriggerStyle).
  givesWay: {
    flexShrink: 1
  },
  headerTitle: {
    height: HEADER_ROW_HEIGHT,
    justifyContent: 'center',
    position: 'absolute'
  },
  // The one-person list's scroll view: the room between the header and the footer.
  listBounds: {
    flex: 1
  },
  // Centered while it fits, scrolling from the top once it doesn't.
  listContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 16,
    paddingHorizontal: FRAME_PADDING,
    paddingTop: 16
  },
  // The options in the one-person list, as wide as the scroll view (the list caps itself).
  optionsList: {
    alignSelf: 'stretch'
  },
  // A seat button's trigger on a surface over the pack's backdrop, as Home's.
  pill: {
    borderRadius: 999
  },
  // Seat 1's button and the opponent button read as one evenly spaced row of buttons, at
  // PlayerSetupPanel's own pickerRow gap (12).
  playersRow: {
    flexDirection: 'row',
    gap: 12
  },
  // Where player 1's half is narrowed (seatOneNarrowing), the opponent button goes under their seat button,
  // both centered, and narrows itself once it's wider than the half (givesWay).
  playersRowWrap: {
    flexWrap: 'wrap',
    justifyContent: 'center',
    maxWidth: '100%'
  },
  // Lifts whichever piece of player 1's has a menu open above its later siblings (each View is its
  // own stacking context on the web).
  raised: {
    zIndex: 100
  },
  // See readyPassesThrough: Ready keeps its look while a menu is open, and a press on it falls through
  // the seat column (box-none) to the footer's press-away, closing the menu rather than toggling Ready.
  readyPassThrough: {
    pointerEvents: 'none'
  },
  // Player 1's column: their row of buttons and controls, then Ready, at PlayerSetupPanel's own
  // rhythm in their half of 2 Player.
  seatOne: {
    alignItems: 'center',
    gap: 12
  },
  // With one person, Ready under the seat buttons in the footer.
  seatOneAlone: {
    gap: 16
  },
  seatOneButtons: {
    alignItems: 'center',
    gap: 12
  },
  // Player 1's half in 2 Player side by side: it narrows when the row of halves is wider than the window,
  // to what the window leaves it (p1HalfMax; player 2's half keeps its width: its buttons are stacked
  // already). With the 140pt seat buttons and split-screen's 180pt gap both halves stay inside a window
  // down to about 470pt wide, whatever the opponent button says.
  seatOneNarrowing: {
    flexShrink: 1
  },
  // hud's BaseStatsScreen title: the stats screen's header, in the pack's title lettering.
  title: {
    fontWeight: 'bold'
  },
  // Player 1's buttons no wider than their half side by side, so a button too wide for it narrows rather than
  // hanging past its edges.
  withinHalf: {
    maxWidth: '100%'
  }
})
