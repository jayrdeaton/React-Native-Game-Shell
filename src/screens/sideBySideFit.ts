import { SIDE_BY_SIDE_GAP } from '@tastic/split-screen'

// 2 Player side by side: how far in from the window's edges the halves sit, and how far apart. The halves are
// split-screen's SIDE_BY_SIDE_GAP apart where the window has room, and come no closer than SIDE_BY_SIDE_LEAST_GAP.
// They sit inside the loadout's own padding while they fit there, and come out to SIDE_BY_SIDE_EDGE where they
// don't (Jay, 2026-12-11: under about 466pt wide player 1's seat button ran off the window's left edge).
export const SIDE_BY_SIDE_EDGE = 4
export const SIDE_BY_SIDE_LEAST_GAP = 24

export interface SideBySideFit {
  // How far in from each of the window's edges the halves sit.
  edge: number
  // Between the halves.
  gap: number
  // Whether even the least gap at the narrow edge leaves player 1's seat button too little room, so its label
  // has to be cut short.
  squeezed: boolean
}

// Player 2's half and player 1's seat button at its full width (measured), and the loadout's padding: where the
// halves go. Each gap is a point short of what's left, so a half measured in fractions of a point still fits what
// it's given.
export function fitSideBySide(windowWidth: number, padding: number, p2Width: number, seatWidth: number): SideBySideFit {
  for (const edge of [padding, SIDE_BY_SIDE_EDGE]) {
    const left = Math.floor(windowWidth - 2 * edge - p2Width - seatWidth) - 1
    if (left >= SIDE_BY_SIDE_LEAST_GAP) return { edge, gap: Math.min(SIDE_BY_SIDE_GAP, left), squeezed: false }
  }
  return { edge: SIDE_BY_SIDE_EDGE, gap: SIDE_BY_SIDE_LEAST_GAP, squeezed: true }
}
