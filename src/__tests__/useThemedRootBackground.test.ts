import { renderHook } from '@testing-library/react-native'
import { setBackgroundColorAsync } from 'expo-system-ui'

import { useThemedRootBackground } from '../hooks/useThemedRootBackground'

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn() }))
const setBackground = jest.mocked(setBackgroundColorAsync)

const hook = (initial: { dark: boolean; gesture?: boolean }) => renderHook(({ dark, gesture = false }: { dark: boolean; gesture?: boolean }) => useThemedRootBackground(dark, gesture), { initialProps: initial })

beforeEach(() => setBackground.mockClear())

describe('useThemedRootBackground', () => {
  it.each([
    [true, '#000000'],
    [false, '#FFFFFF']
  ])('gives the stack and the window the same background (dark %s)', async (dark, backgroundColor) => {
    const { result } = await hook({ dark })
    expect(result.current).toEqual({ contentStyle: { backgroundColor }, gestureEnabled: false, headerShown: false })
    expect(setBackground).toHaveBeenLastCalledWith(backgroundColor)
  })

  it('hands gestureEnabled through', async () => {
    expect((await hook({ dark: true, gesture: true })).result.current.gestureEnabled).toBe(true)
  })

  it('follows the theme, and says nothing to the window while it stays', async () => {
    const { rerender } = await hook({ dark: false })
    await rerender({ dark: true })
    expect(setBackground).toHaveBeenLastCalledWith('#000000')
    setBackground.mockClear()
    await rerender({ dark: true })
    expect(setBackground).not.toHaveBeenCalled()
  })

  it('has the window black from the moment it loads', () => {
    jest.isolateModules(() => {
      const fresh = require('expo-system-ui') as { setBackgroundColorAsync: jest.Mock }
      fresh.setBackgroundColorAsync.mockClear()
      require('../hooks/useThemedRootBackground')
      expect(fresh.setBackgroundColorAsync.mock.calls).toEqual([['#000000']])
    })
  })
})
