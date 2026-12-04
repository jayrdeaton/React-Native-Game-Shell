import { act, render } from '@testing-library/react-native'
import type { UnknownAction } from 'redux'

import { GuideHost, useGameGuide } from '../components/GuideHost'
import type { ShellState } from '../redux/shellState'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { GameGuide, PackDefinition, PackGuide } from '../types'

// How to Play as Home and the loadouts open it: a game's cards on its tile's first tap (or not, where they
// open over its board), a replay from a rules button or a Settings row, and the pack's own cards
// (PackDefinition.guide, Solitaire's three that teach every game) from Home's Settings. The real GuideHost
// over the real store; hud's dialog is a stand-in that records which cards it holds and whether it's open.
// The cards over a board are startGuide.test.tsx's.

type DialogProps = { visible: boolean; steps: { title: string }[]; onFinish: () => void; onSkip: () => void }
// What's on screen: the open dialog, or null.
let shown: DialogProps | null = null
function mockShow(props: DialogProps | null) {
  shown = props
}
jest.mock('@tastic/hud/guide', () => ({
  HowToPlayDialog: (props: DialogProps) => {
    const { useEffect } = require('react')
    useEffect(() => {
      mockShow(props.visible ? props : null)
      return () => mockShow(null)
    })
    return null
  }
}))
beforeEach(() => {
  shown = null
})
const titles = () => shown?.steps.map((step) => step.title)

// A key of the pack's own for the pack guide's seen version, and one for a game's.
const seenReducer =
  (prefix: string) =>
  (state = { versionSeen: 0 }, action: UnknownAction) =>
    action.type === `${prefix}/markSeen` ? { versionSeen: (action as unknown as { payload: number }).payload } : state
const selectSeen = (key: string) => (state: ShellState) => (state as unknown as Record<string, { versionSeen: number }>)[key].versionSeen

const PACK_GUIDE: PackGuide = { version: 1, selectVersionSeen: selectSeen('packGuide'), markSeen: (version) => ({ type: 'pack/markSeen', payload: version }), getSteps: ({ touch }) => [{ title: touch ? 'Tap to Play' : 'Click to Play' } as never] }
const RATSCREW_GUIDE: GameGuide = { version: 1, selectVersionSeen: selectSeen('ratscrewGuide'), markSeen: (version) => ({ type: 'ratscrew/markSeen', payload: version }), selectInput: () => ({}), getSteps: () => [{ title: 'Slap' } as never] }

const klondike = standInGame('klondike', { guide: undefined, useLoadout: undefined, seatTwo: undefined })
const ratscrew = standInGame('ratscrew', { guide: RATSCREW_GUIDE })
const speed = standInGame('speed', { guide: { ...RATSCREW_GUIDE, atStart: true, getSteps: () => [{ title: 'No Turns' } as never] } })

let guide: ReturnType<typeof useGameGuide>
function Probe() {
  guide = useGameGuide()
  return null
}

async function renderHost(overrides: Partial<PackDefinition> = { guide: PACK_GUIDE }) {
  const pack = standInPack([klondike, ratscrew, speed], { reducers: { packGuide: seenReducer('pack'), ratscrewGuide: seenReducer('ratscrew') }, ...overrides })
  const store = standInStore(pack)
  const Wrapper = shellWrapper(pack, store)
  await render(
    <Wrapper>
      <GuideHost>
        <Probe />
      </GuideHost>
    </Wrapper>
  )
  return store
}

describe('a tile tap', () => {
  it("shows a game's own cards the first time it's picked, and goes on once they close", async () => {
    const store = await renderHost()
    const next = jest.fn()
    await act(async () => guide.openFirstTime('ratscrew', next))

    expect(next).not.toHaveBeenCalled()
    expect(shown?.visible).toBe(true)
    expect(titles()).toEqual(['Slap'])
    await act(async () => shown!.onSkip())
    expect(next).toHaveBeenCalledTimes(1)
    expect(selectSeen('ratscrewGuide')(store.getState() as never)).toBe(1)
    expect(shown).toBeNull()
  })

  it('goes straight on once they have been seen', async () => {
    const store = await renderHost()
    store.dispatch({ type: 'ratscrew/markSeen', payload: 1 })
    const next = jest.fn()
    await act(async () => guide.openFirstTime('ratscrew', next))

    expect(next).toHaveBeenCalledTimes(1)
    expect(shown).toBeNull()
  })

  it('goes straight on in a game whose cards open over its board, unseen or not', async () => {
    await renderHost()
    const next = jest.fn()
    await act(async () => guide.openFirstTime('speed', next))

    expect(next).toHaveBeenCalledTimes(1)
    expect(shown).toBeNull()
  })

  it('goes straight on in a game with no cards of its own, and its rules button shows nothing', async () => {
    await renderHost()
    const next = jest.fn()
    await act(async () => guide.openFirstTime('klondike', next))
    expect(next).toHaveBeenCalledTimes(1)

    await act(async () => guide.openFor('klondike'))
    expect(shown).toBeNull()
  })
})

describe('a replay', () => {
  it("shows a game's cards seen or not, wherever they open the first time, and counts as having seen them", async () => {
    const store = await renderHost()
    await act(async () => guide.openFor('speed'))
    expect(titles()).toEqual(['No Turns'])
    await act(async () => shown!.onFinish())
    expect(selectSeen('ratscrewGuide')(store.getState() as never)).toBe(1)

    expect(shown).toBeNull()
    await act(async () => guide.openFor('speed'))
    expect(titles()).toEqual(['No Turns'])
  })

  it('marks nothing when they had been seen already', async () => {
    const store = await renderHost()
    store.dispatch({ type: 'ratscrew/markSeen', payload: 1 })
    const dispatch = jest.spyOn(store, 'dispatch')
    await act(async () => guide.openFor('ratscrew'))
    await act(async () => shown!.onFinish())

    expect(dispatch).not.toHaveBeenCalled()
  })

  it("shows a game's own cards from its loadout's Settings, or the pack's for a game they teach, and nothing where there are none", async () => {
    await renderHost()
    await act(async () => guide.openReplay('ratscrew'))
    expect(titles()).toEqual(['Slap'])
    await act(async () => shown!.onFinish())

    await act(async () => guide.openReplay('klondike'))
    expect(titles()).toEqual(['Tap to Play'])
    await act(async () => shown!.onFinish())

    await renderHost({})
    await act(async () => guide.openReplay('klondike'))
    expect(shown).toBeNull()
  })

  it("shows the pack's own cards from Home's Settings, and nothing in a pack without them", async () => {
    await renderHost()
    await act(async () => guide.openPack())
    expect(titles()).toEqual(['Tap to Play'])
    await act(async () => shown!.onFinish())

    await renderHost({})
    await act(async () => guide.openPack())
    expect(shown).toBeNull()
  })
})

it("draws every set of cards in the pack's own dialog, where it has one", async () => {
  const PackDialog = jest.fn((_props: DialogProps) => null)
  await renderHost({ guide: PACK_GUIDE, HowToPlay: PackDialog as never })
  await act(async () => guide.openPack())

  expect(PackDialog.mock.lastCall![0]).toEqual(expect.objectContaining({ visible: true, steps: [{ title: 'Tap to Play' }] }))
  expect(shown).toBeNull()
})
