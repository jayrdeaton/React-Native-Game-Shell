import { defaultColors } from '@rific/auto-paper'
import { IconButton, TouchableRipple, useHapticSettings } from '@rific/feedback-press'
import { SwipeToDismiss, type SwipeToDismissHandle } from '@rific/gestures'
import { type PopoverHost, WELL_SHADOW } from '@tastic/hud/chrome'
import { PlayerSetupPanel } from '@tastic/hud/lobby'
import type { Profile } from '@tastic/profile'
import * as Haptics from 'expo-haptics'
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import { Icon, Text } from 'react-native-paper'
import Animated, { Easing, FadeIn, FadeOut, LayoutAnimationConfig, ZoomIn, ZoomOut } from 'react-native-reanimated'
import Sortable, { type SortableFlexDragEndParams } from 'react-native-sortables'

import type { PickerAlign, TableLoadout, TableSeatEntry } from '../types'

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
// it was, and react-native-sortables glides every other button to its new place. A standing's badge and the
// remove glyph fade as they come and go. Only reanimated's own presets: on the web a custom Keyframe entering pins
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

// New session's round button takes 4pt of slop each way, for a 48pt target like the corners', and the remove glyph
// on a seat's corner a little more.
const BUTTON_HIT_SLOP = 4
const REMOVE_HIT_SLOP = 10

const inkFor = (dark: boolean) => (dark ? '#FFFFFF' : '#000000')

export interface TableSeatsProps {
  seats: readonly TableSeatEntry[]
  // Each seat's name, by id: its profile's, or Player and its place for its guest.
  names: Readonly<Record<string, string>>
  profiles: readonly Profile[]
  host: PopoverHost
  // TableLoadout.perPlayer: only the seat shown (focusedId) opens its menu and has a remove glyph, ringed.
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
  onManageProfiles: () => void
  wrapSeat?: (id: string, button: ReactNode) => ReactNode
  dark: boolean
  colorCaption: string
  nullLabel?: string
  previewValue?: (hex: string) => string
  triggerStyle?: StyleProp<ViewStyle>
  surfaceColor: string
  usePickerAlign?: PickerAlign
}

type SeatProps = Omit<TableSeatsProps, 'seats' | 'names' | 'focusedId' | 'badge' | 'removingId' | 'onReorder' | 'onNewSession' | 'perPlayer'> & {
  seat: TableSeatEntry
  name: string
  place: number
  // Opens its own menu, rather than showing the seat (TableLoadout.perPlayer's seat shown, or every seat without it).
  opens: boolean
  ringed: boolean
  removable: boolean
  removeGlyph: boolean
  confirming: boolean
  mark: { text: string; spoken: string } | null
  takenColors: readonly string[]
  takenProfileIds: readonly string[]
  pressBlocked: () => boolean
}

// One seat: hud's seat button (who sits there and their color), with no caption (a guest reads as Player and its
// place, a profile as its name), ringed in its color while it's the seat the page shows, with its standing in a
// badge on the top-right corner and a remove glyph on the top-left (the way a home screen's icons show theirs).
// Any seat can be swiped away once there are two (@rific/gestures' SwipeToDismiss, the toaster's own swipe): it
// goes by the glyph's rules, and one swiped away while its confirm is up comes back if it's cancelled. Only
// sideways, so a drag up or down still scrolls the page. The glyph stays: a screen reader can't swipe.
const TableSeat = memo(({ seat, name, place, profiles, host, opens, ringed, removable, removeGlyph, confirming, mark, takenColors, takenProfileIds, motion, onFocus, onPick, onRemove, onColorChange, onManageProfiles, wrapSeat, dark, colorCaption, nullLabel, previewValue, triggerStyle, surfaceColor, usePickerAlign, pressBlocked }: SeatProps) => {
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
  const button = <PlayerSetupPanel idPrefix={tableSeatIdPrefix(seat.id)} host={seatHost} color={seat.color} onColorChange={handleColor} swatches={defaultColors} takenColors={takenColors} colorCaption={colorCaption} isHuman dark={dark} showReadyButton={false} profiles={profiles as Profile[]} selectedProfileId={seat.profileId} takenProfileIds={takenProfileIds} guestLabel={`Player ${place}`} nullLabel={nullLabel} onProfileSelect={handleSelect} onManageProfiles={onManageProfiles} previewValue={previewValue} triggerStyle={triggerStyle} useSeatPickerAlign={usePickerAlign} />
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
        {removeGlyph ? (
          <Animated.View entering={motion ? tableMotions().markEntering : undefined} exiting={motion ? tableMotions().markExiting : undefined} style={styles.remove}>
            <TouchableRipple onPress={handleRemove} borderless hitSlop={REMOVE_HIT_SLOP} accessibilityRole='button' accessibilityLabel={`Remove ${name}`} style={[styles.removeButton, { backgroundColor: surfaceColor }]}>
              <Icon source='close' size={14} color={ink} />
            </TouchableRipple>
          </Animated.View>
        ) : null}
      </SwipeToDismiss>
    </Sortable.Handle>
  )
})
TableSeat.displayName = 'TableSeat'

// A pass and play table's seats (TableLoadoutScreen), centered and wrapping in turn order, with New session after
// them while there's a session to clear. Held still for a moment, any seat lifts to be dragged into a new place
// (LIFT_MS): the whole button is the handle. Add player isn't here but in the header, where it never moves as
// seats come and go.
export const TableSeats = memo(({ seats, names, profiles, host, perPlayer, focusedId, motion, badge, removingId, onFocus, onPick, onRemove, onReorder, onColorChange, onNewSession, onManageProfiles, wrapSeat, dark, colorCaption, nullLabel, previewValue, triggerStyle, surfaceColor, usePickerAlign }: TableSeatsProps) => {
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

  // react-native-sortables lays the buttons out itself, centered and wrapping, and glides them as seats come, go
  // and move. Earlier seats draw over later ones (stackingOrder 'desc'), so a seat's menu, dropping down, opens over
  // the seats after it.
  return (
    <LayoutAnimationConfig skipEntering>
      <View testID='table-seats' style={styles.row}>
        <Sortable.Flex customHandle sortEnabled={seats.length > 1} width='fill' alignContent='center' alignItems='center' justifyContent='center' columnGap={10} rowGap={12} dragActivationDelay={LIFT_MS} dropAnimationDuration={REFLOW_MS} activeItemScale={1.08} inactiveItemOpacity={1} autoScrollEnabled={false} stackingOrder='desc' itemEntering={motion ? tableMotions().seatEntering : null} itemExiting={motion ? tableMotions().seatExiting : null} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {seats.map((seat, index) => {
            const shown = perPlayer && seat.id === focusedId
            const others = seats.filter((other) => other.id !== seat.id)
            const ownMenuOpen = isSeatMenuOpen(host.openId, seat.id)
            return (
              <View key={seat.id} testID={`seat-slot-${seat.id}`} pointerEvents={menuOpen && !ownMenuOpen ? 'none' : 'auto'} onStartShouldSetResponder={ownMenuOpen ? claimTouch : undefined} style={styles.slot}>
                <TableSeat seat={seat} name={names[seat.id]} place={index + 1} profiles={profiles} host={host} opens={!perPlayer || shown} ringed={shown && seats.length > 1} removable={removable} removeGlyph={removable && (!perPlayer || shown)} confirming={seat.id === removingId} mark={badge?.(seat.id) ?? null} takenColors={others.map((other) => other.color)} takenProfileIds={others.flatMap((other) => other.profileId ?? [])} motion={motion} onFocus={onFocus} onPick={onPick} onRemove={onRemove} onColorChange={onColorChange} onManageProfiles={onManageProfiles} wrapSeat={wrapSeat} dark={dark} colorCaption={colorCaption} nullLabel={nullLabel} previewValue={previewValue} triggerStyle={triggerStyle} surfaceColor={surfaceColor} usePickerAlign={usePickerAlign} pressBlocked={pressBlocked} />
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
  // The remove glyph, on the button's top-left corner.
  remove: { left: -6, position: 'absolute', top: -6 },
  removeButton: { alignItems: 'center', borderRadius: 11, boxShadow: WELL_SHADOW, height: 22, justifyContent: 'center', width: 22 },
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
