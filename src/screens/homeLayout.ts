import { clamp } from '@tastic/core'
import { useWindowDimensions } from 'react-native'
import { type EdgeInsets, useSafeAreaInsets } from 'react-native-safe-area-context'

// Home's geometry: first the wide layout's, for a pack whose games have previews (GameDefinition.Preview), ported from
// Solitaire's components/homeLayout.ts. Upright, Home is the one scrolling column every pack has: the
// hero, seat 1's button, then a row per game, each row's preview at its start. A landscape phone
// is only ~400pt tall, and that column would spend the whole height on the hero before showing a
// single game, so a "wide" layout (any window wider than tall: a landscape phone, a landscape iPad, a
// desktop browser) splits it into two panes: the hero and seat 1's button on the
// left, and a scrolling grid of game tiles on the right. The trophy (top-left) and cog (top-right)
// corner buttons stay where they are; the right pane stops short of the cog so tiles never scroll
// underneath it. A pack without previews keeps the column at every size.
//
// A landscape phone's top and bottom insets are ~0 (only the sides have them), so nothing here leans
// on them for breathing room.

// Every preview's width / height: Solitaire's preview canvas (360 x 200), so its deals fit as drawn.
export const PREVIEW_ASPECT = 360 / 200
// A preview's width at the start of an upright row, where every other pack's icon sits.
export const ROW_PREVIEW_WIDTH = 92

// Wide layout: gap between the safe edge and the left pane.
export const HOME_WIDE_EDGE_PADDING = 16
// Wide layout: gap between the two panes.
export const HOME_WIDE_PANE_GAP = 16
// Wide layout: width reserved on the trailing side for the cog corner button (8pt margin, a 40pt
// IconButton, 8pt of air) ON TOP of the trailing safe-area inset.
export const HOME_WIDE_RIGHT_GUTTER = 56
// Cap on the two panes' combined width on a very wide window; past it the leftover is split into
// equal empty margins on both sides.
export const HOME_WIDE_MAX_CONTENT_WIDTH = 1100
export const HOME_LEFT_PANE_FRACTION = 0.38
export const HOME_LEFT_PANE_MIN = 260
export const HOME_LEFT_PANE_MAX = 340
// Gap between grid tiles (both axes).
export const HOME_GRID_GAP = 12
// Narrowest a wide-layout tile may get before the grid drops a column, and the most columns it uses.
export const HOME_MIN_TILE_WIDTH = 140
export const HOME_MAX_COLUMNS = 3
// Padding inside a wide-layout tile around its preview and text.
export const HOME_TILE_PADDING = 10
// What a wide-layout tile stacks besides its preview, at its tallest: its padding, a title and three lines of
// blurb, and the gaps between them. Only for telling whether a grid fits its pane (roomierGrid).
export const HOME_TILE_TEXT_HEIGHT = 2 * HOME_TILE_PADDING + 24 + 3 * 16 + 2 * 6
// Vertical band the corner buttons occupy at the top of a pane (8pt margin + 40pt button + 8pt air).
export const HOME_TOP_BAND = 56
// The grid's padding past the top and bottom insets: the cog sits in the grid's gutter, not over it, so
// a grid taller than its pane starts this close to the top, inside the band.
export const HOME_WIDE_GRID_PADDING = 16
// What the left pane stacks under the hero: seat 1's button (44, a 32pt chip in a pill padded 6pt)
// and the gap above it, and the pane's own bottom padding.
export const HOME_LEFT_PANE_PICKER_HEIGHT = 44
export const HOME_LEFT_PANE_PICKER_GAP = 12
const HOME_LEFT_PANE_BOTTOM_PADDING = 16
// The hero keeps this much clear of the left pane's sides.
const HOME_HERO_SIDE_ROOM = 16

// The column a pack without previews keeps at every size, as a phone draws it: its list's width, the space
// between the hero, the list and whatever is between them, a row (two lines of blurb) and the space between
// rows, and its padding past the safe area. The hero is the pack's own, and near enough this tall.
export const HOME_LIST_WIDTH = 480
export const HOME_CONTENT_GAP = 24
export const HOME_LIST_GAP = 14
export const HOME_CONTENT_TOP = 56
export const HOME_CONTENT_BOTTOM = 24
const HOME_ROW_HEIGHT = 98
const HOME_HERO_HEIGHT = 128
const HOME_TABS_HEIGHT = 40
// How big the column gets on a big screen, how much of the window it may take across, and no bigger than
// this at all, where the blurbs stop reading as blurbs.
export const HOME_SCALE_MAX = 1.75
export const HOME_LIST_WIDTH_FRACTION = 0.82

// How many times a phone's size that column is drawn at (hero and rows; the corner buttons keep theirs): as
// big as the window takes, a tablet's or a browser's, without Home having to scroll where it didn't, and 1
// on a phone. Jay, 2026-11-30: at a phone's size it left over half of a 13-inch iPad empty.
export function computeHomeScale(windowWidth: number, windowHeight: number, insets: EdgeInsets, { games, picker, tabs }: { games: number; picker: boolean; tabs: boolean }): number {
  const scaled = HOME_HERO_HEIGHT + HOME_CONTENT_GAP + games * HOME_ROW_HEIGHT + Math.max(0, games - 1) * HOME_LIST_GAP
  const fixed = HOME_CONTENT_TOP + insets.top + HOME_CONTENT_BOTTOM + insets.bottom + (picker ? HOME_LEFT_PANE_PICKER_HEIGHT + HOME_CONTENT_GAP : 0) + (tabs ? HOME_TABS_HEIGHT + HOME_CONTENT_GAP : 0)
  const across = ((windowWidth - insets.left - insets.right) * HOME_LIST_WIDTH_FRACTION) / HOME_LIST_WIDTH
  const down = (windowHeight - fixed) / scaled
  return clamp(Math.floor(Math.min(across, down) * 100) / 100, 1, HOME_SCALE_MAX)
}

export interface HomeLayout {
  // The window is landscape: the two-pane layout is in effect (for a pack with previews).
  isWide: boolean
  // The window's size.
  windowWidth: number
  windowHeight: number
  // The safe-area insets.
  insets: EdgeInsets
  // Wide layout: padding on the two panes' row. Each side hugs ITS OWN inset (a landscape phone has a
  // large inset only on the island side), the trailing one also reserves the cog's gutter, and
  // both carry the equal margin left over once the content hits its cap. 0 upright.
  paddingLeft: number
  paddingRight: number
  leftPaneWidth: number
  rightPaneWidth: number
  columns: number
  // The grid's own width: the pane's, or less where its tiles are kept narrow enough to fit the window's height.
  gridWidth: number
  // Outer width of one wide-layout tile, and of the preview inside it.
  tileWidth: number
  previewWidth: number
  // The box the hero has to fit in beside the grid (HeroTitleProps.fit); undefined upright.
  heroFit: { width: number; height: number } | undefined
}

// A grid whose last row would be one tile alone (four games in three columns) on fewer columns that leave none
// (two and two), its tiles bigger, as wide as the pane and the window's height allow. Undefined where no tile is
// alone, or where it would take scrolling or smaller tiles to avoid it: a grid long enough to scroll keeps its columns.
function roomierGrid(games: number, columns: number, tileWidth: number, paneWidth: number, paneHeight: number): { columns: number; tileWidth: number } | undefined {
  const leavesOneAlone = (across: number) => games > across && games % across === 1
  if (!leavesOneAlone(columns)) return undefined
  for (let across = columns - 1; across > 1; across--) {
    if (leavesOneAlone(across)) continue
    const rows = Math.ceil(games / across)
    const tallest = (paneHeight - (rows - 1) * HOME_GRID_GAP) / rows
    const widest = Math.floor((tallest - HOME_TILE_TEXT_HEIGHT) * PREVIEW_ASPECT) + 2 * HOME_TILE_PADDING
    const width = Math.min(Math.floor((paneWidth - (across - 1) * HOME_GRID_GAP) / across), widest)
    if (width >= tileWidth) return { columns: across, tileWidth: width }
  }
  return undefined
}

// Pure form of useHomeLayout, for tests. `games` is how many the grid shows, left out in a pack with tabs, whose
// grids share one size of tile.
export function computeHomeLayout(windowWidth: number, windowHeight: number, insets: EdgeInsets, withPicker = true, games = 0): HomeLayout {
  const isWide = windowWidth > windowHeight
  if (!isWide) {
    return { isWide, windowWidth, windowHeight, insets, paddingLeft: 0, paddingRight: 0, leftPaneWidth: 0, rightPaneWidth: 0, columns: 1, gridWidth: 0, tileWidth: 0, previewWidth: 0, heroFit: undefined }
  }

  const usable = windowWidth - insets.left - insets.right
  const inner = Math.max(0, usable - HOME_WIDE_EDGE_PADDING - HOME_WIDE_RIGHT_GUTTER)
  const content = Math.min(inner, HOME_WIDE_MAX_CONTENT_WIDTH)
  const slack = (inner - content) / 2

  // The left pane is a fraction of the content (within its own floor/ceiling), but never so wide that
  // the grid is left without room for at least one tile: a tiny window degrades to one narrow column,
  // never a negative width.
  const leftPaneWidth = Math.min(clamp(Math.round(HOME_LEFT_PANE_FRACTION * content), HOME_LEFT_PANE_MIN, HOME_LEFT_PANE_MAX), Math.max(0, content - HOME_WIDE_PANE_GAP - HOME_MIN_TILE_WIDTH))
  const rightPaneWidth = Math.max(0, content - HOME_WIDE_PANE_GAP - leftPaneWidth)
  const mostColumns = clamp(Math.floor((rightPaneWidth + HOME_GRID_GAP) / (HOME_MIN_TILE_WIDTH + HOME_GRID_GAP)), 1, HOME_MAX_COLUMNS)
  const fullTileWidth = Math.max(0, Math.floor((rightPaneWidth - (mostColumns - 1) * HOME_GRID_GAP) / mostColumns))
  const roomier = roomierGrid(games, mostColumns, fullTileWidth, rightPaneWidth, windowHeight - insets.top - insets.bottom - 2 * HOME_WIDE_GRID_PADDING)
  const { columns, tileWidth } = roomier ?? { columns: mostColumns, tileWidth: fullTileWidth }
  const gridWidth = roomier ? columns * tileWidth + (columns - 1) * HOME_GRID_GAP : rightPaneWidth
  const previewWidth = Math.max(0, tileWidth - 2 * HOME_TILE_PADDING)

  // The hero gets the pane's width and whatever height the pane has left once the corner buttons'
  // band, seat 1's button (where Home has one) and the bottom padding are taken: how it shrinks to fit is the pack's own.
  const heroFit = {
    width: Math.max(0, leftPaneWidth - HOME_HERO_SIDE_ROOM),
    height: Math.max(0, windowHeight - insets.top - insets.bottom - HOME_TOP_BAND - (withPicker ? HOME_LEFT_PANE_PICKER_GAP + HOME_LEFT_PANE_PICKER_HEIGHT : 0) - HOME_LEFT_PANE_BOTTOM_PADDING)
  }

  return {
    isWide,
    windowWidth,
    windowHeight,
    insets,
    paddingLeft: insets.left + HOME_WIDE_EDGE_PADDING + slack,
    paddingRight: insets.right + HOME_WIDE_RIGHT_GUTTER + slack,
    leftPaneWidth,
    rightPaneWidth,
    columns,
    gridWidth,
    tileWidth,
    previewWidth,
    heroFit
  }
}

// The live layout for the current window.
export function useHomeLayout(withPicker = true, games = 0): HomeLayout {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  return computeHomeLayout(width, height, insets, withPicker, games)
}
