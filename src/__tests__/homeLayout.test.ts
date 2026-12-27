import { computeHomeLayout, computeHomeScale, HOME_GRID_GAP, HOME_LEFT_PANE_PICKER_GAP, HOME_LEFT_PANE_PICKER_HEIGHT, HOME_LIST_WIDTH, HOME_LIST_WIDTH_FRACTION, HOME_MAX_COLUMNS, HOME_MIN_TILE_WIDTH, HOME_SCALE_MAX, HOME_TILE_PADDING, HOME_TILE_TEXT_HEIGHT, HOME_TOP_BAND, HOME_WIDE_EDGE_PADDING, HOME_WIDE_GRID_PADDING, HOME_WIDE_PANE_GAP, HOME_WIDE_RIGHT_GUTTER, PREVIEW_ASPECT } from '../screens/homeLayout'

// Home's geometry for a pack with previews: the pane math is Solitaire's (its homeLayout.test.ts, the
// same numbers), and the hero gets a box to fit in rather than a scale.

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

// Everything on the two panes' row adds back up to the window's width, as long as the window is wide
// enough for the row's own fixed parts.
const rowWidth = (l: ReturnType<typeof computeHomeLayout>) => l.paddingLeft + l.leftPaneWidth + HOME_WIDE_PANE_GAP + l.rightPaneWidth + l.paddingRight

// The height the left pane gives the hero: the window, less its insets, the corner buttons' band,
// seat 1's button and the gap above it, and the pane's 16pt bottom padding.
const heroHeight = (height: number, insets: typeof NO_INSETS) => height - insets.top - insets.bottom - HOME_TOP_BAND - HOME_LEFT_PANE_PICKER_GAP - HOME_LEFT_PANE_PICKER_HEIGHT - 16

describe('computeHomeLayout, upright', () => {
  it('is the one column: no panes, no paddings, and the hero at its own size', () => {
    const insets = { top: 59, right: 0, bottom: 34, left: 0 }
    const layout = computeHomeLayout(402, 874, insets)
    expect(layout).toEqual({ isWide: false, windowWidth: 402, windowHeight: 874, insets, paddingLeft: 0, paddingRight: 0, leftPaneWidth: 0, rightPaneWidth: 0, columns: 1, gridWidth: 0, tileWidth: 0, previewWidth: 0, heroFit: undefined })
  })

  it('treats a square window as upright (wide needs width strictly greater than height)', () => {
    expect(computeHomeLayout(600, 600, NO_INSETS).isWide).toBe(false)
    expect(computeHomeLayout(601, 600, NO_INSETS).isWide).toBe(true)
  })
})

describe('computeHomeLayout, a phone held sideways (874x402)', () => {
  // +90: the island on the leading (left) side, the home indicator on the trailing one. usable = 874 -
  // 62 - 34 = 778; inner = 778 - 16 - 56 = 706; content 706, no slack; left round(0.38 * 706) = 268;
  // right 706 - 16 - 268 = 422; columns floor(434 / 152) = 2; tile floor(410 / 2) = 205; preview 185.
  const insets = { top: 0, right: 34, bottom: 0, left: 62 }

  it("hugs each side's own inset and splits the panes 268 / 422 into two 205pt columns", () => {
    const layout = computeHomeLayout(874, 402, insets)
    expect(layout.isWide).toBe(true)
    expect(layout.paddingLeft).toBe(62 + HOME_WIDE_EDGE_PADDING)
    expect(layout.paddingRight).toBe(34 + HOME_WIDE_RIGHT_GUTTER)
    expect(layout.leftPaneWidth).toBe(268)
    expect(layout.rightPaneWidth).toBe(422)
    expect(layout.columns).toBe(2)
    expect(layout.tileWidth).toBe(205)
    expect(layout.previewWidth).toBe(205 - 2 * HOME_TILE_PADDING)
    expect(rowWidth(layout)).toBe(874)
  })

  it('gives the hero the left pane, 16pt in from its sides, and the height under the corner buttons and over seat 1', () => {
    expect(computeHomeLayout(874, 402, insets).heroFit).toEqual({ width: 268 - 16, height: heroHeight(402, insets) })
    expect(heroHeight(402, insets)).toBe(274)
  })
})

describe('computeHomeLayout, across devices', () => {
  const cases = [
    { name: 'a small phone, 667x375', width: 667, height: 375, insets: NO_INSETS, paddingLeft: 16, paddingRight: 56, leftPaneWidth: 260, rightPaneWidth: 319, columns: 2, tileWidth: 153 },
    { name: 'an iPhone X-class phone, 812x375', width: 812, height: 375, insets: { top: 0, right: 44, bottom: 21, left: 44 }, paddingLeft: 60, paddingRight: 100, leftPaneWidth: 260, rightPaneWidth: 376, columns: 2, tileWidth: 182 },
    { name: 'an iPad, 1194x834', width: 1194, height: 834, insets: { top: 24, right: 0, bottom: 20, left: 0 }, paddingLeft: 27, paddingRight: 67, leftPaneWidth: 340, rightPaneWidth: 744, columns: 3, tileWidth: 240 },
    { name: 'a desktop browser, 1440x900', width: 1440, height: 900, insets: NO_INSETS, paddingLeft: 150, paddingRight: 190, leftPaneWidth: 340, rightPaneWidth: 744, columns: 3, tileWidth: 240 }
  ]

  it.each(cases)('$name', ({ width, height, insets, paddingLeft, paddingRight, leftPaneWidth, rightPaneWidth, columns, tileWidth }) => {
    const layout = computeHomeLayout(width, height, insets)
    expect(layout.paddingLeft).toBe(paddingLeft)
    expect(layout.paddingRight).toBe(paddingRight)
    expect(layout.leftPaneWidth).toBe(leftPaneWidth)
    expect(layout.rightPaneWidth).toBe(rightPaneWidth)
    expect(layout.columns).toBe(columns)
    expect(layout.tileWidth).toBe(tileWidth)
    expect(layout.heroFit).toEqual({ width: leftPaneWidth - 16, height: heroHeight(height, insets) })
    expect(rowWidth(layout)).toBe(width)
  })

  it('never uses more columns than the cap, or tiles narrower than the floor while there is room', () => {
    for (let width = 601; width <= 2600; width += 37) {
      const layout = computeHomeLayout(width, 600, NO_INSETS)
      expect(layout.columns).toBeLessThanOrEqual(HOME_MAX_COLUMNS)
      if (layout.columns > 1) expect(layout.tileWidth).toBeGreaterThanOrEqual(HOME_MIN_TILE_WIDTH)
      expect(layout.columns * layout.tileWidth + (layout.columns - 1) * HOME_GRID_GAP).toBeLessThanOrEqual(layout.rightPaneWidth)
    }
  })

  it('degrades to empty boxes, never negative ones, in a tiny window', () => {
    const layout = computeHomeLayout(120, 80, NO_INSETS)
    expect(layout.leftPaneWidth).toBeGreaterThanOrEqual(0)
    expect(layout.rightPaneWidth).toBeGreaterThanOrEqual(0)
    expect(layout.tileWidth).toBeGreaterThanOrEqual(0)
    expect(layout.previewWidth).toBeGreaterThanOrEqual(0)
    expect(layout.heroFit).toEqual({ width: 0, height: 0 })
  })

  it("gives the hero seat 1's button's room when Home has none", () => {
    const withPicker = computeHomeLayout(874, 402, NO_INSETS).heroFit!
    const without = computeHomeLayout(874, 402, NO_INSETS, false).heroFit!
    expect(without.height).toBe(withPicker.height + HOME_LEFT_PANE_PICKER_GAP + HOME_LEFT_PANE_PICKER_HEIGHT)
    expect(without.width).toBe(withPicker.width)
  })
})

describe('computeHomeLayout, a last tile that would sit alone', () => {
  const at = (width: number, height: number, games: number) => computeHomeLayout(width, height, NO_INSETS, false, games)
  const gridHeight = (l: ReturnType<typeof computeHomeLayout>, games: number) => {
    const rows = Math.ceil(games / l.columns)
    return rows * (l.previewWidth / PREVIEW_ASPECT + HOME_TILE_TEXT_HEIGHT) + (rows - 1) * HOME_GRID_GAP
  }

  it('lays four games out two by two, filling the pane, on a laptop', () => {
    expect(at(1512, 860, 4)).toEqual(expect.objectContaining({ columns: 2, tileWidth: 366, gridWidth: 744, rightPaneWidth: 744 }))
  })

  it('keeps the tiles narrow enough for both rows to fit a short window', () => {
    const layout = at(1512, 600, 4)
    expect(layout.columns).toBe(2)
    expect(layout.tileWidth).toBeLessThan(366)
    expect(layout.tileWidth).toBeGreaterThanOrEqual(at(1512, 600, 3).tileWidth)
    expect(layout.gridWidth).toBe(2 * layout.tileWidth + HOME_GRID_GAP)
  })

  it('leaves three columns where no tile is alone, or with no count (a pack with tabs)', () => {
    for (const games of [0, 1, 2, 3, 5, 6, 8, 9, 11]) expect(at(1512, 860, games)).toEqual(expect.objectContaining({ columns: 3, tileWidth: 240, gridWidth: 744 }))
  })

  it('leaves a grid that would have to scroll, or that fewer columns do not help', () => {
    expect(at(1512, 860, 10).columns).toBe(3)
    expect(at(1512, 860, 7).columns).toBe(3)
    expect(at(1194, 420, 4).columns).toBe(3)
  })

  it('never makes a tile smaller, nor a grid taller than its pane, to do it', () => {
    for (let width = 601; width <= 2600; width += 37)
      for (let height = 320; height < width; height += 60)
        for (const games of [4, 7, 10]) {
          const layout = at(width, height, games)
          const usual = at(width, height, 0)
          if (layout.columns === usual.columns) continue
          expect(games % layout.columns).not.toBe(1)
          expect(layout.tileWidth).toBeGreaterThanOrEqual(usual.tileWidth)
          expect(layout.gridWidth).toBeLessThanOrEqual(layout.rightPaneWidth)
          expect(gridHeight(layout, games)).toBeLessThanOrEqual(height - 2 * HOME_WIDE_GRID_PADDING + 1)
        }
  })
})

describe('computeHomeScale', () => {
  const FOUR = { games: 4, picker: false, tabs: false }
  const IPAD = { top: 32, right: 0, bottom: 20, left: 0 }

  it('leaves a phone as it is, upright, sideways and the biggest there are', () => {
    for (const [width, height] of [
      [375, 667],
      [402, 874],
      [440, 956],
      [874, 402],
      [956, 440]
    ])
      expect(computeHomeScale(width, height, { top: 59, right: 0, bottom: 34, left: 0 }, FOUR)).toBe(1)
  })

  it.each([
    ['an iPad mini', 744, 1133, 1.27],
    ['one sideways', 1133, 744, 1.04],
    ['an 11-inch iPad', 820, 1180, 1.4],
    ['a 13-inch iPad', 1032, 1376, HOME_SCALE_MAX],
    ['one sideways', 1376, 1032, 1.53],
    ['half of one, in Split View', 688, 1032, 1.17],
    ['a laptop browser', 1280, 800, 1.13],
    ['a full HD one', 1920, 1080, 1.61]
  ])('grows %s', (_name, width, height, scale) => {
    expect(computeHomeScale(width, height, IPAD, FOUR)).toBeCloseTo(scale, 2)
  })

  it('never makes Home scroll where it did not, nor the list wider than its share of the window', () => {
    for (let width = 320; width <= 2000; width += 40)
      for (let height = 320; height <= 1600; height += 40)
        for (const games of [1, 4, 8]) {
          const scale = computeHomeScale(width, height, IPAD, { games, picker: true, tabs: true })
          if (scale === 1) continue
          expect(scale).toBeLessThanOrEqual(HOME_SCALE_MAX)
          expect(HOME_LIST_WIDTH * scale).toBeLessThanOrEqual(width * HOME_LIST_WIDTH_FRACTION)
          expect(scale * (128 + 24 + games * 98 + (games - 1) * 14) + 56 + 32 + 24 + 20 + 68 + 64).toBeLessThanOrEqual(height)
        }
  })

  it('leaves a list that already fills the window as it is', () => {
    expect(computeHomeScale(1032, 1376, IPAD, { games: 12, picker: true, tabs: true })).toBe(1)
  })
})
