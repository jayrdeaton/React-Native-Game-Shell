import { FadingScrollView, getRgb, useAutoPaperTheme } from '@rific/auto-paper'
import { IconButton } from '@rific/feedback-press'
import { ConfirmDialog, CornerActionButtons, PopoverBoundsProvider, PressAwayOverlay, useLettering, usePopoverHost, type ViewInstance } from '@tastic/hud/chrome'
import { ReadyButton } from '@tastic/hud/lobby'
import { router, useFocusEffect, useIsFocused } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, BackHandler, StyleSheet, View } from 'react-native'
import { Text } from 'react-native-paper'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch } from 'react-redux'
import type { Action, Dispatch } from 'redux'

import { replaySubject } from '../components/GuideCards'
import { useGameGuide } from '../components/GuideHost'
import { SettingsDialog } from '../components/SettingsDialog'
import { isTableSeatMenuOpen, TableSeats } from '../components/TableSeats'
import { useProfiles } from '../hooks/useProfiles'
import { useSeatColors } from '../hooks/useSeatColors'
import { useSeating } from '../hooks/useSeating'
import { useTable } from '../hooks/useTable'
import { safeBack } from '../navigation'
import { usePack } from '../PackContext'
import { liveplayActions } from '../redux/liveplaySlice'
import { MOST_TABLE_SEATS } from '../redux/tableSlice'
import { playHref, profilesHref } from '../routes'
import type { TableSeat } from '../types'
import type { LoadoutGame } from './LoadoutScreen'

// The header, placed as the two-seat loadout's (LoadoutScreen): the game's name beside Back, centered on the
// corner buttons' 52pt row, clear of Add player and the Settings button on the right.
const HEADER_TOP = 8
const HEADER_ROW_HEIGHT = 52
const HEADER_TITLE_LEFT = 64
// Settings' 52pt corner (8pt from the edge, Paper's 6pt margins around its 40pt box), then Add player's.
const CORNER_BUTTON = 52
const HEADER_TITLE_RIGHT = 8 + 2 * CORNER_BUTTON + 4
const FRAME_PADDING = 16
// Ready while there's nothing to play: there, dimmed, and off.
const DISABLED_OPACITY = 0.38

type Confirm = { kind: 'remove'; id: string; title: string; message: string } | { kind: 'switch'; id: string; profileId: string | null; title: string; message: string } | { kind: 'session'; message: string }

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
// eight seats taking turns on one device. The game's name beside Back, Add player just left of Settings (where it
// never moves as seats come and go), the game's options as one person's full-width list, and one Ready in the
// footer. A seat's button says who sits there (a profile, or its guest, Player and its place) and their color; a
// seat leaves by its remove glyph or a sideways swipe, asking first where the game says something goes with it
// (TableLoadout.removalMessage); held still, it can be dragged into a new place in the turn order. One seat is a
// game alone. Where each player has their own things on the page (TableLoadout.perPlayer) the seats come first,
// over the options, and the page shows one seat's at a time; otherwise the options are the table's and the seats
// sit in the footer over Ready. Remounted per game (the route keys it by id).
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

  const [settingsOpen, setSettingsOpen] = useState(false)
  const focused = useIsFocused()
  const reduceMotion = useReducedMotion()
  const covered = !focused || settingsOpen
  // Nothing moves while the page is out of sight or under Settings, or with Reduce Motion on.
  const motion = !covered && !reduceMotion
  const insets = useSafeAreaInsets()
  const { title: lettering } = useLettering()
  const { colors: themeColors, dark } = useAutoPaperTheme()
  const dispatch = useDispatch<Dispatch<Action>>()
  const host = usePopoverHost()

  const bg = pack.Backdrop ? 'transparent' : dark ? '#000000' : '#FFFFFF'
  const fg = pack.foreground ?? (dark ? '#FFFFFF' : '#000000')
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
  const handleAdd = useCallback(() => {
    host.close()
    table.add()
  }, [host, table])
  const newSession = tableLoadout?.newSession
  const handleNewSession = useMemo(() => (newSession ? () => setConfirm({ kind: 'session', message: newSession.message }) : undefined), [newSession])
  const handleConfirm = () => {
    if (!confirm) return
    setConfirm(null)
    if (confirm.kind === 'remove') removeNow(confirm.id)
    else if (confirm.kind === 'switch') table.seatProfile(confirm.id, confirm.profileId)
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

  const seatMenuOpen = isTableSeatMenuOpen(host.openId)
  const menuOpen = host.openId !== null
  // Raised over the catcher beside it while a seat's menu is open (the menu draws over what follows), so a tap in the
  // group itself never reaches that catcher: the group closes the menu on any tap nothing in it claims. While a menu
  // is open the other seats and New session let touches through to it (TableSeats), so a tap on them only closes
  // the menu too.
  const seatsBlock = (
    <View testID='table-seats-block' collapsable={false} onStartShouldSetResponder={menuOpen ? claimTap : undefined} onResponderRelease={menuOpen ? host.close : undefined} style={[styles.seats, seatMenuOpen && styles.raised]}>
      <TableSeats seats={seats} names={names} profiles={profiles} host={host} perPlayer={perPlayer} focusedId={table.focusedId} motion={motion} badge={tableLoadout?.badge} removingId={confirm?.kind === 'remove' ? confirm.id : null} onFocus={handleFocus} onPick={handlePick} onRemove={handleRemove} onReorder={table.reorder} onColorChange={table.setColor} onNewSession={handleNewSession} onManageProfiles={() => router.push(profilesHref(1))} wrapSeat={table.wrapSeat} dark={dark} colorCaption={pack.colorCaption} nullLabel={pack.nullLabel} previewValue={seatPreview} triggerStyle={triggerStyle} surfaceColor={themeColors.surface} usePickerAlign={pack.usePickerAlign} />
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
  const confirmTitle = confirm?.kind === 'session' ? 'New Session?' : (confirm?.title ?? '')
  const confirmLabel = confirm?.kind === 'remove' ? 'Remove' : confirm?.kind === 'switch' ? 'Switch' : 'New Session'

  const listBounds = useRef<ViewInstance>(null)
  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {pack.useTable ? null : <SeatOneTheme />}
      <View style={[styles.frame, { paddingTop: HEADER_TOP + HEADER_ROW_HEIGHT + insets.top }]}>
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
        <IconButton icon='account-plus' iconColor={fg} size={24} disabled={seats.length >= most} onPress={handleAdd} accessibilityLabel='Add player' style={[styles.add, { top: HEADER_TOP + insets.top, right: 8 + CORNER_BUTTON + insets.right }]} />
        <View style={[styles.headerTitle, { top: HEADER_TOP + insets.top, left: HEADER_TITLE_LEFT + insets.left, right: HEADER_TITLE_RIGHT + insets.right }]} pointerEvents='none'>
          <Text variant='headlineSmall' numberOfLines={1} accessibilityRole='header' style={[styles.title, { color: fg }, lettering]}>
            {game.title}
          </Text>
        </View>

        <View style={styles.alone}>
          <View ref={listBounds} collapsable={false} style={styles.listBounds}>
            <PopoverBoundsProvider value={listBounds}>
              <FadingScrollView testID='loadout-list' contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
                {/* Over the list's rows (a tap on one only closes the open menu) and under the raised group holding
                    the menu. On native zIndex only orders one parent's children, and a later sibling draws over an
                    earlier one, so first in the list alone left the rows after it on top. The seats' and the options'
                    wrappers don't collapse (collapsable): Fabric flattens a View with only layout props, which would
                    make a game's own layers (a card lifted to zIndex 1 inside its cell) siblings of this catcher. */}
                <PressAwayOverlay active={host.openId !== null} onPress={host.close} style={styles.pressAway} />
                {perPlayer && seatsBlock}
                <View testID='table-options' collapsable={false} style={[styles.optionsList, optionsOpen && styles.raised]}>
                  {options}
                </View>
              </FadingScrollView>
            </PopoverBoundsProvider>
          </View>
          <View testID='loadout-footer' style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }, !perPlayer && seatMenuOpen && styles.raised]}>
            <PressAwayOverlay active={host.openId !== null} onPress={host.close} style={styles.pressAway} />
            {!perPlayer && seatsBlock}
            <View testID='ready-holder' pointerEvents={readyDisabled || readyPassesThrough ? 'none' : 'auto'} accessibilityState={{ disabled: readyDisabled }} style={readyDisabled && styles.disabled}>
              <ReadyButton color={readyColor} ready={false} onToggleReady={start} surfaceColor={readySurface} dark={dark} />
            </View>
            {loadout.footer}
          </View>
        </View>
      </View>

      <SettingsDialog visible={settingsOpen} onDismiss={() => setSettingsOpen(false)} onShowHowToPlay={showHowToPlay} showProfile />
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
  add: { position: 'absolute', zIndex: 1 },
  alone: { alignSelf: 'stretch', flex: 1, marginHorizontal: -FRAME_PADDING },
  container: { flex: 1 },
  disabled: { opacity: DISABLED_OPACITY },
  // The seats (when they're the table's) and Ready under the list, its bottom inset under them.
  footer: { alignItems: 'center', gap: 16, paddingHorizontal: FRAME_PADDING, paddingTop: 12 },
  frame: { alignItems: 'center', flex: 1, paddingHorizontal: FRAME_PADDING },
  headerTitle: { height: HEADER_ROW_HEIGHT, justifyContent: 'center', position: 'absolute' },
  listBounds: { flex: 1 },
  // Centered while it fits, scrolling from the top once it doesn't.
  listContent: { flexGrow: 1, gap: 20, justifyContent: 'center', paddingBottom: 16, paddingHorizontal: FRAME_PADDING, paddingTop: 16 },
  optionsList: { alignSelf: 'stretch' },
  pill: { borderRadius: 999 },
  // Over everything in its parent but a raised group.
  pressAway: { zIndex: 1 },
  raised: { zIndex: 100 },
  seats: { alignSelf: 'stretch' },
  title: { fontWeight: 'bold' }
})
