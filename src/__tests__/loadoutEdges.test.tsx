import { render, screen, within } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { StyleSheet, Text } from 'react-native'

import { opponentActions } from '../redux/opponentSlice'
import { partyActions } from '../redux/partySlice'
import { type LoadoutGame, LoadoutScreen } from '../screens/LoadoutScreen'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'

// 2 Player face to face: each player's column at their own edge (Jay, 2026-12-05), their seat button with
// their controls beside it, then Ready (Jay, 2026-12-12: "the control scheme could be inline with the players, so it
// would only need two rows instead of 3", "Yes, both"), clear of the home indicator (player 1) and the Dynamic Island
// (player 2, whose half is turned, so the bottom of their column is the top of the screen). The real
// LoadoutScreen, with each seat's pieces drawn as text so their order shows, and DualZoneLayout as
// player 2's half then player 1's.

const PORTRAIT = { width: 402, height: 874 }
const LANDSCAPE = { width: 1376, height: 1032 }
const INSETS = { top: 62, right: 0, bottom: 34, left: 0 }
let mockWindow = PORTRAIT
let mockAtComputer = false
const mockPanels = jest.fn()

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => ({ ...mockWindow, scale: 2, fontScale: 1 }) }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 62, right: 0, bottom: 34, left: 0 }) }))
jest.mock('expo-router', () => {
  const { useEffect } = require('react')
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useIsFocused: () => true
  }
})
jest.mock('../hooks/useAtComputer', () => ({ useAtComputer: () => mockAtComputer }))
jest.mock('../components/GuideHost', () => ({ ...jest.requireActual('../components/GuideHost'), useGameGuide: () => ({ openFirstTime: jest.fn(), openFor: jest.fn(), openPack: jest.fn() }) }))
jest.mock('../components/SettingsDialog', () => ({ SettingsDialog: () => null }))
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [], lastSelected: { 1: null, 2: null }, selectProfile: jest.fn() }) }))
jest.mock('../hooks/useSeatColors', () => ({ useSeatColors: () => ({ p1Color: '#2196f3', p2Color: '#f44336', handleP1ColorChange: jest.fn(), handleP2ColorChange: jest.fn() }) }))
jest.mock('@tastic/hud/lobby', () => {
  const { Text: MockText } = require('react-native')
  return {
    ...jest.requireActual('@tastic/hud/lobby'),
    // The seat button, the second picker it was handed, and its own Ready, in the panel's order
    PlayerSetupPanel: (props: { caption: string; secondPicker?: ReactNode; showReadyButton?: boolean }) => {
      mockPanels(props)
      return (
        <>
          <MockText>{`seat ${props.caption}`}</MockText>
          {props.secondPicker}
          {props.showReadyButton !== false && <MockText>{`ready ${props.caption}`}</MockText>}
        </>
      )
    },
    ReadyButton: () => <MockText>ready</MockText>
  }
})
jest.mock('@tastic/hud/chrome', () => ({ ...jest.requireActual('@tastic/hud/chrome'), CornerActionButtons: () => null }))
jest.mock('@tastic/split-screen', () => ({
  ...jest.requireActual('@tastic/split-screen'),
  useDualZoneLayout: (orientationMode: string, p1OnRight: boolean, _resolved: boolean, upsideDown: boolean) => ({ panelLayout: { orientationMode, p1OnRight, upsideDown }, panelFadeStyle: {} }),
  DualZoneLayout: ({ p1, p2 }: { p1: ReactNode; p2: ReactNode }) => (
    <>
      {p2}
      {p1}
    </>
  )
}))

const useLoadout: LoadoutGame['useLoadout'] = () => ({
  roundSettings: {},
  options: () => null,
  optionIds: [],
  randomize: jest.fn(),
  reset: jest.fn(),
  seatControl: (seat) => <Text>{`controls ${seat}`}</Text>,
  partySeatControl: (seat) => <Text>{`controls ${seat}`}</Text>
})

async function twoPlayer(game: LoadoutGame, people = 2) {
  mockPanels.mockClear()
  const pack = standInPack([game])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo('person'))
  if (people > 2) store.dispatch(partyActions.initialize({ players: people as 3 | 4, cpusAlone: 1, cpusTogether: 0 }))
  await render(<LoadoutScreen game={game} />, { wrapper: shellWrapper(pack, store) as (props: { children: ReactNode }) => ReactNode })
}

const order = () => screen.getAllByText(/^(controls|seat|ready)/).map((node) => node.props.children as string)

// Whether two pieces share one row: the nearest View above the first laid out in a row holds the second
function sameRow(first: string, second: string): boolean {
  let node = screen.getByText(first).parent
  while (node && StyleSheet.flatten(node.props.style)?.flexDirection !== 'row') node = node.parent
  return !!node && within(node).queryByText(second) !== null
}

// The nearest View above a piece with bottom (or top) padding: its column
function columnPadding(text: string, side: 'paddingBottom' | 'paddingTop' = 'paddingBottom'): number | undefined {
  let node = screen.getByText(text).parent
  while (node) {
    const padding = StyleSheet.flatten(node.props.style)?.[side]
    if (padding !== undefined) return padding
    node = node.parent
  }
  return undefined
}

describe('2 Player face to face', () => {
  afterEach(() => {
    mockWindow = PORTRAIT
  })

  it("puts each player's controls beside their seat button, then Ready at their edge", async () => {
    await twoPlayer(standInGame('tag', { useLoadout }) as LoadoutGame)
    expect(order()).toEqual(['seat Player 2', 'controls 2', 'ready', 'seat Player 1', 'controls 1', 'ready'])
    expect(sameRow('seat Player 1', 'controls 1')).toBe(true)
    expect(sameRow('seat Player 2', 'controls 2')).toBe(true)
    expect(sameRow('seat Player 1', 'ready')).toBe(false)
    // Player 2's controls are drawn above their panel, not handed to it
    expect(mockPanels.mock.calls.find(([props]) => props.caption === 'Player 2')![0].secondPicker).toBeUndefined()
  })

  it("keeps each player's column clear of their own edge's inset", async () => {
    await twoPlayer(standInGame('tag', { useLoadout }) as LoadoutGame)
    expect(columnPadding('seat Player 1')).toBe(INSETS.bottom)
    // Turned: the bottom of player 2's column is the top of the screen
    expect(columnPadding('seat Player 2')).toBe(INSETS.top)
  })

  it('puts the controls beside the seat button side by side too', async () => {
    mockWindow = LANDSCAPE
    await twoPlayer(standInGame('snake', { useLoadout, sideBySideWhenWide: true }) as LoadoutGame)
    // (The stand-in layout draws player 2's half first in any form)
    expect(order()).toEqual(['seat Player 2', 'controls 2', 'ready', 'seat Player 1', 'controls 1', 'ready'])
    expect(sameRow('seat Player 1', 'controls 1')).toBe(true)
    expect(sameRow('seat Player 2', 'controls 2')).toBe(true)
  })
})

// Jay, 2026-12-12, "Yes, edges only": three and four people face to face as two are, each at their own edge in their
// quarter (split-screen's FourZoneLayout puts the panels there). Then "That would help here too": at a computer as
// well, every column upright in its own order.
describe('three and four people face to face', () => {
  const party = standInGame('trap', { useLoadout, maxPlayers: 4 }) as LoadoutGame
  afterEach(() => {
    mockWindow = PORTRAIT
    mockAtComputer = false
  })

  it("puts each player's controls beside their seat button, then Ready at their edge, clear of its inset", async () => {
    mockWindow = LANDSCAPE
    await twoPlayer(party, 4)
    // The far side, left then right, then the near side
    expect(order()).toEqual(['seat Player 4', 'controls 4', 'ready', 'seat Player 2', 'controls 2', 'ready', 'seat Player 1', 'controls 1', 'ready', 'seat Player 3', 'controls 3', 'ready'])
    for (const seat of [1, 2, 3, 4]) expect(sameRow(`seat Player ${seat}`, `controls ${seat}`)).toBe(true)
    expect(columnPadding('seat Player 1')).toBe(INSETS.bottom)
    expect(columnPadding('seat Player 3')).toBe(INSETS.bottom)
    // Turned: the bottom of the far side's columns is the top of the screen
    expect(columnPadding('seat Player 2')).toBe(INSETS.top)
    expect(columnPadding('seat Player 4')).toBe(INSETS.top)
  })

  it('does the same with three, player 2 across the whole far side', async () => {
    mockWindow = LANDSCAPE
    await twoPlayer(party, 3)
    expect(order()).toEqual(['seat Player 2', 'controls 2', 'ready', 'seat Player 1', 'controls 1', 'ready', 'seat Player 3', 'controls 3', 'ready'])
    for (const seat of [1, 2, 3]) expect(sameRow(`seat Player ${seat}`, `controls ${seat}`)).toBe(true)
    expect(columnPadding('seat Player 3')).toBe(INSETS.bottom)
  })

  it("keeps each upright column's order at a computer, the top row from the top edge and the bottom row's Ready by the bottom", async () => {
    mockWindow = LANDSCAPE
    mockAtComputer = true
    await twoPlayer(party, 4)
    expect(order()).toEqual(['seat Player 4', 'controls 4', 'ready', 'seat Player 2', 'controls 2', 'ready', 'seat Player 1', 'controls 1', 'ready', 'seat Player 3', 'controls 3', 'ready'])
    for (const seat of [1, 2, 3, 4]) expect(sameRow(`seat Player ${seat}`, `controls ${seat}`)).toBe(true)
    expect(columnPadding('seat Player 1')).toBe(INSETS.bottom)
    expect(columnPadding('seat Player 3')).toBe(INSETS.bottom)
    // Upright, the far side's edge is its column's top
    expect(columnPadding('seat Player 2', 'paddingTop')).toBe(INSETS.top)
    expect(columnPadding('seat Player 4', 'paddingTop')).toBe(INSETS.top)
    expect(columnPadding('seat Player 2')).toBeUndefined()
  })
})
