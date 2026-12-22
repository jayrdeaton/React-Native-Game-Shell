import { fireEvent, render, screen } from '@testing-library/react-native'
import { Platform, StyleSheet } from 'react-native'

import { MatchChips } from '../components/MatchChips'
import { PackProvider } from '../PackContext'
import type { PackDefinition } from '../types'

const mockWindow = { width: 400, height: 800 }
let mockTouchPrimary = true
jest.mock('@tastic/core', () => ({ ...jest.requireActual('@tastic/core'), useIsTouchPrimaryDevice: () => mockTouchPrimary }))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => ({ ...mockWindow, scale: 1, fontScale: 1 }) }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 40, right: 2, bottom: 30, left: 4 }) }))
let mockDark = true
jest.mock('@rific/auto-paper', () => ({ useAutoPaperTheme: () => ({ dark: mockDark }) }))
jest.mock('@rific/feedback-press', () => {
  const { Pressable: MockPressable } = jest.requireActual('react-native')
  return { IconButton: ({ onPress, accessibilityLabel, containerColor }: { onPress: () => void; accessibilityLabel: string; containerColor: string }) => <MockPressable onPress={onPress} accessibilityLabel={accessibilityLabel} style={{ backgroundColor: containerColor }} /> }
})

const noop = () => {}
const slot = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)

function setPlatform(os: 'ios' | 'web') {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os })
}

beforeEach(() => {
  setPlatform('ios')
  mockTouchPrimary = true
  mockDark = true
  mockWindow.width = 400
  mockWindow.height = 800
})

describe('MatchChips', () => {
  // Half see-through, a white chip over black space is gray under its black icon (AtlasTastic, 2026-12-21).
  it('is all but solid in light mode over a stage dark whatever the theme', async () => {
    const back = () => StyleSheet.flatten(screen.getByLabelText('Back').props.style).backgroundColor
    const chips = <MatchChips playing={false} faceToFace={false} onBack={noop} onSettings={noop} />
    const over = (pack: Partial<PackDefinition>) => <PackProvider pack={pack as PackDefinition}>{chips}</PackProvider>
    mockDark = false
    const view = await render(chips)
    expect(back()).toBe('rgba(255,255,255,0.55)')
    await view.rerender(over({ Stage: () => null, stageDark: true }))
    expect(back()).toBe('rgba(255,255,255,0.9)')
    // With nothing dark behind them, or in dark mode, as ever.
    await view.rerender(over({ stageDark: true }))
    expect(back()).toBe('rgba(255,255,255,0.55)')
    mockDark = true
    await view.rerender(over({ Stage: () => null, stageDark: true }))
    expect(back()).toBe('rgba(0,0,0,0.55)')
  })

  it('sits in the window top corners with one human', async () => {
    await render(<MatchChips playing={false} faceToFace={false} onBack={noop} onSettings={noop} />)
    expect(slot('match-chips-back')).toMatchObject({ top: 48, left: 12 })
    expect(slot('match-chips-settings')).toMatchObject({ top: 48, right: 10 })
  })

  it('sits on the side edges at the line between the players face to face', async () => {
    await render(<MatchChips playing={false} faceToFace onBack={noop} onSettings={noop} />)
    expect(slot('match-chips-back')).toMatchObject({ top: 400 - 24, left: 12 })
    expect(slot('match-chips-settings')).toMatchObject({ top: 400 - 24, right: 10 })
  })

  it('follows a center line the game hands it', async () => {
    await render(<MatchChips playing={false} faceToFace centerLineY={300} onBack={noop} onSettings={noop} />)
    expect(slot('match-chips-back').top).toBe(276)
  })

  it('fades out and stops taking presses while play is on', async () => {
    await render(<MatchChips playing faceToFace={false} onBack={noop} onSettings={noop} />)
    for (const id of ['match-chips-back', 'match-chips-settings']) {
      expect(slot(id).opacity).toBe(0)
      expect(screen.getByTestId(id).props.pointerEvents).toBe('none')
    }
  })

  it('is up and pressable between plays', async () => {
    const onBack = jest.fn()
    const onSettings = jest.fn()
    await render(<MatchChips playing={false} faceToFace={false} onBack={onBack} onSettings={onSettings} />)
    expect(slot('match-chips-back').opacity).toBe(1)
    expect(screen.getByTestId('match-chips-back').props.pointerEvents).toBe('box-none')
    await fireEvent.press(screen.getByLabelText('Back'))
    await fireEvent.press(screen.getByLabelText('Settings'))
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onSettings).toHaveBeenCalledTimes(1)
  })

  it('stays up in the page corners at a computer, face to face or not, in a tall window too', async () => {
    setPlatform('web')
    mockTouchPrimary = false
    mockWindow.width = 900
    mockWindow.height = 1000
    await render(<MatchChips playing faceToFace onBack={noop} onSettings={noop} />)
    expect(slot('match-chips-back')).toMatchObject({ top: 48, left: 12, opacity: 1 })
    expect(screen.getByTestId('match-chips-back').props.pointerEvents).toBe('box-none')
  })

  it("treats a touch screen's browser as the device, however wide", async () => {
    setPlatform('web')
    mockWindow.width = 1280
    await render(<MatchChips playing faceToFace onBack={noop} onSettings={noop} />)
    expect(slot('match-chips-back')).toMatchObject({ top: 400 - 24, opacity: 0 })
  })
})
