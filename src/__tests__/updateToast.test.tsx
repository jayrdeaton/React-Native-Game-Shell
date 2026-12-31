import { render } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'

import { UpdateToast } from '../components/UpdateToast'
import { PlayRoute } from '../screens/GameRoute'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'

// When the update toast is held, over the real play route: while a game's board is up, never on Home or a loadout. @rific/updater's own
// toast is a stand-in recording what it's told (what it says, and what holding it does, is tested there).

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useLocalSearchParams: jest.fn(), useIsFocused: () => true, Redirect: () => null }))
const mockToast = jest.fn((_props: { hold?: boolean }) => null)
jest.mock('@rific/updater/toast', () => ({ ...jest.requireActual('@rific/updater/toast'), UpdateToast: (props: { hold?: boolean }) => mockToast(props) }))

const pack = standInPack([standInGame('solitaire')])
const Shell = shellWrapper(pack, standInStore(pack))

const app = ({ boards = [], game = 'solitaire' }: { boards?: string[]; game?: string } = {}) => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ game })
  return (
    <Shell>
      {boards.map((key) => (
        <PlayRoute key={key} />
      ))}
      <UpdateToast />
    </Shell>
  )
}
const held = () => mockToast.mock.lastCall![0].hold

beforeEach(() => mockToast.mockClear())

it('is free to speak away from a board', async () => {
  await render(app())
  expect(held()).toBe(false)
})

it('is held from the start of a match until the player leaves it', async () => {
  const screen = await render(app())
  await screen.rerender(app({ boards: ['match'] }))
  expect(held()).toBe(true)
  await screen.rerender(app())
  expect(held()).toBe(false)
})

// CardTastic's regular game replaced by its Daily Deal: the new board is up before the old one goes.
it('stays held when one board replaces another', async () => {
  const screen = await render(app({ boards: ['old'] }))
  mockToast.mockClear()
  await screen.rerender(app({ boards: ['old', 'new'] }))
  await screen.rerender(app({ boards: ['new'] }))
  expect(mockToast.mock.calls.map(([{ hold }]) => hold)).not.toContain(false)
  expect(held()).toBe(true)
  await screen.rerender(app())
  expect(held()).toBe(false)
})

it("isn't held by a link to a game the pack doesn't have", async () => {
  await render(app({ boards: ['stale'], game: 'nonesuch' }))
  expect(held()).toBe(false)
})
