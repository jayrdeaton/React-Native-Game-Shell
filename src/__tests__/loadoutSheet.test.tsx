import type { ViewInstance } from '@tastic/hud/chrome'
import { act, renderHook } from '@testing-library/react-native'
import { type LayoutChangeEvent, Platform } from 'react-native'

import { useLoadoutSheet } from '../components/LoadoutSheet'

// Where the frosted sheet starts (components/LoadoutSheet.tsx), as what's on the page changes under it.

const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 400, height } } }) as LayoutChangeEvent

// The sheet over a 700 column with its options at 300, and where they turn out to be when it asks.
async function renderSheet() {
  const measure = jest.fn()
  const { result } = await renderHook(() => useLoadoutSheet(true))
  result.current.holdOptions({ measure } as unknown as ViewInstance)
  await act(async () => {
    result.current.onColumnLayout(layout(90, 700))
    result.current.onOptionsLayout(layout(300, 200))
  })
  const moveTo = (y: number) => measure.mockImplementation((done: (x: number, y: number) => void) => done(0, y))
  return { result, measure, moveTo }
}

describe('useLoadoutSheet', () => {
  it('starts the sheet just above the options and runs it to the bottom', async () => {
    const { result } = await renderSheet()
    expect(result.current).toMatchObject({ top: 288, height: 412 })
  })

  // The web tells a view's layout only when its size changes: a second person's seat pushed AtlasTastic's options up and left
  // the sheet under them (2026-12-31).
  it('follows options something under them moved, and a window made shorter, on the web', async () => {
    const web = jest.replaceProperty(Platform, 'OS', 'web')
    const { result, moveTo } = await renderSheet()
    moveTo(220)
    await act(async () => result.current.onMoved())
    expect(result.current).toMatchObject({ top: 208, height: 492 })
    moveTo(120)
    await act(async () => result.current.onColumnLayout(layout(90, 600)))
    expect(result.current).toMatchObject({ top: 108, height: 492 })
    web.restore()
  })

  it('asks nothing on a phone, which tells of every move itself', async () => {
    const { result, measure } = await renderSheet()
    await act(async () => result.current.onMoved())
    expect(measure).not.toHaveBeenCalled()
  })
})
