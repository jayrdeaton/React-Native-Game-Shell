import { DIAL_ICON_SIZE, DIAL_LABEL_GAP, DIAL_SIZE, type PopoverHost, useDialFace } from '@tastic/hud/chrome'
import type { MenuOption } from '@tastic/hud/lobby'
import { SegmentedPicker } from '@tastic/profile'
import type { StyleProp, ViewStyle } from 'react-native'

import type { SeatTwo } from '../types'
import { SeatRing, seatRingReach } from './SeatRing'

// Who plays, as one button for every game (Jay, 2026-12-11: "Yes, build it", for DuelTastic, PuckTastic,
// AlphaTastic, AtlasTastic and what comes after): centered under the game's options on the two-seat loadout, on its
// own row above the seats at the pass and play table. Built like a seat button (@tastic/profile's SegmentedPicker: people in
// a ring, PLAYERS over "1 + 1 CPU", "2 + 2 CPUs" or "3"), as wide whatever it says, so a pick never moves it. Not
// Opponents: with two people at the table, or in a game with no CPU, there's none. Its menu is one page: PEOPLE
// over 1 to the game's most (those the screen can't take faded, with why under them), then, in a game with CPUs,
// CPUS over None up to the seats left and LEVEL over Easy, Medium and Hard with the game's own name for each
// beside it, faded and off at None. Every pick leaves it open (Jay, 2026-12-12: "Yes, keep it open", so 1 person
// then 3 CPUs is one visit), a new count of people too: the seats lay out again around the button (a second
// person on a phone turns the page face to face, and at the table it moves along the seats), and the menu goes
// with it, placed again where it lands (`relayoutKey`). Its chip shows the same at a glance (Jay, 2026-12-12: "Yes,
// switch to that"): the glyph is the CPUs' level's own icon while they play (Snake's happy, neutral or devil face),
// the people glyph otherwise, and the ring shows how full the game is (SeatRing: a segment per seat in fixed places,
// people and CPUs alike solid, the empty seats a faint track). Online play could be another row here one day.
export const PLAYERS_BUTTON_ID = 'shell-players'
const PLAYERS_ICON = 'account-multiple'
// A LEVEL row's glyph where the game's level has none of its own (CardTastic's Easy, Medium and Hard): a CPU's, not the
// people glyph the chip falls back to (Jay, 2026-12-12).
const LEVEL_ICON = 'robot-outline'
// The picker's chip (@tastic/profile's PickerMenu), which the seat ring goes around.
const CHIP_SIZE = 32

type CpuDifficulty = { value: string; options: MenuOption<string>[]; onChange: (value: string) => void }

const PLAIN_LEVELS: Record<string, string> = { easy: 'Easy', normal: 'Medium', medium: 'Medium', hard: 'Hard' }
const PLAIN_WORDS = /\b(easy|normal|medium|hard)\b/i

// A level as it's read: the plain one first (Easy, Medium or Hard, by its saved value: easy, normal or medium, hard),
// and the game's own name for it where that says something more ("Rattler"; not CardTastic's "CPU, Medium"). A level
// with no plain one is its name.
export function levelNames(option: MenuOption<string>): { plain: string; name?: string } {
  const plain = PLAIN_LEVELS[option.value.toLowerCase()]
  if (!plain) return { plain: option.label }
  return PLAIN_WORDS.test(option.label) ? { plain } : { plain, name: option.label }
}

// The fewest and the most CPUs there can be with this many people: at least one for one person in a game without
// a solo mode, up to the seats left where the game takes more than seat 2's (riders), and otherwise seat 2's one.
export function cpuRange(choices: readonly SeatTwo[], riders: number, people: number): [number, number] {
  if (!choices.includes('cpu')) return [0, 0]
  if (people === 1) return [choices.includes('nobody') ? 0 : 1, riders > 2 ? riders - 1 : 1]
  return [0, riders > 2 ? riders - people : 0]
}

export const cpusLabel = (count: number) => (count === 0 ? 'None' : `${count} CPU${count === 1 ? '' : 's'}`)

const peopleLabel = (count: number) => `${count} ${count === 1 ? 'person' : 'people'}`

// What the button says: the people, and the CPUs playing with them ("1 + 1 CPU", "2 + 2 CPUs", "3").
export const playersLabel = (people: number, cpus: number) => (cpus > 0 ? `${people} + ${cpusLabel(cpus)}` : String(people))

// Whether there's a Players button at all: a game more than one person can play, or one whose CPUs can be counted
// or set harder or easier.
export function hasPlayersButton(mostPeople: number, choices: readonly SeatTwo[], riders: number, people: number, levels: number): boolean {
  if (mostPeople > 1) return true
  const [least, most] = cpuRange(choices, riders, people)
  return most > 0 && (least !== most || levels > 0)
}

// A game's CPUs, as the button counts and sets them: seat 2's choices (GameDefinition.seatTwo), the most riders a
// round with CPUs takes (useSeating), the CPUs playing, the game's levels.
export interface PlayersCpus {
  choices: readonly SeatTwo[]
  riders: number
  count: number
  difficulty?: CpuDifficulty
  onChange: (count: number) => void
}

export interface PlayersButtonProps {
  host: PopoverHost
  // The people playing, the most the game takes, and the most this screen does (the rest faded, `note` saying why).
  people: number
  mostPeople: number
  fitPeople?: number
  note?: string
  // A new count of people. The menu stays open.
  onPeopleChange: (count: number) => void
  // Left out in a game with no CPU.
  cpus?: PlayersCpus
  // The chip's ring, the menu's border and a pick's fill: the theme's tertiary, as the options' accents. The glyph is
  // in the text color, as a dial's is (Jay, 2026-12-12: "Yes, match them"): only the ring carries color.
  color: string
  dark: boolean
  // The seat ring's empty seats, the options' dials' unlit track (the loadout's muted foreground). Defaults to half
  // the text.
  mutedColor?: string
  // The seat buttons' own (a pill on the surface over a pack's backdrop), and where its menu opens.
  triggerStyle?: StyleProp<ViewStyle>
  align?: 'left' | 'right' | 'center'
  // Drawn beside the options' dials at their size (the two-seat page: Jay, 2026-12-12, "Yes, match them"): the chip
  // hud's DIAL_SIZE, its glyph DIAL_ICON_SIZE and the seat ring on the dials' arc line in their widths, the pill
  // growing to hold it. Without it, the pill's 32pt chip, the seat pills' height on the table.
  dial?: boolean
}

export function PlayersButton({ host, people, mostPeople, fitPeople = mostPeople, note, onPeopleChange, cpus, color, dark, mutedColor = dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)', triggerStyle, align, dial = false }: PlayersButtonProps) {
  // On the pack's own dial (SeatRing), the glyph is the color its options' icons are.
  const iconColor = useDialFace()?.iconColor
  const choices = cpus?.choices ?? []
  const riders = cpus?.riders ?? 0
  const levels = cpus?.difficulty?.options ?? []
  if (!hasPlayersButton(mostPeople, choices, riders, people, levels.length)) return null
  const counts = (count: number) => {
    const [least, most] = cpuRange(choices, riders, count)
    return Array.from({ length: most - least + 1 }, (_, index) => least + index)
  }
  const everyPeople = Array.from({ length: mostPeople }, (_, index) => index + 1)
  const sizingLabels = everyPeople.flatMap((count) => counts(count).map((cpuCount) => ({ label: playersLabel(count, cpuCount) })))
  const cpuCounts = counts(people)
  const cpuCount = cpus?.count ?? 0
  const rows = [
    ...(mostPeople > 1
      ? [
          {
            heading: 'People',
            options: everyPeople.map((count) => ({ value: String(count), label: String(count), accessibilityLabel: peopleLabel(count), disabled: count > fitPeople })),
            value: String(people),
            note: fitPeople < mostPeople ? note : undefined,
            onChange: (value: string) => {
              if (Number(value) !== people) onPeopleChange(Number(value))
            }
          }
        ]
      : []),
    ...(cpus && cpuCounts.length > 1 ? [{ heading: 'CPUs', options: cpuCounts.map((count) => ({ value: String(count), label: count === 0 ? 'None' : String(count), accessibilityLabel: cpusLabel(count) })), value: String(cpuCount), onChange: (value: string) => cpus.onChange(Number(value)) }] : [])
  ]
  const named = levels.map((option) => ({ option, ...levelNames(option) }))
  const difficulty = cpus?.difficulty
  const section = difficulty && named.length > 0 && cpuCounts[cpuCounts.length - 1]! > 0 ? { heading: 'Level', options: named.map(({ option, plain, name }) => ({ value: option.value, label: plain, detail: name, icon: option.icon ?? LEVEL_ICON })), value: difficulty.value, onChange: difficulty.onChange, disabled: cpuCount === 0 } : undefined
  // With CPUs playing, the chip's glyph is their level's own icon, and a screen reader hears the level after the count;
  // with none, or a level with no icon, the people glyph. The ring counts every seat the game takes: its most people,
  // or the most people and CPUs together (Snake's four), whoever sits in them.
  const level = cpuCount > 0 && difficulty ? named.find(({ option }) => option.value === difficulty.value) : undefined
  const seats = Math.max(mostPeople, ...everyPeople.map((count) => count + cpuRange(choices, riders, count)[1]))
  const chipSize = dial ? DIAL_SIZE : CHIP_SIZE
  const ring = <SeatRing filled={people + cpuCount} seats={seats} size={chipSize} color={color} mutedColor={mutedColor} dial={dial} />
  // The ring as far from PLAYERS as hud's dial rows set a dial's gauge from its label (Jay, 2026-12-12: "the padding here
  // is not the same"): DIAL_LABEL_GAP from the dial's box, less how far its gauge reaches past it, plus how far this
  // ring reaches past the chip. Beside the dials, exactly DIAL_LABEL_GAP; on the table's chip, whose ring hugs it, less.
  const chipGap = DIAL_LABEL_GAP - seatRingReach(DIAL_SIZE, true) + seatRingReach(chipSize, dial)
  return <SegmentedPicker id={PLAYERS_BUTTON_ID} host={host} caption='Players' label={playersLabel(people, cpuCount)} sizingLabels={sizingLabels} icon={level?.option.icon ?? PLAYERS_ICON} chipSize={dial ? DIAL_SIZE : undefined} iconSize={dial ? DIAL_ICON_SIZE : undefined} iconColor={iconColor} chipGap={chipGap} color={color} dark={dark} triggerStyle={triggerStyle} align={align} segments={rows} section={section} relayoutKey={people} ring={ring} accessibilityDetail={level?.plain} />
}
