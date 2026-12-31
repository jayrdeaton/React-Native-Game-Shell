import { getContrastColor, useAutoPaperTheme } from '@rific/auto-paper'
import { ACHIEVEMENT_TIER_COLORS, type AchievementTier } from '@tastic/achievements'
import { type Profile, ProfileChip } from '@tastic/profile'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import { Icon, Text } from 'react-native-paper'

import type { UnlockedAchievement } from '../hooks/useUnlockToasts'

// Whose rows a seat's are: its profile's chip, or for a guest, who has no tag to show, a plain avatar in the seat's color. A pack that
// draws profile colors muted passes a muted `color` (the chip mutes itself, by the pack's ProfileColorProvider).
export interface AchievementUnlockOwner {
  color: string
  profile?: Profile | null
}

export interface AchievementUnlockListProps<Seat extends number> {
  unlocks: Partial<Record<Seat, UnlockedAchievement[]>>
  // Row order: every unlock of the first seat, then the next.
  seats: readonly Seat[]
  owners: Record<Seat, AchievementUnlockOwner>
  // The badges' colors, @tastic/achievements' own unless given.
  tierColors?: Record<AchievementTier, string>
  // The titles' color. Black or white by appearance unless given.
  fg?: string
  style?: StyleProp<ViewStyle>
}

const AVATAR_SIZE = 18

// What was just unlocked, on a game's own result card: a row per achievement with whose it is, its icon on its tier's color, and its title.
// A row each rather than a line per seat, so the list stays aligned when only one seat unlocked anything. Draws nothing without any.
// It was @tastic/hud's until 2026-12-30.
export function AchievementUnlockList<Seat extends number>({ unlocks, seats, owners, tierColors = ACHIEVEMENT_TIER_COLORS, fg: fgOverride, style }: AchievementUnlockListProps<Seat>) {
  const { dark } = useAutoPaperTheme()
  const fg = fgOverride ?? (dark ? '#FFFFFF' : '#000000')
  const rows = seats.flatMap((seat) => (unlocks[seat] ?? []).map((achievement) => ({ seat, achievement })))
  if (rows.length === 0) return null

  return (
    <View style={[styles.list, style]}>
      {rows.map(({ seat, achievement }) => {
        const { color, profile } = owners[seat]
        return (
          <View key={`${seat}-${achievement.id}`} style={styles.row}>
            {profile ? (
              <ProfileChip profile={profile} size={AVATAR_SIZE} />
            ) : (
              <View style={[styles.circle, { backgroundColor: color }]}>
                <Icon source='account' size={10} color={getContrastColor(color)} />
              </View>
            )}
            <View style={[styles.circle, { backgroundColor: tierColors[achievement.tier] }]}>
              <Icon source={achievement.icon} size={12} color='#000000' />
            </View>
            <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
              {achievement.title}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', borderRadius: AVATAR_SIZE / 2, height: AVATAR_SIZE, justifyContent: 'center', width: AVATAR_SIZE },
  label: { flexShrink: 1, fontSize: 12, fontWeight: '700' },
  list: { gap: 6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 6 }
})
