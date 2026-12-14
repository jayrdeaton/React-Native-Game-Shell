import type { TableSeat } from '../types'

export interface PressRect {
  x: number
  y: number
  width: number
  height: number
}

export interface PressLayout {
  // Face to face (2 Player in a tall window) or quarters (three or four people, any window): the far side above
  // the band, the near side below. Otherwise 2 Player side by side, one half each.
  faceToFace: boolean
  people: number
  // Side by side, player 1 on the right (split-screen's p1OnRight).
  p1OnRight: boolean
}

// Whose part of a shared loadout a press landed in, so it closes that player's menus and nobody else's (Jay,
// 2026-12-12: "each player should be able to have their menu open"): null for the band between them (the game's
// options and the Players button), whose own menus every press away closes. Face to face and in quarters the band
// runs the screen's width, so a press level with it is the band's; the far side's seats are 2 (or 4 on the left,
// with four people) and the near side's 1 (or 3 on the right, with three or four). Side by side the band sits over
// both halves, which split at the frame's middle. Window coordinates, as measureInWindow and a press's page
// position both give them.
export function seatAt(point: { x: number; y: number }, frame: PressRect, band: PressRect | null, layout: PressLayout): TableSeat | null {
  const left = point.x < frame.x + frame.width / 2
  if (!layout.faceToFace) {
    if (band && point.x >= band.x && point.x <= band.x + band.width && point.y >= band.y && point.y <= band.y + band.height) return null
    return left !== layout.p1OnRight ? 1 : 2
  }
  if (!band) return null
  if (point.y >= band.y && point.y <= band.y + band.height) return null
  const far = point.y < band.y
  if (layout.people <= 2) return far ? 2 : 1
  if (far) return layout.people === 4 && left ? 4 : 2
  return left ? 1 : 3
}
