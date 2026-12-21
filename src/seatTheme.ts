import { type ColorHarmony, getTriadicPalette, isGrayColor, type ThemeSettings } from '@rific/auto-paper'

import type { Seat } from './types'

export type SeatThemeOptions = {
  // Seat 1's own color, the pack's (PackDefinition.seatColors[1]): whose second and third a gray player gets.
  color: string
  // How auto-paper works out the second and third colors from the player's.
  harmony: ColorHarmony
}

// A PackDefinition.seatTheme from the player's color alone, for a pack played by one person: nobody sits in seat 2 to
// own a color, so auto-paper works out the second and third from seat 1's (Jay, 2026-12-18, of AtlasTastic: "I thought
// the three colors would come from auto-paper"). A gray has no hue to work them out from, so a gray player keeps their
// color and gets the default color's (getTriadicPalette's grayFallback). AtlasTastic's src/theme.ts, and KeyTastic's
// copy of it, until 2026-12-21.
//
// It takes the seats' colors alone, not seatTheme's `dark` too, so a pack's tests can call it with just those.
export function createSeatTheme({ color, harmony }: SeatThemeOptions): (colors: Record<Seat, string>) => Pick<ThemeSettings, 'color' | 'harmony'> {
  return ({ 1: seed }) => ({ color: isGrayColor(seed) ? getTriadicPalette(seed, harmony, color) : seed, harmony })
}
