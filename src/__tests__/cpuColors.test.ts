import { defaultColors } from '@rific/auto-paper'

import { clearSecondSeatColor, colorDistance, CPU_COLOR_GAP, cpuSeatColors, hasCpuColors, laterSeatDefaults, seatDefaults, secondSeatCpuColor } from '../cpuColors'

const SWATCHES = defaultColors.map(({ value }) => value)
const swatch = (name: string) => defaultColors.find(({ label }) => label === name)!.value
const [BLUE, RED, EMERALD, YELLOW] = ['Blue', 'Red', 'Emerald', 'Yellow'].map(swatch)
const DEFAULTS = [BLUE, RED, EMERALD, YELLOW]
const cpus = (...people: string[]) => cpuSeatColors(people.map(swatch), DEFAULTS)

// How near the nearest CPU is to anyone else.
function nearest(people: string[]): number {
  const colors = [...people, ...cpuSeatColors(people, DEFAULTS)]
  return Math.min(...colors.flatMap((color, seat) => (seat < people.length ? [] : colors.filter((_, other) => other !== seat).map((other) => colorDistance(color, other)))))
}

describe('colorDistance', () => {
  it('is 0 for one color however it is written, and bigger the less alike two look', () => {
    expect(colorDistance(RED, RED.toUpperCase())).toBe(0)
    expect(colorDistance('#000000', '#ffffff')).toBeCloseTo(1, 2)
    expect(colorDistance(RED, swatch('Coral'))).toBeLessThan(0.06)
    expect(colorDistance(EMERALD, swatch('Lime'))).toBeLessThan(0.1)
    expect(colorDistance(RED, BLUE)).toBeGreaterThan(0.3)
    expect(colorDistance(RED, BLUE)).toBe(colorDistance(BLUE, RED))
  })

  it("is far for a color it can't read", () => {
    expect(colorDistance('paint', RED)).toBe(Infinity)
  })
})

describe('cpuSeatColors', () => {
  it("is each seat's own color, up to seat 4, where nobody is near it", () => {
    expect(cpus('Blue')).toEqual([RED, EMERALD, YELLOW])
    expect(cpus('Violet')).toEqual([RED, EMERALD, YELLOW])
    expect(cpus('Blue', 'Red')).toEqual([EMERALD, YELLOW])
    expect(cpus('Blue', 'Red', 'Emerald')).toEqual([YELLOW])
    expect(cpus('Blue', 'Red', 'Emerald', 'Yellow')).toEqual([])
  })

  it('moves a CPU off a color like a person has, not only the same one, and leaves the rest alone', () => {
    expect(cpus('Red')).toEqual([BLUE, EMERALD, YELLOW])
    expect(cpus('Coral')).toEqual([BLUE, EMERALD, YELLOW])
    expect(cpus('Rose')).toEqual([BLUE, EMERALD, YELLOW])
    expect(cpus('Lime')).toEqual([RED, BLUE, YELLOW])
    expect(cpus('Amber')).toEqual([RED, EMERALD, BLUE])
    expect(cpus('Blue', 'Emerald')).toEqual([RED, YELLOW])
  })

  it('keeps every CPU apart from everyone, whatever one, two or three people pick', () => {
    let closest = Infinity
    for (const first of SWATCHES) {
      closest = Math.min(closest, nearest([first]))
      for (const second of SWATCHES) {
        closest = Math.min(closest, nearest([first, second]))
        for (const third of SWATCHES) closest = Math.min(closest, nearest([first, second, third]))
      }
    }
    expect(closest).toBeGreaterThanOrEqual(CPU_COLOR_GAP)
  })
})

describe("a pack's CPUs", () => {
  const pack = (partyCpus?: boolean) => ({ games: [{ partyCpus }], seatColors: { 1: BLUE, 2: RED } }) as unknown as Parameters<typeof secondSeatCpuColor>[0]

  it('have worked-out colors where its rounds can have more than one', () => {
    expect(hasCpuColors(pack(true).games)).toBe(true)
    expect(secondSeatCpuColor(pack(true), swatch('Coral'))).toBe(BLUE)
  })

  it('have one to pick anywhere else', () => {
    expect(hasCpuColors(pack().games)).toBe(false)
    expect(secondSeatCpuColor(pack(), swatch('Coral'))).toBeUndefined()
  })
})

// Two blues against a CPU, an orange player's red second color (Jay, 2026-12-18).
describe('a seat 2 nobody sits in', () => {
  const pack = { seatColors: { 1: BLUE, 2: RED } }

  it('keeps its own color while it is clear of seat 1', () => {
    expect(clearSecondSeatColor(pack, swatch('Emerald'), RED)).toBe(RED)
    expect(clearSecondSeatColor(pack, swatch('Amber'), RED)).toBe(RED)
  })

  it("moves to the seat color furthest from one too near seat 1's", () => {
    expect(clearSecondSeatColor(pack, swatch('Orange'), RED)).toBe(BLUE)
    expect(clearSecondSeatColor(pack, swatch('Sky'), BLUE)).not.toBe(BLUE)
    for (const color of SWATCHES) expect(colorDistance(clearSecondSeatColor(pack, color, color), color)).toBeGreaterThanOrEqual(CPU_COLOR_GAP)
  })
})

describe('seats 5 to 8 (pass and play)', () => {
  // The grays (Brown, Taupe, Blue Grey) are nobody's, as they're no CPU's.
  const COLORFUL = SWATCHES.filter((value) => !['Brown', 'Taupe', 'Blue Grey'].includes(defaultColors.find((color) => color.value === value)!.label))

  it('start on colors worked out from the first four, each as far from every seat before it as any colorful swatch is', () => {
    const later = laterSeatDefaults(DEFAULTS)
    expect(later).toHaveLength(4)
    const all = [...DEFAULTS, ...later]
    expect(new Set(all).size).toBe(8)
    const clearance = (color: string, seats: string[]) => Math.min(...seats.map((other) => colorDistance(color, other)))
    for (let seat = 4; seat < all.length; seat++) {
      const before = all.slice(0, seat)
      expect(clearance(all[seat], before)).toBe(Math.max(...COLORFUL.map((value) => clearance(value, before))))
    }
  })

  it("follow the pack's own colors, never anyone's in the seats, and come out the same every time", () => {
    const pack = { seatColors: { 1: BLUE, 2: RED }, partySeatColors: { 3: EMERALD, 4: YELLOW } }
    expect(seatDefaults(pack)).toEqual([...DEFAULTS, ...laterSeatDefaults(DEFAULTS)])
    expect(laterSeatDefaults([...DEFAULTS])).toBe(laterSeatDefaults(DEFAULTS))
    expect(laterSeatDefaults([swatch('Violet'), RED, EMERALD, YELLOW])).not.toEqual(laterSeatDefaults(DEFAULTS))
  })

  it("change no CPU's color, since a CPU only ever sits up to seat 4", () => {
    const pack = { seatColors: { 1: BLUE, 2: RED }, partySeatColors: { 3: EMERALD, 4: YELLOW } }
    expect(cpuSeatColors([swatch('Coral')], seatDefaults(pack))).toEqual(cpus('Coral'))
    expect(cpuSeatColors([BLUE], seatDefaults(pack))).toEqual([RED, EMERALD, YELLOW])
  })
})
