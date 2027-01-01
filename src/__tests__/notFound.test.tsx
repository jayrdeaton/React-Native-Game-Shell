import { fireEvent, render } from '@testing-library/react-native'
import { router } from 'expo-router'

import { NotFoundScreen } from '../screens/NotFoundScreen'
import { shellWrapper, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { PackDefinition } from '../types'

// The page for an address that isn't one: what it says, its one way out, and the pack's own look on it.

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), router: { dismissTo: jest.fn() } }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 20, left: 0 }) }))

const renderPage = (overrides: Partial<PackDefinition> = {}) => {
  const pack = standInPack([standInGame('paddles')], overrides)
  return render(<NotFoundScreen />, { wrapper: shellWrapper(pack, standInStore(pack)) })
}

it("says there's no such page", async () => {
  const { getByRole, getByText } = await renderPage()
  expect(getByRole('header', { name: 'Page Not Found' })).toBeTruthy()
  expect(getByText("There's nothing at this address.")).toBeTruthy()
})

it('goes Home, leaving nothing to come back to', async () => {
  const { getByText } = await renderPage()
  await fireEvent.press(getByText('Home'))
  expect(router.dismissTo).toHaveBeenCalledWith('/')
})

it("is drawn in the pack's title lettering and foreground", async () => {
  const { getByText } = await renderPage({ titleStyle: { fontFamily: 'Orbitron' }, foreground: '#fefefe' })
  expect(getByText('Page Not Found')).toHaveStyle({ color: '#fefefe', fontFamily: 'Orbitron' })
  expect(getByText("There's nothing at this address.")).toHaveStyle({ color: '#fefefe' })
})
