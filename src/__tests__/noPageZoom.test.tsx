import { render } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'
import { Platform } from 'react-native'

import { PlayRoute } from '../screens/GameRoute'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'

// Two fingers over a match don't zoom the page in a phone's browser, and do again once it's left: the real route over a stand-in page.

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useLocalSearchParams: jest.fn(), useIsFocused: () => true, Redirect: () => null }))

const pack = standInPack([standInGame('paddles')])
const Shell = shellWrapper(pack, standInStore(pack))
const style = { touchAction: '' }
const device = Platform.OS

const board = (game = 'paddles', routes = ['only']) => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ game })
  return (
    <Shell>
      {routes.map((key) => (
        <PlayRoute key={key} />
      ))}
    </Shell>
  )
}

beforeEach(() => {
  style.touchAction = ''
  Object.assign(globalThis, { document: { documentElement: { style } } })
  Platform.OS = 'web'
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'document')
  Platform.OS = device
})

it('keeps the page from zooming while a board is up, and only then', async () => {
  const screen = await render(board())
  expect(style.touchAction).toBe('pan-x pan-y')
  await screen.unmount()
  expect(style.touchAction).toBe('')
})

it('puts back what the page had', async () => {
  style.touchAction = 'manipulation'
  const screen = await render(board())
  expect(style.touchAction).toBe('pan-x pan-y')
  await screen.unmount()
  expect(style.touchAction).toBe('manipulation')
})

it('holds on while one board replaces another', async () => {
  const screen = await render(board('paddles', ['old']))
  await screen.rerender(board('paddles', ['old', 'new']))
  await screen.rerender(board('paddles', ['new']))
  expect(style.touchAction).toBe('pan-x pan-y')
  await screen.unmount()
  expect(style.touchAction).toBe('')
})

it("leaves the page alone for an id the pack doesn't have", async () => {
  await render(board('nope'))
  expect(style.touchAction).toBe('')
})

it('touches no page on a device', async () => {
  Reflect.deleteProperty(globalThis, 'document')
  Platform.OS = device
  const screen = await render(board())
  await screen.unmount()
  expect(style.touchAction).toBe('')
})
