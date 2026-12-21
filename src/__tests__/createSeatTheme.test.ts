import { type ColorHarmony, defaultColors, getTriadicPalette } from '@rific/auto-paper'

import { createSeatTheme } from '../seatTheme'
import type { PackDefinition } from '../types'

const swatch = (name: string) => defaultColors.find(({ label }) => label === name)!.value
const GRAYS = ['Brown', 'Taupe', 'Blue Grey'].map(swatch)
const COLORFUL = defaultColors.map(({ value }) => value).filter((value) => !GRAYS.includes(value))
// Seat 2's color, which is nobody's in a pack played by one person.
const SEAT_TWO = '#f44336'

// AtlasTastic's and KeyTastic's defaults, on another harmony too, so neither is written into the helper.
const PACKS: [string, ColorHarmony][] = [
  ['#2196f3', 'split-complementary'],
  ['#4caf50', 'split-complementary'],
  ['#4caf50', 'triadic']
]

describe.each(PACKS)('createSeatTheme from %s, %s', (color, harmony) => {
  const seatTheme = createSeatTheme({ color, harmony })

  it("hands auto-paper a player's own color with the pack's harmony, the default's among them", () => {
    expect(COLORFUL).toContain(color)
    for (const seed of COLORFUL) expect(seatTheme({ 1: seed, 2: SEAT_TWO })).toEqual({ color: seed, harmony })
  })

  it("keeps a gray player's color and gives it the default color's partners", () => {
    const { secondary, tertiary } = getTriadicPalette(color, harmony)
    for (const gray of GRAYS) expect(seatTheme({ 1: gray, 2: SEAT_TWO })).toEqual({ color: { primary: gray, secondary, tertiary }, harmony })
  })
})

describe('createSeatTheme', () => {
  const seatTheme = createSeatTheme({ color: '#4caf50', harmony: 'split-complementary' })

  it("takes nothing from seat 2's color", () => {
    for (const seed of ['#ff9800', swatch('Taupe')]) expect(seatTheme({ 1: seed, 2: '#000000' })).toEqual(seatTheme({ 1: seed, 2: '#ffffff' }))
  })

  it("hands on a color it can't read", () => {
    expect(seatTheme({ 1: 'paint', 2: SEAT_TWO }).color).toBe('paint')
  })

  it('is a PackDefinition.seatTheme, the same in light and dark', () => {
    const packs: NonNullable<PackDefinition['seatTheme']> = seatTheme
    expect(packs({ 1: '#ff9800', 2: SEAT_TWO }, true)).toEqual(packs({ 1: '#ff9800', 2: SEAT_TWO }, false))
  })
})
