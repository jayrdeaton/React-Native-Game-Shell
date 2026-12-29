import { useUpdateErrorToast } from '@rific/toaster'
import { BaseSettingsDialog, type SettingsLinks } from '@tastic/hud/chrome'
import { router } from 'expo-router'
import type { ReactNode } from 'react'

import { useAppSettings } from '../hooks/useAppSettings'
import { useProfiles } from '../hooks/useProfiles'
import { usePack } from '../PackContext'
import { profileHref, profilesHref } from '../routes'
import { useSettingsPageShown } from '../settingsPage'
import { useGuideReplay, useRulesReplay } from './StartGuide'

export interface SettingsDialogProps {
  visible: boolean
  onDismiss: () => void
  // Shows the How to Play row, which opens this game's cards (a loadout passes its game's opener, Home
  // the pack's own where it has them). Left out on a play screen, which gets the row anyway: it replays
  // the game's cards over the board, holding the game until they close (useGuideReplay).
  onShowHowToPlay?: () => void
  // Shows the Rules row, which opens this game's rules sheet (GameDefinition.Rules): a loadout passes its
  // game's (useRulesSheet). Left out on a play screen, which gets the row anyway for a game with a sheet,
  // holding the game while it's up (useRulesReplay).
  onShowRules?: () => void
  // Shows the Profile row: seat 1's profile, "Profile" over its name, opening its Edit Profile screen, or Profiles (the roster)
  // while seat 1 is Guest (Jay, 2026-11-20: straight to your own profile, especially for someone with just the one; adding a second
  // stays a seat picker's Manage away). Home and a loadout pass it; a play screen leaves it off, since leaving a game in play for
  // another screen would keep its clock running.
  showProfile?: boolean
  // A play screen's own rows (a game's rule variants, where it has no loadout to set them in, see
  // GameDefinition.useLoadout), above the pack's own sections.
  children?: ReactNode
}

// A pack without rules to put first (PackDefinition.useSettingsRules).
const noSettingsRules = () => null

// Games-Web's, the hub every Tastic game is played on, whose one privacy policy, support page and list of games they all share. The
// link to the policy has to be inside the app as well as in its listing (App Store guideline 5.1.1(i)).
const HUB = 'https://games.infinitetoken.com'
export const HUB_LINKS: SettingsLinks = { moreGames: HUB, support: `${HUB}/support`, privacy: `${HUB}/privacy` }

// The pack-wide Settings, a full page (hud's `presentation`): any game whose settings would scroll in a card gets one (Jay, 2026-12-29,
// "the bar should be low"), and the shell's own rows alone are taller than a card on every iPhone. A round under it is held as it is
// under a card. Everything the shell puts in it applies to every game (Edge Guard,
// theme, sound, haptics, Keep Awake), so it reads and writes the app
// settings itself. Above those, the rules of the game it's opened in (PackDefinition.useSettingsRules);
// under them, a play screen's own rows and then the pack's own sections
// (PackDefinition.SettingsSections), in every Settings dialog the pack opens. A pack with edgeGuard
// false gets no Edge Guard row: hud draws it on iOS whenever its props are passed.
export function SettingsDialog({ visible, onDismiss, onShowHowToPlay, onShowRules, showProfile = false, children }: SettingsDialogProps) {
  const onUpdateError = useUpdateErrorToast()
  const { settings, setSettings } = useAppSettings()
  // The pack's otaVersion (src/constants/release.ts, which the OTA tooling bumps).
  const { otaVersion, SettingsSections, edgeGuard = true, useSettingsRules = noSettingsRules, links = HUB_LINKS } = usePack()
  useSettingsPageShown(visible)
  const rules = useSettingsRules()
  // On a play screen, its How to Play replay (StartGuide).
  const replay = useGuideReplay()
  const rulesReplay = useRulesReplay()
  const { profiles, lastSelected } = useProfiles()
  const seatOne = profiles.find((profile) => profile.id === lastSelected[1]) ?? null
  const profileRow = showProfile ? (seatOne ? { onShowProfiles: () => router.push(profileHref(seatOne.id)), profilesRow: { label: 'Profile', caption: seatOne.name, icon: 'account-outline' } } : { onShowProfiles: () => router.push(profilesHref(1)) }) : {}
  const edgeGuardProps = edgeGuard ? { deferBottomEdgeGestures: settings.deferBottomEdgeGestures, onDeferBottomEdgeGestures: (value: boolean) => setSettings({ deferBottomEdgeGestures: value }) } : {}

  return (
    <BaseSettingsDialog visible={visible} onDismiss={onDismiss} presentation='page' links={links} version={otaVersion} {...edgeGuardProps} onUpdateError={onUpdateError} onShowHowToPlay={onShowHowToPlay ?? replay} onShowRules={onShowRules ?? rulesReplay} {...profileRow} leading={rules}>
      {children}
      {SettingsSections && <SettingsSections />}
    </BaseSettingsDialog>
  )
}
