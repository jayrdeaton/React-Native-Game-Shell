import { defaultColors, getOklch } from '@rific/auto-paper'

import { DEFAULT_PARTY_SEAT_COLORS } from './redux/seatColorsSlice'
import type { PackDefinition, PackGameDefinition } from './types'

// The CPUs' colors in a pack whose rounds can have more than one (GameDefinition.partyCpus): worked out from
// the people's, so there's nobody to pick them and no Color row to pick them in (Jay, 2026-12-01).

// How far apart two colors look, from 0 (the same) up to about 1 (black and white): the straight line between
// them in OKLab, where equal steps look equal. A color it can't read is far from everything.
export function colorDistance(a: string, b: string): number {
  const first = getOklch(a)
  const second = getOklch(b)
  if (!first || !second) return Infinity
  const turn = ((first.h - second.h) * Math.PI) / 180
  return Math.sqrt(Math.max(0, (first.l - second.l) ** 2 + first.c ** 2 + second.c ** 2 - 2 * first.c * second.c * Math.cos(turn)))
}

// Nearer than this, two riders read as the same color on a board: Red and Coral are 0.05 apart, Emerald and
// Lime 0.09, Red and Amber 0.18, Blue and Red 0.36.
export const CPU_COLOR_GAP = 0.15
// A swatch grayer than this (Brown, Taupe, Blue Grey) is never a CPU's: the boards' walls are gray.
const MIN_CHROMA = 0.08

// The colors of the CPUs after these people, up to seat 4, in seat order. `defaults` is every seat's own. A CPU
// keeps its seat's, so the red one is the same CPU from round to round, unless that's too near a person's: then
// it takes the first of the others that's clear of everyone, or whichever swatch is furthest from them. It's
// always worked out for every seat that's left, so a CPU's color doesn't change as others are added after it.
export function cpuSeatColors(people: readonly string[], defaults: readonly string[]): string[] {
  const clearOf = (others: readonly string[]) => (color: string) => others.every((other) => colorDistance(color, other) >= CPU_COLOR_GAP)
  const taken = [...people]
  const colors = defaults.slice(people.length).map((own) => {
    if (!clearOf(taken)(own)) return undefined
    taken.push(own)
    return own
  })
  return colors.map((own) => {
    if (own) return own
    const color = defaults.find(clearOf(taken)) ?? furthestSwatch(taken)
    taken.push(color)
    return color
  })
}

function furthestSwatch(from: readonly string[]): string {
  const clearance = (color: string) => Math.min(...from.map((other) => colorDistance(color, other)))
  return defaultColors
    .map(({ value }) => value)
    .filter((value) => (getOklch(value)?.c ?? 0) >= MIN_CHROMA)
    .reduce((best, value) => (clearance(value) > clearance(best) ? value : best))
}

// Whether a pack's CPUs' colors are worked out. One answer for the whole pack, as a seat's color is: the theme
// is made of seat 2's, on Home as in every game.
export function hasCpuColors(games: readonly Pick<PackGameDefinition, 'partyCpus'>[]): boolean {
  return games.some(({ partyCpus }) => partyCpus)
}

// Every seat's own color, in seat order.
export function seatDefaults({ seatColors, partySeatColors = DEFAULT_PARTY_SEAT_COLORS }: Pick<PackDefinition, 'seatColors' | 'partySeatColors'>): string[] {
  return [seatColors[1], seatColors[2], partySeatColors[3], partySeatColors[4]]
}

// The color of the CPU in seat 2, or undefined in a pack whose CPU has one to pick (seatColors' lastCpuColor).
export function secondSeatCpuColor(pack: Pick<PackDefinition, 'games' | 'seatColors' | 'partySeatColors'>, p1Color: string): string | undefined {
  return hasCpuColors(pack.games) ? cpuSeatColors([p1Color], seatDefaults(pack))[0] : undefined
}
