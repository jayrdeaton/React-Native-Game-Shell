import { DIAL_ARC_GAP, DIAL_DASH_GAP, DIAL_LIT_WIDTH, DIAL_UNLIT_OPACITY, DIAL_UNLIT_WIDTH, DialFaceLayer, useDialFace } from '@tastic/hud/chrome'
import { StyleSheet } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'

// The ring around the Players button's glyph, showing how full the game is (Jay, 2026-12-12: "Yes, switch to that",
// then "Yes, do it"): one segment per seat, all the same length and gap, in fixed places from 12 o'clock clockwise.
// Every seated player's segment, person or CPU, is solid in the button's color, filling from the first; the rest are a
// faint thin track. A new count only fills or empties segments: none moves or changes length. The button's text says
// how many are people and how many CPUs, and its glyph the CPUs' level, so the ring doesn't tell them apart: Snake's
// "1 + 2 CPUs" is three solid and one faint, like "3". Drawn in react-native-svg, which every pack has (hud's own
// dials are Skia, which the shell can't import), centered on the button's chip (@tastic/profile's ring slot), taking
// no room. On the pill's 32pt chip (the table's) it's a thin ring on the chip's edge; beside the options' dials (the
// two-seat page, `dial`) it's on their arcs' line in their widths (Jay, 2026-12-12: "Yes, match them"), from hud, and
// spaced as they space their dashes, with round ends, in a box as big as theirs (Jay, the same day: "The segments arent
// rounded either"). In a pack with a dial of its own (PackDefinition.dialFace) it's that dial, a mark per seat.
const FILLED_WIDTH = 3
const EMPTY_WIDTH = 1.5
// The space seen between two seated segments on the chip's ring; along the center line it's that and the round ends'
// reach into it, half the stroke's width from each.
const GAP = 3.5
// The empty seats' track, at the opacity hud's dials give their unlit dashes.
const EMPTY_OPACITY = DIAL_UNLIT_OPACITY

// A point `deg` degrees clockwise from 12 o'clock on a circle of `radius` around (`c`, `c`).
const point = (c: number, radius: number, deg: number) => {
  const rad = (deg * Math.PI) / 180
  return `${c + radius * Math.sin(rad)} ${c - radius * Math.cos(rad)}`
}

export interface SeatRingProps {
  // The seats taken: people and CPUs together.
  filled: number
  // Every seat the game takes: its most people, or a CPU game's most people and CPUs together.
  seats: number
  // The chip's size: the ring sits on its edge, where the plain ring was, or with `dial` on a dial's arc line.
  size: number
  color: string
  mutedColor: string
  // Drawn as hud's dials draw their arcs, for a chip at their size: just outside it (DIAL_ARC_GAP), a seat's segment
  // in a lit dash's width and an empty seat's in an unlit one's.
  dial?: boolean
}

// The ring's center line, and its strokes' widths: the plain ring's, or a dial's.
const ringRadius = (size: number, dial: boolean) => (dial ? size / 2 + DIAL_ARC_GAP : size / 2 - 1)
const ringWidths = (dial: boolean) => (dial ? [DIAL_LIT_WIDTH, DIAL_UNLIT_WIDTH] : [FILLED_WIDTH, EMPTY_WIDTH])

// How far past a chip of this size its ring is drawn: a seated segment's outer edge. At a dial's size it's a dial's
// gauge's (DIAL_ARC_GAP and half a lit dash), so the Players button can sit its text as far from the ring as hud's
// dial rows sit theirs from the gauge.
export function seatRingReach(size: number, dial: boolean): number {
  return ringRadius(size, dial) + ringWidths(dial)[0] / 2 - size / 2
}

export function SeatRing({ filled, seats, size, color, mutedColor, dial = false }: SeatRingProps) {
  const face = useDialFace()
  const count = Math.max(seats, filled, 1)
  if (face) return <DialFaceLayer segments={count} litIndices={Array.from({ length: filled }, (_, index) => index)} size={size} accentColor={color} mutedColor={mutedColor} />
  const radius = ringRadius(size, dial)
  const [filledWidth, emptyWidth] = ringWidths(dial)
  // A box 2pt past the chip on every side (PickerMenu's ring slot), or the ring's own size where it's bigger (a dial's,
  // 55 across as the gauge's canvas), centered on the chip either way: a drawing bigger than the slot spills past it
  // evenly.
  const box = Math.max(size + 4, 2 * radius + filledWidth)
  const c = box / 2
  const slot = 360 / count
  // The space between two segments along the center line, as an angle: a dial's dashes' (DIAL_DASH_GAP), or the
  // chip's GAP seen between two seated ones.
  const gap = count > 1 ? ((dial ? DIAL_DASH_GAP : GAP + filledWidth) * 180) / (Math.PI * radius) : 0
  const stroke = (taken: boolean) => (taken ? { stroke: color, strokeWidth: filledWidth } : { stroke: mutedColor, strokeOpacity: EMPTY_OPACITY, strokeWidth: emptyWidth })
  return (
    // Never shrunk to fit its slot: on the web a bare <svg> takes CSS's flex-shrink 1, and squashed it drew off center.
    <Svg width={box} height={box} style={styles.svg} testID='seat-ring'>
      {count === 1 ? (
        <Circle cx={c} cy={c} r={radius} fill='none' {...stroke(filled > 0)} />
      ) : (
        Array.from({ length: count }, (_, index) => {
          // Each seat's slot is fixed; the gap is split either side of its edges, so the first starts just past 12.
          const from = index * slot + gap / 2
          const to = (index + 1) * slot - gap / 2
          const taken = index < filled
          return <Path key={index} testID={taken ? 'seat-ring-taken' : 'seat-ring-empty'} d={`M ${point(c, radius, from)} A ${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${point(c, radius, to)}`} fill='none' strokeLinecap='round' {...stroke(taken)} />
        })
      )}
    </Svg>
  )
}

const styles = StyleSheet.create({
  svg: { flexShrink: 0 }
})
