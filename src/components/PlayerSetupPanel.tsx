import type { SeedColor } from '@rific/auto-paper'
import type { PopoverHost } from '@tastic/hud/chrome'
import { useZoneClampedAlign } from '@tastic/hud/lobby'
import { getProfilePickerContentSize, PICKER_MENU_MIN_WIDTH, type Profile, ProfilePicker, type ProfilePickerColorSection } from '@tastic/profile'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'

export interface PlayerSetupPanelProps {
  // Names the seat's menu (`${idPrefix}-profile`), so seats can share one host.
  idPrefix: string
  // The popover host the seat's menu opens on: one shared by the page's other menus, or a player's own half's.
  host: PopoverHost
  color: string
  onColorChange: (hex: string) => void
  swatches: SeedColor[]
  // The other seats' colors: in the swatches, and not to be picked, unless allowSwapTaken is set (the CPU's, which it swaps with).
  takenColor?: string
  takenColors?: readonly string[]
  allowSwapTaken?: boolean
  // A line under the menu's Color row while a profile is selected, saying where the color applies ('Snake only': the pick is kept in this
  // game, not on the profile). A guest has no color anywhere else.
  colorCaption?: string
  dark: boolean
  profiles: Profile[]
  selectedProfileId: string | null
  takenProfileId?: string | null
  takenProfileIds?: readonly string[]
  // A small line over the button's label naming the seat: PLAYER, PLAYER 1, PLAYER 2 (Jay, 2026-11-25).
  caption?: string
  // What the button reads before a profile is selected ('P1').
  guestLabel: string
  onProfileSelect: (profile: Profile | null) => void
  onManageProfiles?: () => void
  // A Remove row at the end of the menu, named `removeLabel` for a screen reader ("Remove Player 2"), where this seat can leave.
  onRemove?: () => void
  removeLabel?: string
  // How the seat's color is drawn, for a pack that mutes profile colors. The saved one is what's picked and what onColorChange is given.
  previewValue?: (hex: string) => string
  // Extra style for the button, as a background that lets it read on a busy backdrop.
  triggerStyle?: StyleProp<ViewStyle>
}

// A person's seat on a setup page: one button, @tastic/profile's ProfilePicker, with the seat's color behind a Color row at the top of its
// menu (Solitaire's player button, made every game's seat control: Jay, 2026-10-16). It was @tastic/hud's until 2026-12-30.
//
// The menu is placed here: in a @tastic/split-screen zone (2 Player) it has to stay in that player's half, which useZoneClampedAlign does,
// and outside one that's useAutoAlign's own placement. Sized from the same rows and Color row the picker draws.
export function PlayerSetupPanel({ idPrefix, host, color, onColorChange, swatches, takenColor, takenColors, allowSwapTaken, colorCaption, dark, profiles, selectedProfileId, takenProfileId, takenProfileIds, caption, guestLabel, onProfileSelect, onManageProfiles, onRemove, removeLabel, previewValue, triggerStyle }: PlayerSetupPanelProps) {
  const selected = profiles.some((profile) => profile.id === selectedProfileId)
  const colorSection: ProfilePickerColorSection = { value: color, onChange: onColorChange, swatches, takenValue: takenColor, takenValues: takenColors, allowSwapTaken, caption: selected ? colorCaption : undefined, previewValue }
  // A menu wider than its room (one of two side by side halves in a narrow window, a party's quarter) is drawn narrower to fit it, down to
  // @tastic/profile's floor, its color page a column fewer and a row taller, so two players' menus never overlap (Jay, 2026-12-12: "Yes,
  // narrow them").
  const sizeAt = (width?: number) => getProfilePickerContentSize(profiles.length, !!onManageProfiles, colorSection, true, !!onRemove, width)
  const size = sizeAt()
  const align = useZoneClampedAlign(host.openId === `${idPrefix}-profile`, size.width, size.height, { heightAt: (width) => sizeAt(width).height, minWidth: PICKER_MENU_MIN_WIDTH })

  return (
    // Raised while a menu of its own is open, or the seats after it would be drawn over the menu. Only its own: the host may be shared, and
    // raising every seat on it would leave the order they're drawn in to decide.
    <View style={[styles.panel, host.openId?.startsWith(`${idPrefix}-`) && styles.raised]}>
      <ProfilePicker idPrefix={idPrefix} host={host} profiles={profiles} selectedId={selectedProfileId} takenId={takenProfileId} takenIds={takenProfileIds} color={previewValue ? previewValue(color) : color} dark={dark} guestLabel={guestLabel} caption={caption} onSelect={onProfileSelect} onManage={onManageProfiles} onRemove={onRemove} removeLabel={removeLabel} colorSection={colorSection} alignOverride={align} triggerStyle={triggerStyle} />
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { alignItems: 'center' },
  raised: { zIndex: 100 }
})
