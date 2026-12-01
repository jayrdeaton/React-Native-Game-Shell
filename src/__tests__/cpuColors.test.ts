import { defaultColors } from '@rific/auto-paper'

import { colorDistance, CPU_COLOR_GAP, cpuSeatColors, hasCpuColors, secondSeatCpuColor } from '../cpuColors'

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
