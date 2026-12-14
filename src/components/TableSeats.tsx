import { defaultColors } from '@rific/auto-paper'
import { IconButton, useHapticSettings } from '@rific/feedback-press'
import { SwipeToDismiss, type SwipeToDismissHandle } from '@rific/gestures'
import { type PopoverHost, WELL_SHADOW } from '@tastic/hud/chrome'
import { PlayerSetupPanel } from '@tastic/hud/lobby'
import type { Profile } from '@tastic/profile'
import * as Haptics from 'expo-haptics'
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import { Text } from 'react-native-paper'
import Animated, { Easing, FadeIn, FadeOut, LayoutAnimationConfig, ZoomIn, ZoomOut } from 'react-native-reanimated'
import Sortable, { type SortableFlexDragEndParams } from 'react-native-sortables'

import type { TableLoadout, TableSeatEntry } from '../types'
import { PLAYERS_BUTTON_ID } from './PlayersButton'

// Every seat's menus open under this prefix and the seat's id (@tastic/profile's ProfilePicker as `${prefix}-profile`).
export const TABLE_SEAT_PREFIX = 'seat-'
export const tableSeatIdPrefix = (id: string): string => `${TABLE_SEAT_PREFIX}${id}`
// Whether the menu open is one of this seat's.
const isSeatMenuOpen = (openId: string | null, id: string): boolean => openId?.startsWith(`${tableSeatIdPrefix(id)}-`) ?? false
// Claims a touch nothing inside claimed, so it goes no further.
const claimTouch = () => true
// Whether one of the seats' menus is the one open.
export const isTableSeatMenuOpen = (openId: string | null): boolean => openId?.startsWith(TABLE_SEAT_PREFIX) ?? false

// How the table moves (ported from AlphaTastic, Jay 2026-10-18: a seat appearing or vanishing and the rest
// jumping was jarring). A seat joining (and New session) grows in from its middle, one leaving shrinks away where
// it was, and react-native-sortables glides every other button to its new place. A standing's badge fades as it
// comes and goes. Only reanimated's own presets: on the web a custom Keyframe entering pins
// the view where it landed (position absolute) once it ends.
const REFLOW_MS = 250
const SEAT_FADE_MS = 200
// Built the first time a table is drawn rather than as the module loads, so a screen that only imports the table
// (the route, and Home's tests under expo-router's own Reanimated stand-in) builds nothing.
let motions: { seatEntering: ReturnType<typeof ZoomIn.duration>; seatExiting: ReturnType<typeof ZoomOut.duration>; markEntering: ReturnType<typeof FadeIn.duration>; markExiting: ReturnType<typeof FadeOut.duration> } | null = null
function tableMotions() {
  motions ??= {
    seatEntering: ZoomIn.duration(SEAT_FADE_MS).easing(Easing.bezier(0, 0, 0.58, 1)),
    seatExiting: ZoomOut.duration(SEAT_FADE_MS).easing(Easing.bezier(0.42, 0, 1, 1)),
    markEntering: FadeIn.duration(SEAT_FADE_MS),
    markExiting: FadeOut.duration(SEAT_FADE_MS)
  }
  return motions
}

// Reordering (AlphaTastic, Jay 2026-10-20): a seat held this long lifts and follows the finger to a new place,
// the others making room. Longer than any tap, so a press still opens a seat's menu; a finger that moves first
// never lifts it, so a sideways flick still swipes a seat away and a drag up or down still scrolls the page.
const LIFT_MS = 400
// A press landing this soon after a seat is put down is the drop's own (the web clicks at pointer-up, on the
// button that was dragged), not a tap.
const DROP_PRESS_GUARD_MS = 400
const NEW_SESSION_KEY = 'new-session'

// New session's round button takes 4pt of slop each way, for a 48pt target like the corners'.
const BUTTON_HIT_SLOP = 4

const inkFor = (dark: boolean) => (dark ? '#FFFFFF' : '#000000')

export interface TableSeatsProps {
  seats: readonly TableSeatEntry[]
  // Each seat's name, by id: its profile's, or Player and its place for its guest.
  names: Readonly<Record<string, string>>
  profiles: readonly Profile[]
  host: PopoverHost
  // TableLoadout.perPlayer: only the seat shown (focusedId) opens its menu (Remove included), ringed.
  perPlayer: boolean
  focusedId: string | null
  // Whether anything may move (the page in sight, Settings closed, Reduce Motion off).
  motion: boolean
  badge?: TableLoadout['badge']
  // The seat whose remove confirm is open: one swiped away comes back if it's cancelled.
  removingId: string | null
  onFocus: (id: string) => void
  onPick: (id: string, profileId: string | null) => void
  onRemove: (id: string) => void
  onReorder: (ids: string[]) => void
  onColorChange: (id: string, color: string) => void
  onNewSession?: () => void
  // Who plays (PlayersButton), on its own row above the seats, centered, and never dragged.
  playersButton?: ReactNode
  onManageProfiles: () => void
  wrapSeat?: (id: string, button: ReactNode) => ReactNode
  dark: boolean
  colorCaption: string
  previewValue?: (hex: string) => string
  triggerStyle?: StyleProp<ViewStyle>
  surfaceColor: string
}

type SeatProps = Omit<TableSeatsProps, 'seats' | 'names' | 'focusedId' | 'badge' | 'removingId' | 'onReorder' | 'onNewSession' | 'perPlayer' | 'surfaceColor'> & {
  seat: TableSeatEntry
  name: string
  place: number
  // Opens its own menu, rather than showing the seat (TableLoadout.perPlayer's seat shown, or every seat without it).
  opens: boolean
  ringed: boolean
  removable: boolean
  confirming: boolean
  mark: { text: string; spoken: string } | null
  takenColors: readonly string[]
  takenProfileIds: readonly string[]
  pressBlocked: () => boolean
}

// One seat: hud's seat button (who sits there and their color), with no caption (a guest reads as Player and its
// place, a profile as its name), ringed in its color while it's the seat the page shows, with its standing in a
// badge on the top-right corner. Once there are two, its own menu ends in Remove (hud's PlayerSetupPanel `onRemove`,
// named "Remove <name>" for a screen reader), where an x on its top-left corner used to be (Jay, 2026-12-12, "Yes,
// move it": the Players button sets the count, so an x on every seat was mostly clutter, but it was the one way to
// remove a seat in the middle, and the one a screen reader could use). Any seat can be swiped away once there are
// two too (@rific/gestures' SwipeToDismiss, the toaster's own swipe): it goes by Remove's rules, and one swiped
// away while its confirm is up comes back if it's cancelled. Only sideways, so a drag up or down still scrolls the
// page. At a perPlayer table a press on a seat that isn't shown only shows it, and a press on the one shown opens
// its menu. Jay tried one press doing both (2026-12-12) and went back the same day: an open menu takes the next
// press to close it (his 2026-12-10 rule), so walking the players through their art took three presses each, not
// two ("if I were going through just picking art its not as smooth").
const TableSeat = memo(({ seat, name, place, profiles, host, opens, ringed, removable, confirming, mark, takenColors, takenProfileIds, motion, onFocus, onPick, onRemove, onColorChange, onManageProfiles, wrapSeat, dark, colorCaption, previewValue, triggerStyle, pressBlocked }: SeatProps) => {
  const ink = inkFor(dark)
  // The page's host for a seat that opens its menu; for any other, one that never opens and shows the seat instead
  // (closing whatever was open first). Neither answers a drop's press.
  const seatHost = useMemo((): PopoverHost => {
    if (opens) return { ...host, toggle: (id: string) => !pressBlocked() && host.toggle(id) }
    const focus = () => {
      if (pressBlocked()) return
      host.close()
      onFocus(seat.id)
    }
    return { openId: null, close: host.close, toggle: focus }
  }, [opens, host, onFocus, seat.id, pressBlocked])
  const handleSelect = useCallback((picked: Profile | null) => onPick(seat.id, picked?.id ?? null), [onPick, seat.id])
  const handleColor = useCallback((color: string) => onColorChange(seat.id, color), [onColorChange, seat.id])
  const handleRemove = useCallback(() => onRemove(seat.id), [onRemove, seat.id])
  const swipeRef = useRef<SwipeToDismissHandle>(null)
  const handleSwipedAway = useCallback(() => {
    host.close()
    onRemove(seat.id)
  }, [host, onRemove, seat.id])
  // Still at the table once its confirm closes (Cancel), so a seat swiped away comes back. Removed, it unmounts in
  // the same commit and runs no effect.
  const wasConfirming = useRef(confirming)
  useEffect(() => {
    if (wasConfirming.current && !confirming) swipeRef.current?.restore()
    wasConfirming.current = confirming
  }, [confirming])
  const drawn = previewValue ? previewValue(seat.color) : seat.color
  const button = <PlayerSetupPanel idPrefix={tableSeatIdPrefix(seat.id)} host={seatHost} color={seat.color} onColorChange={handleColor} swatches={defaultColors} takenColors={takenColors} colorCaption={colorCaption} isHuman dark={dark} showReadyButton={false} profiles={profiles as Profile[]} selectedProfileId={seat.profileId} takenProfileIds={takenProfileIds} guestLabel={`Player ${place}`} onProfileSelect={handleSelect} onManageProfiles={onManageProfiles} onRemove={removable && opens ? handleRemove : undefined} removeLabel={`Remove ${name}`} previewValue={previewValue} triggerStyle={triggerStyle} />
  return (
    <Sortable.Handle style={styles.seat}>
      <SwipeToDismiss ref={swipeRef} onDismiss={removable ? handleSwipedAway : undefined} testID={`seat-${seat.id}`} style={styles.seat}>
        <View testID={`seat-ring-${seat.id}`} style={[styles.ring, ringed && { borderColor: drawn }]}>
          {wrapSeat ? wrapSeat(seat.id, button) : button}
        </View>
        {mark ? (
          <Animated.View entering={motion ? tableMotions().markEntering : undefined} exiting={motion ? tableMotions().markExiting : undefined} pointerEvents='none' style={[styles.badge, { backgroundColor: ink }]}>
            <Text variant='labelSmall' accessibilityLabel={`${name}: ${mark.spoken}`} style={[styles.badgeText, { color: inkFor(!dark) }]}>
              {mark.text}
            </Text>
          </Animated.View>
        ) : null}
      </SwipeToDismiss>
    </Sortable.Handle>
  )
})
TableSeat.displayName = 'TableSeat'

// A pass and play table's seats (TableLoadoutScreen), centered and wrapping in turn order, then the Players button
// (how many people sit, PlayersButton) and New session while there's a session to clear, both keeping their places
// at the end. Held still for a moment, any seat lifts to be dragged into a new place (LIFT_MS): the whole button is
// the handle.
export const TableSeats = memo(({ seats, names, profiles, host, perPlayer, focusedId, motion, badge, removingId, onFocus, onPick, onRemove, onReorder, onColorChange, onNewSession, playersButton, onManageProfiles, wrapSeat, dark, colorCaption, previewValue, triggerStyle, surfaceColor }: TableSeatsProps) => {
  const ink = inkFor(dark)
  const { settings: haptic } = useHapticSettings()
  const removable = seats.length > 1
  const buttonStyle = useMemo(() => [styles.button, { backgroundColor: surfaceColor }], [surfaceColor])

  // A seat being dragged, and when the last one was put down: a press then is the drag's (DROP_PRESS_GUARD_MS).
  const draggingRef = useRef(false)
  const droppedAtRef = useRef(0)
  const pressBlocked = useCallback(() => draggingRef.current || Date.now() - droppedAtRef.current < DROP_PRESS_GUARD_MS, [])
  // Picked up: whatever was open closes, as a press on a seat closes it.
  const { close } = host
  const handleDragStart = useCallback(() => {
    draggingRef.current = true
    close()
    if (haptic.vibrate) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
  }, [close, haptic.vibrate])
  // While a menu is open a tap anywhere but in it only closes it (the page's own rule), so every other seat and New
  // session let touches through to the group around them, which closes it (TableLoadoutScreen's seats block). The
  // seat whose menu it is keeps its own, and claims a tap on the menu's padding or heading, which would otherwise
  // reach that group too and close the menu under the finger.
  const menuOpen = host.openId !== null
  const playersOpen = host.openId === PLAYERS_BUTTON_ID
  // The row's items, in order, as the drop hands them back reordered (New session keeps its place).
  const itemKeys = useMemo(() => [...seats.map((seat) => seat.id), ...(onNewSession ? [NEW_SESSION_KEY] : [])], [seats, onNewSession])
  const handleDragEnd = useCallback(
    ({ order }: SortableFlexDragEndParams) => {
      draggingRef.current = false
      droppedAtRef.current = Date.now()
      onReorder(order(itemKeys).filter((key) => key !== NEW_SESSION_KEY))
    },
    [itemKeys, onReorder]
  )

  // The Players button sits on its own row over the seats, centered (Jay, 2026-12-12: "I think the players select
  // dropdown should be above the players. Then it would be the same on every screen"), so every setup page reads
  // the options, the Players button, the seat buttons, then Ready, as the two-seat page does. It was the last item
  // in the seats' row until then. An odd count of seats on a phone takes a row more for it (Jay took that cost).
  // react-native-sortables lays the seats out itself, centered and wrapping, and glides them as they come, go and
  // move. Later items draw over earlier ones (stackingOrder 'asc'), so a menu, which always opens up
  // (TableLoadoutScreen gives the seats' menus the room above them alone), opens over the seats before its own;
  // under 'desc' a lower row's menus drew under the rows above (seen at AlphaTastic's table with 8 seats, once its
  // seats moved to the bottom of the page, 2026-12-12). The seats' row comes after the Players button's, so a top-row seat's menu draws over the
  // button too. With the Players button's menu open, a seat it drops goes at once rather than shrinking away: when
  // the button was the row's last item, a leaving seat shrank away over its menu (seen going from 5 people to 2).
  const exiting = motion && !playersOpen ? tableMotions().seatExiting : null
  return (
    <LayoutAnimationConfig skipEntering>
      <View testID='table-seats' style={styles.row}>
        {playersButton ? (
          <View testID='players-slot' pointerEvents={menuOpen && !playersOpen ? 'none' : 'auto'} onStartShouldSetResponder={playersOpen ? claimTouch : undefined} style={styles.playersRow}>
            {playersButton}
          </View>
        ) : null}
        <Sortable.Flex customHandle sortEnabled={seats.length > 1} width='fill' alignContent='center' alignItems='center' justifyContent='center' columnGap={10} rowGap={12} dragActivationDelay={LIFT_MS} dropAnimationDuration={REFLOW_MS} activeItemScale={1.08} inactiveItemOpacity={1} autoScrollEnabled={false} stackingOrder='asc' itemEntering={motion ? tableMotions().seatEntering : null} itemExiting={exiting} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {seats.map((seat, index) => {
            const shown = perPlayer && seat.id === focusedId
            const others = seats.filter((other) => other.id !== seat.id)
            const ownMenuOpen = isSeatMenuOpen(host.openId, seat.id)
            return (
              <View key={seat.id} testID={`seat-slot-${seat.id}`} pointerEvents={menuOpen && !ownMenuOpen ? 'none' : 'auto'} onStartShouldSetResponder={ownMenuOpen ? claimTouch : undefined} style={styles.slot}>
                <TableSeat seat={seat} name={names[seat.id]} place={index + 1} profiles={profiles} host={host} opens={!perPlayer || shown} ringed={shown && seats.length > 1} removable={removable} confirming={seat.id === removingId} mark={badge?.(seat.id) ?? null} takenColors={others.map((other) => other.color)} takenProfileIds={others.flatMap((other) => other.profileId ?? [])} motion={motion} onFocus={onFocus} onPick={onPick} onRemove={onRemove} onColorChange={onColorChange} onManageProfiles={onManageProfiles} wrapSeat={wrapSeat} dark={dark} colorCaption={colorCaption} previewValue={previewValue} triggerStyle={triggerStyle} pressBlocked={pressBlocked} />
              </View>
            )
          })}
          {onNewSession ? (
            <View key={NEW_SESSION_KEY} testID='new-session-slot' pointerEvents={menuOpen ? 'none' : 'auto'}>
              <Sortable.Handle mode='fixed-order'>
                <IconButton icon='restore' iconColor={ink} size={22} onPress={onNewSession} hitSlop={BUTTON_HIT_SLOP} accessibilityLabel='New session' style={buttonStyle} />
              </Sortable.Handle>
            </View>
          ) : null}
        </Sortable.Flex>
      </View>
    </LayoutAnimationConfig>
  )
})
TableSeats.displayName = 'TableSeats'

const styles = StyleSheet.create({
  // A standing, on the button's top-right corner.
  badge: { borderRadius: 9, height: 18, justifyContent: 'center', minWidth: 18, paddingHorizontal: 5, position: 'absolute', right: -4, top: -6 },
  badgeText: { fontWeight: '700', textAlign: 'center' },
  // Round, the buttons' height, on the surface and raised the same way. Paper's 6pt margin off, so the row's own
  // gap spaces it.
  button: { boxShadow: WELL_SHADOW, height: 44, margin: 0, width: 44 },
  // The Players button's own row over the seats, centered, as far above their buttons as those are apart: the row
  // gap (12) plus the 4pt each seat's ring keeps around its button.
  playersRow: { alignSelf: 'center', marginBottom: 16, maxWidth: '100%' },
  // The ring's room around every seat's button, drawn only on the seat shown. Its own layer (zIndex 0): hud's panel
  // lifts itself to zIndex 100 while its menu is open, and without a layer of its own here that lift reached past
  // the ring (a positioned element's z-index on the web, Fabric's stacking contexts on native, neither of which a
  // border makes) and covered the left half of the badge, where it sits over the button.
  ring: { borderColor: 'transparent', borderRadius: 999, borderWidth: 2, padding: 2, zIndex: 0 },
  row: { alignSelf: 'stretch' },
  // Never wider than the row, so a long name shrinks the button rather than overflowing the page.
  seat: { maxWidth: '100%' },
  slot: { maxWidth: '100%' }
})
