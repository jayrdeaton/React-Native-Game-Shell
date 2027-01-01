import { defaultColors, getRgb, useAutoPaperTheme } from '@rific/auto-paper'
import { useLettering } from '@rific/dialogs'
import { FadingScrollView } from '@rific/scroll-view/fading'
import { useOrientationState } from '@tastic/core'
import { CornerActionButtons, PopoverBoundsProvider, type PopoverHost, PressAwayOverlay, usePopoverHost, type ViewInstance } from '@tastic/hud/chrome'
import { OptionGroup, ReadyButton, SharedActionBand } from '@tastic/hud/lobby'
import type { Profile } from '@tastic/profile'
import { DualZoneLayout, FourZoneLayout, needsSharedNeutralZone, SIDE_BY_SIDE_GAP, useDualZoneLayout } from '@tastic/split-screen'
import { router, useFocusEffect, useIsFocused } from 'expo-router'
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native'
import { Text } from 'react-native-paper'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch, useSelector } from 'react-redux'
import type { Action, Dispatch } from 'redux'

import { replaySubject } from '../components/GuideCards'
import { useGameGuide } from '../components/GuideHost'
import { LoadoutSheet, useControlsShown, useLoadoutSheet } from '../components/LoadoutSheet'
import { hasPlayersButton, PLAYERS_BUTTON_ID, PlayersButton } from '../components/PlayersButton'
import { PlayerSetupPanel } from '../components/PlayerSetupPanel'
import { useRulesSheet } from '../components/RulesSheet'
import { SettingsDialog } from '../components/SettingsDialog'
import { hasCpuColors } from '../cpuColors'
import { useAtComputer } from '../hooks/useAtComputer'
import { useOpenOrder } from '../hooks/useOpenOrder'
import { useOpponent } from '../hooks/useOpponent'
import { useParty } from '../hooks/useParty'
import { usePartySeatColors } from '../hooks/usePartySeatColors'
import { useProfiles } from '../hooks/useProfiles'
import { useSeatColors } from '../hooks/useSeatColors'
import { useSeating } from '../hooks/useSeating'
import { useStageDark } from '../hooks/useStageDark'
import { safeBack } from '../navigation'
import { usePack } from '../PackContext'
import { liveplayActions } from '../redux/liveplaySlice'
import { seatColorsActions } from '../redux/seatColorsSlice'
import type { ShellState } from '../redux/shellState'
import { playHref, profilesHref } from '../routes'
import type { PackGameDefinition, PlayerCount, TableSeat } from '../types'
import { seatAt } from './pressRegion'
import { readyFill } from './readyFill'
import { fitSideBySide } from './sideBySideFit'

// The player-panel area: whenever the window changes shape (a tablet turning, a browser window
// resized) and the panels go from face to face to side by side or back, they fade out, the layout
// underneath swaps while invisible, then they fade back in - masking what would otherwise be an
// instant jump-cut as panels reflow. Short and symmetric on purpose: this is masking a reflow that
// already happened at the OS's own pace, not a deliberate reveal.
const PANEL_SWAP_FADE_MS = 180

// The popover id player 1's controls open under (GameLoadout.seatControl).
const P1_CONTROL_ID = 'p1-control'

const NOT_READY: Record<TableSeat, boolean> = { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false, 8: false }
// Whose Ready starts the round where one person sets it up for everyone: player 1's.
const SEAT_ONE: readonly TableSeat[] = [1]

// The header's title, placed as the stats screen's (@rific/dialogs' Page): beside the corner Back
// button (8pt from the edge, Paper's 6pt IconButton margin, its 40pt box, 6pt margin, 4pt gap), clear
// of the Settings button on the right, and centered on the buttons' 52pt row.
const HEADER_TOP = 8
const HEADER_ROW_HEIGHT = 52
const HEADER_TITLE_LEFT = 64
const HEADER_TITLE_RIGHT = 60
// The loadout's own side padding, inside which everything but the one-person list's scroll view sits.
const FRAME_PADDING = 16
// How far in from each side player 1's buttons stay face to face (see faceToFaceTwo).
const FACE_TO_FACE_EDGE = 8
// Between a player's seat button and their controls beside it, where people share the screen (styles.seatRow).
const SEAT_ROW_GAP = 12
// The frame's claim on a press nothing else takes while a menu is open (see the frame).
const claimTap = () => true

// A game that has a loadout (GameDefinition.useLoadout): the loadout route sends any other straight
// to its play screen, and a pass and play game's to its table (TableLoadoutScreen).
export type LoadoutGame = PackGameDefinition & Required<Pick<PackGameDefinition, 'useLoadout'>>

// Every game's loadout: the game's own match options and, centered under them, who plays as one button
// (PlayersButton: how many people, and how many CPUs and how hard, from the game's seatTwo, maxPlayers, partyCpus
// and cpuDifficulty; Jay, 2026-12-11), then seat 1 (the player picked on Home) and Ready. Each person after player 1 gets
// their own seat button (Player 2 or a profile) in their part of the screen, and every person's menu ends in Remove,
// to leave by once two or more are seated. Three or four people (a game that sets maxPlayers)
// each get a quarter of the screen. It's laid out for the people alone: CPUs, however many (a game's partyCpus),
// have no buttons of their own. A pass and play game
// (GameDefinition.passAndPlay) has its table instead (TableLoadoutScreen). Remounted per game (the route keys it
// by id), so a game's useLoadout hook only ever runs for that one game.
export function LoadoutScreen({ game }: { game: LoadoutGame }) {
  const pack = usePack()
  const { setSeatTwo } = useOpponent()
  const { setPlayers, setCpusAlone, setCpusTogether } = useParty()
  const { choices, mode, partySeats, cpuSeats, humanSeats, gamePeople, mostPeople, needsTouch, cpus, riders } = useSeating(game)
  const people = humanSeats.length
  // Seat 2 is a person, and so are any after it.
  const together = people > 1
  // A game whose people hand the device round (GameDefinition.passedAround): one person's page however many play.
  const passedAround = !!game.passedAround
  // More than one player's side of the screen: each has their own zone, and back and settings sit between.
  const shared = together && !passedAround
  // Several people on one person's page (passedAround): every seat button in one row under the list, one Ready.
  const passedSeats = together && !shared
  // Three or four people, each in a quarter, each one's menus marking the others' colors and profiles taken.
  const crowd = shared && people > 2
  // A CPU takes a seat on the board; nobody doesn't (solo).
  const p2Exists = mode !== 'solo'

  const loadout = game.useLoadout(mode, humanSeats)
  // Settings' How to Play row: the game's own cards, or the pack's for a game they teach.
  const { openReplay } = useGameGuide()
  const showHowToPlay = replaySubject(pack, game) !== null ? () => openReplay(game.id) : undefined
  // The game's rules sheet from Settings' Rules row, where it has one (useRulesSheet).
  const rules = useRulesSheet(game)

  const { profiles, lastSelected, selectProfile } = useProfiles()
  const guestColors = useSelector((state: ShellState) => state.seatColors.lastGuestColor)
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
  // A change of who's playing starts Ready over too: otherwise player 1, ready and waiting on player 2, would be
  // launched into a match the moment seat 2 went to the CPU.
  // One person's CPUs are seat 2's: None is Solo, and one or more is the CPU (as many as the round takes). Two or
  // more people keep their own count.
  const handleCpusChange = useCallback(
    (count: number) => {
      clearReady()
      if (people > 1) setCpusTogether(count)
      else if (count === 0) setSeatTwo('nobody')
      else {
        if (riders > 2) setCpusAlone(count)
        setSeatTwo('cpu')
      }
    },
    [clearReady, people, riders, setCpusTogether, setCpusAlone, setSeatTwo]
  )
  // A new count of people, from the Players button: more are guests added at the end (2 Player, then a party where
  // the game takes one), fewer drop the last seats, and one leaves player 1 against the CPU, or alone in a game
  // without one. Counts the window can't take are off in its menu, with why (peopleNote).
  const handlePeopleChange = useCallback(
    (count: number) => {
      clearReady()
      if (count === 1) setSeatTwo(choices.includes('cpu') ? 'cpu' : 'nobody')
      else {
        if (gamePeople > 2) setPlayers(count as PlayerCount)
        setSeatTwo('person')
      }
    },
    [clearReady, choices, gamePeople, setPlayers, setSeatTwo]
  )
  // At a computer a game whose people need a touch screen seats one (GameDefinition.peopleNeedTouch: Jay, 2026-12-12,
  // "Yes, dim it", so the menu says why it can't be 2 Player there).
  const peopleNote = needsTouch ? `${countsText(2, gamePeople)} need a touch screen` : mostPeople < gamePeople ? `${countsText(mostPeople + 1, gamePeople)} need a bigger screen` : undefined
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
  // Once each time they're all Ready: they still are under the match, where a window crossing the party size (an iPad's
  // Split View, a foldable) makes the seating anew, and that isn't anyone starting another.
  const launched = useRef(false)
  useEffect(() => {
    if (!readySeats.every((s) => ready[s])) {
      launched.current = false
      return
    }
    if (launched.current) return
    launched.current = true
    dispatch(liveplayActions.setActiveRound({ game: game.id, mode, settings: roundSettingsRef.current, ...(partySeats && { seats: partySeats }), ...(cpuSeats.length > 0 && { cpuSeats }) }))
    router.push(playHref(game.id))
  }, [ready, readySeats, partySeats, cpuSeats, game.id, mode, dispatch])

  // Over the pack's Backdrop the loadout draws nothing of its own behind its controls, in the pack's
  // foreground, as Home does.
  // Over a Stage too, which the loadout shows (PackDefinition.Stage).
  const bg = pack.Backdrop || pack.Stage ? 'transparent' : dark ? '#000000' : '#FFFFFF'
  // White over a dark Stage in light mode too; the options keep the theme's, on their sheet.
  const stageDark = useStageDark()
  const fg = pack.foreground ?? (dark || stageDark ? '#FFFFFF' : '#000000')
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
  // With three or four people, each seat's menu marks every other's color and profile taken (two mark each other's
  // through takenColor and takenProfileId).
  const others = (seat: TableSeat) => humanSeats.filter((other) => other !== seat)
  const takenColorsFor = (seat: TableSeat) => (people > 2 ? others(seat).map((other) => partyColors[other]!) : undefined)
  const takenProfilesFor = (seat: TableSeat) => (people > 2 ? others(seat).flatMap((other) => lastSelected[other] ?? []) : undefined)
  const triggerStyle = useMemo(() => (pack.Backdrop ? [styles.pill, { backgroundColor: themeColors.surface }] : undefined), [pack.Backdrop, themeColors.surface])
  // Ready too: a pill on the surface, filled in the seat's color once ready, over a backdrop, where the
  // outline in a muted seat color read dim (Solitaire's felt); the outline on a plain screen.
  const readySurface = pack.Backdrop ? themeColors.surface : undefined

  const isPortrait = panelLayout.orientationMode === 'faceToFace'
  // 2 Player side by side: player 1's half gives up width where the window is narrow (a browser window at a
  // computer, the halves a fixed gap apart), so both halves stay on screen (Jay, 2026-12-10: in a 594pt window
  // player 1's buttons and Ready ran off the left edge and player 2's off the right).
  const sideBySideTwo = shared && !crowd && !isPortrait
  // 2 Player face to face: player 1's half is the screen's width (see atEdges).
  const faceToFaceTwo = shared && !crowd && isPortrait
  // The most player 1's half may take side by side (p1HalfMax): the window less the gap, player 2's half and the
  // edges (fitSideBySide). Player 2's half is measured; until it has been, the first time, it's taken as half of
  // what the gap leaves. How far in and how far apart the halves sit is fitSideBySide's, from player 1's seat button
  // at its full width (measured) and player 2's half (Jay, 2026-12-11: under about 466pt wide player 1's seat button
  // ran off the window's left edge, and a phone held sideways, 568x320, ran player 1's Ready off the bottom). Only
  // once the halves can come no closer does the seat button give way, its label cut short (seatGivesWay).
  // The Players button (PlayersButton) always sits centered under the game's options, never in the row of people
  // (Jay, 2026-12-11: "Yes, do it", after player 1, the button and player 2 side by side ran edge to edge 483pt
  // wide): with one person after the list's last row, player 1's controls included; shared, under the dials.
  const cpuShown = hasPlayersButton(gamePeople, choices, riders, people, loadout.cpuDifficulty?.options.length ?? 0)
  const { width: windowWidth } = useWindowDimensions()
  const [p2HalfWidth, setP2HalfWidth] = useState<number | null>(null)
  const [p1SeatWidth, setP1SeatWidth] = useState(0)
  // Player 1's controls beside their seat button (seatRow): their row's full width is both, so the halves come
  // closer to keep it on one line.
  const [p1ControlWidth, setP1ControlWidth] = useState(0)
  const p1RowWidth = p1SeatWidth + (p1ControlWidth > 0 ? SEAT_ROW_GAP + p1ControlWidth : 0)
  const p2HalfTaken = p2HalfWidth ?? (windowWidth - 2 * FRAME_PADDING - SIDE_BY_SIDE_GAP) / 2
  const fit = fitSideBySide(windowWidth, FRAME_PADDING, p2HalfTaken, p1RowWidth)
  const sideBySideGap = sideBySideTwo ? fit.gap : SIDE_BY_SIDE_GAP
  // Once even the least gap leaves no room for both rows, each half takes half of what's left (squeezedHalf): a row
  // too wide for it puts the controls under the seat button, and a seat button still too wide gives way, its label
  // cut short (seatGivesWay), both players alike.
  const seatGivesWay = sideBySideTwo && fit.squeezed
  const squeezedHalf = (windowWidth - 2 * fit.edge - fit.gap) / 2
  const p1HalfMax = sideBySideTwo ? (seatGivesWay ? squeezedHalf : Math.max(0, windowWidth - 2 * fit.edge - fit.gap - p2HalfTaken)) : undefined
  // The widths they had last stand while it's squeezed, each measured on one line.
  const handleP1SeatLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (!seatGivesWay) setP1SeatWidth(event.nativeEvent.layout.width)
    },
    [seatGivesWay]
  )
  const handleP1ControlLayout = useCallback((event: LayoutChangeEvent) => setP1ControlWidth(event.nativeEvent.layout.width), [])
  const handleP2HalfLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (!seatGivesWay) setP2HalfWidth(event.nativeEvent.layout.width)
    },
    [seatGivesWay]
  )
  // See @tastic/split-screen's needsSharedNeutralZone: whether back/settings/randomize/reset fold
  // into one band between the two players instead of sitting in the corners. Only where people share the
  // screen.
  const showMetaInSharedBand = crowd || (shared && needsSharedNeutralZone(panelLayout.orientationMode, people))

  // The panels are keyed by layout: the one-human row and 2 Player's halves are different trees, and
  // the halves keep each menu in its own player's half (hud's useZoneClampedAlign).
  const layoutKey = shared ? 'zones' : 'row'
  // Each person's menus have a host of their own, so each player keeps theirs open while the others pick (Jay,
  // 2026-12-12: "each player should be able to have their menu open"), and so does the band between them, the game's
  // options and the Players button, which are nobody's: opening one never closes a player's. With one person, who
  // drives them all, player 1's host is the band's too, so one menu opens at a time.
  const controlsHost = usePopoverHost()
  const bandHost = usePopoverHost()
  const sharedHost = shared ? bandHost : controlsHost
  const p2Host = usePopoverHost()
  const p3Host = usePopoverHost()
  const p4Host = usePopoverHost()
  // The band's menu open as the screen goes from one person to shared or back (a PEOPLE pick, which leaves the
  // Players menu open) moves to the host it's drawn under now, so it stays open.
  const sharedBefore = useRef(shared)
  useLayoutEffect(() => {
    if (sharedBefore.current === shared) return
    sharedBefore.current = shared
    const [from, to] = shared ? [controlsHost, bandHost] : [bandHost, controlsHost]
    const id = from.openId
    if (id === null || !(id === PLAYERS_BUTTON_ID || loadout.optionIds.includes(id))) return
    from.close()
    to.toggle(id)
  }, [shared, controlsHost, bandHost, loadout.optionIds])
  // Every person's menus close for Settings and on Android back, as the table's do (the Players button's
  // stays open through a new count of people, so these are the ways left to close it, with a press away).
  const hosts = [controlsHost, bandHost, p2Host, p3Host, p4Host]
  const hostsRef = useRef(hosts)
  useEffect(() => {
    hostsRef.current = hosts
  })
  const closeMenus = useCallback(() => {
    for (const each of hostsRef.current) each.close()
  }, [])
  const menuOpen = hosts.some((each) => each.openId !== null)
  // A press nothing on the page takes (the frame's claim, or the Dismiss under everything) closes the band's menus
  // wherever it lands, and those of the player whose part of the screen it lands in (seatAt), nobody else's. With one
  // person it closes them all, as it does with no position to go by (a screen reader's Dismiss).
  const frameRef = useRef<ViewInstance>(null)
  const bandRef = useRef<ViewInstance>(null)
  const pressLayout = useRef({ shared, faceToFace: true, people, p1OnRight: false })
  const closeForPress = useCallback(
    (event?: GestureResponderEvent) => {
      const { shared: isShared, ...layout } = pressLayout.current
      const pageX = event?.nativeEvent?.pageX
      const pageY = event?.nativeEvent?.pageY
      if (!isShared || pageX == null || pageY == null || (pageX === 0 && pageY === 0)) return closeMenus()
      const [p1, band, p2, p3, p4] = hostsRef.current
      band.close()
      const seatHosts: Partial<Record<TableSeat, PopoverHost>> = { 1: p1, 2: p2, 3: p3, 4: p4 }
      frameRef.current?.measureInWindow((fx, fy, fw, fh) => {
        const frame = { x: fx, y: fy, width: fw, height: fh }
        const close = (bandRect: { x: number; y: number; width: number; height: number } | null) => {
          const seat = seatAt({ x: pageX, y: pageY }, frame, bandRect, layout)
          if (seat) seatHosts[seat]?.close()
        }
        if (bandRef.current) bandRef.current.measureInWindow((bx, by, bw, bh) => close({ x: bx, y: by, width: bw, height: bh }))
        else close(null)
      })
    },
    [closeMenus]
  )
  const openSettings = useCallback(() => {
    closeMenus()
    setSettingsOpen(true)
  }, [closeMenus])
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (hostsRef.current.every((each) => each.openId === null)) return false
        closeMenus()
        return true
      })
      return () => listener.remove()
    }, [closeMenus])
  )
  // The Players button's menu, wherever it's drawn.
  const cpuOpen = sharedHost.openId === PLAYERS_BUTTON_ID
  const p1PickerOpen = controlsHost.openId?.startsWith('p1-') ?? false
  // Any seat's menu or controls, where several people's seat buttons share player 1's row (passedSeats), or player 1's.
  const seatMenuOpen = /^p[1-4]-/.test(controlsHost.openId ?? '')
  const seatOpen = (seat: TableSeat) => controlsHost.openId?.startsWith(`p${seat}-`) ?? false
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
  // one person, and PLAYER 1 and PLAYER 2 in 2 Player's halves.
  const p1Caption = together ? 'Player 1' : 'Player'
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
  // for theirs in their orientation"). Each player's column is their seat button with their controls beside it
  // (seatRow), then Ready at the edge, clear of the home indicator for player 1 and the Dynamic Island for player 2
  // (@tastic/split-screen's DualZoneLayout puts each half's panel at its edge). Three or four people face to face
  // (the far side turned, not at a computer) the same, each in their quarter (Jay, 2026-12-12, "Yes, edges only"),
  // their menus opening toward the middle. A party at a computer sits at the edges too ("That would help here too"),
  // in rows above and below the band, every column upright and in its own order: the seat button's row at the top,
  // then Ready, so the top row's seat buttons are at the screen's top edge and the bottom row's Ready nearest its
  // bottom one. (@tastic/split-screen's FourZoneLayout puts every quarter's panel at its edge.)
  const atEdges = faceToFaceTwo || crowd
  // Where each player sits at their edge, how far their column keeps from it: the edge's safe area, at least 16. The
  // far side's is the top of the screen, which is the bottom of a turned column, the top of an upright one.
  const nearEdge = { paddingBottom: Math.max(insets.bottom, 16) }
  const farEdge = crowd && atComputer ? { paddingTop: Math.max(insets.top, 16) } : { paddingBottom: Math.max(insets.top, 16) }
  // Player 1's seat button, measured for the gap side by side (sideBySideGap), and narrowing only where it gives way.
  // A person leaving, by Remove in their seat button's menu (player 1's too, Jay 2026-12-11): the people after
  // them move up a seat, each with their profile and their guest's color, and the seat left at the end keeps who
  // left, for whoever is added next. So player 1 leaving makes player 2 player 1, the seat Home and Settings'
  // Profile row read. The last of two leaving leaves the one left against the CPU, or alone in a game without one.
  const leave = useCallback(
    (seat: TableSeat) => {
      controlsHost.close()
      clearReady()
      const last = people as TableSeat
      if (seat < last) {
        // select swaps a profile already in another seat, so each step trades the leaver one seat on
        for (let next = seat; next < last; next++) selectProfile(next, lastSelected[(next + 1) as TableSeat] ?? null)
        selectProfile(last, lastSelected[seat] ?? null)
        const colors = guestColors as Partial<Record<TableSeat, string>>
        const leaving = colors[seat]
        for (let next = seat; next < last; next++) {
          const color = colors[(next + 1) as TableSeat]
          if (color) dispatch(seatColorsActions.setLastGuestColor({ seat: next, color }))
        }
        if (leaving) dispatch(seatColorsActions.setLastGuestColor({ seat: last, color: leaving }))
      }
      if (people <= 2) setSeatTwo(choices.includes('cpu') ? 'cpu' : 'nobody')
      else setPlayers((people - 1) as PlayerCount)
    },
    [controlsHost, clearReady, people, choices, setSeatTwo, selectProfile, lastSelected, guestColors, dispatch, setPlayers]
  )
  const nameOf = (seat: TableSeat) => profiles.find((profile) => profile.id === lastSelected[seat])?.name ?? `Player ${seat}`
  // Player 1's seat button, its menu ending in Remove whenever there's someone else to play on (leave, above): the
  // seats' x went into their menus (Jay, 2026-12-12, "Yes, move it"), once the Players button set the count.
  const p1Panel = <PlayerSetupPanel key={`p1-${layoutKey}`} idPrefix='p1' caption={p1Caption} host={controlsHost} color={p1Color} onColorChange={handleP1ColorChange} swatches={defaultColors} takenColor={p2Exists && (together || !cpuColors) ? p2Color : undefined} takenColors={takenColorsFor(1)} allowSwapTaken={!together && p2Exists} colorCaption={pack.colorCaption} dark={dark} profiles={profiles} selectedProfileId={lastSelected[1]} takenProfileId={together ? lastSelected[2] : null} takenProfileIds={takenProfilesFor(1)} guestLabel='P1' onProfileSelect={handleP1ProfileSelect} onManageProfiles={() => router.push(profilesHref(1))} previewValue={seatPreview} triggerStyle={triggerStyle} onRemove={people > 1 ? () => leave(1) : undefined} removeLabel={`Remove ${nameOf(1)}`} />
  const p1Seat = (
    <View testID='seat-one-seat' onLayout={handleP1SeatLayout} style={[seatGivesWay && styles.givesWay, p1PickerOpen && !p1ControlOpen && styles.raised]}>
      {p1Panel}
    </View>
  )
  // A game passed around (passedSeats): everyone after player 1 in the same row, each seat button as their own part of
  // the screen would draw it, on player 1's host (one person sets the page up, one menu at a time), its menu marking the
  // others' colors and profiles taken and ending in Remove. The seats are the people's alone: CPUs have none.
  const passedSeatButton = (seat: 2 | 3 | 4) => {
    const color = seat === 2 ? p2Color : partyColors[seat]!
    const panel = <PlayerSetupPanel idPrefix={`p${seat}`} caption={`Player ${seat}`} host={controlsHost} color={color} onColorChange={seat === 2 ? handleP2ColorChange : (next: string) => handlePartyColorChange(seat, next)} swatches={defaultColors} takenColor={seat === 2 ? p1Color : undefined} takenColors={takenColorsFor(seat)} colorCaption={pack.colorCaption} dark={dark} profiles={profiles} selectedProfileId={lastSelected[seat] ?? null} takenProfileId={seat === 2 ? lastSelected[1] : undefined} takenProfileIds={takenProfilesFor(seat)} guestLabel={`P${seat}`} onProfileSelect={seat === 2 ? handleP2ProfileSelect : (profile: Profile | null) => selectProfile(seat, profile?.id ?? null)} onRemove={() => leave(seat)} removeLabel={`Remove ${nameOf(seat)}`} previewValue={seatPreview} triggerStyle={triggerStyle} />
    return (
      <View key={seat} testID={`seat-${seat}-button`} style={seatOpen(seat) && styles.raised}>
        {panel}
      </View>
    )
  }
  const passedSeatButtons = passedSeats && (humanSeats.slice(1) as (2 | 3 | 4)[]).map(passedSeatButton)
  // Their controls, after player 1's: the list's rows, or under the seat buttons where the game places those.
  const passedControls = passedSeats
    ? (humanSeats.slice(1) as (2 | 3 | 4)[]).flatMap((seat) => {
        const color = seat === 2 ? p2Color : partyColors[seat]!
        const look = { ...controlLook, seatColor: seatPreview ? seatPreview(color) : color }
        const control = seat === 2 ? loadout.seatControl(2, controlsHost, look) : loadout.partySeatControl?.(seat, controlsHost, look)
        return control ? [{ seat, control }] : []
      })
    : []
  // Where people share the screen, player 1's controls sit beside their seat button, one row and then Ready (Jay,
  // 2026-12-12: "the control scheme could be inline with the players, so it would only need two rows instead of 3",
  // "Yes, both"), every person's the same. The row wraps them under the seat button only where it can't hold both.
  // With one person they're the list's last row (controlInList), or under the seat buttons where the game places
  // those itself (seatsInOptions).
  const p1ControlBeside = shared && p1Control && (
    <View testID='seat-one-control' onLayout={handleP1ControlLayout} style={p1ControlOpen && styles.raised}>
      {p1Control}
    </View>
  )
  const p1ControlRow = !shared && !controlInList && (p1Control || passedControls.length > 0) && (
    <View style={[styles.controlRow, passedControls.length > 0 && styles.seatsWrap, seatMenuOpen && styles.raised]}>
      {p1Control && <View style={p1ControlOpen && styles.raised}>{p1Control}</View>}
      {passedControls.map(({ seat, control }) => (
        <View key={seat} style={controlsHost.openId === `p${seat}-control` && styles.raised}>
          {control}
        </View>
      ))}
    </View>
  )
  // Over its neighbors while its own menu is open, and under them while one of theirs is: the button comes after the
  // game's options (and player 1's seat buttons, where the game places them there, and player 1's controls, the
  // one-person list's last row), so a menu of theirs opening down over it drew under it and lost its rows' presses to it
  // (CardTastic's Player 3 and 4 pills, Slapjack's seat 1 menu, Jay 2026-12-12).
  const menuOverPlayers = sharedHost.openId !== null && !cpuOpen
  const cpuButton = cpuShown && (
    <View testID='players-button' style={[styles.underOptions, cpuOpen && styles.raised, menuOverPlayers && styles.lowered]}>
      <PlayersButton host={sharedHost} people={people} mostPeople={gamePeople} fitPeople={mostPeople} note={peopleNote} onPeopleChange={handlePeopleChange} cpus={choices.includes('cpu') ? { choices, riders, count: cpus, difficulty: loadout.cpuDifficulty, onChange: handleCpusChange } : undefined} color={themeColors.tertiary} dark={dark} mutedColor={fgMuted} triggerStyle={triggerStyle} dial />
    </View>
  )
  const seatButtons = (
    <View style={[styles.seatOneButtons, (sideBySideTwo || faceToFaceTwo) && styles.withinHalf, seatMenuOpen && styles.raised]}>
      <Animated.View testID='seat-one-buttons' style={[styles.playersRow, shared && styles.seatRow, passedSeats && styles.seatsWrap, (sideBySideTwo || faceToFaceTwo) && styles.playersRowWithin, seatMenuOpen && styles.raised, !shared && playersRowFade]}>
        {p1Seat}
        {p1ControlBeside}
        {passedSeatButtons}
      </Animated.View>
      {p1ControlRow}
    </View>
  )
  // With one person the column's own empty space (between and beside its buttons) passes presses on to the
  // footer's press-away, as Ready does while a menu is open (readyPassesThrough).
  const seatOne = (
    <View testID='seat-one' pointerEvents={shared ? undefined : 'box-none'} style={[styles.seatOne, !shared && styles.seatOneAlone, sideBySideTwo && { maxWidth: p1HalfMax }, faceToFaceTwo && { maxWidth: windowWidth - 2 * FACE_TO_FACE_EDGE }, atEdges && nearEdge, seatMenuOpen && !seatsInOptions && styles.raised]}>
      {!seatsInOptions && seatButtons}
      {/* Drawn the same while a menu is open, a press on it closing the menu (see readyPassesThrough) */}
      {!readyInOptions && <ReadyButton color={p1Drawn} ready={ready[1]} onToggleReady={() => toggleReady(1)} surfaceColor={readySurface} dark={dark} {...(loadout.backdrop && !shared ? readyFill(p1Drawn) : null)} style={readyPassesThrough && styles.readyPassThrough} />}
    </View>
  )

  // The options' form: a list with one person, the row of dials whenever two or more share the screen
  // (see LoadoutOptionsProps.compact). Side by side at a computer is dials too: the two players' panels
  // sit under the options there, and a list as tall as one person's would push them off a laptop's screen.
  const compact = shared
  // The one-person list's scroll view, the bounds its menus (and the seat buttons' under it) keep within.
  const listBounds = useRef<ViewInstance>(null)
  const covered = !focused || settingsOpen || rules.isOpen
  const optionsRow = loadout.options({
    compact,
    host: sharedHost,
    accentColor: themeColors.tertiary,
    mutedColor: fgMuted,
    onAccentColor: themeColors.onTertiary,
    dark,
    seats: seatsInOptions ? seatButtons : undefined,
    onReady: readyInOptions ? () => setReady((r) => ({ ...r, 1: true })) : undefined,
    titleShown: !showMetaInSharedBand,
    covered,
    // Left out (the row's own actions unrendered) whenever the shared band below carries them.
    onRandomize: showMetaInSharedBand ? undefined : loadout.randomize,
    onReset: showMetaInSharedBand ? undefined : loadout.reset
  })

  // The game's own options, and under them the Players button where the screen is shared (with one person it
  // follows player 1's controls, the list's last row).
  const matchOptions = (
    <>
      {optionsRow}
      {shared && cpuButton}
    </>
  )
  const optionsPopoverOpen = sharedHost.openId !== null && (loadout.optionIds.includes(sharedHost.openId) || cpuOpen)
  const bandContent = showMetaInSharedBand ? (
    <SharedActionBand onBack={safeBack} onSettings={openSettings} onRandomize={loadout.randomize} onReset={loadout.reset} fg={fg} popoverOpen={optionsPopoverOpen}>
      {matchOptions}
    </SharedActionBand>
  ) : (
    matchOptions
  )
  // Where the screen is shared, measured for a press away (closeForPress): what lies level with it is nobody's.
  const sharedControls = shared ? (
    <View ref={bandRef} testID='loadout-band' collapsable={false} style={styles.band}>
      {bandContent}
    </View>
  ) : (
    bandContent
  )

  // A person after player 1, in their part of the screen: their seat button (Player N or a profile, never the
  // CPU) with Remove in its menu and their controls beside it (seatRow, as player 1's), then Ready. Whichever of the
  // two has its menu open is raised over the other, and the row over Ready. Side by side, once the halves are
  // squeezed, player 2's seat button gives way as player 1's does.
  const personColumn = (seat: TableSeat, host: PopoverHost, panel: ReactNode, control: ReactNode | undefined, color: string, style?: StyleProp<ViewStyle>) => {
    const controlId = `p${seat}-control`
    const seatMenuOpen = host.openId !== null && host.openId.startsWith(`p${seat}-`) && host.openId !== controlId
    return (
      <View style={[styles.seatOne, style, host.openId !== null && styles.raised]}>
        <View testID={`seat-${seat}-row`} style={[styles.playersRow, styles.seatRow, host.openId !== null && styles.raised]}>
          <View testID={`seat-${seat}-button`} style={[seatGivesWay && seat === 2 && styles.givesWay, seatMenuOpen && styles.raised]}>
            {panel}
          </View>
          {control && (
            <View testID={`seat-${seat}-control`} style={host.openId === controlId && styles.raised}>
              {control}
            </View>
          )}
        </View>
        <ReadyButton color={color} ready={ready[seat]} onToggleReady={() => toggleReady(seat)} surfaceColor={readySurface} dark={dark} />
      </View>
    )
  }

  const p2Control = shared ? loadout.seatControl(2, p2Host, { ...controlLook, seatColor: p2Drawn }) : undefined
  const p2SetupPanel = <PlayerSetupPanel key='p2-zones' idPrefix='p2' caption='Player 2' host={p2Host} color={p2Color} onColorChange={handleP2ColorChange} swatches={defaultColors} takenColor={p1Color} takenColors={takenColorsFor(2)} colorCaption={pack.colorCaption} dark={dark} profiles={profiles} selectedProfileId={lastSelected[2]} takenProfileId={lastSelected[1]} takenProfileIds={takenProfilesFor(2)} guestLabel='P2' onProfileSelect={handleP2ProfileSelect} onRemove={() => leave(2)} removeLabel={`Remove ${nameOf(2)}`} previewValue={seatPreview} triggerStyle={triggerStyle} />
  // Player 2's half is turned, so the bottom of their column is the top of the screen: its padding clears the
  // Dynamic Island. Side by side it's measured, so player 1's half knows how much the window leaves it (p1HalfMax).
  const p2Column = shared && personColumn(2, p2Host, p2SetupPanel, p2Control, p2Drawn, atEdges && farEdge)
  const p2Panel = sideBySideTwo ? (
    <View testID='seat-two' onLayout={handleP2HalfLayout} style={[seatGivesWay && { maxWidth: squeezedHalf }, p2Host.openId !== null && styles.raised]}>
      {p2Column}
    </View>
  ) : (
    p2Column
  )
  // Seats 3 and 4, with that many people: the same, each in their quarter, seat 3 on the near side and seat 4 on the far.
  const partyPanel = (seat: 3 | 4, host: PopoverHost) => {
    const color = partyColors[seat]!
    const drawn = seatPreview ? seatPreview(color) : color
    const onColorChange = (next: string) => handlePartyColorChange(seat, next)
    const control = loadout.partySeatControl?.(seat, host, { ...controlLook, seatColor: drawn })
    const panel = <PlayerSetupPanel key={`p${seat}-zones`} idPrefix={`p${seat}`} caption={`Player ${seat}`} host={host} color={color} onColorChange={onColorChange} swatches={defaultColors} takenColors={takenColorsFor(seat)} colorCaption={pack.colorCaption} dark={dark} profiles={profiles} selectedProfileId={lastSelected[seat] ?? null} takenProfileIds={takenProfilesFor(seat)} guestLabel={`P${seat}`} onProfileSelect={(profile: Profile | null) => selectProfile(seat, profile?.id ?? null)} onRemove={() => leave(seat)} removeLabel={`Remove ${nameOf(seat)}`} previewValue={seatPreview} triggerStyle={triggerStyle} />
    return personColumn(seat, host, panel, control, drawn, atEdges && (seat === 4 ? farEdge : nearEdge))
  }
  const p3Panel = crowd && partyPanel(3, p3Host)
  const p4Panel = people === 4 && partyPanel(4, p4Host)
  // A zone can't self-elevate above a later sibling zone; these lift whichever zones have a menu open, the one opened
  // last on top (split-screen's ZoneElevation). Each player keeps their menu open while the others pick, so the band's
  // and a player's can both be open: the Players menu drew under player 2's open menu, and under player 1's chevron and
  // Ready, raised with player 2's (Jay, 2026-12-12). On the web a half or quarter with nothing open stays under it.
  // One person's controls rest at the bottom on a frosted sheet over a game's backdrop, the room above it the backdrop's.
  const sheetOn = !!loadout.backdrop && !shared
  const { holdOptions, ...sheet } = useLoadoutSheet(sheetOn)
  const controls = useControlsShown(sheetOn)
  const zoneOrder = useOpenOrder([optionsPopoverOpen ? sharedHost.openId : null, shared ? controlsHost.openId : null, p2Host.openId, p3Host.openId, p4Host.openId])
  const elevated = { sharedElevated: zoneOrder[0], p1Elevated: zoneOrder[1], p2Elevated: zoneOrder[2] }
  // Quarters with three or four people in any window; two face to face in a tall one, side by side otherwise.
  useEffect(() => {
    pressLayout.current = { shared, faceToFace: crowd || isPortrait, people, p1OnRight: panelLayout.p1OnRight }
  })

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {/* The game's backdrop, behind everything, every touch passing through it (GameLoadout.backdrop) */}
      {loadout.backdrop && (
        <View style={StyleSheet.absoluteFill} pointerEvents='none'>
          {loadout.backdrop({ insets, headerHeight: HEADER_TOP + HEADER_ROW_HEIGHT + insets.top, sheetHeight: sheet.height, controlsShown: controls.shown, dark, covered, focused })}
        </View>
      )}
      {/* The Settings dialog stays outside this frame: it renders through a Portal. */}
      {/* Side by side the halves run to fit.edge from the window's edges, which the gap between them is worked out for (fitSideBySide) */}
      {/* A press nothing on the page takes closes the band's menus and its own player's (closeForPress), wherever it lands:
      the frame claims it, so it reaches past the plain views a press used to stop at (a seat's column, the row between
      two halves, the Players button's slot), a menu's own box keeps the presses on its background (hud's PopoverBody),
      and a control still takes its own (Jay, 2026-12-12: the Players menu stayed open after a tap in another
      player's half). */}
      <View ref={frameRef} testID='loadout-frame' style={[styles.frame, !showMetaInSharedBand && { paddingTop: HEADER_TOP + HEADER_ROW_HEIGHT + insets.top }, sideBySideTwo && { paddingHorizontal: fit.edge }]} onStartShouldSetResponder={menuOpen ? claimTap : undefined} onResponderRelease={menuOpen ? closeForPress : undefined}>
        {/* Under everything, where a press on empty space lands, and a screen reader's Dismiss, which has no position and closes every menu */}
        <PressAwayOverlay active={menuOpen} onPress={closeForPress} />

        {!showMetaInSharedBand && <CornerActionButtons onBack={safeBack} onSettings={openSettings} fg={fg} insets={insets} />}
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
            <FourZoneLayout playerCount={4} p1={seatOne} p2={p2Panel} p3={p3Panel} p4={p4Panel} shared={sharedControls} rotateFarPlayers={!atComputer} {...elevated} p3Elevated={zoneOrder[3]} p4Elevated={zoneOrder[4]} />
          ) : (
            <FourZoneLayout playerCount={3} p1={seatOne} p2={p2Panel} p3={p3Panel} shared={sharedControls} rotateFarPlayers={!atComputer} {...elevated} p3Elevated={zoneOrder[3]} />
          )
        ) : shared ? (
          // Faded across a change of window only where 2 Player's layout follows the window: otherwise the window
          // changing shape changes nothing here, and a fade would only blink the panels out and back.
          <DualZoneLayout panelLayout={panelLayout} panelFadeStyle={twoPlayerFollowsWindow ? panelFadeStyle : undefined} p1={seatOne} p2={p2Panel} shared={sharedControls} sideBySideGap={sideBySideGap} {...elevated} />
        ) : (
          // One person: the options as a full-width list, then player 1's controls as its last row, scrolling
          // where they don't fit with their edges fading (scroll-view's FadingScrollView, as Home's), over a
          // footer that keeps the seat buttons and Ready on screen and clear of the home indicator (Jay,
          // 2026-12-05: Ready rested under it, and nothing said the list scrolled). Every menu in the list
          // keeps within the scroll view, which cuts off what hangs past it, and a tap on its empty space
          // closes one, as the frame's own press-away does above it; the footer's menus open over the list.
          <Animated.View testID='loadout-column' style={[styles.alone, controls.style]} onLayout={sheetOn ? sheet.onColumnLayout : undefined}>
            {/* Over a game's backdrop, the options rest at the bottom of the list on one frosted sheet with the footer */}
            <LoadoutSheet top={sheet.top} />
            <View ref={listBounds} collapsable={false} style={styles.listBounds}>
              <PopoverBoundsProvider value={listBounds}>
                <FadingScrollView testID='loadout-list' contentContainerStyle={[styles.listContent, sheetOn && styles.listAtBottom]} showsVerticalScrollIndicator={false}>
                  <PressAwayOverlay active={controlsHost.openId !== null} onPress={controlsHost.close} />
                  {/* Stretched, so the list can run the scroll view's width. A menu opening from seat buttons placed in the options has to clear what follows them */}
                  <View ref={holdOptions} testID='loadout-options' onLayout={sheetOn ? sheet.onOptionsLayout : undefined} style={[styles.optionsList, seatsInOptions && seatMenuOpen && styles.raised]}>
                    {sharedControls}
                    {controlInList && p1Control && (
                      <View style={p1ControlOpen && styles.raised}>
                        <OptionGroup compact={false}>{p1Control}</OptionGroup>
                      </View>
                    )}
                    {controlInList &&
                      passedControls.map(({ seat, control }) => (
                        <View key={seat} style={controlsHost.openId === `p${seat}-control` && styles.raised}>
                          <OptionGroup compact={false}>{control}</OptionGroup>
                        </View>
                      ))}
                    {cpuButton}
                  </View>
                </FadingScrollView>
              </PopoverBoundsProvider>
            </View>
            {/* Nothing left of seat 1's column once a game places its buttons and draws its own start (no empty footer) */}
            {/* Its own press-away, as the list has: the footer sits over the frame's, so without it a press on
            its empty space (or on Ready, see readyPassesThrough) left an open menu open */}
            {!(seatsInOptions && readyInOptions) && (
              <View testID='loadout-footer' onLayout={sheetOn ? sheet.onMoved : undefined} style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <PressAwayOverlay active={controlsHost.openId !== null} onPress={controlsHost.close} />
                {seatOne}
              </View>
            )}
          </Animated.View>
        )}
      </View>

      <SettingsDialog visible={settingsOpen} onDismiss={() => setSettingsOpen(false)} onShowHowToPlay={showHowToPlay} onShowRules={rules.open} showProfile />
      {rules.sheet}
    </View>
  )
}

// "3", "3 or 4": the counts of people from `from` to `to`.
function countsText(from: number, to: number): string {
  const counts = Array.from({ length: to - from + 1 }, (_, index) => from + index)
  return counts.length === 1 ? String(counts[0]) : `${counts.slice(0, -1).join(', ')} or ${counts.at(-1)}`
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
  // The band's own box, as wide as it was drawn bare: its content centered in a band that runs the zone's width.
  band: {
    alignItems: 'center',
    alignSelf: 'stretch'
  },
  container: {
    flex: 1
  },
  // Player 1's controls under their seat button, with one person where the game places the seat buttons.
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
  // Player 1's seat button side by side, once the halves can come no closer: it narrows with their half.
  givesWay: {
    flexShrink: 1
  },
  headerTitle: {
    height: HEADER_ROW_HEIGHT,
    justifyContent: 'center',
    position: 'absolute'
  },
  // The one-person list's scroll view: the room between the header and the footer.
  // Over a game's backdrop: the options at the bottom of the list, over the footer, on the sheet.
  listAtBottom: {
    justifyContent: 'flex-end'
  },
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
  // Under its siblings (the Players button while another menu is open): zIndex only orders one parent's children.
  lowered: {
    zIndex: -1
  },
  // The options in the one-person list, as wide as the scroll view (the list caps itself).
  optionsList: {
    alignSelf: 'stretch'
  },
  // A seat button's trigger on a surface over the pack's backdrop, as Home's.
  pill: {
    borderRadius: 999
  },
  // Seat 1's button, in a row that fades across a change of window.
  playersRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: SEAT_ROW_GAP
  },
  // No wider than player 1's half, so their seat button narrows rather than hanging past its edges.
  playersRowWithin: {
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
  // Where people share the screen: a player's seat button and their controls beside it, centered, the controls
  // wrapping under the seat button only where the row can't hold both, and never wider than its column.
  seatRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    maxWidth: '100%'
  },
  // A row of several people's seat buttons (or their controls) on one person's page (passedSeats), wrapping on a phone.
  seatsWrap: {
    flexWrap: 'wrap',
    justifyContent: 'center',
    maxWidth: '100%'
  },
  // @rific/dialogs' Page's title: the stats screen's header, in the pack's title lettering.
  title: {
    fontWeight: 'bold'
  },
  // The Players button, centered under the game's options, OptionGroup's gap from them.
  underOptions: {
    alignItems: 'center',
    marginTop: 20
  },
  // Player 1's buttons no wider than their half side by side, so a button too wide for it narrows rather than
  // hanging past its edges.
  withinHalf: {
    maxWidth: '100%'
  }
})
