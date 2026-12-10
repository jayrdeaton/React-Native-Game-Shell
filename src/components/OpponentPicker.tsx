import type { SeedColor } from '@rific/auto-paper'
import type { AlignResult, PopoverHost } from '@tastic/hud/chrome'
import { type MenuOption, useZoneClampedAlign } from '@tastic/hud/lobby'
import { getOptionPickerContentSize, getQuestionPickerContentSize, groupProfiles, OptionPicker, type OptionPickerOption, type PickerQuestion, type Profile, type ProfilePickerColorSection, QuestionPicker } from '@tastic/profile'
import { useMemo } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'

import type { PlayerCount, SeatTwo } from '../types'

// Player 1's say over who else plays (Jay, 2026-11-07): one button on player 1's side, beside their
// own seat button, in every mode. It lists the CPU's levels (or one CPU row for a CPU with none), Solo
// (seat 2 empty, 'nobody') where the game has a solo mode, and Player, which hands seat 2 to a person,
// each kind of choice behind a divider (Jay, 2026-11-07): the loadout splits face
// to face and player 2 gets their own seat button (hud's PlayerSetupPanel, Player 2 or a profile,
// never the CPU). Player 1 keeps this button, so they're the one who takes the seat back for the CPU.
//
// The CPU's color is this button's Color row, as it was seat 2's: a CPU has no button of its own. A
// person's color is on their own button and Solo has none, so the row is only here for the CPU, and not where
// the pack's CPUs' colors are worked out (cpuColors.ts: every pack the menu asks its questions in, below).
//
// Built on @tastic/profile's OptionPicker, so it opens, places itself and closes like the seat
// buttons beside it. It opens under `${idPrefix}-opponent` on player 1's host, so the loadout counts
// it as one of player 1's menus.
//
// Where a round takes more CPUs than one (GameDefinition.partyCpus) that list would be answering three
// questions at once, so the menu asks them instead (RidersPicker, below): how many players, how many CPUs,
// and their level, on its QuestionPicker.
//
// In a game for two it lists the profiles under Player too, headed Players, so player 1 can seat someone
// themselves (Jay, 2026-12-05: "when Im playing one of my kids, I can just select them myself"): picking one
// hands seat 2 to a person and that profile at once, and Player is then player 2's guest. Player 1's own
// profile is faded, as it is in player 2's own menu. Player 2's button still changes it.

const CPU_PREFIX = 'cpu:'
const NOBODY = 'nobody'
const PERSON = 'person'
const PLAYERS_PREFIX = 'players:'
const PROFILE_PREFIX = 'profile:'

const PERSON_ICON = 'account-outline'
const PEOPLE_ICON = 'account-multiple-outline'
const NOBODY_ICON = 'account-off-outline'
const CPU_ICON = 'robot'
const LEVEL_ICON = 'gauge'

type CpuDifficulty = { value: string; options: MenuOption<string>[]; onChange: (value: string) => void }

// Who plays from here on, as far as a pick says: seat 2, how many people and CPUs where it says those, and
// seat 2's profile where it says that (a profile's row, or null for Player, the guest).
export interface OpponentChoice {
  seatTwo: SeatTwo
  players?: PlayerCount
  cpus?: number
  profileId?: string | null
}

// Who the menu can seat in seat 2, in a game for two: the profiles, the one player 1 has (faded), and what
// the guest row is called (PackDefinition.nullLabel, 'Player' by default).
export interface OpponentRoster {
  profiles: readonly Profile[]
  takenId?: string | null
  guestLabel?: string
}

// The menu's rows: the CPU's levels, Solo and Player, each kind behind a divider, with Player's one row
// become 2, 3 and 4 Players where the game takes more than two and there's room (`playerCounts`). The
// levels are headed CPU (Jay, 2026-12-05: "This should have a cpu title"), as seat 1's players are
// headed Players; a lone CPU row names itself. In a game for two Player is headed Players too (Jay,
// 2026-12-05: "add that title too, like how cpu has a title"), as seat 1's menu heads its Player row, and
// with a `roster` it's followed by the profiles, favorites first (@tastic/profile's groupProfiles, with a
// divider before everyone else, as seat 1's menu).
export function getOpponentOptions(choices: readonly SeatTwo[], cpuOptions: MenuOption<string>[] | undefined, playerCounts?: readonly PlayerCount[], roster?: OpponentRoster): OptionPickerOption<string>[] {
  const list: OptionPickerOption<string>[] = []
  if (choices.includes('cpu')) list.push(...(cpuOptions ? cpuOptions.map((option, index) => ({ value: `${CPU_PREFIX}${option.value}`, label: option.label, icon: option.icon, ...(index === 0 && { heading: 'CPU' }) })) : [{ value: CPU_PREFIX, label: 'CPU', icon: CPU_ICON }]))
  if (choices.includes('nobody')) list.push({ value: NOBODY, label: 'Solo', icon: NOBODY_ICON, dividerBefore: true })
  if (choices.includes('person')) {
    if (playerCounts) list.push(...playerCounts.map((count, index) => ({ value: `${PLAYERS_PREFIX}${count}`, label: `${count} Players`, icon: PERSON_ICON, dividerBefore: index === 0 })))
    else {
      const profiles = roster?.profiles ?? []
      list.push({ value: PERSON, label: roster?.guestLabel ?? 'Player', icon: PERSON_ICON, dividerBefore: true, heading: 'Players' })
      const { favorites, others } = groupProfiles(profiles)
      list.push(...[...favorites, ...others].map((profile) => ({ value: `${PROFILE_PREFIX}${profile.id}`, label: profile.name, profile, disabled: profile.id === roster?.takenId, dividerBefore: favorites.length > 0 && profile === others[0] })))
    }
  }
  return list
}

// The row that's picked. `profileId` is seat 2's profile, picked when seat 2 is a person in a game for two.
export function getOpponentValue(seatTwo: SeatTwo, cpuDifficulty: CpuDifficulty | undefined, players?: PlayerCount, profileId?: string | null): string {
  if (seatTwo === 'cpu') return `${CPU_PREFIX}${cpuDifficulty?.value ?? ''}`
  if (seatTwo === 'nobody') return NOBODY
  if (players) return `${PLAYERS_PREFIX}${players}`
  return profileId ? `${PROFILE_PREFIX}${profileId}` : PERSON
}

// What picking a row does. Player, in a game for two, is the guest: it clears seat 2's profile, so the row
// filled is always who sits there.
export function applyOpponentSelection(next: string, cpuDifficulty: CpuDifficulty | undefined, onChange: (choice: OpponentChoice) => void): void {
  if (next.startsWith(CPU_PREFIX)) {
    cpuDifficulty?.onChange(next.slice(CPU_PREFIX.length))
    onChange({ seatTwo: 'cpu' })
  } else if (next.startsWith(PLAYERS_PREFIX)) {
    onChange({ seatTwo: 'person', players: Number(next.slice(PLAYERS_PREFIX.length)) as PlayerCount })
  } else if (next.startsWith(PROFILE_PREFIX)) {
    onChange({ seatTwo: 'person', profileId: next.slice(PROFILE_PREFIX.length) })
  } else if (next === NOBODY) {
    onChange({ seatTwo: 'nobody' })
  } else {
    onChange({ seatTwo: 'person', profileId: null })
  }
}

interface Riders {
  choices: readonly SeatTwo[]
  playerCounts?: readonly PlayerCount[]
  // The people in the round, the CPUs, and the most there can be of both together.
  people: number
  cpus: number
  riders: number
  cpuDifficulty?: CpuDifficulty
  onChange: (choice: OpponentChoice) => void
}

const cpusText = (count: number) => `${count} CPU${count === 1 ? '' : 's'}`

// What RidersPicker asks. An answer that doesn't go with the others is faded (four players leave no CPU a
// seat, and one player with none of them is only a game with a solo mode's), and so is a question with
// nothing to ask. How many players changes nothing else: each number of them has its own count of CPUs, so a
// 2 Player match is never one with the CPUs somebody was playing alone.
export function getRiderQuestions({ choices, playerCounts, people, cpus, riders, cpuDifficulty, onChange }: Riders): PickerQuestion[] {
  const counts = [1, ...(choices.includes('person') ? (playerCounts ?? ([2] as const)) : [])]
  const questions: PickerQuestion[] = [
    {
      id: 'players',
      title: 'Players',
      icon: PERSON_ICON,
      options: counts.map((count) => ({ value: String(count), label: `${count} Player${count === 1 ? '' : 's'}`, icon: count === 1 ? PERSON_ICON : PEOPLE_ICON })),
      value: String(people),
      answer: String(people),
      onChange: (value) => onChange(value === '1' ? { seatTwo: 'cpu' } : { seatTwo: 'person', players: Number(value) as PlayerCount }),
      disabled: counts.length === 1
    },
    {
      id: 'cpus',
      title: 'CPUs',
      icon: CPU_ICON,
      options: Array.from({ length: riders }, (_, count) => ({ value: String(count), label: count === 0 ? 'None' : cpusText(count), icon: count === 0 ? 'robot-off' : CPU_ICON, disabled: count > riders - people || (count === 0 && people === 1 && !choices.includes('nobody')) })),
      value: String(cpus),
      answer: cpus === 0 ? 'None' : String(cpus),
      onChange: (value) => onChange({ seatTwo: people > 1 ? 'person' : value === '0' ? 'nobody' : 'cpu', ...((people > 1 || value !== '0') && { cpus: Number(value) }) }),
      disabled: people === riders
    }
  ]
  if (cpuDifficulty) questions.push({ id: 'level', title: 'Level', icon: LEVEL_ICON, options: cpuDifficulty.options, value: cpuDifficulty.value, onChange: cpuDifficulty.onChange, disabled: cpus === 0 })
  return questions
}

// What the answers come to, for the button: who player 1 is up against.
export function getRidersLabel({ people, cpus, cpuDifficulty }: Pick<Riders, 'people' | 'cpus' | 'cpuDifficulty'>): string {
  const level = cpuDifficulty?.options.find(({ value }) => value === cpuDifficulty.value)?.label
  if (people === 1) return cpus === 0 ? 'Solo' : cpus === 1 ? (level ?? 'CPU') : level ? `${cpus} ${level}s` : cpusText(cpus)
  if (cpus === 0) return people === 2 ? 'Player' : `${people - 1} Players`
  return `${people === 2 ? 'P2' : `${people - 1} Players`} + ${cpusText(cpus)}`
}

export function getOpponentPopoverId(idPrefix: string): string {
  return `${idPrefix}-opponent`
}

export interface OpponentPickerProps {
  // Player 1's prefix: this button is one of their menus.
  idPrefix: string
  host: PopoverHost
  // Seat 2's choices in this game (GameDefinition.seatTwo), in menu order.
  choices: readonly SeatTwo[]
  // How many people it offers in place of its one Player row, and which of them is picked.
  // Left out (undefined) for a game for two, or where there's no room for more (useSeating).
  playerCounts?: readonly PlayerCount[]
  players: PlayerCount
  // The most riders a round takes with CPUs in it (GameDefinition.maxPlayers where the game sets partyCpus),
  // two in any other game, and how many of them are people and CPUs in this one.
  riders?: number
  people?: number
  cpus?: number
  seatTwo: SeatTwo
  // Who plays from here on. A CPU's level goes to cpuDifficulty's own onChange too.
  onChange: (choice: OpponentChoice) => void
  // The CPU's levels (GameLoadout.cpuDifficulty), or undefined for a CPU with none: one CPU row then.
  cpuDifficulty?: { value: string; options: MenuOption<string>[]; onChange: (value: string) => void }
  // The profiles listed under Player in a game for two (not with `playerCounts` or more riders), and seat
  // 2's (`profileId`, filled while seat 2 is a person).
  roster?: OpponentRoster
  profileId?: string | null
  // Seat 2's color: the button's chip, and the CPU's Color row.
  color: string
  // Left out where the CPU's color isn't anyone's to pick (cpuColors.ts): no Color row.
  onColorChange?: (hex: string) => void
  swatches: SeedColor[]
  takenColor?: string
  allowSwapTaken?: boolean
  dark: boolean
  // How seat 2's color is drawn (PackDefinition.previewColor), as PlayerSetupPanel's own previewValue:
  // `color` and what onColorChange receives stay the saved values.
  previewValue?: (hex: string) => string
  // The button's trigger style (a surface behind its pill over the pack's backdrop).
  triggerStyle?: StyleProp<ViewStyle>
  // A placement hook of the pack's own for the menu, in place of the zone clamp (PlayerSetupPanel's
  // useSeatPickerAlign): left unset inside a split-screen zone, and the same one for the button's life.
  usePickerAlign?: (open: boolean, contentWidth: number, contentHeight: number) => AlignResult
}

export function OpponentPicker({ idPrefix, host, choices, playerCounts, players, riders = 2, people = 1, cpus = 0, seatTwo, onChange, cpuDifficulty, roster, profileId, color, onColorChange, swatches, takenColor, allowSwapTaken, dark, previewValue, triggerStyle, usePickerAlign }: OpponentPickerProps) {
  const drawn = previewValue ? previewValue(color) : color

  const colorSection: ProfilePickerColorSection | undefined = seatTwo === 'cpu' && onColorChange ? { value: color, onChange: onColorChange, swatches, takenValue: takenColor, allowSwapTaken, previewValue } : undefined
  const options = useMemo(() => getOpponentOptions(choices, cpuDifficulty?.options, playerCounts, roster), [choices, cpuDifficulty?.options, playerCounts, roster])
  // Seat 2's profile, while it's one the menu lists.
  const seatTwoProfile = profileId && roster?.profiles.some((profile) => profile.id === profileId) ? profileId : null
  const asks = riders > 2
  const answers = { choices, playerCounts, people, cpus, riders, cpuDifficulty, onChange }
  const questions = asks ? getRiderQuestions(answers) : []

  const pickerId = getOpponentPopoverId(idPrefix)
  const size = asks ? getQuestionPickerContentSize(questions) : getOptionPickerContentSize(options, colorSection)
  // Kept inside player 1's half in 2 Player, like their own seat button, or placed by the pack's own
  // hook where it's given one.
  const useAlign = usePickerAlign ?? useZoneClampedAlign
  const align = useAlign(host.openId === pickerId, size.width, size.height)
  const icon = seatTwo === 'cpu' ? CPU_ICON : seatTwo === 'nobody' ? NOBODY_ICON : people > 2 || cpus > 0 ? PEOPLE_ICON : PERSON_ICON
  const menu = { id: pickerId, host, color: drawn, dark, icon, alignOverride: align, triggerStyle }
  // A flexShrink in the trigger style lets the button give way in its row too (the trigger in it then narrows,
  // its label cut short: PickerMenu's own `shrinks`), as player 1's half does side by side in a narrow window.
  const flexShrink = StyleSheet.flatten(triggerStyle)?.flexShrink

  return <View style={[styles.button, !!flexShrink && { flexShrink }, host.openId === pickerId && styles.buttonOpen]}>{asks ? <QuestionPicker {...menu} caption={seatTwo === 'nobody' ? 'Playing' : 'Against'} label={getRidersLabel(answers)} questions={questions} /> : <OptionPicker {...menu} colorSection={colorSection} caption='Opponent' options={options} value={getOpponentValue(seatTwo, cpuDifficulty, playerCounts && players, seatTwoProfile)} onChange={(next) => applyOpponentSelection(next, cpuDifficulty, onChange)} />}</View>
}

const styles = StyleSheet.create({
  // Its own row, the pill at its top, so a row of seat buttons doesn't stretch the pill to the tallest of them.
  // A row rather than a column, so a trigger given a flexShrink can narrow in it (PickerMenu shrinks its
  // anchor in its host's row).
  button: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'center'
  },
  // A popover escaping this button needs the button itself elevated to paint above a later sibling.
  buttonOpen: {
    zIndex: 100
  }
})
