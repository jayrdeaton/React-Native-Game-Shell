import { soundActions } from '@rific/feedback-press'
import { act, render } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import * as RNPaper from 'react-native-paper'
import type { Persistor } from 'redux-persist'

import { Providers } from '../components/Providers'
import { PackProvider } from '../PackContext'
import { standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { FeedbackSounds, PackDefinition } from '../types'

// The two sounds feedback-press plays on every button press: the shell's own wavs, or the pack's
// (PackDefinition.useFeedbackSounds: Solitaire's card sound and invalid-move sound). The real
// Providers over the real store, with persistence, Edge Guard, Keep Awake and feedback-press's own
// provider passing their children through; feedback-press's bridge records the sounds it's handed.

const mockBridge = jest.fn((_props: { sound?: FeedbackSounds }) => ({}))
const mockPaper = jest.fn((_paper: object) => {})
const mockAudioPool = jest.fn((_source: unknown, _options?: { enabled?: boolean }) => () => {})

jest.mock('redux-persist/integration/react', () => ({ PersistGate: ({ children }: { children: ReactNode }) => children }))
jest.mock('@tastic/edge-guard', () => ({ useEdgeGestureGuard: () => {} }))
jest.mock('@rific/core', () => ({ ...jest.requireActual('@rific/core'), KeepAwakeProvider: ({ children }: { children: ReactNode }) => children }))
jest.mock('@rific/feedback-press', () => ({
  ...jest.requireActual('@rific/feedback-press'),
  FeedbackPressProvider: ({ children, paper }: { children: ReactNode; paper: object }) => {
    mockPaper(paper)
    return children
  },
  useFeedbackBridgeProps: (props: { sound?: FeedbackSounds }) => mockBridge(props)
}))
jest.mock('@rific/feedback-press/audio', () => ({ useAudioPool: (source: unknown, options?: { enabled?: boolean }) => mockAudioPool(source, options) }))

async function renderProviders(overrides: Partial<PackDefinition> = {}) {
  const pack = standInPack([standInGame('pong')], overrides)
  await render(
    <PackProvider pack={pack}>
      <Providers store={standInStore(pack) as never} persistor={{} as Persistor}>
        {null}
      </Providers>
    </PackProvider>
  )
  return mockBridge.mock.lastCall![0].sound!
}

// Every player costs a slow Android phone about 0.1 s of its launch, so none is made while sound is off.
it('make no players while sound is off, and follow the setting', async () => {
  const pack = standInPack([standInGame('pong')], {})
  const store = standInStore(pack)
  store.dispatch(soundActions.initialize({ enabled: false }))
  await render(
    <PackProvider pack={pack}>
      <Providers store={store as never} persistor={{} as Persistor}>
        {null}
      </Providers>
    </PackProvider>
  )
  expect(mockAudioPool.mock.calls.map(([, options]) => options)).toEqual([{ enabled: false }, { enabled: false }])

  mockAudioPool.mockClear()
  await act(async () => void store.dispatch(soundActions.initialize({ enabled: true })))
  expect(mockAudioPool.mock.calls.slice(0, 2).map(([, options]) => options)).toEqual([{ enabled: true }, { enabled: true }])
})

beforeEach(() => {
  mockBridge.mockClear()
  mockAudioPool.mockClear()
})

describe("every button's sounds", () => {
  it("are the shell's own two by default", async () => {
    const sound = await renderProviders()

    expect(mockAudioPool).toHaveBeenCalledTimes(2)
    expect(sound.selection).toBe(mockAudioPool.mock.results[0].value)
    expect(sound.notification).toBe(mockAudioPool.mock.results[1].value)
  })

  it("are the pack's own where it has them, and the shell's are never loaded", async () => {
    const selection = jest.fn()
    const notification = jest.fn()
    const sound = await renderProviders({ useFeedbackSounds: () => ({ selection, notification }) })

    expect(sound).toEqual({ selection, notification })
    expect(mockAudioPool).not.toHaveBeenCalled()
  })
})

// PackDefinition.buttons: TiltTastic's painted tiles and turned knobs (2026-12-23).
describe('every button', () => {
  it("is Paper's by default", async () => {
    await renderProviders()
    expect(mockPaper.mock.lastCall![0]).toMatchObject({ Button: RNPaper.Button, IconButton: RNPaper.IconButton, Switch: RNPaper.Switch })
  })

  it("is the pack's own where it has one, the rest still Paper's", async () => {
    const IconButton = () => null
    await renderProviders({ buttons: { IconButton } })
    expect(mockPaper.mock.lastCall![0]).toMatchObject({ Button: RNPaper.Button, IconButton, Switch: RNPaper.Switch })
  })
})
