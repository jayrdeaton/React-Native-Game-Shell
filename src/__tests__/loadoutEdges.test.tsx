import { render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { StyleSheet, Text } from 'react-native'

import { opponentActions } from '../redux/opponentSlice'
import { type LoadoutGame, LoadoutScreen } from '../screens/LoadoutScreen'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'

// 2 Player face to face: each player's column at their own edge (Jay, 2026-12-05), their controls over
// their seat buttons, then Ready, clear of the home indicator (player 1) and the Dynamic Island (player
// 2, whose half is turned, so the bottom of their column is the top of the screen). The real
// LoadoutScreen, with each seat's pieces drawn as text so their order shows, and DualZoneLayout as
// player 2's half then player 1's.

const PORTRAIT = { width: 402, height: 874 }
const LANDSCAPE = { width: 1376, height: 1032 }
const INSETS = { top: 62, right: 0, bottom: 34, left: 0 }
let mockWindow = PORTRAIT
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
    ReadyButton: () => <MockText>ready Player 1</MockText>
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
jest.mock('../components/OpponentPicker', () => {
  const { Text: MockText } = require('react-native')
  return { OpponentPicker: () => <MockText>opponent</MockText> }
})

const useLoadout: LoadoutGame['useLoadout'] = () => ({
  roundSettings: {},
  options: () => null,
  optionIds: [],
  randomize: jest.fn(),
  reset: jest.fn(),
  seatControl: (seat) => <Text>{`controls ${seat}`}</Text>
})

async function twoPlayer(game: LoadoutGame) {
  mockPanels.mockClear()
  const pack = standInPack([game])
  const store = standInStore(pack)
  store.dispatch(opponentActions.setSeatTwo('person'))
  await render(<LoadoutScreen game={game} />, { wrapper: shellWrapper(pack, store) as (props: { children: ReactNode }) => ReactNode })
}

const order = () => screen.getAllByText(/^(controls|seat|ready|opponent)/).map((node) => node.props.children as string)

// The nearest View above a piece with bottom padding: its column
function columnPadding(text: string): number | undefined {
  let node = screen.getByText(text).parent
  while (node) {
    const padding = StyleSheet.flatten(node.props.style)?.paddingBottom
    if (padding !== undefined) return padding
    node = node.parent
  }
  return undefined
}

describe('2 Player face to face', () => {
  afterEach(() => {
    mockWindow = PORTRAIT
  })

  it("puts each player's controls over their seat buttons, then Ready at their edge", async () => {
    await twoPlayer(standInGame('tag', { useLoadout }) as LoadoutGame)
    expect(order()).toEqual(['controls 2', 'seat Player 2', 'ready Player 2', 'controls 1', 'seat Player 1', 'opponent', 'ready Player 1'])
    // Player 2's controls are drawn above their panel, not handed to it
    expect(mockPanels.mock.calls.find(([props]) => props.caption === 'Player 2')![0].secondPicker).toBeUndefined()
  })

  it("keeps each player's column clear of their own edge's inset", async () => {
    await twoPlayer(standInGame('tag', { useLoadout }) as LoadoutGame)
    expect(columnPadding('seat Player 1')).toBe(INSETS.bottom)
    // Turned: the bottom of player 2's column is the top of the screen
    expect(columnPadding('seat Player 2')).toBe(INSETS.top)
  })

  it('keeps the controls under the seat buttons side by side', async () => {
    mockWindow = LANDSCAPE
    await twoPlayer(standInGame('snake', { useLoadout, sideBySideWhenWide: true }) as LoadoutGame)
    // (The stand-in layout draws player 2's half first in any form)
    expect(order()).toEqual(['seat Player 2', 'controls 2', 'ready Player 2', 'seat Player 1', 'opponent', 'controls 1', 'ready Player 1'])
  })
})
