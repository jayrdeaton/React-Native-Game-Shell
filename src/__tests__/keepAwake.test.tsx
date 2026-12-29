import { KeepAwakeProvider } from '@rific/core'
import { act, render } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'

import { PlayRoute } from '../screens/GameRoute'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'

// Every game's board keeps the screen on through the play route, with the player's Keep Awake on and the game
// not opted out (GameDefinition.keepAwake): the real route and core's real hook over a stand-in expo-keep-awake.

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useLocalSearchParams: jest.fn(), useIsFocused: () => true, Redirect: () => null }))

// What's holding the screen on, by tag, as expo-keep-awake counts it: one release lets go of a tag however many
// times it was asked for.
const held = new Set<string>()
const expoKeepAwake = {
  activateKeepAwakeAsync: jest.fn(async (tag?: string) => void held.add(tag!)),
  deactivateKeepAwake: jest.fn(async (tag?: string) => void held.delete(tag!))
}

const pack = standInPack([standInGame('solitaire'), standInGame('metronome', { keepAwake: false })])
const Shell = shellWrapper(pack, standInStore(pack))

const board = (game: string, { enabled = true, routes = ['only'] }: { enabled?: boolean; routes?: string[] } = {}) => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ game })
  return (
    <KeepAwakeProvider expoKeepAwake={expoKeepAwake} initialValue={{ enabled }}>
      <Shell>
        {routes.map((key) => (
          <PlayRoute key={key} />
        ))}
      </Shell>
    </KeepAwakeProvider>
  )
}
// The hook's calls wait for one another on promises.
const settle = () => act(async () => {})

beforeEach(() => {
  held.clear()
  jest.clearAllMocks()
})

it("keeps the screen on while a game's board is up, with nothing asked of the game", async () => {
  const screen = await render(board('solitaire'))
  await settle()
  expect(held.size).toBe(1)

  await screen.unmount()
  await settle()
  expect(held.size).toBe(0)
})

it('lets the screen lock with Keep Awake off in Settings', async () => {
  await render(board('solitaire', { enabled: false }))
  await settle()
  expect(expoKeepAwake.activateKeepAwakeAsync).not.toHaveBeenCalled()
})

it('lets the screen lock over a game that opts out', async () => {
  await render(board('metronome'))
  await settle()
  expect(expoKeepAwake.activateKeepAwakeAsync).not.toHaveBeenCalled()
})

it("holds nothing for a game the pack doesn't have", async () => {
  await render(board('nonesuch'))
  await settle()
  expect(expoKeepAwake.activateKeepAwakeAsync).not.toHaveBeenCalled()
})

// CardTastic's regular game replaced by its Daily Deal: the stack draws the old board until its transition ends,
// so it goes after the new one is up.
it('stays on when one board replaces another', async () => {
  const screen = await render(board('solitaire', { routes: ['old'] }))
  await screen.rerender(board('solitaire', { routes: ['old', 'new'] }))
  await screen.rerender(board('solitaire', { routes: ['new'] }))
  await settle()
  expect(held.size).toBe(1)

  await screen.unmount()
  await settle()
  expect(held.size).toBe(0)
})
