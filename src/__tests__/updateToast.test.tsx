import { ToastProvider, useToast } from '@rific/toaster'
import { useUpdater } from '@rific/updater'
import { act, render } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'

import { UpdateToast } from '../components/UpdateToast'
import { PlayRoute } from '../screens/GameRoute'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'

// hud's real toast over the real toaster and the real play route, with a stand-in updater that has an update ready: said on Home or a
// loadout, never while a game's board is up.

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useLocalSearchParams: jest.fn(), useIsFocused: () => true, Redirect: () => null }))
jest.mock('@rific/updater', () => ({ useUpdater: jest.fn() }))

const pack = standInPack([standInGame('solitaire')])
const Shell = shellWrapper(pack, standInStore(pack))
const check = jest.fn(async () => {})

type Up = ReturnType<typeof useToast>['toasts']
let up: Up = []
function Watch() {
  const { toasts } = useToast()
  useEffect(() => {
    up = toasts
  }, [toasts])
  return null
}

const app = ({ boards = [], game = 'solitaire' }: { boards?: string[]; game?: string } = {}) => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ game })
  return (
    <Shell>
      <ToastProvider>
        {boards.map((key) => (
          <PlayRoute key={key} />
        ))}
        <UpdateToast />
        <Watch />
      </ToastProvider>
    </Shell>
  )
}
const titles = () => up.map(({ title }) => title)

beforeEach(() => {
  up = []
  check.mockClear()
  jest.mocked(useUpdater).mockReturnValue({ check, checking: false, updateReady: true })
})

it('says an update is ready away from a board, and restarts on a tap', async () => {
  await render(app())
  expect(titles()).toEqual(['Update Ready'])
  await act(async () => up[0].onPress!())
  expect(check).toHaveBeenCalledTimes(1)
})

it('waits until the player leaves the board', async () => {
  const screen = await render(app({ boards: ['match'] }))
  expect(titles()).toEqual([])
  await screen.rerender(app())
  expect(titles()).toEqual(['Update Ready'])
})

it('takes it down as a match starts, and says it again afterwards', async () => {
  const screen = await render(app())
  await screen.rerender(app({ boards: ['match'] }))
  expect(titles()).toEqual([])
  await screen.rerender(app())
  expect(titles()).toEqual(['Update Ready'])
})

// CardTastic's regular game replaced by its Daily Deal: the new board is up before the old one goes.
it('stays quiet when one board replaces another', async () => {
  const screen = await render(app({ boards: ['old'] }))
  await screen.rerender(app({ boards: ['old', 'new'] }))
  await screen.rerender(app({ boards: ['new'] }))
  expect(titles()).toEqual([])
  await screen.rerender(app())
  expect(titles()).toEqual(['Update Ready'])
})

it("isn't held by a link to a game the pack doesn't have", async () => {
  await render(app({ boards: ['stale'], game: 'nonesuch' }))
  expect(titles()).toEqual(['Update Ready'])
})
