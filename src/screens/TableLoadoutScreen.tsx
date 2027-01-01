import { getRgb, useAutoPaperTheme } from '@rific/auto-paper'
import { ConfirmDialog, useLettering } from '@rific/dialogs'
import { FadingScrollView } from '@rific/scroll-view/fading'
import { CornerActionButtons, PopoverBoundsProvider, PressAwayOverlay, usePopoverHost, type ViewInstance, WELL_SHADOW } from '@tastic/hud/chrome'
import { ReadyButton } from '@tastic/hud/lobby'
import { router, useFocusEffect, useIsFocused } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, BackHandler, StyleSheet, View } from 'react-native'
import { Text } from 'react-native-paper'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch } from 'react-redux'
import type { Action, Dispatch } from 'redux'

import { replaySubject } from '../components/GuideCards'
import { useGameGuide } from '../components/GuideHost'
import { LoadoutSheet, useControlsShown, useLoadoutSheet } from '../components/LoadoutSheet'
import { PLAYERS_BUTTON_ID, PlayersButton } from '../components/PlayersButton'
import { useRulesSheet } from '../components/RulesSheet'
import { SettingsDialog } from '../components/SettingsDialog'
import { isTableSeatMenuOpen, TableSeats } from '../components/TableSeats'
import { useProfiles } from '../hooks/useProfiles'
import { useSeatColors } from '../hooks/useSeatColors'
import { useSeating } from '../hooks/useSeating'
import { useStageDark } from '../hooks/useStageDark'
import { useTable } from '../hooks/useTable'
import { safeBack } from '../navigation'
import { usePack } from '../PackContext'
import { liveplayActions } from '../redux/liveplaySlice'
import { MOST_TABLE_SEATS } from '../redux/tableSlice'
import { playHref, profilesHref } from '../routes'
import type { TableSeat } from '../types'
import type { LoadoutGame } from './LoadoutScreen'
import { readyFill } from './readyFill'

// The header, placed as the two-seat loadout's (LoadoutScreen): the game's name beside Back, centered on the
// corner buttons' 52pt row, clear of the Settings button on the right.
const HEADER_TOP = 8
const HEADER_ROW_HEIGHT = 52
const HEADER_TITLE_LEFT = 64
const HEADER_TITLE_RIGHT = 60
const FRAME_PADDING = 16
// Ready while there's nothing to play: there, dimmed, and off.
const DISABLED_OPACITY = 0.38
// Ready and a second pill beside it: each this wide, two and the gap between fitting a 343pt row (a 375pt phone).
const PAIRED_WIDTH = 150

// A seat leaving asks first where the game says something goes with it; a lower count of people (`then`) goes on
// dropping the seats after it once that's answered.
type Confirm = { kind: 'remove'; id: string; title: string; message: string; then?: readonly string[] } | { kind: 'switch'; id: string; profileId: string | null; title: string; message: string } | { kind: 'session'; message: string }

// Claims a touch nothing inside claimed (the seats' group while a menu is open).
const claimTap = () => true

// On the shell's own table, seat 1's color stays the theme's here as on Home and every loadout (the table reads
// it from there). A pack keeping its own table (PackDefinition.useTable) owns its theme too: AlphaTastic puts
// the focused player's colors on screen, and re-applying seat 1's on every focus fought it.
function SeatOneTheme() {
  useSeatColors(false)
  return null
}

// A pass and play game's loadout (GameDefinition.passAndPlay; Jay, 2026-12-10, from AlphaTastic's table): one to
// eight seats taking turns on one device. The game's name beside Back, the game's options as one person's
// full-width list, and one Ready under it. Who plays is the Players button on its own row above the seats (PlayersButton,
// Jay 2026-12-11: one way to say who plays in every game), its PEOPLE row 1 to the game's most. A seat's button says who sits there (a profile, or its guest, Player and its place) and their color; a
// seat leaves by Remove in its own menu or a sideways swipe, asking first where the game says something goes with it
// (TableLoadout.removalMessage); held still, it can be dragged into a new place in the turn order. One seat is a
// game alone. The seats sit at the bottom, right over Ready, as the player pickers do on every other game's setup
// page (Jay, 2026-12-12, for AlphaTastic: "I think the player pickers should be at the bottom too, like in the
// other games"), but in the one scrolling list with the options, only Ready fixed under it (Jay, the same day,
// "Yes, one scroll": in a fixed footer, eight seats left AlphaTastic's packs card out of sight under them, "When
// picking 8 players the pack picker completely goes away"). While it all fits the seats rest at the list's
// bottom; once it doesn't, the options and then the seats scroll as one, the list's edges fading. Where each player
// has their own things on the page (TableLoadout.perPlayer) the options above them are one seat's at a time, that
// seat ringed; otherwise they're the table's. Remounted per game (the route keys it by id).
export function TableLoadoutScreen({ game }: { game: LoadoutGame }) {
  const pack = usePack()
  const table = useTable()
  const { mode, humanSeats } = useSeating(game)
  const loadout = game.useLoadout(mode, humanSeats)
  const tableLoadout = loadout.table
  const perPlayer = !!tableLoadout?.perPlayer
  const most = Math.min(game.maxPlayers ?? MOST_TABLE_SEATS, MOST_TABLE_SEATS)
  const { seats } = table
  const { profiles } = useProfiles()
  const { openReplay } = useGameGuide()
  const showHowToPlay = replaySubject(pack, game) !== null ? () => openReplay(game.id) : undefined
  // The game's rules sheet from Settings' Rules row, where it has one (useRulesSheet).
  const rules = useRulesSheet(game)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const focused = useIsFocused()
  const reduceMotion = useReducedMotion()
  const covered = !focused || settingsOpen || rules.isOpen
  // Nothing moves while the page is out of sight or under Settings, or with Reduce Motion on.
  const motion = !covered && !reduceMotion
  const insets = useSafeAreaInsets()
  const { title: lettering } = useLettering()
  const { colors: themeColors, dark } = useAutoPaperTheme()
  const dispatch = useDispatch<Dispatch<Action>>()
  const host = usePopoverHost()

  // Over a Stage too, which the loadout shows (PackDefinition.Stage).
  const bg = pack.Backdrop || pack.Stage ? 'transparent' : dark ? '#000000' : '#FFFFFF'
  // White over a dark Stage in light mode too; the options keep the theme's, on their sheet.
  const stageDark = useStageDark()
  const fg = pack.foreground ?? (dark || stageDark ? '#FFFFFF' : '#000000')
  const fgMuted = (pack.foreground && halfOf(pack.foreground)) ?? (dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)')
  const { previewColor } = pack
  const seatPreview = useMemo(() => (previewColor ? (hex: string) => previewColor(hex, dark) : undefined), [previewColor, dark])
  const triggerStyle = useMemo(() => (pack.Backdrop ? [styles.pill, { backgroundColor: themeColors.surface }] : undefined), [pack.Backdrop, themeColors.surface])
  const readySurface = pack.Backdrop ? themeColors.surface : undefined

  // Each seat's name: its profile's while the roster has it, else Player and its place.
  const names = useMemo(() => Object.fromEntries(seats.map((seat, index) => [seat.id, profiles.find((p) => p.id === seat.profileId)?.name ?? `Player ${index + 1}`])), [seats, profiles])
  const nameOf = useCallback((id: string) => names[id] ?? '', [names])

  // Android back closes the Settings sheet first, then an open menu. Added on focus, after any listener the
  // game's options add as they mount (a child's effect runs first), so it comes before them: the sheet, an open
  // menu, then the game's own layers, then the router. A confirm adds its own as it opens, so answers first.
  const hostRef = useRef(host)
  const settingsOpenRef = useRef(settingsOpen)
  useEffect(() => {
    hostRef.current = host
    settingsOpenRef.current = settingsOpen
  }, [host, settingsOpen])
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (settingsOpenRef.current) {
          setSettingsOpen(false)
          return true
        }
        if (hostRef.current.openId === null) return false
        hostRef.current.close()
        return true
      })
      return () => {
        listener.remove()
        hostRef.current.close()
      }
    }, [])
  )

  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const closeConfirm = useCallback(() => setConfirm(null), [])

  // A seat leaving: where the page shows one seat's things, the seat after it is shown in its place (the one
  // before, for the last).
  const removeNow = useCallback(
    (id: string) => {
      if (perPlayer && table.focusedId === id) {
        const index = seats.findIndex((seat) => seat.id === id)
        const next = seats[index + 1] ?? seats[index - 1]
        if (next) table.focus(next.id)
      }
      table.remove(id)
    },
    [perPlayer, table, seats]
  )
  const handleRemove = useCallback(
    (id: string) => {
      if (seats.length <= 1) return
      const message = tableLoadout?.removalMessage?.(id)
      if (message) setConfirm({ kind: 'remove', id, title: `Remove ${nameOf(id)}?`, message })
      else removeNow(id)
    },
    [seats.length, tableLoadout, nameOf, removeNow]
  )
  const handlePick = useCallback(
    (id: string, profileId: string | null) => {
      const seat = seats.find((s) => s.id === id)
      if (!seat || seat.profileId === profileId) return
      const place = seats.indexOf(seat) + 1
      const nextName = profiles.find((p) => p.id === profileId)?.name ?? `Player ${place}`
      const message = tableLoadout?.switchMessage?.(id, nextName)
      if (message) setConfirm({ kind: 'switch', id, profileId, title: `Switch to ${nextName}?`, message })
      else table.seatProfile(id, profileId)
    },
    [seats, profiles, tableLoadout, table]
  )
  const handleFocus = useCallback(
    (id: string) => {
      table.focus(id)
      AccessibilityInfo.announceForAccessibility(`Showing ${nameOf(id)}`)
    },
    [table, nameOf]
  )
  // Seats dropped from the end, the last first, each asking first as its Remove does; a Cancel keeps it and
  // every seat before it. A confirm closes the Players button's menu, so the question is the one thing up.
  const dropSeats = useCallback(
    (ids: readonly string[]) => {
      for (let index = 0; index < ids.length; index++) {
        const id = ids[index]!
        const message = tableLoadout?.removalMessage?.(id)
        if (message) {
          host.close()
          setConfirm({ kind: 'remove', id, title: `Remove ${nameOf(id)}?`, message, then: ids.slice(index + 1) })
          return
        }
        table.remove(id)
      }
    },
    [tableLoadout, nameOf, table, host]
  )
  // A new count of people from the Players button (its menu staying open): guests added at the end, as Add player
  // did, or the last seats dropped, the seat shown moving to the last one kept.
  const handlePeopleChange = useCallback(
    (count: number) => {
      if (count > seats.length) {
        for (let added = seats.length; added < count; added++) table.add()
        return
      }
      const dropping = seats.slice(count).map((seat) => seat.id)
      if (perPlayer && table.focusedId !== null && dropping.includes(table.focusedId)) table.focus(seats[count - 1]!.id)
      dropSeats(dropping.reverse())
    },
    [seats, table, perPlayer, dropSeats]
  )
  const newSession = tableLoadout?.newSession
  const handleNewSession = useMemo(() => (newSession ? () => setConfirm({ kind: 'session', message: newSession.message }) : undefined), [newSession])
  const handleConfirm = () => {
    if (!confirm) return
    setConfirm(null)
    if (confirm.kind === 'remove') {
      removeNow(confirm.id)
      if (confirm.then) dropSeats(confirm.then)
    } else if (confirm.kind === 'switch') table.seatProfile(confirm.id, confirm.profileId)
    else newSession?.onConfirm()
  }

  // Ready: the game's own start, or the round committed with who sits where, then the play screen.
  const start = () => {
    host.close()
    if (loadout.onReady) {
      loadout.onReady()
      return
    }
    const roundTable = seats.map((seat, index) => ({ seat: (index + 1) as TableSeat, profileId: seat.profileId, name: names[seat.id], color: seat.color }))
    dispatch(liveplayActions.setActiveRound({ game: game.id, mode, settings: loadout.roundSettings, ...(mode === 'party' && { seats: humanSeats }), table: roundTable }))
    router.push(playHref(game.id))
  }

  // A second way to start beside Ready (GameLoadout.secondAction), closing any open menu first, as Ready does.
  const second = loadout.secondAction
  const pressSecond = () => {
    host.close()
    second?.onPress()
  }

  const listBounds = useRef<ViewInstance>(null)
  // Over a game's backdrop the options and seats rest at the bottom on a frosted sheet, the room above it the backdrop's.
  const sheetOn = !!loadout.backdrop
  const { holdOptions, ...sheet } = useLoadoutSheet(sheetOn)
  const controls = useControlsShown(sheetOn)
  const seatsRef = useRef<ViewInstance>(null)
  // The room the seats' and the Players button's menus open into: the list as it shows, down to the seats' top. So
  // every one opens up, over the options (or the seats before its own), never down over the seats after it (which
  // TableSeats draws over it) or past the list's bottom, as when the seats sat in a fixed footer under the list.
  // One too tall for that room scrolls. Only its measureInWindow is read (hud's placement, on each open), so a
  // ref-shaped object stands in for a view. The seats' top above the list's (scrolled past) leaves it no room.
  const seatMenuBounds = useMemo(() => {
    const measureInWindow = (done: (x: number, y: number, width: number, height: number) => void) => {
      const list = listBounds.current
      const seatsView = seatsRef.current
      if (!list || !seatsView) return list?.measureInWindow(done)
      list.measureInWindow((x, y, width, height) => seatsView.measureInWindow((_sx, seatsTop) => done(x, y, width, Math.max(0, Math.min(height, seatsTop - y)))))
    }
    return { current: { measureInWindow } as unknown as ViewInstance }
  }, [])
  // Made once per change, so the seats (memoized) don't draw again for it.
  const playersButton = useMemo(() => <PlayersButton host={host} people={seats.length} mostPeople={most} onPeopleChange={handlePeopleChange} color={themeColors.tertiary} mutedColor={fgMuted} dark={dark} triggerStyle={triggerStyle} />, [host, fgMuted, seats.length, most, handlePeopleChange, themeColors.tertiary, dark, triggerStyle])
  const seatMenuOpen = isTableSeatMenuOpen(host.openId) || host.openId === PLAYERS_BUTTON_ID
  const menuOpen = host.openId !== null
  // Raised over the catcher beside it while a seat's menu is open (the menu draws over what follows), so a tap in the
  // group itself never reaches that catcher: the group closes the menu on any tap nothing in it claims. While a menu
  // is open the other seats and New session let touches through to it (TableSeats), so a tap on them only closes
  // the menu too.
  const seatsBlock = (
    <View ref={seatsRef} testID='table-seats-block' collapsable={false} onLayout={sheetOn ? sheet.onMoved : undefined} onStartShouldSetResponder={menuOpen ? claimTap : undefined} onResponderRelease={menuOpen ? host.close : undefined} style={[styles.seats, seatMenuOpen && styles.raised]}>
      <TableSeats seats={seats} names={names} profiles={profiles} host={host} perPlayer={perPlayer} focusedId={table.focusedId} motion={motion} badge={tableLoadout?.badge} removingId={confirm?.kind === 'remove' ? confirm.id : null} onFocus={handleFocus} onPick={handlePick} onRemove={handleRemove} onReorder={table.reorder} onColorChange={table.setColor} onNewSession={handleNewSession} playersButton={playersButton} onManageProfiles={() => router.push(profilesHref(1))} wrapSeat={table.wrapSeat} dark={dark} colorCaption={pack.colorCaption} previewValue={seatPreview} triggerStyle={triggerStyle} surfaceColor={themeColors.surface} />
    </View>
  )
  const options = loadout.options({ compact: false, host, accentColor: themeColors.tertiary, mutedColor: fgMuted, onAccentColor: themeColors.onTertiary, dark, titleShown: true, covered, onRandomize: loadout.randomize, onReset: loadout.reset })
  const optionsOpen = host.openId !== null && loadout.optionIds.includes(host.openId)
  // Ready keeps its look while a menu is open, and a press on it closes the menu (it passes through to the
  // footer's press-away), as on the two-seat loadout.
  const readyPassesThrough = host.openId !== null
  const readyDisabled = !!loadout.readyDisabled
  // Each seat's color, as Ready draws the first's.
  const readyColor = seatPreview ? seatPreview(seats[0]?.color ?? themeColors.primary) : (seats[0]?.color ?? themeColors.primary)
  // Filled with it over a game's backdrop, as on the two-seat loadout (readyFill).
  const readyLook = loadout.backdrop ? readyFill(readyColor) : { surfaceColor: readySurface, dark, style: readySurface ? styles.shadow : undefined }
  const confirmTitle = confirm?.kind === 'session' ? 'New Session?' : (confirm?.title ?? '')
  const confirmLabel = confirm?.kind === 'remove' ? 'Remove' : confirm?.kind === 'switch' ? 'Switch' : 'New Session'

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {/* The game's backdrop, behind everything, every touch passing through it (GameLoadout.backdrop) */}
      {loadout.backdrop && (
        <View style={StyleSheet.absoluteFill} pointerEvents='none'>
          {loadout.backdrop({ insets, headerHeight: HEADER_TOP + HEADER_ROW_HEIGHT + insets.top, sheetHeight: sheet.height, controlsShown: controls.shown, dark, covered, focused })}
        </View>
      )}
      {pack.useTable ? null : <SeatOneTheme />}
      {/* The frame takes a press nothing else takes while a menu is open, and closes it (2026-12-12): a press on
      a group's empty space (beside the options while one of their menus is open and lifts them) used to stop at
      it and leave the menu open. A menu's own box keeps the presses on its background (hud's PopoverBody). */}
      <View testID='loadout-frame' style={[styles.frame, { paddingTop: HEADER_TOP + HEADER_ROW_HEIGHT + insets.top }]} onStartShouldSetResponder={menuOpen ? claimTap : undefined} onResponderRelease={menuOpen ? host.close : undefined}>
        <PressAwayOverlay active={host.openId !== null} onPress={host.close} />
        <CornerActionButtons
          onBack={safeBack}
          onSettings={() => {
            host.close()
            setSettingsOpen(true)
          }}
          fg={fg}
          insets={insets}
        />
        <View style={[styles.headerTitle, { top: HEADER_TOP + insets.top, left: HEADER_TITLE_LEFT + insets.left, right: HEADER_TITLE_RIGHT + insets.right }]} pointerEvents='none'>
          <Text variant='headlineSmall' numberOfLines={1} accessibilityRole='header' style={[styles.title, { color: fg }, lettering]}>
            {game.title}
          </Text>
        </View>

        <Animated.View testID='loadout-column' style={[styles.alone, controls.style]} onLayout={sheetOn ? sheet.onColumnLayout : undefined}>
          {/* Over a game's backdrop, the options and seats rest at the bottom on one frosted sheet with Ready */}
          <LoadoutSheet top={sheet.top} />
          <View ref={listBounds} testID='loadout-list-bounds' collapsable={false} style={styles.listBounds}>
            <PopoverBoundsProvider value={listBounds}>
              <FadingScrollView testID='loadout-list' contentContainerStyle={[styles.listContent, sheetOn && styles.listAtBottom]} showsVerticalScrollIndicator={false}>
                {/* Over the list's rows (a tap on one only closes the open menu) and under the raised group holding
                    the menu. On native zIndex only orders one parent's children, and a later sibling draws over an
                    earlier one, so first in the list alone left the rows after it on top. The options' wrapper (and the
                    seats') doesn't collapse (collapsable): Fabric flattens a View with only layout props, which would
                    make a game's own layers (a card lifted to zIndex 1 inside its cell) siblings of this catcher. */}
                <PressAwayOverlay active={host.openId !== null} onPress={host.close} style={styles.pressAway} />
                {/* The room over the seats, the options centered in it while it all fits. */}
                <View ref={holdOptions} testID='table-options' collapsable={false} onLayout={sheetOn ? sheet.onOptionsLayout : undefined} style={[styles.optionsList, sheetOn && styles.optionsAtBottom, optionsOpen && styles.raised]}>
                  {options}
                </View>
                <PopoverBoundsProvider value={seatMenuBounds}>{seatsBlock}</PopoverBoundsProvider>
              </FadingScrollView>
            </PopoverBoundsProvider>
          </View>
          <View testID='loadout-footer' onLayout={sheetOn ? sheet.onMoved : undefined} style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <PressAwayOverlay active={host.openId !== null} onPress={host.close} style={styles.pressAway} />
            {/* Ready, and a game's second way to start beside it (AlphaTastic's CONTINUE and NEW), in one row, the same
            width, each dimmed and inert on its own. */}
            <View testID='ready-row' style={styles.readyRow}>
              <View testID='ready-holder' pointerEvents={readyDisabled || readyPassesThrough ? 'none' : 'auto'} accessibilityState={{ disabled: readyDisabled }} style={[readyDisabled && styles.disabled, second && styles.paired]}>
                <ReadyButton color={readyColor} ready={false} onToggleReady={start} {...readyLook} label={loadout.readyLabel} accessibilityHint={loadout.readyHint} />
              </View>
              {second ? (
                <View testID='second-action-holder' pointerEvents={second.disabled || readyPassesThrough ? 'none' : 'auto'} accessibilityState={{ disabled: !!second.disabled }} style={[second.disabled && styles.disabled, styles.paired]}>
                  <ReadyButton color={readyColor} ready={false} onToggleReady={pressSecond} {...readyLook} label={second.label} accessibilityHint={second.accessibilityHint} />
                </View>
              ) : null}
            </View>
          </View>
        </Animated.View>
      </View>

      <SettingsDialog visible={settingsOpen} onDismiss={() => setSettingsOpen(false)} onShowHowToPlay={showHowToPlay} onShowRules={rules.open} showProfile />
      {rules.sheet}
      <ConfirmDialog visible={confirm !== null} title={confirmTitle} message={confirm?.message ?? ''} confirmLabel={confirmLabel} cancelLabel='Cancel' onConfirm={handleConfirm} onCancel={closeConfirm} icon={confirm?.kind === 'session' ? 'restore' : confirm?.kind === 'switch' ? 'account-switch' : 'account-remove'} destructive={confirm?.kind === 'remove'} />
      {loadout.overlays}
    </View>
  )
}

// A foreground at half strength. Undefined for a color it can't read.
function halfOf(color: string): string | undefined {
  const rgb = getRgb(color)
  return rgb ? `rgba(${rgb.r},${rgb.g},${rgb.b},0.5)` : undefined
}

const styles = StyleSheet.create({
  alone: { alignSelf: 'stretch', flex: 1, marginHorizontal: -FRAME_PADDING },
  container: { flex: 1 },
  disabled: { opacity: DISABLED_OPACITY },
  // Ready (and a game's second pill beside it) under the list, its bottom inset under them. The list's own bottom
  // padding is the room between the seats and Ready.
  footer: { alignItems: 'center', paddingHorizontal: FRAME_PADDING },
  frame: { alignItems: 'center', flex: 1, paddingHorizontal: FRAME_PADDING },
  headerTitle: { height: HEADER_ROW_HEIGHT, justifyContent: 'center', position: 'absolute' },
  // Over a game's backdrop: the options and seats together at the bottom of the list, on the sheet.
  listAtBottom: { justifyContent: 'flex-end' },
  listBounds: { flex: 1 },
  // As tall as the list at least, the seats at its bottom; scrolling from the top once it's taller.
  listContent: { flexGrow: 1, paddingBottom: 16, paddingHorizontal: FRAME_PADDING, paddingTop: 16 },
  optionsAtBottom: { flexGrow: 0 },
  optionsList: { alignSelf: 'stretch', flexGrow: 1, justifyContent: 'center' },
  // Ready and a second pill beside it share one width, so CONTINUE and NEW read as a pair.
  paired: { width: PAIRED_WIDTH },
  // Over a Backdrop the pills are the theme's surface, white on near white in light mode without the wells' shadow.
  pill: { borderRadius: 999, boxShadow: WELL_SHADOW },
  // Over everything in its parent but a raised group.
  pressAway: { zIndex: 1 },
  raised: { zIndex: 100 },
  readyRow: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  // As far under the options as when the seats sat in a footer under the list (its 16 and the footer's 12).
  seats: { alignSelf: 'stretch', marginTop: 28 },
  shadow: { boxShadow: WELL_SHADOW },
  title: { fontWeight: 'bold' }
})
