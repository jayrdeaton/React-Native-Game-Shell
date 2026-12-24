import { DIAL_ARC_GAP, DIAL_DASH_GAP, DIAL_LIT_WIDTH, DIAL_SIZE, DIAL_UNLIT_WIDTH, type DialFaceProps, DialFaceProvider } from '@tastic/hud/chrome'
import { render } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'

import { SeatRing, seatRingReach } from '../components/SeatRing'

// The marks it draws, by their props.
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: jest.fn(({ children }: { children?: unknown }) => children ?? null),
  Circle: jest.fn(() => null),
  Path: jest.fn(() => null)
}))
const mockSvg = Svg as unknown as jest.Mock
const mockCircle = Circle as unknown as jest.Mock
const mockPath = Path as unknown as jest.Mock
type Mark = { d?: string; stroke: string; strokeOpacity?: number; strokeWidth: number; strokeLinecap?: string }

// Where a segment starts and ends, in degrees clockwise from 12 o'clock, around the 32pt chip's ring (center 18).
const ends = ({ d }: Mark) => {
  const [, x1, y1, , , , , , , x2, y2] = d!.split(' ').map(Number)
  const deg = (x: number, y: number) => ((Math.atan2(x! - 18, 18 - y!) * 180) / Math.PI + 360) % 360
  return [deg(x1!, y1!), deg(x2!, y2!)].map((value) => Math.round(value * 1000) / 1000)
}

// Jay, 2026-12-12: "Yes, do it". The ring only shows how full the game is.
describe('SeatRing', () => {
  const drawn = async (filled: number, seats: number) => {
    mockSvg.mockClear()
    mockCircle.mockClear()
    mockPath.mockClear()
    await render(<SeatRing filled={filled} seats={seats} size={32} color='#6750A4' mutedColor='#000000' />)
    return { svg: mockSvg.mock.calls[0]![0] as { width: number; height: number; style?: unknown }, circles: mockCircle.mock.calls.map(([props]) => props as Mark), paths: mockPath.mock.calls.map(([props]) => props as Mark) }
  }

  it('fills a segment per seat taken from the first, the rest a faint thin track', async () => {
    const { paths } = await drawn(3, 4)
    expect(paths.map(({ stroke, strokeOpacity }) => [stroke, strokeOpacity])).toEqual([
      ['#6750A4', undefined],
      ['#6750A4', undefined],
      ['#6750A4', undefined],
      ['#000000', 0.35]
    ])
    expect(paths[3]!.strokeWidth).toBeLessThan(paths[0]!.strokeWidth)
  })

  it('keeps every segment in its place whatever the count: a new count only fills or empties them', async () => {
    const places = async (filled: number) => (await drawn(filled, 4)).paths.map(ends)
    const one = await places(1)
    expect(await places(3)).toEqual(one)
    expect(await places(4)).toEqual(one)
    // All the same length and gap, the first just past 12 o'clock
    const lengths = one.map(([from, to]) => (to! - from! + 360) % 360)
    lengths.forEach((length) => expect(length).toBeCloseTo(lengths[0]!))
    const gaps = one.map(([, to], index) => (one[(index + 1) % one.length]![0]! - to! + 360) % 360)
    gaps.forEach((gap) => expect(gap).toBeCloseTo(gaps[0]!))
    expect(one[0]![0]).toBeCloseTo(gaps[0]! / 2)
    // Round ends, and 3.5pt seen between two seated segments: along the center line (radius 15) that and the two
    // ends' reach, half of the 3pt stroke each
    expect(new Set((await drawn(2, 4)).paths.map(({ strokeLinecap }) => strokeLinecap))).toEqual(new Set(['round']))
    expect((gaps[0]! * Math.PI * 15) / 180).toBeCloseTo(3.5 + 3)
  })

  it("counts a table's seats, and draws one seat as the whole ring", async () => {
    const table = await drawn(3, 8)
    expect(table.paths).toHaveLength(8)
    expect(table.paths.filter(({ strokeOpacity }) => strokeOpacity === undefined)).toHaveLength(3)
    const one = await drawn(1, 1)
    expect(one.paths).toHaveLength(0)
    expect(one.circles).toHaveLength(1)
  })

  // Jay, 2026-12-12: squashed by the web's flex-shrink, it sat 2pt low with its bottom cut off.
  it('is 2pt past the chip on every side and never shrinks to fit', async () => {
    const { svg } = await drawn(2, 4)
    expect([svg.width, svg.height]).toEqual([36, 36])
    expect(StyleSheet.flatten(svg.style as object)).toMatchObject({ flexShrink: 0 })
  })

  // Jay, 2026-12-12, "Yes, match them": beside the options' dials, at their size, on their arcs' line in their widths;
  // then "The segments arent rounded either": round ends, spaced as the dials' dashes, 55 across as their canvas
  it("draws on a dial's arc line in its arcs' widths, spaced as its dashes with round ends, centered on the dial's chip", async () => {
    mockSvg.mockClear()
    mockPath.mockClear()
    await render(<SeatRing filled={2} seats={4} size={DIAL_SIZE} dial color='#6750A4' mutedColor='#000000' />)
    const { width, height } = mockSvg.mock.calls[0]![0] as { width: number; height: number }
    // A box as big as the ring, its widest stroke included: the gauge's canvas, its diameter and a lit dash's width
    const radius = DIAL_SIZE / 2 + DIAL_ARC_GAP
    expect([width, height]).toEqual([2 * radius + DIAL_LIT_WIDTH, 2 * radius + DIAL_LIT_WIDTH])
    expect(width).toBe(55)
    const paths = mockPath.mock.calls.map(([props]) => props as Mark)
    expect(paths.map(({ strokeWidth }) => strokeWidth)).toEqual([DIAL_LIT_WIDTH, DIAL_LIT_WIDTH, DIAL_UNLIT_WIDTH, DIAL_UNLIT_WIDTH])
    expect(paths.map(({ strokeLinecap }) => strokeLinecap)).toEqual(['round', 'round', 'round', 'round'])
    const [, x, y] = paths[0]!.d!.split(' ').map(Number)
    expect(Math.hypot(x! - width / 2, y! - height / 2)).toBeCloseTo(radius)
    // Each dash its quarter of the circle less the dials' dash gap, along the center line
    const angle = (px: number, py: number) => (Math.atan2(px - width / 2, height / 2 - py) * 180) / Math.PI
    const [, x1, y1, , , , , , , x2, y2] = paths[0]!.d!.split(' ').map(Number)
    expect(((angle(x2!, y2!) - angle(x1!, y1!)) * Math.PI * radius) / 180).toBeCloseTo((2 * Math.PI * radius) / 4 - DIAL_DASH_GAP)
  })

  // PackDefinition.dialFace: TiltTastic's turned wooden dial (2026-12-23).
  it("is the pack's own dial where it has one, a mark per seat with the taken ones lit", async () => {
    const Face = jest.fn((_props: DialFaceProps) => null)
    mockSvg.mockClear()
    await render(
      <DialFaceProvider face={{ Face }}>
        <SeatRing filled={2} seats={4} size={DIAL_SIZE} dial color='#6750A4' mutedColor='#000000' />
      </DialFaceProvider>
    )
    expect(Face.mock.lastCall![0]).toEqual({ segments: 4, litIndices: [0, 1], size: DIAL_SIZE, accentColor: '#6750A4', mutedColor: '#000000' })
    expect(mockSvg).not.toHaveBeenCalled()
  })

  it("reaches as far past a dial's chip as the dials' gauge, and just past the table's chip", () => {
    expect(seatRingReach(DIAL_SIZE, true)).toBe(DIAL_ARC_GAP + DIAL_LIT_WIDTH / 2)
    expect(seatRingReach(32, false)).toBe(0.5)
  })
})
