import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { measure, useFrameCallback, useReducedMotion, withTiming } from 'react-native-reanimated'

import { HomeIntroPicture, type HomeIntroPictureProps, HomeIntroProvider, type HomeIntroProviderProps, type HomeIntroState, introTransform, useAwaitIntroPicture, useHomeIntro } from '../homeIntro'

// The app opening: the splash's picture held in its place, then rising to its own on Home. Reanimated's mock animates
// nothing (a value is at its end at once) and runs no frames: `frame()` runs the picture's measuring once, as the UI
// thread does each frame. expo-splash-screen is a recording stand-in, in a build and not Expo Go.

const mockSetOptions = jest.fn()
let mockExpoGo = false
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => mockExpoGo }))
jest.mock('expo-splash-screen', () => ({ setOptions: (options: object) => mockSetOptions(options) }))
const mockWindow = { width: 400, height: 800 }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => ({ ...mockWindow, scale: 1, fontScale: 1 }) }))

const mockMeasure = measure as unknown as jest.Mock
const mockFrames = useFrameCallback as unknown as jest.Mock
const mockReducedMotion = useReducedMotion as unknown as jest.Mock

// The picture's place on Home: 200 points, its middle at 200, 160.
const PLACE = { x: 0, y: 0, pageX: 100, pageY: 60, width: 200, height: 200 }

let intro: HomeIntroState
let awaitPicture: ReturnType<typeof useAwaitIntroPicture>
function Probe() {
  intro = useHomeIntro()
  awaitPicture = useAwaitIntroPicture()
  return <Text testID='state'>{intro.playing ? 'playing' : 'over'}</Text>
}

const home = (picture: Partial<HomeIntroPictureProps> = {}, provider: Partial<HomeIntroProviderProps> = {}) => (
  <HomeIntroProvider {...provider}>
    <HomeIntroPicture active size={200} splashWidth={150} testID='picture' {...picture}>
      <View testID='art' />
    </HomeIntroPicture>
    <Probe />
  </HomeIntroProvider>
)

const state = () => screen.getByTestId('state').props.children
const values = () => ({ content: intro.content.get(), splash: intro.splash.get(), rise: intro.rise.get() })
const HELD = { content: 0, splash: 1, rise: 0 }
const HOME = { content: 1, splash: 0, rise: 1 }
const pictureStyle = () => StyleSheet.flatten(screen.getByTestId('art', { includeHiddenElements: true }).parent!.props.style)
const layOut = () => act(async () => fireEvent(screen.getByTestId('picture'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 200 } } }))
const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms))
const frame = () => act(async () => mockFrames.mock.lastCall![0]({ timeSincePreviousFrame: 16 }))

const platform = Platform.OS
beforeEach(() => {
  jest.useFakeTimers()
  mockExpoGo = false
  mockSetOptions.mockClear()
  mockFrames.mockClear()
  mockMeasure.mockReturnValue(PLACE)
  mockReducedMotion.mockReturnValue(false)
})
afterEach(() => {
  jest.useRealTimers()
  Platform.OS = platform
})

describe('the picture on its way up', () => {
  it("starts on the window's middle at the splash's size and ends in its own place at its own", () => {
    expect(introTransform(PLACE, mockWindow, 0.75, 0)).toEqual([{ translateX: 0 }, { translateY: 240 }, { scale: 0.75 }])
    expect(introTransform(PLACE, mockWindow, 0.75, 0.5)).toEqual([{ translateX: 0 }, { translateY: 120 }, { scale: 0.875 }])
    expect(introTransform(PLACE, mockWindow, 0.75, 1)).toEqual([{ translateX: 0 }, { translateY: 0 }, { scale: 1 }])
  })

  it('comes across too, from a place at one side (a wide Home)', () => {
    expect(introTransform({ ...PLACE, pageX: 0 }, mockWindow, 1, 0)).toEqual([{ translateX: 100 }, { translateY: 240 }, { scale: 1 }])
  })
})

describe('the opening', () => {
  it("holds Home back till the picture is laid out, then brings it in, taking presses once it's risen", async () => {
    await render(home())
    expect([state(), values()]).toEqual(['playing', HELD])
    // However long that takes
    await pass(5000)
    expect(values()).toEqual(HELD)

    await layOut()
    await pass(149)
    expect(values()).toEqual(HELD)
    // At the end at once here, as nothing animates under Jest, but playing for the hold and the rise
    await pass(1)
    expect([state(), values()]).toEqual(['playing', HOME])
    await pass(500 + 900 + 49)
    expect(state()).toBe('playing')
    await pass(1)
    expect(state()).toBe('over')
  })

  it("holds for the pack's own time", async () => {
    await render(home({}, { holdMs: 2000 }))
    await layOut()
    await pass(150)
    await pass(2000 + 900 + 49)
    expect(state()).toBe('playing')
    await pass(1)
    expect(state()).toBe('over')
  })

  it("waits for a hero that isn't ready, however long, then plays", async () => {
    await render(home({ ready: false }))
    await layOut()
    await pass(5000)
    expect(values()).toEqual(HELD)
    await act(async () => screen.rerender(home({ ready: true })))
    expect(values()).toEqual(HOME)
  })

  it('is once a launch: Home drawn again plays no other', async () => {
    await render(home())
    await layOut()
    await pass(150)
    await pass(1450)
    expect(state()).toBe('over')
    mockSetOptions.mockClear()
    ;(withTiming as unknown as jest.Mock).mockClear()
    await act(async () => screen.rerender(home({}, {})))
    await act(async () => screen.rerender(home({ active: false })))
    await act(async () => intro.play())
    expect([state(), values()]).toEqual(['over', HOME])
    expect(mockSetOptions).not.toHaveBeenCalled()
    expect(withTiming).not.toHaveBeenCalled()
  })

  it("isn't cut short by a skip once it's playing", async () => {
    await render(home())
    await layOut()
    await pass(150)
    await act(async () => intro.skip())
    expect(state()).toBe('playing')
  })

  it('is over from the start with no provider', async () => {
    await render(<Probe />)
    expect([state(), values()]).toEqual(['over', HOME])
  })
})

describe('skipped', () => {
  it.each([
    ["when Home isn't in front as the app opens", () => home({ active: false })],
    [
      'with Reduce Motion',
      () => {
        mockReducedMotion.mockReturnValue(true)
        return home()
      }
    ]
  ])('%s: the picture is in its place at once, and the native splash fades as ever', async (_when, ui) => {
    await render(ui())
    expect([state(), values()]).toEqual(['over', HOME])
    expect(pictureStyle()).toMatchObject({ opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] })
    expect(mockSetOptions).not.toHaveBeenCalled()
  })
})

describe('taking over from the native splash', () => {
  it('has it go at once, with no fade, for the same picture', async () => {
    await render(home())
    expect(mockSetOptions.mock.calls).toEqual([[{ fade: false, duration: 0 }]])
  })

  it('leaves it alone in Expo Go, where setOptions only warns, and on the web, which has none', async () => {
    mockExpoGo = true
    await render(home())
    mockExpoGo = false
    Platform.OS = 'web'
    await render(home())
    expect(mockSetOptions).not.toHaveBeenCalled()
  })

  // A picture that came with an over-the-air update loads in the background, and the native splash went before it: a
  // moment of black (Jay, 2026-12-24, AtlasTastic: "a flicker between the splash and the switchover").
  describe('a picture that takes a moment to load', () => {
    it('holds the native splash till it is drawn, and sets off after that', async () => {
      await render(home({ drawn: false }))
      await layOut()
      const lift = jest.fn()
      expect(awaitPicture(lift)).toBe(true)
      await pass(900)
      expect(lift).not.toHaveBeenCalled()
      expect(values()).toEqual(HELD)

      await act(async () => screen.rerender(home({ drawn: true })))
      expect(lift).toHaveBeenCalledTimes(1)
      await pass(149)
      expect(values()).toEqual(HELD)
      await pass(1)
      expect(values()).toEqual(HOME)
      await pass(5000)
      expect(lift).toHaveBeenCalledTimes(1)
    })

    it("holds it for a second at most, for one that never says it's drawn", async () => {
      await render(home({ drawn: false }))
      await layOut()
      const lift = jest.fn()
      awaitPicture(lift)
      await pass(999)
      expect(lift).not.toHaveBeenCalled()
      await pass(1)
      expect(lift).toHaveBeenCalledTimes(1)
      await pass(150)
      expect(values()).toEqual(HOME)
    })

    it.each([
      ['a picture drawn as it is mounted', () => home()],
      ['an opening that is skipped', () => home({ drawn: false, active: false })],
      ['a pack without an opening', () => <Probe />]
    ])('has nothing to wait for with %s', async (_with, ui) => {
      await render(ui())
      const lift = jest.fn()
      expect(awaitPicture(lift)).toBe(false)
      expect(lift).not.toHaveBeenCalled()
    })
  })

  // Each draw reads the values as they are then, so a draw after a frame shows what the frame measured.
  const drawn = async (picture: Partial<HomeIntroPictureProps> = {}) => {
    await act(async () => screen.rerender(home(picture)))
    return pictureStyle()
  }

  it("shows nothing till it's measured, then stands where the splash drew it", async () => {
    await render(home())
    expect(pictureStyle().opacity).toBe(0)
    // Nothing to go by yet
    mockMeasure.mockReturnValue(null)
    await frame()
    expect((await drawn()).opacity).toBe(0)

    mockMeasure.mockReturnValue(PLACE)
    await frame()
    expect(await drawn()).toMatchObject({ opacity: 1, transform: [{ translateX: 0 }, { translateY: 240 }, { scale: 0.75 }] })
  })

  it('fades in on the web once measured, with no native splash before it', async () => {
    Platform.OS = 'web'
    await render(home())
    expect(pictureStyle().opacity).toBe(0)
    await frame()
    expect(withTiming).toHaveBeenLastCalledWith(1, { duration: 250 })
    expect((await drawn()).opacity).toBe(1)
  })

  it('stays there when its place on Home moves', async () => {
    await render(home())
    await frame()
    mockMeasure.mockReturnValue({ ...PLACE, pageY: 100 })
    await frame()
    expect((await drawn()).transform).toEqual([{ translateX: 0 }, { translateY: 200 }, { scale: 0.75 }])
  })

  it('measures only while the opening plays', async () => {
    await render(home())
    const active = () => mockFrames.mock.results.flatMap(({ value }) => value.setActive.mock.calls.map(([on]: [boolean]) => on))
    expect(active()).toEqual([true])
    await layOut()
    await pass(150)
    await pass(1450)
    expect(active()[0]).toBe(true)
    expect(active().at(-1)).toBe(false)
  })
})
