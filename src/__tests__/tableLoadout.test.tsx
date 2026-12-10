import { FeedbackPressProvider } from '@rific/feedback-press'
import { type Profile, profilesActions } from '@tastic/profile'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { type ReactNode, useSyncExternalStore } from 'react'
import { BackHandler, Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native'
import * as RNPaper from 'react-native-paper'
import type { UnknownAction } from 'redux'

import { restoredSwipes } from '../__mocks__/@rific/gestures'
import { tableActions } from '../redux/tableSlice'
import type { LoadoutGame } from '../screens/LoadoutScreen'
import { TableLoadoutScreen } from '../screens/TableLoadoutScreen'
import { shellWrapper, STAND_IN_LOADOUT, standInGame, standInPack, standInStore } from '../testUtils/pack'
import type { GameLoadout, PackDefinition, TableLoadout, TableSeatEntry, TableSource } from '../types'

// A pass and play game's table (screens/TableLoadoutScreen.tsx): the shell's own table, and a pack's own where each
// player has their own things on the page. hud's seat button is a stand-in recording what it's handed.

const mockPanels = jest.fn()
// Each confirm as it opens: its title and whether it's drawn in the danger color.
const mockConfirms = jest.fn()
let mockProfiles: Profile[] = []

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }))
jest.mock('expo-router', () => {
  const { useEffect } = require('react')
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useIsFocused: () => true
  }
})
jest.mock('../components/GuideHost', () => ({ ...jest.requireActual('../components/GuideHost'), useGameGuide: () => ({ openFirstTime: jest.fn(), openFor: jest.fn(), openPack: jest.fn(), openReplay: jest.fn() }) }))
jest.mock('../components/SettingsDialog', () => {
  const { Text: Label } = require('react-native')
  return { SettingsDialog: ({ visible }: { visible: boolean }) => (visible ? <Label>Settings sheet</Label> : null) }
})
jest.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: mockProfiles, lastSelected: { 1: null, 2: null }, selectProfile: jest.fn() }) }))
const mockUseSeatColors = jest.fn((_p2IsHuman: boolean) => ({ p1Color: '#2196f3', p2Color: '#f44336', handleP1ColorChange: jest.fn(), handleP2ColorChange: jest.fn() }))
jest.mock('../hooks/useSeatColors', () => ({ useSeatColors: (p2IsHuman: boolean) => mockUseSeatColors(p2IsHuman) }))
jest.mock('@tastic/hud/lobby', () => {
  const { Pressable: Press, Text: Label } = require('react-native')
  return {
    ...jest.requireActual('@tastic/hud/lobby'),
    PlayerSetupPanel: (props: { idPrefix: string; host: { toggle: (id: string) => void }; guestLabel: string; selectedProfileId: string | null; profiles: { id: string; name: string }[] }) => {
      mockPanels(props)
      const name = props.profiles.find((p) => p.id === props.selectedProfileId)?.name ?? props.guestLabel
      return (
        <Press testID={`${props.idPrefix}-button`} onPress={() => props.host.toggle(`${props.idPrefix}-profile`)}>
          <Label>{name}</Label>
        </Press>
      )
    },
    ReadyButton: ({ onToggleReady }: { onToggleReady: () => void }) => (
      <Press testID='ready' onPress={onToggleReady}>
        <Label>READY?</Label>
      </Press>
    )
  }
})
jest.mock('@tastic/hud/chrome', () => {
  const { Pressable: Press, Text: Label, View } = require('react-native')
  return {
    ...jest.requireActual('@tastic/hud/chrome'),
    CornerActionButtons: ({ onSettings }: { onSettings: () => void }) => (
      <Press onPress={onSettings}>
        <Label>Settings</Label>
      </Press>
    ),
    // hud's draws Cancel only when it's given a cancelLabel.
    ConfirmDialog: ({ visible, title, message, confirmLabel, cancelLabel, onConfirm, onCancel, destructive }: { visible: boolean; title: string; message: string; confirmLabel: string; cancelLabel?: string; onConfirm: () => void; onCancel: () => void; destructive?: boolean }) =>
      visible && mockConfirms({ title, destructive: destructive ?? false }) === undefined ? (
        <View testID='confirm'>
          <Label>{title}</Label>
          <Label>{message}</Label>
          <Press onPress={onConfirm}>
            <Label>{confirmLabel}</Label>
          </Press>
          {cancelLabel === undefined ? null : (
            <Press onPress={onCancel}>
              <Label>{cancelLabel}</Label>
            </Press>
          )}
        </View>
      ) : null
  }
})

type Panel = { idPrefix: string; host: { openId: string | null }; guestLabel: string; caption?: string; color: string; takenColors: string[]; takenProfileIds: string[]; onProfileSelect: (profile: { id: string } | null) => void; onColorChange: (color: string) => void }
const lastPanel = (seatId: string) => mockPanels.mock.calls.map(([props]) => props as Panel).findLast((panel) => panel.idPrefix === `seat-${seatId}`)!
const seatIds = () => screen.getAllByTestId(/^seat-slot-/).map((slot) => slot.props.testID.replace('seat-slot-', ''))

beforeEach(() => {
  mockPanels.mockClear()
  mockConfirms.mockClear()
  mockUseSeatColors.mockClear()
  mockProfiles = []
  restoredSwipes.length = 0
  jest.mocked(router.push).mockClear()
})

function tableGame(loadout: Partial<GameLoadout> = {}, maxPlayers: LoadoutGame['maxPlayers'] = 8): LoadoutGame {
  return standInGame('pass', { maxPlayers, passAndPlay: true, seatTwo: undefined, useLoadout: () => ({ ...STAND_IN_LOADOUT, ...loadout }) }) as LoadoutGame
}

async function renderTable(game: LoadoutGame, seats = 1, packOverrides: Partial<PackDefinition> = {}) {
  const pack = standInPack([game], packOverrides)
  const store = standInStore(pack)
  for (let seat = 1; seat < seats; seat++) store.dispatch(tableActions.addSeat())
  store.dispatch(profilesActions.setAll(mockProfiles) as unknown as UnknownAction)
  const Shell = shellWrapper(pack, store)
  // Paper for feedback-press's buttons, so they render as Paper's, labels and all.
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Shell>
      <FeedbackPressProvider paper={RNPaper}>{children}</FeedbackPressProvider>
    </Shell>
  )
  await render(<TableLoadoutScreen game={game} />, { wrapper })
  return store
}

describe("the shell's table", () => {
  it("names the game beside Back, and adds players from the header up to the game's most", async () => {
    const store = await renderTable(tableGame({}, 3))
    expect(screen.getByText('Game pass')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Add player'))
    await fireEvent.press(screen.getByLabelText('Add player'))
    expect(store.getState().table!.seats.map((seat) => seat.id)).toEqual(['p1', 'p2', 'p3'])
    expect(screen.getByLabelText('Add player')).toBeDisabled()
  })

  it('gives each seat an uncaptioned button in the footer over Ready, a guest as Player and its place, in a color of its own', async () => {
    await renderTable(tableGame(), 4)
    expect(screen.getByTestId('loadout-footer')).toContainElement(screen.getByTestId('table-seats'))
    for (const [index, id] of ['p1', 'p2', 'p3', 'p4'].entries()) {
      expect(lastPanel(id).guestLabel).toBe(`Player ${index + 1}`)
      expect(lastPanel(id).caption).toBeUndefined()
    }
    const colors = ['p1', 'p2', 'p3', 'p4'].map((id) => lastPanel(id).color)
    expect(new Set(colors.map((color) => color.toLowerCase())).size).toBe(4)
    expect(lastPanel('p3').takenColors).toEqual(colors.filter((_, index) => index !== 2))
  })

  it("names a seated profile's button by the profile, and keeps it out of every other seat's menu", async () => {
    mockProfiles = [{ id: 'ann', name: 'Ann', color: '#9c27b0', tag: 'A', createdAt: 0, updatedAt: 0 }]
    const store = await renderTable(tableGame(), 2)
    await act(async () => lastPanel('p2').onProfileSelect({ id: 'ann' }))
    expect(store.getState().table!.seats[1].profileId).toBe('ann')
    expect(screen.getByText('Ann')).toBeTruthy()
    expect(lastPanel('p1').takenProfileIds).toEqual(['ann'])
    expect(lastPanel('p2').color).toBe('#9c27b0')
  })

  it("keeps a guest seat's color it was given", async () => {
    const store = await renderTable(tableGame(), 2)
    await act(async () => lastPanel('p2').onColorChange('#00bcd4'))
    expect(store.getState().table!.seats[1].color).toBe('#00bcd4')
    expect(lastPanel('p2').color).toBe('#00bcd4')
  })

  it('takes a seat away by its remove glyph, every seat having one once there are two, but never the last', async () => {
    const store = await renderTable(tableGame(), 2)
    expect(screen.getByLabelText('Remove Player 1')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Remove Player 2'))
    expect(store.getState().table!.seats.map((seat) => seat.id)).toEqual(['p1'])
    expect(screen.queryByLabelText('Remove Player 1')).toBeNull()
  })

  it('asks first where the game says something goes, and a seat swiped away comes back if that is cancelled', async () => {
    const removalMessage = (id: string) => (id === 'p2' ? 'Their standing goes with them.' : null)
    const store = await renderTable(tableGame({ table: { removalMessage } }), 3)
    await fireEvent(screen.getByTestId('seat-p2'), 'dismiss')
    expect(screen.getByText('Remove Player 2?')).toBeTruthy()
    expect(screen.getByText('Their standing goes with them.')).toBeTruthy()
    await fireEvent.press(screen.getByText('Cancel'))
    expect(store.getState().table!.seats).toHaveLength(3)
    expect(restoredSwipes).toEqual(['seat-p2'])
    await fireEvent.press(screen.getByLabelText('Remove Player 2'))
    await fireEvent.press(screen.getByText('Remove'))
    expect(store.getState().table!.seats.map((seat) => seat.id)).toEqual(['p1', 'p3'])
    // Nothing goes with seat 3: it leaves straight away.
    await fireEvent(screen.getByTestId('seat-p3'), 'dismiss')
    expect(store.getState().table!.seats.map((seat) => seat.id)).toEqual(['p1'])
  })

  it('puts a seat dragged to a new place there, its guest renamed for the place', async () => {
    const store = await renderTable(tableGame(), 3)
    await fireEvent(screen.getByTestId('sortable-flex'), 'dragEnd', { order: (keys: string[]) => [keys[2], keys[0], keys[1]] })
    expect(store.getState().table!.seats.map((seat) => seat.id)).toEqual(['p3', 'p1', 'p2'])
    expect(seatIds()).toEqual(['p3', 'p1', 'p2'])
    expect(lastPanel('p3').guestLabel).toBe('Player 1')
  })

  it('asks before switching who sits in a seat where the game says so', async () => {
    mockProfiles = [{ id: 'ann', name: 'Ann', color: '#9c27b0', tag: 'A', createdAt: 0, updatedAt: 0 }]
    const switchMessage = (id: string, nextName: string) => `${nextName} takes over ${id}'s standing.`
    const store = await renderTable(tableGame({ table: { switchMessage } }), 2)
    await act(async () => lastPanel('p2').onProfileSelect({ id: 'ann' }))
    expect(screen.getByText('Switch to Ann?')).toBeTruthy()
    expect(store.getState().table!.seats[1].profileId).toBeNull()
    await fireEvent.press(screen.getByText('Switch'))
    expect(store.getState().table!.seats[1].profileId).toBe('ann')
  })

  it("shows each seat's standing, and New session after the seats asks before it clears them", async () => {
    const onConfirm = jest.fn()
    const table: TableLoadout = { badge: (id) => (id === 'p1' ? { text: '2/3', spoken: '2 of 3 solved' } : null), newSession: { message: 'The standings go.', onConfirm } }
    await renderTable(tableGame({ table }), 2)
    expect(screen.getByLabelText('Player 1: 2 of 3 solved')).toBeTruthy()
    expect(screen.getByText('2/3')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('New session'))
    expect(screen.getByText('The standings go.')).toBeTruthy()
    await fireEvent.press(screen.getByText('New Session'))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  // As AlphaTastic's page had them: only a seat leaving is in the danger color. New session and a switch are in the
  // theme's own (the player's color).
  it('draws only the remove confirm in the danger color', async () => {
    const table: TableLoadout = { newSession: { message: 'The standings go.', onConfirm: jest.fn() }, removalMessage: () => 'Their standing goes with them.' }
    await renderTable(tableGame({ table }), 2)
    await fireEvent.press(screen.getByLabelText('New session'))
    expect(mockConfirms).toHaveBeenLastCalledWith({ title: 'New Session?', destructive: false })
    await fireEvent.press(screen.getByText('Cancel'))
    await fireEvent.press(screen.getByLabelText('Remove Player 2'))
    expect(mockConfirms).toHaveBeenLastCalledWith({ title: 'Remove Player 2?', destructive: true })
  })

  it.each([
    [1, 'solo', undefined],
    [2, 'twoPlayer', undefined],
    [3, 'party', [1, 2, 3]]
  ] as const)('starts %d at the table as a %s round, with who sits where, and opens the play screen', async (count, mode, seats) => {
    const store = await renderTable(tableGame(), count)
    await fireEvent.press(screen.getByTestId('ready'))
    const round = store.getState().liveplay.activeRound!
    expect(round).toMatchObject({ game: 'pass', mode, settings: { speed: 'normal' } })
    expect(round.seats).toEqual(seats)
    expect(round.table!.map(({ seat, name, profileId }) => ({ seat, name, profileId }))).toEqual(Array.from({ length: count }, (_, index) => ({ seat: index + 1, name: `Player ${index + 1}`, profileId: null })))
    expect(round.table!.map(({ color }) => color)).toEqual(store.getState().table!.seats.map((seat) => lastPanel(seat.id).color))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/play/[game]', params: { game: 'pass' } })
  })

  it("plays the game's own start in place of the round", async () => {
    const onReady = jest.fn()
    const store = await renderTable(tableGame({ onReady, footer: <Text>New Puzzle</Text> }), 2)
    expect(screen.getByTestId('loadout-footer')).toContainElement(screen.getByText('New Puzzle'))
    await fireEvent.press(screen.getByTestId('ready'))
    expect(onReady).toHaveBeenCalledTimes(1)
    expect(store.getState().liveplay.activeRound).toBeNull()
    expect(router.push).not.toHaveBeenCalled()
  })

  it("holds Ready off, dimmed, while the game says there's nothing to play", async () => {
    await renderTable(tableGame({ onReady: jest.fn(), readyDisabled: true }), 2)
    expect(screen.getByTestId('ready-holder').props).toMatchObject({ pointerEvents: 'none', accessibilityState: { disabled: true } })
  })
})

// A pack's own table, where each player has their own things on the page: a stand-in kept outside React, read by
// every screen that reads the table, as a pack's store would be.
function packTable(initial: string[]) {
  let state = { seats: initial.map((id): TableSeatEntry => ({ id, profileId: null, color: '#000000' })), focusedId: initial[0] as string | null }
  const listeners = new Set<() => void>()
  const set = (next: Partial<typeof state>) => {
    state = { ...state, ...next }
    for (const listener of listeners) listener()
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  const actions = {
    add: () => set({ seats: [...state.seats, { id: `p${state.seats.length + 1}`, profileId: null, color: '#000000' }] }),
    remove: (id: string) => set({ seats: state.seats.filter((seat) => seat.id !== id) }),
    reorder: (ids: readonly string[]) => set({ seats: ids.map((id) => state.seats.find((seat) => seat.id === id)!) }),
    focus: (id: string) => set({ focusedId: id }),
    seatProfile: jest.fn(),
    setColor: jest.fn(),
    wrapSeat: (id: string, button: ReactNode) => (
      <Pressable testID={`wrapped-${id}`} accessible={false}>
        {button}
      </Pressable>
    )
  }
  const useTable = (): TableSource => {
    const current = useSyncExternalStore(subscribe, () => state)
    return { ...current, ...actions }
  }
  return { useTable, get: () => state }
}

describe('Android back', () => {
  // React Native's BackHandler, as Android runs it: the newest listener first, until one returns true.
  type Listener = Parameters<typeof BackHandler.addEventListener>[1]
  const listeners: Listener[] = []
  // Nothing here reads the press event itself.
  const press = {} as Parameters<Listener>[0]
  beforeEach(() => {
    listeners.length = 0
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      listeners.push(handler)
      return { remove: () => listeners.splice(listeners.indexOf(handler), 1) }
    })
  })
  const pressBack = async () => {
    let handled = false
    await act(async () => {
      for (let i = listeners.length - 1; i >= 0 && !handled; i--) handled = Boolean(listeners[i](press))
    })
    return handled
  }

  it('closes the Settings sheet first, then a menu, then leaves it to the router', async () => {
    await renderTable(tableGame({}), 2)
    await fireEvent.press(screen.getByText('Settings'))
    expect(screen.getByText('Settings sheet')).toBeTruthy()

    expect(await pressBack()).toBe(true)
    expect(screen.queryByText('Settings sheet')).toBeNull()

    await fireEvent.press(screen.getByTestId('seat-p1-button'))
    expect(await pressBack()).toBe(true)
    expect(await pressBack()).toBe(false)
  })
})

describe('a tap away from an open menu', () => {
  // On native a later sibling draws over an earlier one, and zIndex only orders one parent's children: a catcher
  // first in the list with no zIndex let a tap on a row after it (AlphaTastic's packs card) through while a menu
  // was open, and so did a flattened wrapper, whose game layers then sat beside the catcher.
  it("lays the list's and the footer's catchers over their rows and under the raised group holding the menu", async () => {
    await renderTable(tableGame({}), 2)
    await fireEvent.press(screen.getByTestId('seat-p1-button'))
    const zIndexOf = (element: { props: { style?: unknown } }) => StyleSheet.flatten(element.props.style as StyleProp<ViewStyle>)?.zIndex ?? 0
    const catchers = screen.getAllByLabelText('Dismiss')
    const inList = catchers.filter((c) => within(screen.getByTestId('loadout-list')).queryAllByLabelText('Dismiss').includes(c))
    const inFooter = catchers.filter((c) => within(screen.getByTestId('loadout-footer')).queryAllByLabelText('Dismiss').includes(c))
    expect(inList).toHaveLength(1)
    expect(inFooter).toHaveLength(1)
    expect(zIndexOf(inList[0])).toBe(1)
    expect(zIndexOf(inFooter[0])).toBe(1)
    // Kept whole on Fabric, so a game's own layers stay inside them, under the catcher.
    expect(screen.getByTestId('table-options').props.collapsable).toBe(false)
    expect(screen.getByTestId('table-seats-block').props.collapsable).toBe(false)
  })

  // The seats' group is raised over the catcher while a seat's menu is open, so a tap on another seat or between them
  // landed on the group and did nothing (Jay, 2026-12-10, on the iOS simulator).
  it('closes the menu on a tap on another seat, New session or the space between them, and nothing else', async () => {
    const own = packTable(['p1', 'p2', 'p3'])
    await renderTable(tableGame({ table: { perPlayer: true, newSession: { message: 'The standings go.', onConfirm: jest.fn() } } }), 1, { useTable: own.useTable })
    await fireEvent.press(screen.getByTestId('seat-p1-button'))
    expect(lastPanel('p1').host.openId).toBe('seat-p1-profile')
    // Only the seat whose menu it is takes touches; it claims a stray one on its menu's padding, which goes no further.
    expect(screen.getByTestId('seat-slot-p1').props.pointerEvents).toBe('auto')
    expect(screen.getByTestId('seat-slot-p1').props.onStartShouldSetResponder()).toBe(true)
    expect(screen.getByTestId('seat-slot-p2').props.pointerEvents).toBe('none')
    expect(screen.getByTestId('seat-slot-p3').props.pointerEvents).toBe('none')
    expect(screen.getByTestId('new-session-slot').props.pointerEvents).toBe('none')
    // What they let through reaches the group, which closes the menu, and no seat is shown in its place.
    const block = screen.getByTestId('table-seats-block')
    expect(block.props.onStartShouldSetResponder()).toBe(true)
    await fireEvent(block, 'responderRelease')
    expect(lastPanel('p1').host.openId).toBeNull()
    expect(own.get().focusedId).toBe('p1')
    // Closed, everything takes touches again and the group claims none.
    expect(screen.getByTestId('seat-slot-p2').props.pointerEvents).toBe('auto')
    expect(screen.getByTestId('new-session-slot').props.pointerEvents).toBe('auto')
    expect(screen.getByTestId('table-seats-block').props.onStartShouldSetResponder).toBeUndefined()
  })

  // hud's panel lifts itself to zIndex 100 while its menu is open; without a layer of its own the ring let that reach
  // the badge beside it, whose left half went under the button (Jay, 2026-12-10).
  it("keeps the lift of a seat's open menu inside its ring, under the badge", async () => {
    await renderTable(tableGame({ table: { badge: () => ({ text: '0/1', spoken: '0 of 1 solved' }) } }), 2)
    expect(StyleSheet.flatten(screen.getByTestId('seat-ring-p1').props.style).zIndex).toBe(0)
  })
})

describe("a pack's own table, each player's things on the page (perPlayer)", () => {
  it('puts the seats first in the list, over the options, and shows another seat on a press rather than opening it', async () => {
    const own = packTable(['p1', 'p2', 'p3'])
    await renderTable(tableGame({ table: { perPlayer: true } }), 1, { useTable: own.useTable })
    expect(screen.getByTestId('loadout-list')).toContainElement(screen.getByTestId('table-seats'))
    expect(screen.getByTestId('wrapped-p2')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('seat-p2-button'))
    expect(own.get().focusedId).toBe('p2')
  })

  it('gives only the seat shown its remove glyph, and shows the seat after it once it leaves', async () => {
    const own = packTable(['p1', 'p2', 'p3'])
    await renderTable(tableGame({ table: { perPlayer: true } }), 1, { useTable: own.useTable })
    expect(screen.getByLabelText('Remove Player 1')).toBeTruthy()
    expect(screen.queryByLabelText('Remove Player 2')).toBeNull()
    await fireEvent.press(screen.getByLabelText('Remove Player 1'))
    expect(own.get()).toMatchObject({ focusedId: 'p2', seats: [{ id: 'p2' }, { id: 'p3' }] })
  })

  // Its theme too: AlphaTastic shows the focused player's colors, and seat 1's put back on every focus fought them.
  it('makes no shell table where the pack keeps its own, and leaves the theme to the pack', async () => {
    const own = packTable(['p1'])
    const store = await renderTable(tableGame({ table: { perPlayer: true } }), 1, { useTable: own.useTable })
    expect(store.getState().table).toBeUndefined()
    expect(mockUseSeatColors).not.toHaveBeenCalled()
  })

  it("keeps seat 1's color the theme's on the shell's own table", async () => {
    await renderTable(tableGame({}), 2)
    expect(mockUseSeatColors).toHaveBeenCalledWith(false)
  })
})
