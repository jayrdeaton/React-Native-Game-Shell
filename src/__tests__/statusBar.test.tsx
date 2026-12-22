import { render } from '@testing-library/react-native'
import { readdirSync, readFileSync, statSync } from 'fs'
import { join, relative } from 'path'

import { Theme } from '../components/Theme'

// The status bar is set per screen: the root Stack's screen options (RootLayout's AppStack) give it the
// theme's style, and /game hides it for the whole round. That needs
// UIViewControllerBasedStatusBarAppearance on (each app's ios.infoPlist), and with it on,
// every React Native StatusBar logs an error (a red box in a dev build). An app linked against the iOS
// 27 SDK can't set the bar app-wide anyway, which is the only way that component works on iOS. So
// nothing in the app may mount one: not a component here, and not auto-paper's own.

const mockAutoPaperProvider = jest.fn(({ children }: { children: unknown }) => children)
jest.mock('@rific/auto-paper', () => ({
  Provider: (props: { children: unknown }) => mockAutoPaperProvider(props),
  themeActions: { initialize: (settings: unknown) => ({ type: 'theme/initialize', payload: settings }) },
  useThemeBridgeProps: (props: object) => props
}))
jest.mock('react-redux', () => ({ shallowEqual: () => true, useDispatch: () => () => {}, useSelector: () => ({}) }))
jest.mock('../splashGate', () => ({ markSplashReady: () => {}, useSplashReady: () => {} }))
// No pack needed: Theme only reads its fontFamily, paletteTone and surfaces, which a pack may leave unset.
let mockPack: object = {}
jest.mock('../PackContext', () => ({ usePack: () => mockPack }))
jest.mock('expo-blur', () => ({ BlurView: () => null }))

const SRC = join(__dirname, '..')

/** Every app source file (tests and mocks left out). */
function sourceFiles(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === '__tests__' || name === '__mocks__' ? [] : sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

describe('the status bar', () => {
  it('is never a StatusBar component: no source file imports expo-status-bar or React Native StatusBar', () => {
    const offenders = sourceFiles().filter((file) => {
      const source = readFileSync(file, 'utf8')
      return /from ['"]expo-status-bar['"]/.test(source) || /import\s*\{[^}]*\bStatusBar\b[^}]*\}\s*from ['"]react-native['"]/.test(source)
    })
    expect(offenders.map((file) => relative(SRC, file))).toEqual([])
  })

  // How Big's and AtlasTastic's: an orange player's color darkened in light mode so it reads as text.
  it("hands auto-paper the pack's palette tone, and none without one", async () => {
    const tone = (color: string) => color
    mockPack = { paletteTone: tone }
    await render(<Theme>{null}</Theme>)
    expect(mockAutoPaperProvider).toHaveBeenLastCalledWith(expect.objectContaining({ paletteTone: tone }))
    mockPack = {}
    await render(<Theme>{null}</Theme>)
    expect(mockAutoPaperProvider).toHaveBeenLastCalledWith(expect.objectContaining({ paletteTone: undefined }))
  })

  // TiltTastic's: cream cards and walnut ones, on its wooden table.
  it("hands auto-paper the pack's surfaces, and none without them", async () => {
    const surfaces = { light: { surface: '#F4E8D3', onSurface: '#332214', onSurfaceVariant: '#664E38' } }
    mockPack = { surfaces }
    await render(<Theme>{null}</Theme>)
    expect(mockAutoPaperProvider).toHaveBeenLastCalledWith(expect.objectContaining({ surfaces }))
    mockPack = {}
    await render(<Theme>{null}</Theme>)
    expect(mockAutoPaperProvider).toHaveBeenLastCalledWith(expect.objectContaining({ surfaces: undefined }))
  })

  it("turns auto-paper's own StatusBar off", async () => {
    await render(<Theme>{null}</Theme>)
    expect(mockAutoPaperProvider).toHaveBeenCalledWith(expect.objectContaining({ statusBar: false }))
  })
})
