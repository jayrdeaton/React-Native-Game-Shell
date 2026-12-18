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
// The seats a CPU can sit in end at 4 (CpuSeat).
const MOST_CPU_SEATS = 4
// A swatch grayer than this (Brown, Taupe, Blue Grey) is never a CPU's: the boards' walls are gray.
const MIN_CHROMA = 0.08

// The colors of the CPUs after these people, in seat order (a CPU only ever sits up to seat 4). `defaults` is every seat's own. A CPU
// keeps its seat's, so the red one is the same CPU from round to round, unless that's too near a person's: then
// it takes the first of the others that's clear of everyone, or whichever swatch is furthest from them. It's
// always worked out for every seat that's left, so a CPU's color doesn't change as others are added after it.
export function cpuSeatColors(people: readonly string[], defaults: readonly string[]): string[] {
  const clearOf = (others: readonly string[]) => (color: string) => others.every((other) => colorDistance(color, other) >= CPU_COLOR_GAP)
  const taken = [...people]
  // Only the seats a CPU can have, so seats 5 to 8 (pass and play's, people only) change none of their colors.
  const cpuSeats = defaults.slice(0, MOST_CPU_SEATS)
  const colors = cpuSeats.slice(people.length).map((own) => {
    if (!clearOf(taken)(own)) return undefined
    taken.push(own)
    return own
  })
  return colors.map((own) => {
    if (own) return own
    const color = cpuSeats.find(clearOf(taken)) ?? furthestSwatch(taken)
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

// Every seat's own color, in seat order: the pack's for seats 1 to 4, then seats 5 to 8's, which a pass and play
// game seats (GameDefinition.passAndPlay), worked out from those (laterSeatDefaults).
export function seatDefaults({ seatColors, partySeatColors = DEFAULT_PARTY_SEAT_COLORS }: Pick<PackDefinition, 'seatColors' | 'partySeatColors'>): string[] {
  const first = [seatColors[1], seatColors[2], partySeatColors[3], partySeatColors[4]]
  return [...first, ...laterSeatDefaults(first)]
}

// How many seats there are past the first four.
const LATER_SEATS = 4
const laterSeatCache = new Map<string, string[]>()

// Seats 5 to 8's own colors: each the swatch furthest from every seat's before it (not a gray, as for a CPU), so
// the eight read as eight on a board. Eight from the 17 colorful swatches can't all keep CPU_COLOR_GAP apart: with
// blue, red, green and yellow before them they're Magenta, Deep Purple, Amber and Cyan, Cyan 0.13 from Blue. From the pack's own colors for seats 1 to 4, never from whoever sits in them, so a seat's color
// doesn't move as people come and go. Worked out once per pack.
export function laterSeatDefaults(first: readonly string[]): string[] {
  const key = first.join()
  const cached = laterSeatCache.get(key)
  if (cached) return cached
  const taken = [...first]
  for (let seat = 0; seat < LATER_SEATS; seat++) taken.push(furthestSwatch(taken))
  const later = taken.slice(first.length)
  laterSeatCache.set(key, later)
  return later
}

// The color of the CPU in seat 2, or undefined in a pack whose CPU has one to pick (seatColors' lastCpuColor).
// Seat 2's color when nobody sits there to pick it (the CPU, or nobody in a game played alone): its own, unless
// that's too near seat 1's, which made two blues against DuelTastic's and PuckTastic's CPU and an orange player's red
// second color in AtlasTastic (Jay, 2026-12-18). Then it's the pack's seat color furthest from seat 1's, or the
// swatch furthest from it when no seat color is clear. Worked out, never saved, so the seat's own comes back once
// seat 1 moves off it.
export function clearSecondSeatColor(pack: Pick<PackDefinition, 'seatColors' | 'partySeatColors'>, p1Color: string, own: string): string {
  if (colorDistance(own, p1Color) >= CPU_COLOR_GAP) return own
  const furthest = seatDefaults(pack)
    .slice(0, MOST_CPU_SEATS)
    .reduce((best, color) => (colorDistance(color, p1Color) > colorDistance(best, p1Color) ? color : best))
  return colorDistance(furthest, p1Color) >= CPU_COLOR_GAP ? furthest : furthestSwatch([p1Color])
}

export function secondSeatCpuColor(pack: Pick<PackDefinition, 'games' | 'seatColors' | 'partySeatColors'>, p1Color: string): string | undefined {
  return hasCpuColors(pack.games) ? cpuSeatColors([p1Color], seatDefaults(pack))[0] : undefined
}
