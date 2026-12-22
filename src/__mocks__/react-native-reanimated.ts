/* global jest */
const RN = require('react-native')
const passthrough = (value: unknown) => value
const passthroughLast = (...values: unknown[]) => values[values.length - 1]
// A layout animation preset (FadeIn, ZoomIn, ...): every modifier hands back the same builder, so a chain like
// `ZoomIn.duration(200).easing(...)` still ends on one. Nothing animates.
function layoutAnimation(): Record<string, unknown> {
  const builder: Record<string, unknown> = {}
  for (const modifier of ['duration', 'delay', 'easing', 'springify', 'damping', 'stiffness', 'withInitialValues', 'withCallback', 'reduceMotion']) builder[modifier] = () => builder
  return builder
}

const Animated = {
  View: RN.View,
  Text: RN.Text,
  Image: RN.Image,
  ScrollView: RN.ScrollView,
  FlatList: RN.FlatList,
  createAnimatedComponent: (Component: unknown) => Component,
  // The same object every render, as Reanimated's is, with its get and set.
  useSharedValue: <T>(initial: T) => {
    const [shared] = require('react').useState(() => {
      const box = { value: initial, get: () => box.value, set: (next: T) => (box.value = next) }
      return box
    })
    return shared
  },
  useAnimatedStyle: (updater?: () => unknown) => (typeof updater === 'function' ? updater() : {}),
  useAnimatedProps: (updater?: () => unknown) => (typeof updater === 'function' ? updater() : {}),
  useAnimatedScrollHandler: (handler: (...args: unknown[]) => unknown) => handler,
  // Never runs by itself: a test runs the frames it wants, from the mock's calls.
  useFrameCallback: jest.fn((_callback: (info: { timeSincePreviousFrame: number | null }) => void) => ({ setActive: jest.fn(), isActive: false, callbackId: -1 })),
  useDerivedValue: (updater?: () => unknown) => ({ value: typeof updater === 'function' ? updater() : undefined }),
  withTiming: jest.fn(passthrough),
  withSpring: passthrough,
  withDecay: passthrough,
  withDelay: (_ms: number, value: unknown) => value,
  withRepeat: (value: unknown) => value,
  withSequence: passthroughLast,
  cancelAnimation: jest.fn(),
  interpolate: passthrough,
  interpolateColor: () => '#000000',
  runOnUI: (fn: (...args: unknown[]) => unknown) => fn,
  useAnimatedRef: () => ({ current: null }),
  measure: jest.fn(() => ({ x: 0, y: 0, width: 0, height: 0, pageX: 0, pageY: 0 })),
  scrollTo: jest.fn(),
  Easing: {
    linear: passthrough,
    ease: passthrough,
    in: passthrough,
    out: passthrough,
    inOut: passthrough,
    bezier: () => passthrough
  },
  Extrapolation: {
    CLAMP: 'clamp',
    EXTEND: 'extend',
    IDENTITY: 'identity'
  },
  FadeIn: layoutAnimation(),
  FadeOut: layoutAnimation(),
  ZoomIn: layoutAnimation(),
  ZoomOut: layoutAnimation(),
  Layout: layoutAnimation(),
  LayoutAnimationConfig: ({ children }: { children: unknown }) => children,
  useReducedMotion: jest.fn(() => false),
  default: {
    View: RN.View,
    Text: RN.Text,
    Image: RN.Image,
    ScrollView: RN.ScrollView,
    FlatList: RN.FlatList,
    createAnimatedComponent: (Component: unknown) => Component,
    call: jest.fn()
  }
}

module.exports = Animated
