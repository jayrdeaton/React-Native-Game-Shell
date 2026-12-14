import { SIDE_BY_SIDE_GAP } from '@tastic/split-screen'

import { fitSideBySide, SIDE_BY_SIDE_EDGE, SIDE_BY_SIDE_LEAST_GAP } from '../screens/sideBySideFit'

// Disc Hockey's seat buttons as measured on the web: both 139 wide.
const fit = (windowWidth: number) => fitSideBySide(windowWidth, 16, 139, 139)

describe('fitSideBySide', () => {
  it("keeps split-screen's gap inside the loadout's padding where the window has room", () => {
    expect(fit(1024)).toEqual({ edge: 16, gap: SIDE_BY_SIDE_GAP, squeezed: false })
    expect(fit(568)).toEqual({ edge: 16, gap: SIDE_BY_SIDE_GAP, squeezed: false })
  })

  // Jay, 2026-12-11: under about 466pt wide player 1's seat button ran off the window's left edge.
  it('brings the halves closer where the window is narrow', () => {
    // 400 less the padding and the two buttons: 90, a point short
    expect(fit(400)).toEqual({ edge: 16, gap: 89, squeezed: false })
  })

  it("comes out toward the window's edges before it squeezes", () => {
    // 9 apart at the padding, under the least; 4pt in from the edges it's 34, a point short
    expect(fit(320)).toEqual({ edge: SIDE_BY_SIDE_EDGE, gap: 33, squeezed: false })
  })

  it('squeezes the halves as close as they come only past that', () => {
    expect(fit(300)).toEqual({ edge: SIDE_BY_SIDE_EDGE, gap: SIDE_BY_SIDE_LEAST_GAP, squeezed: true })
  })

  it('leaves a half measured in fractions of a point the point it needs', () => {
    // 368 - 139.4 - 139.4 = 89.2: 88, so the halves still fit after rounding
    expect(fitSideBySide(400, 16, 139.4, 139.4).gap).toBe(88)
  })
})
