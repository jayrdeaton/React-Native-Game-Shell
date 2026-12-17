import { act, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

import { ToastHeaderProvider, useToastHeader, useToastHeaderBottom } from '../components/ToastHeader'
import { HEADER_BOTTOM } from '../toastFrame'

// A screen's header for the toasts to sit under (useToastHeader), as the toaster reads it (useToastHeaderBottom): only
// while the screen is in front, the one that came in front last winning, and the corner buttons' line otherwise.

let mockFocused: Record<string, boolean> = {}
jest.mock('expo-router', () => {
  const { useContext, createContext } = require('react')
  const Screen = createContext('')
  return {
    __esModule: true,
    ScreenName: Screen,
    useIsFocused: () => mockFocused[useContext(Screen)] ?? true
  }
})
const { ScreenName } = jest.requireMock('expo-router') as { ScreenName: React.Context<string> }

function Header({ bottom }: { bottom: number | null }) {
  useToastHeader(bottom)
  return null
}

function Reader() {
  return <Text testID='bottom'>{String(useToastHeaderBottom())}</Text>
}

function Screens({ a, b }: { a?: number | null; b?: number | null }) {
  return (
    <ToastHeaderProvider>
      {a !== undefined && (
        <ScreenName.Provider value='a'>
          <Header bottom={a} />
        </ScreenName.Provider>
      )}
      {b !== undefined && (
        <ScreenName.Provider value='b'>
          <Header bottom={b} />
        </ScreenName.Provider>
      )}
      <Reader />
    </ToastHeaderProvider>
  )
}

const bottom = () => Number(screen.getByTestId('bottom').props.children)

describe("a screen's header for the toasts", () => {
  beforeEach(() => {
    mockFocused = {}
  })

  it('is the corner buttons’ line with no screen saying otherwise', async () => {
    await render(<Screens a={null} />)
    expect(bottom()).toBe(HEADER_BOTTOM)
  })

  it("is the screen in front's own", async () => {
    await render(<Screens a={120} />)
    expect(bottom()).toBe(120)
  })

  it('follows the header as it grows', async () => {
    const { rerender } = await render(<Screens a={120} />)
    await rerender(<Screens a={150} />)
    expect(bottom()).toBe(150)
  })

  it('lets go when the screen goes behind another, or away', async () => {
    mockFocused = { a: false }
    const { rerender } = await render(<Screens a={120} />)
    expect(bottom()).toBe(HEADER_BOTTOM)
    mockFocused = {}
    await rerender(<Screens a={120} />)
    expect(bottom()).toBe(120)
    await rerender(<Screens />)
    expect(bottom()).toBe(HEADER_BOTTOM)
  })

  it('is the newest when two are in front', async () => {
    const { rerender } = await render(<Screens a={120} />)
    await rerender(<Screens a={120} b={90} />)
    expect(bottom()).toBe(90)
    await act(async () => {
      await rerender(<Screens a={120} />)
    })
    expect(bottom()).toBe(120)
  })
})
